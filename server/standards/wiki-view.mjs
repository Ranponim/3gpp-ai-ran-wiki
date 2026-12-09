import { mkdirSync, renameSync, writeFileSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { renderSpecMarkdown, renderIndexMarkdown, markdownDocumentName } from '../wiki-store.mjs';

function publicRevision({ blobPath, ...revision }) {
  const originalUrl =
    '/api/wiki/docs/' +
    encodeURIComponent(revision.documentId) +
    '/versions/' +
    encodeURIComponent(revision.revisionId) +
    '/original';
  return { ...revision, originalUrl };
}

function graph(store) {
  const history = store.publishedGraph();
  const byId = new Map();
  for (const p of history) {
    if (!byId.has(p.revision.documentId)) byId.set(p.revision.documentId, []);
    byId.get(p.revision.documentId).push(p.revision);
  }
  function edges(p) {
    const confirmed = [...p.analysis.relationships];
    const pending = [];
    for (const ref of p.analysis.unresolvedReferences) {
      // Pin a late resolution to the first eligible official publication in commit order.
      const target = byId
        .get(ref.documentId)
        ?.find(
          (r) =>
            !ref.requestedVersion ||
            r.version.replace(/\s+/g, '').toUpperCase() === ref.requestedVersion.toUpperCase(),
        );
      if (target)
        confirmed.push({
          type: 'explicit-citation',
          inferred: false,
          description: null,
          sourceDocumentId: p.revision.documentId,
          sourceRevisionId: p.revision.revisionId,
          targetDocumentId: ref.documentId,
          targetRevisionId: target.revisionId,
          sourceEvidence: ref.evidence,
          targetEvidence: null,
        });
      else pending.push(ref);
    }
    return { confirmed, pending };
  }
  return { edges, history };
}

function readerSpec(store, legacy, p, latest) {
  const { rawFilePath, rawFileContent, ...editorial } = legacy ?? {};
  const stale = ['failed', 'retry', 'running', 'queued'].includes(latest?.status);
  const operational = { stale, processingStatus: latest?.status ?? null };
  if (!p) return { ...editorial, ...operational, edition: null, coverage: null };
  const r = p.revision;
  const title = r.title ?? store.getCandidate(r.documentId)?.title ?? r.code;
  const itu = r.authority.startsWith('ITU');
  const ran = r.track === 'ran';
  const types = { ts: 'TS', tr: 'TR', report: 'Report', recommendation: 'Recommendation' };
  const statuses = {
    draft: 'Draft',
    withdrawn: 'Withdrawn',
    in_force: 'In Force',
    active: 'Active',
    published: 'Published',
    approved: 'Approved',
    under_study: 'Under Study',
    study_report: 'Study Report',
    superseded: 'Superseded',
    unknown: 'Unknown',
  };
  return {
    ...editorial,
    ...store.getReadingState(r.documentId),
    ...operational,
    id: r.documentId,
    code: r.code,
    shortTitle: title,
    officialTitle: title,
    body: r.authority,
    docType: types[r.documentType] ?? 'Custom',
    category: editorial.category ?? (itu ? r.authority.toLowerCase() : ran ? 'ran' : 'six-g'),
    stratum: editorial.stratum ?? (itu ? (r.authority === 'ITU-R' ? 'itu-r-vision' : 'itu-t-ml') : ran ? '3gpp-ran' : '3gpp-6g'),
    subCategory: r.track,
    release: r.releaseKey,
    workingGroup: r.workingGroup ?? '',
    priority: editorial.priority ?? 'P3',
    status: statuses[p.currentOfficialStatus] ?? p.currentOfficialStatus,
    summary: p.analysis.concepts[0]?.summary ?? '',
    whyItMatters: '',
    keyPillars: [],
    clauses: [],
    keyTakeaways: [],
    upstream: [],
    downstream: [],
    related: [],
    correlationNote: '',
    portalUrl: r.sourceUrl,
    archiveUrl: r.finalUrl,
    rawOutline: [],
    rawExcerpt: '',
    origin: 'official-publication',
    edition: publicRevision(r),
    coverage: p.analysis.coverage,
  };
}

function jobsView(store) {
  const jobs = store.listJobs().map(({ jobId, edition, status, attempts, availableAt, failure }) => ({
    jobId,
    documentId: edition.documentId,
    editionKey: edition.editionKey,
    status,
    attempts,
    availableAt,
    failure: failure && { code: failure.code, message: failure.message },
  }));
  const latest = new Map(jobs.map((j) => [j.documentId, j]));
  for (const job of jobs) {
    if (['retry', 'queued', 'running'].includes(job.status)) latest.set(job.documentId, job);
  }
  return { jobs, latest };
}

export function buildWikiView(store, { phase2Enabled = false } = {}) {
  return store.snapshot(() => {
    const legacy = store.getLegacyState();
    const current = store.listPublications(undefined, { summaryOnly: true });
    const docs = new Map(legacy.specs.map((s) => [s.id, s]));
    const { jobs, latest } = jobsView(store);
    for (const p of current) {
      const id = p.revision.documentId;
      docs.set(id, readerSpec(store, docs.get(id), p, latest.get(id)));
    }
    const specs = [...docs.values()].map((s) =>
      s.edition ? s : readerSpec(store, s, null, latest.get(s.id)),
    );
    const heads = new Set(current.map((p) => p.revision.revisionId));
    const links = graph(store);
    const relationships = links.history
      .filter((p) => heads.has(p.revision.revisionId))
      .flatMap((p) => links.edges(p).confirmed)
      .map(({ sourceEvidence, targetEvidence, ...edge }) => ({
        ...edge,
        sourceSectionId: sourceEvidence.sectionId,
        sourceRange: { start: sourceEvidence.location.start, end: sourceEvidence.location.end },
        targetSectionId: targetEvidence?.sectionId ?? null,
        targetRange: targetEvidence ? { start: targetEvidence.location.start, end: targetEvidence.location.end } : null,
      }));
    const lastRun = store.getLastRun();
    const lastAgentSync =
      [legacy.lastAgentSync, ...current.map((p) => p.publishedAt), ...legacy.logs.map((log) => log.timestamp)]
        .filter(Boolean)
        .sort()
        .at(-1) ?? '';
    return {
      snapshotDate: legacy.snapshotDate,
      lastAgentSync,
      watcherIntervalSec: 0,
      totalSpecs: specs.length,
      specs,
      logs: legacy.logs,
      indexMarkdown: renderIndexMarkdown(specs, lastAgentSync),
      backendConnected: true,
      dropFilesCount: lastRun?.pendingInbox ?? 0,
      relationships,
      candidates: store
        .listCandidates()
        .map(({ documentId, code, authority, status, track, reason, sourceUrl }) => ({
          documentId,
          code,
          authority,
          status,
          track,
          reason,
          sourceUrl,
        })),
      operations: { lastRun, jobs, projection: store.getProjectionState(), phase2Enabled },
    };
  });
}

export function listWikiVersions(store, id) {
  return store
    .listPublications(id, { summaryOnly: true })
    .map(({ revision, publishedAt, currentOfficialStatus, baselineRevisionId }) => ({
      revision: publicRevision(revision),
      publishedAt,
      currentOfficialStatus,
      baselineRevisionId,
    }));
}

function editionDetail(store, documentId, revisionId, links) {
  const p = store.getPublication(documentId, revisionId);
  if (!p) return null;
  const { confirmed, pending } = links.edges(p);
  return {
    ...p,
    revision: publicRevision(p.revision),
    analysis: { ...p.analysis, relationships: confirmed, unresolvedReferences: pending },
  };
}

export function getWikiEdition({ store, documentId, revisionId }) {
  return store.snapshot(() => editionDetail(store, documentId, revisionId, graph(store)));
}

function markdown(spec, publication) {
  if (!publication) {
    const original = spec.rawFileContent ? '\n## 보관한 원문\n\n' + spec.rawFileContent + '\n' : '';
    return renderSpecMarkdown(spec) + original;
  }
  const { revision: r, analysis: a } = publication;
  const lines = [
    '# ' + spec.code + ' — ' + spec.shortTitle,
    '',
    r.version + ' · ' + publication.currentOfficialStatus,
    r.finalUrl,
    'SHA-256 ' + r.sha256,
    '',
    '## Concepts and requirements',
  ];
  for (const item of [...a.concepts, ...a.requirements]) {
    lines.push(
      '',
      (item.name ?? item.classification) + ' — ' + item.summary,
      '> ' + item.evidence.quote + ' (' + item.evidence.sectionId + ')',
    );
  }
  lines.push('', '## Relationships');
  for (const edge of a.relationships)
    lines.push(
      '- ' + edge.type + ' [[' + markdownDocumentName(edge.targetDocumentId) + ']] (' + edge.sourceEvidence.sectionId + ')',
    );
  lines.push('', '## Changes');
  for (const [kind, changes] of Object.entries(publication.diff ?? {}))
    for (const change of changes) lines.push('- ' + kind + ' ' + change.sectionId);
  lines.push(
    '',
    '## Sections',
    ...publication.sections.map((s) => '- ' + (s.number ?? '') + ' ' + s.title),
    '',
    '## Reading notes',
    ...spec.userNotes.map((n) => '- [' + n.origin + '] ' + n.content),
  );
  return lines.join('\n') + '\n';
}

export function getWikiDocument({ store, documentId, revisionId }) {
  return store.snapshot(() => {
    const links = graph(store);
    const p = editionDetail(store, documentId, revisionId, links);
    const legacy = store.getLegacyState().specs.find((s) => s.id === documentId);
    if (!p && (!legacy || revisionId !== undefined)) return null;
    const spec = readerSpec(store, legacy, p, jobsView(store).latest.get(documentId));
    const incomingRelationships = p
      ? links.history
          .flatMap((source) => links.edges(source).confirmed)
          .filter((e) => e.targetRevisionId === p.revision.revisionId)
      : [];
    const editorialRelationships = legacy && {
      origin: legacy.relationshipOrigin,
      upstream: legacy.upstream ?? [],
      downstream: legacy.downstream ?? [],
      related: legacy.related ?? [],
      note: legacy.correlationNote ?? '',
    };
    const { rawFilePath, ...editorialDocument } = legacy ?? {};
    const detail = !p && legacy?.rawFileContent ? { ...spec, rawFileContent: legacy.rawFileContent } : spec;
    return {
      ...detail,
      publication: p,
      incomingRelationships,
      editorialRelationships,
      ...(p && legacy && { editorialDocument }),
      wikiMarkdown: markdown(detail, p),
    };
  });
}

function atomicWrite(filename, content) {
  const temp = filename + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temp, content);
    renameSync(temp, filename);
  } finally {
    rmSync(temp, { force: true });
  }
}

export function projectWiki(store, dataDir) {
  if (!store.getProjectionState().dirty) return;
  store.project(() => {
    const { generation, dirty } = store.getProjectionState();
    if (!dirty) return;
    const view = buildWikiView(store);
    const dir = path.join(dataDir, 'docs');
    mkdirSync(dir, { recursive: true });
    const current = store.listPublications();
    const links = graph(store);
    const legacy = new Map(store.getLegacyState().specs.map((s) => [s.id, s]));
    const publications = new Map(current.map((p) => [p.revision.documentId, p]));
    for (const spec of view.specs) {
      const p = publications.get(spec.id);
      const publication = p && { ...p, analysis: { ...p.analysis, relationships: links.edges(p).confirmed } };
      atomicWrite(
        path.join(dir, markdownDocumentName(spec.id) + '.md'),
        markdown({ ...spec, rawFileContent: legacy.get(spec.id)?.rawFileContent }, publication),
      );
    }
    atomicWrite(path.join(dataDir, 'index.md'), view.indexMarkdown);
    atomicWrite(
      path.join(dataDir, 'log.md'),
      view.logs.map((log) => '- ' + log.timestamp + ' ' + log.title + ' — ' + log.detail).join('\n') + '\n',
    );
    store.markProjected(generation);
  });
}
