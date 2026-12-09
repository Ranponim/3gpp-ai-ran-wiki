import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, lstat } from 'node:fs/promises';
import path from 'node:path';
import { collectEditions, downloadEdition, officialAdapters } from './discovery.mjs';
import { analyzeRevision } from './analyze.mjs';
import { parseEdition } from './parse.mjs';
import { diffSections } from './diff.mjs';
import { projectWiki } from './wiki-view.mjs';
import { scopeRanPublication } from './ran-scope.mjs';

const acquisitionFields = [
  'authority',
  'documentId',
  'editionKey',
  'releaseKey',
  'version',
  'sourceUrl',
  'downloadUrl',
  'language',
  'format',
];
const supported = /\.(zip|docx|pdf)$/i;
async function scanInbox(store, config, enabledTracks) {
  const dir = path.join(config.dataDir, 'drop');
  await mkdir(dir, { recursive: true });
  const files = (await readdir(dir, { withFileTypes: true })).filter(
    (f) => f.isFile() && supported.test(f.name),
  );
  const associated = new Map();
  for (const { name } of files) {
    const file = path.join(dir, name);
    try {
      const sidecar = file + '.json';
      const stat = await lstat(sidecar);
      if (!stat.isFile() || stat.size > 4096) continue;
      const { documentId, editionKey } = JSON.parse(await readFile(sidecar, 'utf8'));
      if (typeof documentId !== 'string' || typeof editionKey !== 'string') continue;
      const admission = store.getCollectionCandidate(documentId, enabledTracks);
      if (!admission) continue;
      const edition = store.getEdition(documentId, editionKey);
      if (!edition || edition.sourceAvailable === false || !file.toLowerCase().endsWith('.' + edition.format))
        continue;
      const key = JSON.stringify([documentId, editionKey]);
      if (!associated.has(key)) associated.set(key, []);
      associated.get(key).push(file);
      const { lastResult, lastCheckedAt, ...source } = edition;
      const { track, status, reason } = admission;
      store.enqueueEdition({ ...source, track, status, reason }, { recheck: true });
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError) && !(error instanceof TypeError))
        throw error;
    }
  }
  return { associated, count: files.length };
}

async function archiveVerified(files, bytes, dir) {
  let count = 0;
  for (const file of files ?? []) {
    const stat = await lstat(file);
    if (!stat.isFile() || stat.size !== bytes.length || !(await readFile(file)).equals(bytes)) continue;
    const archive = path.join(dir, 'archive', randomUUID());
    await mkdir(archive, { recursive: true });
    await rename(file, path.join(archive, path.basename(file)));
    await rename(file + '.json', path.join(archive, path.basename(file) + '.json')).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    count++;
  }
  return count;
}

function history(store) {
  return store
    .listPublications(undefined, { summaryOnly: true })
    .flatMap((p) => store.listPublications(p.revision.documentId))
    .map((publication) => scopeRanPublication(publication.revision, publication));
}

async function acquireJob({ store, job, config, signal, files }) {
  const { jobId, leaseToken, edition } = job;
  const cached = job.result?.acquisitionId && store.getAcquisition(job.result.acquisitionId);
  if (cached) {
    const sameSource = acquisitionFields.every((key) => edition[key] === cached[key]);
    const sameValidators = ['etag', 'lastModified'].every(
      (key) => edition.validators?.[key] === cached.validators?.[key],
    );
    if (sameSource && sameValidators && job.failure?.code !== 'unreadable-source') {
      try {
        return {
          revision: {
            ...edition,
            revisionId: cached.revisionId,
            sha256: cached.sha256,
            blobPath: cached.blobPath,
            filename: cached.filename,
            finalUrl: cached.finalUrl,
            retrievedAt: cached.retrievedAt,
          },
          bytes: store.readOriginal(cached),
          filename: cached.filename,
          result: { downloadUrl: edition.downloadUrl, validators: job.result.validators },
        };
      } catch (error) {
        if (error.code !== 'CORRUPT_ORIGINAL') throw error;
      }
    }
    store.clearAcquisition(jobId, leaseToken);
  }
  const previous = store.getEdition(edition.documentId, edition.editionKey).lastResult;
  let validators;
  if (
    !files &&
    !cached &&
    previous?.revisionId &&
    previous.validators &&
    previous.downloadUrl === edition.downloadUrl
  ) {
    const local = store.getPublishedRevision(edition.documentId, previous.revisionId);
    if (local) {
      try {
        store.readOriginal(local);
        validators = previous.validators;
      } catch (error) {
        if (error.code !== 'CORRUPT_ORIGINAL') throw error;
      }
    }
  }
  const downloaded = await downloadEdition(edition, {
    ...config.download,
    fetchPage: config.fetchPage,
    signal,
    validators,
  });
  const result = { downloadUrl: edition.downloadUrl, validators: downloaded.validators };
  if (downloaded.notModified) {
    store.completeJob(jobId, leaseToken, {
      ...previous,
      ...result,
      validators: { ...previous.validators, ...downloaded.validators },
    });
    return null;
  }
  const revision = store.storeRevision(edition, downloaded, { repair: true });
  store.checkpointAcquisition(jobId, leaseToken, revision, downloaded.validators);
  return { ...downloaded, revision, result };
}

export async function runCollection({ store, adapters = officialAdapters, model, config, signal }) {
  const owner = randomUUID();
  const ttl = 300_000;
  if (!store.leaseCollection(owner, ttl)) return { skipped: 'collection-running', published: 0, errors: [] };
  const lost = new AbortController();
  const renew = setInterval(() => {
    try {
      if (!store.leaseCollection(owner, ttl)) lost.abort(Error('Collection lease lost'));
    } catch (error) {
      lost.abort(error);
    }
  }, ttl / 3);
  signal = signal ? AbortSignal.any([signal, lost.signal]) : lost.signal;
  const summary = {
    startedAt: new Date().toISOString(),
    published: 0,
    reused: 0,
    checked: 0,
    requests: 0,
    pendingInbox: 0,
    errors: [],
  };
  try {
    const enabledTracks = config.enabledTracks ?? ['6g'];
    const citations = store.publishedGraph().flatMap((p) => p.analysis.unresolvedReferences);
    const discovery = await collectEditions({
      store,
      adapters,
      enabledTracks,
      budget: config.discovery,
      fetchPage: config.fetchPage,
      signal,
      citations,
    });
    summary.requests = discovery.requests;
    summary.errors.push(...discovery.errors);
    const inbox = await scanInbox(store, config, enabledTracks);
    summary.pendingInbox = inbox.count;
    const readyAt = Date.now();
    for (let i = 0; i < (config.maxJobs ?? 8); i++) {
      signal.throwIfAborted();
      const job = store.claimJob({ availableBefore: readyAt, leaseMs: config.jobLeaseMs ?? 3 * 60 * 60_000, enabledTracks });
      if (!job) break;
      const { jobId, leaseToken, edition } = job;
      try {
        const files = inbox.associated.get(JSON.stringify([edition.documentId, edition.editionKey]));
        const acquired = await acquireJob({ store, job, config, signal, files });
        if (!acquired) {
          summary.checked++;
          continue;
        }
        const { revision, result } = acquired;
        if (files) {
          try {
            summary.pendingInbox -= await archiveVerified(files, acquired.bytes, config.dataDir);
          } catch {
            summary.errors.push({ stage: 'inbox', code: 'archive-failed', documentId: edition.documentId });
          }
        }
        let publication = { revision };
        if (!store.getPublication(edition.documentId, revision.revisionId)) {
          const parsed = await parseEdition(acquired);
          const scoped = scopeRanPublication(revision, parsed);
          const analysis = await analyzeRevision({
            revision,
            parsed: scoped,
            model,
            budget: config.analysis,
            signal,
            relatedPublications: history(store),
          });
          if (scoped !== parsed) analysis.coverage.scopeExcludedSections = parsed.sections.length - scoped.sections.length;
          const baseline = store.findBaseline(revision);
          publication = {
            revision,
            sections: parsed.sections,
            analysis,
            baselineRevisionId: baseline?.revision.revisionId ?? null,
            diff: baseline && diffSections(baseline.sections, parsed.sections),
          };
        }
        signal.throwIfAborted();
        const { inserted } = store.publish({ jobId, leaseToken, publication, result });
        if (inserted) summary.published++;
        else summary.reused++;
      } catch (error) {
        const code = error.code ?? 'collection-failure';
        const message =
          error.path || error.syscall ? 'Original file storage operation failed' : error.message;
        const failure = { code, message, retryAt: Date.now() + (config.retryMs ?? 60_000) };
        if (code !== 'STALE_LEASE') {
          try {
            store.retryJob(jobId, leaseToken, failure);
          } catch (leaseError) {
            if (leaseError.code !== 'STALE_LEASE') throw leaseError;
          }
        }
        summary.errors.push({
          stage: 'job',
          documentId: edition.documentId,
          editionKey: edition.editionKey,
          code,
          message,
        });
        signal.throwIfAborted();
      }
    }
    summary.finishedAt = new Date().toISOString();
    store.saveLastRun(summary);
    try {
      projectWiki(store, config.dataDir);
    } catch {
      summary.errors.push({
        stage: 'projection',
        code: 'export-failed',
        message: 'Markdown export pending retry',
      });
      store.saveLastRun(summary);
    }
    return summary;
  } finally {
    clearInterval(renew);
    store.releaseCollection(owner);
  }
}
