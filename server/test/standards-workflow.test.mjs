import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir, writeFile, readdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import AdmZip from 'adm-zip';
import { openStandardsStore } from '../standards/store.mjs';
import { runCollection } from '../standards/worker.mjs';
import { buildWikiView, getWikiDocument, projectWiki } from '../standards/wiki-view.mjs';

const sourceUrl = 'https://www.3gpp.org/dynareport/38960.htm';
const fresh = {
  documentId: 'tr-38-960',
  authority: '3GPP',
  code: 'TR 38.960',
  sourceUrl,
  documentType: 'tr',
  title: '6G radio study',
  reason: 'Official study',
  status: 'admitted',
  track: '6g',
};
const cited = { ...fresh, documentId: 'ts-38-331', code: 'TS 38.331', documentType: 'ts' };
const model = {
  extract: async ({ task }) =>
    task === 'knowledge' ? { concepts: [], requirements: [] } : { relationships: [] },
};
const fixture = (name) => readFile(new URL('fixtures/standards/' + name, import.meta.url));

test('collection publishes revisions, follows citations, preserves history and repairs projections', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wiki-flow-'));
  const store = openStandardsStore({
    dbPath: path.join(dir, 'standards.sqlite'),
    rawDir: path.join(dir, 'raw'),
  });
  t.after(async () => {
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  let version = '1.0.0';
  let bytes = await fixture('sample-clause.docx');
  const edition = (c) => ({
    ...c,
    editionKey: version,
    version,
    releaseKey: '20',
    officialStatus: 'draft',
    format: 'docx',
    language: 'en',
    downloadUrl: 'https://www.3gpp.org/ftp/' + c.documentId + '.docx',
  });
  const adapters = {
    '3GPP': {
      discover: async () => [fresh],
      listEditions: async (c) => [edition(c)],
      resolveCitation: async () => cited,
    },
    'ITU-R': { resolveCitation: async () => null },
  };
  const config = {
    dataDir: dir,
    discovery: { includeLegacy: false },
    retryMs: 1,
    fetchPage: async () => new Response(bytes),
  };
  const run = (overrides = {}) => runCollection({ store, adapters, config, model, ...overrides });
  await mkdir(path.join(dir, 'docs'));
  await mkdir(path.join(dir, 'index.md')); // Simulate a failed atomic projection rename.
  assert.equal(store.leaseCollection('another-process', 60_000), true);
  assert.equal((await run()).skipped, 'collection-running');
  store.releaseCollection('another-process');
  assert.equal((await run()).published, 1);
  assert.equal(store.getProjectionState().dirty, true);
  const first = getWikiDocument({ store, documentId: fresh.documentId });
  assert.equal(first.publication.analysis.coverage.processedSections, 2);
  assert.equal(first.edition.blobPath, undefined);
  await rm(path.join(dir, 'index.md'), { recursive: true });
  assert.equal((await run()).published, 1);
  assert.equal(store.getProjectionState().dirty, false);
  assert.equal(store.getCandidate('itu-r-m2160').status, 'candidate');
  assert.equal(store.getCandidate(cited.documentId).status, 'admitted');
  assert.equal((await run()).published, 0);
  assert.equal(store.listPublications(fresh.documentId).length, 1);
  const incoming = getWikiDocument({ store, documentId: cited.documentId }).incomingRelationships;
  assert.ok(incoming.some((e) => e.sourceDocumentId === fresh.documentId));
  version = '1.1.0';
  bytes = Buffer.from('PK\x03\x04malformed');
  assert.ok((await run()).errors.some((e) => e.code === 'unreadable-source'));
  assert.equal(getWikiDocument({ store, documentId: fresh.documentId }).stale, true);
  assert.equal(store.getPublication(fresh.documentId).revision.revisionId, first.edition.revisionId);
  const changed = new AdmZip(await fixture('sample-clause.docx'));
  changed.updateFile(
    'word/document.xml',
    Buffer.from(changed.readAsText('word/document.xml').replace('handover', 'mobility')),
  );
  bytes = changed.toBuffer();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(
    (
      await run({
        model: {
          extract() {
            throw Error('offline');
          },
        },
      })
    ).errors.some((e) => e.code === 'analysis-request'),
  );
  await new Promise((r) => setTimeout(r, 10));
  // The official original already acquired before the provider error is enough to resume.
  assert.equal(
    (await run({ config: { ...config, fetchPage: async () => new Response(null, { status: 503 }) } }))
      .published,
    2,
  );
  const detail = getWikiDocument({ store, documentId: fresh.documentId });
  assert.equal(detail.publication.baselineRevisionId, first.edition.revisionId);
  assert.ok(detail.publication.diff.modified.some((change) => change.sectionId === 'clause-1'));
  assert.equal(buildWikiView(store).operations.phase2Enabled, false);
  assert.equal(JSON.stringify(detail).includes(path.join(dir, 'raw')), false);
  await writeFile(path.join(dir, 'drop', 'unknown.docx'), bytes);
  await writeFile(path.join(dir, 'drop', 'verified.docx'), bytes);
  await writeFile(
    path.join(dir, 'drop', 'verified.docx.json'),
    JSON.stringify({ documentId: fresh.documentId, editionKey: version }),
  );
  await run();
  assert.ok((await readdir(path.join(dir, 'drop'))).includes('unknown.docx'));
  assert.ok(!(await readdir(path.join(dir, 'drop'))).includes('verified.docx'));
  assert.equal(store.listPublications(fresh.documentId).length, 2);
  const api = await startApi(dir);
  try {
    const base = api.url + '/docs/' + fresh.documentId;
    const versions = (await (await fetch(base + '/versions')).json()).versions;
    assert.equal(versions.length, 2);
    assert.equal(versions[0].revision.revisionId, detail.edition.revisionId);
    const old = await (await fetch(base + '/versions/' + first.edition.revisionId)).json();
    assert.equal(old.edition.version, '1.0.0');
    assert.ok(old.publication.sections[0].text.includes('handover'));
    const exact = base + '/versions/' + first.edition.revisionId + '/original';
    const original = await fetch(exact);
    assert.equal(original.status, 200);
    assert.match(original.headers.get('content-disposition'), /^attachment;/);
    assert.deepEqual(Buffer.from(await original.arrayBuffer()), await fixture('sample-clause.docx'));
    assert.ok(exact.endsWith(old.edition.originalUrl));
    const blob = store.getPublication(fresh.documentId, first.edition.revisionId).revision.blobPath;
    await writeFile(blob, 'damaged');
    assert.equal((await fetch(exact)).status, 409);
    await rm(blob);
    const outside = path.join(dir, 'outside');
    await writeFile(outside, await fixture('sample-clause.docx'));
    await symlink(outside, blob);
    assert.equal((await fetch(exact)).status, 409);
    const summary = await (await fetch(api.url + '/summary')).json();
    assert.ok(summary.relationships.some((edge) => edge.sourceDocumentId === fresh.documentId));
    assert.ok(!JSON.stringify(summary).includes(dir));
  } finally {
    await api.stop();
  }
});

async function startApi(dataDir) {
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: {
      ...process.env,
      WIKI_DATA_DIR: dataDir,
      WIKI_COLLECTION_INTERVAL_MS: '0',
      PORT: '0',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const url = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => reject(Error('API exited ' + code)));
    child.stdout.on('data', (chunk) => {
      const match = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) resolve(match[0]);
    });
  });
  return {
    url: url + '/api/wiki',
    stop: async () => {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const closed = once(child, 'exit');
      child.kill();
      await closed;
    },
  };
}

test('normal Express entry point persists notes and reading state in an isolated directory', async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'wiki-api-'));
  let api;
  try {
    api = await startApi(dataDir);
    const summary = await (await fetch(api.url + '/summary')).json();
    assert.equal(summary.totalSpecs, 45);
    const id = summary.specs[0].id;
    const endpoint = '/docs/' + id;
    for (const [route, body] of [
      ['/notes', { content: 'Check clause 1' }],
      ['/reading-state', { completed: true }],
    ]) {
      const response = await fetch(api.url + endpoint + route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 200);
    }
    await api.stop();
    api = await startApi(dataDir);
    const spec = await (await fetch(api.url + endpoint)).json();
    assert.equal(spec.userNotes[0].origin, 'user');
    assert.equal(spec.completed, true);
    assert.deepEqual(await (await fetch(api.url + endpoint + '/versions')).json(), { versions: [] });
    assert.equal((await fetch(api.url + endpoint + '/versions/missing')).status, 404);
  } finally {
    if (api) await api.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});

for (const problem of ['rotated URL', 'missing checkpoint bytes', 'corrupt checkpoint bytes']) {
  test('recovers from ' + problem, async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), 'wiki-repair-'));
    const store = openStandardsStore({
      dbPath: path.join(dir, 'standards.sqlite'),
      rawDir: path.join(dir, 'raw'),
    });
    t.after(async () => {
      store.close();
      await rm(dir, { recursive: true, force: true });
    });
    const bytes = await fixture('sample-clause.docx');
    let url = 'https://www.3gpp.org/ftp/old.docx';
    const edition = {
      ...fresh,
      editionKey: '1',
      version: '1',
      releaseKey: '20',
      format: 'docx',
      language: 'en',
      officialStatus: 'draft',
    };
    const adapters = {
      '3GPP': { discover: async () => [fresh], listEditions: async () => [{ ...edition, downloadUrl: url }] },
    };
    const requested = [];
    const config = {
      dataDir: dir,
      retryMs: 1,
      discovery: { includeLegacy: false },
      fetchPage: async (href) => {
        requested.push(String(href));
        return new Response(bytes);
      },
    };
    const run = (model) => runCollection({ store, adapters, model, config });
    assert.equal((await run(null)).published, 0);
    const previous = store.getAcquisition(store.listJobs()[0].result.acquisitionId);
    if (problem === 'rotated URL') url = 'https://www.3gpp.org/ftp/new.docx';
    else if (problem === 'missing checkpoint bytes') await rm(previous.blobPath);
    else await writeFile(previous.blobPath, 'untrusted bytes');
    await new Promise((r) => setTimeout(r, 10));
    const summary = await run(model);
    assert.equal(summary.published, 1, JSON.stringify(summary.errors));
    assert.deepEqual(requested, ['https://www.3gpp.org/ftp/old.docx', url]);
    const publication = store.getPublication(fresh.documentId);
    assert.equal(publication.revision.downloadUrl, url);
    assert.deepEqual(await readFile(publication.revision.blobPath), bytes);
  });
}

test('exports Unicode legacy document IDs and preserves original user content', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wiki-unicode-'));
  const store = openStandardsStore({ dbPath: ':memory:', rawDir: path.join(dir, 'raw') });
  t.after(async () => {
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  const id = 'custom-학습자료';
  const base = { rawOutline: [] };
  store.importLegacy({ specs: [{ ...base, id, rawFileContent: '아카이브 원문' }] });
  projectWiki(store, dir);
  assert.equal(store.getProjectionState().dirty, false);
  assert.match(await readFile(path.join(dir, 'docs', id + '.md'), 'utf8'), /custom-학습자료/);
  assert.match(await readFile(path.join(dir, 'docs', id + '.md'), 'utf8'), /아카이브 원문/);
  assert.equal(getWikiDocument({ store, documentId: id }).rawFileContent, '아카이브 원문');
});

test('resumes offline when the downloaded filename differs from the edition metadata', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wiki-checkpoint-name-'));
  const store = openStandardsStore({ dbPath: ':memory:', rawDir: path.join(dir, 'raw') });
  t.after(async () => {
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  const bytes = await fixture('sample-clause.docx');
  const edition = {
    ...fresh,
    editionKey: '1',
    version: '1',
    releaseKey: '20',
    officialStatus: 'draft',
    downloadUrl: 'https://www.3gpp.org/ftp/download',
    format: 'docx',
    language: 'en',
    filename: 'metadata.docx',
  };
  const adapters = { '3GPP': { discover: async () => [fresh], listEditions: async () => [edition] } };
  let downloads = 0;
  const config = {
    dataDir: dir,
    retryMs: 1,
    discovery: { includeLegacy: false },
    fetchPage: async () => {
      downloads++;
      return downloads === 1
        ? new Response(bytes, { headers: { 'Content-Disposition': 'attachment; filename="actual.docx"' } })
        : new Response(null, { status: 503 });
    },
  };
  const failed = await runCollection({
    store,
    adapters,
    config,
    model: {
      extract() {
        throw Error('provider offline');
      },
    },
  });
  assert.ok(failed.errors.some((e) => e.code === 'analysis-request'));
  await new Promise((resolve) => setTimeout(resolve, 10));
  const resumed = await runCollection({ store, adapters, config, model });
  assert.equal(resumed.published, 1, JSON.stringify(resumed.errors));
  assert.equal(downloads, 1);
  assert.equal(store.getPublication(fresh.documentId).revision.filename, 'actual.docx');
});

test('retries an unconditional download while the previous validator has no verified local original', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wiki-checkpoint-validator-'));
  const store = openStandardsStore({ dbPath: ':memory:', rawDir: path.join(dir, 'raw') });
  t.after(async () => {
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  const bytes = await fixture('sample-clause.docx');
  const archive = new AdmZip(bytes);
  archive.updateFile(
    'word/document.xml',
    Buffer.from(archive.readAsText('word/document.xml').replace('handover', 'mobility')),
  );
  const replacement = archive.toBuffer();
  const edition = {
    ...fresh,
    editionKey: '1',
    version: '1',
    releaseKey: '20',
    officialStatus: 'draft',
    downloadUrl: 'https://www.3gpp.org/ftp/original.docx',
    format: 'docx',
    language: 'en',
  };
  const adapters = { '3GPP': { discover: async () => [fresh], listEditions: async () => [edition] } };
  const conditions = [];
  const config = {
    dataDir: dir,
    retryMs: 1,
    discovery: { includeLegacy: false },
    fetchPage: async (_url, init) => {
      const condition = new Headers(init.headers).get('if-none-match');
      conditions.push(condition);
      switch (conditions.length) {
        case 1:
          return new Response(bytes, { headers: { etag: '"A"' } });
        case 2:
          return new Response(replacement, { headers: { etag: '"B"' } });
        case 3:
          return new Response(null, { status: 503 });
        default:
          return condition
            ? new Response(null, { status: 304 })
            : new Response(replacement, { headers: { etag: '"B"' } });
      }
    },
  };
  const run = async (provider) => {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return runCollection({ store, adapters, config, model: provider });
  };
  assert.equal((await run(model)).published, 1);
  const a = store.getPublication(fresh.documentId).revision;
  store.enqueueEdition(edition, { recheck: true });
  assert.ok((await run(null)).errors.some((e) => e.code === 'analysis-config'));
  const b = store.getAcquisition(store.listJobs().at(-1).result.acquisitionId);
  await rm(a.blobPath);
  await rm(b.blobPath);
  assert.ok((await run(model)).errors.some((e) => e.code === 'SOURCE_HTTP'));
  const restored = await run(model);
  assert.equal(restored.published, 1, JSON.stringify(restored));
  assert.deepEqual(conditions, [null, '"A"', null, null]);
  assert.deepEqual(store.readOriginal(store.getPublication(fresh.documentId).revision), replacement);
});

test('links the index and relationships to the exported long Unicode document filename', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wiki-long-unicode-'));
  const store = openStandardsStore({ dbPath: ':memory:', rawDir: path.join(dir, 'raw') });
  t.after(async () => {
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  const id = 'custom-' + '학습자료'.repeat(24);
  store.importLegacy({
    specs: [
      { id, category: 'six-g', code: 'Long test', shortTitle: '긴 제목' },
      { id: 'custom-reference', category: 'six-g', code: 'Reference', related: [id] },
    ],
  });
  projectWiki(store, dir);
  const index = await readFile(path.join(dir, 'index.md'), 'utf8');
  const ref = await readFile(path.join(dir, 'docs', 'custom-reference.md'), 'utf8');
  const indexTarget = index.match(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\] \*\*Long test/)[1];
  const relatedTarget = ref.match(/Cross-WG Related: \[\[([^\]|]+)(?:\|[^\]]+)?\]\]/)[1];
  assert.equal(relatedTarget, indexTarget);
  assert.ok((await readdir(path.join(dir, 'docs'))).includes(indexTarget + '.md'));
});
