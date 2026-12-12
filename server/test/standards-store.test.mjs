import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { ALL_SPECS } from '../../shared/specs-catalog.mjs';
import { documentIdFor } from '../standards/identity.mjs';
import { openStandardsStore } from '../standards/store.mjs';

const start = Date.parse('2026-12-06T00:00:00Z');
const candidate = {
  documentId: 'tr-38-843',
  authority: '3GPP',
  code: 'TR 38.843',
  sourceUrl: 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.843/',
  track: '6g',
  reason: 'Listed under an official work item',
  status: 'admitted',
};

function edition(version, metadata = {}) {
  return {
    ...candidate,
    editionKey: version,
    releaseKey: 'Rel-' + version.split('.')[0],
    version,
    officialStatus: 'active',
    downloadUrl: candidate.sourceUrl + version + '.zip',
    format: 'zip',
    language: 'en',
    ...metadata,
  };
}

function datedItuEdition(editionKey, editionDate) {
  const sourceUrl = 'https://www.itu.int/rec/R-REC-M.2160/en';
  return edition('1', {
    documentId: 'itu-r-m2160',
    authority: 'ITU-R',
    code: 'ITU-R M.2160',
    sourceUrl,
    editionKey,
    releaseKey: 'ITU-R',
    editionDate,
    officialStatus: 'in force',
    downloadUrl: 'https://www.itu.int/dms_pubrec/itu-r/rec/m/' + editionKey + '.pdf',
    format: 'pdf',
  });
}

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'standards-store-'));
  let now = start;
  const stores = new Set();
  t.after(() => {
    for (const store of stores) store.close();
    rmSync(root, { recursive: true, force: true });
  });
  return {
    open() {
      const store = openStandardsStore({
        dbPath: join(root, 'standards.sqlite'),
        rawDir: join(root, 'raw'),
        clock: () => now,
      });
      stores.add(store);
      return store;
    },
    advance(ms) { now += ms; },
    now() { return now; },
  };
}

function storeSource(store, edition, contents) {
  return store.storeRevision(edition, {
    bytes: Buffer.from(contents),
    filename: 'standard.zip',
    finalUrl: edition.downloadUrl,
  });
}

function publish(store, job, revision, previous = store.findBaseline(revision)) {
  return store.publish({
    jobId: job.jobId,
    leaseToken: job.leaseToken,
    publication: {
      revision,
      sections: [{ id: 's1', number: '1', title: 'Scope' }],
      analysis: { concepts: [] },
      baselineRevisionId: previous?.revision.revisionId ?? null,
      diff: { added: ['s1'], removed: [], modified: [] },
    },
  });
}

function addPublication(store, metadata, contents, recheck = false) {
  assert.ok(store.enqueueEdition(metadata, { recheck }));
  const job = store.claimJob({ leaseMs: 1000 });
  const revision = storeSource(store, metadata, contents);
  return publish(store, job, revision);
}

test('recovers an expired lease without accepting a stale worker', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const peer = sandbox.open();
  const metadata = edition('18.0.0');
  const queued = store.enqueueEdition(metadata);
  assert.equal(peer.enqueueEdition(metadata).jobId, queued.jobId);
  const first = store.claimJob({ now: sandbox.now(), leaseMs: 100 });
  assert.equal(first.jobId, queued.jobId);
  assert.equal(peer.claimJob({ now: sandbox.now(), leaseMs: 100 }), null);

  const revision = storeSource(store, metadata, 'official bytes');
  sandbox.advance(100);
  assert.throws(() => publish(store, first, revision), { code: 'STALE_LEASE' });
  const second = peer.claimJob({ now: sandbox.now(), leaseMs: 100 });
  assert.equal(second.jobId, first.jobId);
  assert.equal(second.attempts, 2);
  assert.notEqual(second.leaseToken, first.leaseToken);
  assert.throws(() => publish(store, first, revision), { code: 'STALE_LEASE' });
  assert.throws(() => store.completeJob(first.jobId, first.leaseToken, {}), { code: 'STALE_LEASE' });
  assert.throws(() => store.retryJob(first.jobId, first.leaseToken, {}), { code: 'STALE_LEASE' });
  assert.equal(store.getPublication(candidate.documentId), null);

  assert.equal(publish(peer, second, revision).inserted, true);
  assert.equal(store.getPublication(candidate.documentId).revision.revisionId, revision.revisionId);
});

test('keeps same-version replacement and distinct release baselines', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  store.importLegacy({ specs: [{
    id: candidate.documentId,
    completed: true,
    userNotes: [{ timestamp: '2026-12-01T00:00:00Z', content: 'Keep for review' }],
  }] });

  const version17 = edition('17.1.0');
  const { publication: initial } = addPublication(store, version17, 'abc');
  assert.equal(initial.baselineRevisionId, null);
  assert.equal(initial.diff, null);
  assert.equal(initial.revision.sha256, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(readFileSync(initial.revision.blobPath, 'utf8'), 'abc');
  assert.equal(store.enqueueEdition(version17), null);

  const { publication: unrelated } = addPublication(store, edition('19.0.0'), 'release 19');
  assert.equal(unrelated.baselineRevisionId, initial.revision.revisionId);
  const { publication: priorRelease } = addPublication(store, edition('18.0.0'), 'release 18');
  assert.equal(priorRelease.baselineRevisionId, initial.revision.revisionId);

  const version17Next = edition('17.10.0');
  const { publication: sameRelease } = addPublication(store, version17Next, '17.10 first');
  assert.equal(sameRelease.baselineRevisionId, initial.revision.revisionId);
  assert.equal(addPublication(store, version17Next, '17.10 first', true).inserted, false);
  const { publication: replacement, inserted } = addPublication(store, version17Next, '17.10 replacement', true);
  assert.equal(inserted, true);
  assert.equal(replacement.baselineRevisionId, sameRelease.revision.revisionId);
  assert.notEqual(replacement.revision.revisionId, sameRelease.revision.revisionId);

  store.close();
  const reopened = sandbox.open();
  assert.equal(reopened.listPublications(candidate.documentId).length, 5);
  assert.equal(reopened.getPublication(candidate.documentId).revision.revisionId, unrelated.revision.revisionId);
  assert.deepEqual(reopened.getPublication(candidate.documentId, sameRelease.revision.revisionId), sameRelease);
  assert.equal(readFileSync(sameRelease.revision.blobPath, 'utf8'), '17.10 first');
  assert.equal(readFileSync(replacement.revision.blobPath, 'utf8'), '17.10 replacement');
  assert.equal(reopened.getReadingState(candidate.documentId).completed, true);
  assert.equal(reopened.getReadingState(candidate.documentId).userNotes[0].content, 'Keep for review');
});

test('selects a current official edition using status, language, and numeric version', (t) => {
  const store = workspace(t).open();
  const live = edition('18.10.0');
  const { publication } = addPublication(store, live, 'current');
  addPublication(store, edition('18.9.0'), 'prior 18');
  addPublication(store, edition('19.1.0', { officialStatus: 'draft' }), 'draft 19');
  addPublication(store, edition('18.10.0', { editionKey: '18.10.0-fr', language: 'fr' }), 'translated');
  assert.equal(store.listPublications().length, 1);
  assert.equal(store.getPublication(candidate.documentId).revision.revisionId, publication.revision.revisionId);
});

test('keeps imported documents, note provenance, and progress across reruns', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const customId = 'custom-field-notes';
  const timestamp = '2026-11-01T00:00:00Z';
  const state = {
    snapshotDate: '2026-11-01',
    specs: [{
      id: customId,
      code: 'Field notes',
      status: 'Ingested',
      rawFileContent: 'Old appendix',
      completed: true,
      userNotes: [
        { timestamp, content: '[에이전트 드랍 파싱: appendix.md] Generated excerpt' },
        { timestamp, content: 'Review with a colleague' },
      ],
    }],
    logs: [
      { id: 'old-ingest', specId: customId, timestamp, action: 'ingest' },
      { id: 'old-note', specId: customId, timestamp, action: 'note' },
    ],
    processedDropFiles: ['appendix.md'],
  };

  assert.equal(store.importLegacy(state), true);
  assert.equal(store.getLegacyState().specs.length, ALL_SPECS.length + 1);
  assert.deepEqual(store.getLegacyState().processedDropFiles, ['appendix.md']);
  const original = store.getLegacyState().specs.find(({ id }) => id === customId);
  assert.equal(original.origin, 'legacy-document');
  assert.equal(original.rawFileContent, 'Old appendix');
  assert.equal(original.relationshipOrigin, 'legacy-editorial');
  assert.deepEqual(original.userNotes.map(({ origin }) => origin), ['legacy-generated', 'legacy-user']);
  assert.deepEqual(store.getLegacyState().logs.map(({ origin }) => origin), ['legacy-generated', 'legacy-user']);

  assert.equal(store.addNote(customId, 'Follow up').note.origin, 'user');
  assert.deepEqual(store.setReadingState(customId, false), { id: customId, completed: false });
  assert.equal(store.importLegacy(state), false);
  const reopened = sandbox.open();
  const migrated = reopened.getLegacyState().specs.find(({ id }) => id === customId);
  assert.equal(migrated.completed, false);
  assert.deepEqual(migrated.userNotes.map(({ content }) => content), [
    'Follow up',
    '[에이전트 드랍 파싱: appendix.md] Generated excerpt',
    'Review with a colleague',
  ]);
  assert.equal(reopened.addNote('not-published', 'Unknown'), null);
});

test('retains failures and respects the next retry time after reopen', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const metadata = edition('18.0.0');
  store.upsertCandidate({ ...candidate, status: 'candidate', reason: 'Cited in a published section' });
  assert.equal(store.listCandidates()[0].status, 'candidate');
  assert.equal(store.claimJob({ leaseMs: 200 }), null);
  store.enqueueEdition(metadata);
  const first = store.claimJob({ leaseMs: 500 });
  store.retryJob(first.jobId, first.leaseToken, {
    code: 'unreadable-source',
    message: 'No text',
    retryAt: sandbox.now() + 1000,
  });
  store.close();

  const peer = sandbox.open();
  assert.equal(peer.listJobs()[0].failure.code, 'unreadable-source');
  assert.equal(peer.claimJob({ leaseMs: 500 }), null);
  sandbox.advance(1000);
  const next = peer.claimJob({ leaseMs: 500 });
  assert.equal(next.jobId, first.jobId);
  assert.equal(next.attempts, 2);
  peer.completeJob(next.jobId, next.leaseToken, { skipped: 'unmodified', etag: 'latest' });
  assert.equal(peer.listJobs()[0].status, 'completed');
  assert.equal(peer.getEdition(candidate.documentId, metadata.editionKey).lastResult.etag, 'latest');
  assert.equal(peer.getPublication(candidate.documentId), null);
});

test('requires a fresh comparison baseline before committing a competing edition', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const peer = sandbox.open();
  const earlier = edition('18.0.0');
  const later = edition('18.1.0');
  store.enqueueEdition(earlier);
  store.enqueueEdition(later);
  const first = store.claimJob({ leaseMs: 1000 });
  const second = peer.claimJob({ leaseMs: 1000 });
  const laterRevision = storeSource(peer, later, 'updated');
  assert.equal(peer.findBaseline(laterRevision), null);
  const earlierRevision = storeSource(store, earlier, 'new');
  publish(store, first, earlierRevision);
  assert.throws(() => publish(peer, second, laterRevision, null), { code: 'STALE_BASELINE' });
  assert.equal(peer.getPublication(candidate.documentId, laterRevision.revisionId), null);
  assert.equal(peer.listJobs().find(({ jobId }) => jobId === second.jobId).status, 'running');
  assert.equal(publish(peer, second, laterRevision).publication.baselineRevisionId, earlierRevision.revisionId);
});

test('deduplicates identical original bytes acquired by different workers and editions', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const peer = sandbox.open();
  const first = storeSource(store, edition('18.0.0'), 'same original');
  const peerFirst = storeSource(peer, edition('18.0.0'), 'same original');
  const second = storeSource(peer, edition('19.0.0'), 'same original');
  assert.equal(first.revisionId, peerFirst.revisionId);
  assert.notEqual(first.revisionId, second.revisionId);
  assert.equal(first.blobPath, second.blobPath);
  assert.equal(readFileSync(second.blobPath, 'utf8'), 'same original');
});

test('records completed projections without clearing a newer publication', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  store.importLegacy({ specs: [] });
  const generation = store.getProjectionState().generation;
  addPublication(store, edition('18.0.0'), 'first');
  store.markProjected(generation);
  store.close();

  const reopened = sandbox.open();
  assert.equal(reopened.getProjectionState().projectedGeneration, generation);
  assert.equal(reopened.getProjectionState().dirty, true);
  reopened.markProjected(reopened.getProjectionState().generation);
  assert.equal(reopened.getProjectionState().dirty, false);
});

test('normalizes official document identity independently of the edition', () => {
  assert.equal(documentIdFor('3GPP', '3GPP TR 23.700-82'), 'tr-23-700-82');
  assert.equal(documentIdFor('ITU-R', 'ITU-R M.2160-0'), 'itu-r-m2160');
  assert.equal(documentIdFor('ITU-R', 'M.2160-2'), 'itu-r-m2160');
  assert.equal(documentIdFor('ITU-T', 'Y.3172'), 'itu-t-y3172');
  assert.equal(documentIdFor('3GPP', 'invalid'), null);
});

test('reuses a previously published original when the official bytes revert', (t) => {
  const store = workspace(t).open();
  const metadata = edition('18.1.0');
  const { publication: first } = addPublication(store, metadata, 'initial');
  addPublication(store, metadata, 'replacement', true);
  const restored = addPublication(store, metadata, 'initial', true);
  assert.equal(restored.inserted, false);
  assert.equal(store.listPublications(candidate.documentId).length, 2);
  assert.equal(store.getPublication(candidate.documentId).revision.revisionId, first.revision.revisionId);

  const { publication: latest } = addPublication(store, metadata, 'another replacement', true);
  assert.equal(latest.baselineRevisionId, first.revision.revisionId);
});

test('rejects a publication whose official edition metadata differs from the lease', (t) => {
  const store = workspace(t).open();
  const metadata = edition('18.1.0');
  const existing = addPublication(store, edition('18.0.0'), 'existing official publication');
  store.enqueueEdition(metadata);
  const job = store.claimJob({ leaseMs: 1000 });
  const revision = storeSource(store, metadata, 'new official bytes');

  assert.throws(() => publish(store, job, { ...revision, version: '99.0.0' }), {
    message: /does not match the claimed edition/,
  });
  assert.throws(() => store.publish({
    jobId: job.jobId,
    leaseToken: job.leaseToken,
    publication: { revision, sections: [], analysis: {} },
  }), { message: /requires parsed sections and analysis/ });
  assert.equal(store.getPublication(candidate.documentId).revision.revisionId, existing.publication.revision.revisionId);
  assert.equal(store.getPublication(candidate.documentId, revision.revisionId), null);
  assert.equal(store.listJobs().find(({ jobId }) => jobId === job.jobId).status, 'running');
});

test('defaults to the most recent in-force ITU edition by official date', (t) => {
  const store = workspace(t).open();
  const ituEdition = (version, editionDate, officialStatus) => edition(version, {
    authority: 'ITU-R',
    code: 'ITU-R M.2160',
    documentId: 'itu-r-m2160',
    sourceUrl: 'https://www.itu.int/rec/R-REC-M.2160/en',
    editionDate,
    editionKey: editionDate,
    releaseKey: 'ITU-R',
    officialStatus,
    downloadUrl: 'https://www.itu.int/dms_pubrec/itu-r/rec/m/' + editionDate + '.pdf',
    format: 'pdf',
  });
  addPublication(store, ituEdition('9', '2024-02-20', 'In Force'), 'earlier valid edition');
  const { publication } = addPublication(store, ituEdition('2', '2025-11', 'In Force'), 'more recent valid edition');
  addPublication(store, ituEdition('10', '2026-01', 'Superseded'), 'withdrawn edition');
  assert.equal(store.getPublication('itu-r-m2160').revision.revisionId, publication.revision.revisionId);
});

test('requires an explicit comparison baseline for each new publication', (t) => {
  const store = workspace(t).open();
  for (const version of ['18.0.0', '18.1.0']) {
    const metadata = edition(version);
    const previous = store.getPublication(candidate.documentId);
    store.enqueueEdition(metadata);
    const job = store.claimJob({ leaseMs: 1000 });
    const revision = storeSource(store, metadata, version);
    const publication = { revision, sections: [{ id: 's1' }], analysis: {}, diff: null };
    const claim = { jobId: job.jobId, leaseToken: job.leaseToken };
    const projection = store.getProjectionState();

    assert.throws(() => store.publish({ ...claim, publication }), { code: 'STALE_BASELINE' });
    assert.equal(store.getPublication(candidate.documentId, revision.revisionId), null);
    assert.equal(store.listJobs().find(({ jobId }) => jobId === job.jobId).status, 'running');
    assert.deepEqual(store.getProjectionState(), projection);

    publication.baselineRevisionId = previous?.revision.revisionId ?? null;
    assert.equal(store.publish({ ...claim, publication }).inserted, true);
  }
});

test('reuses an immutable publication without requiring its historical comparison baseline', (t) => {
  const store = workspace(t).open();
  const metadata = edition('18.0.0');
  const { publication } = addPublication(store, metadata, 'original');
  store.enqueueEdition(metadata, { recheck: true });
  const job = store.claimJob({ leaseMs: 1000 });
  const reused = store.publish({
    jobId: job.jobId,
    leaseToken: job.leaseToken,
    publication: { revision: storeSource(store, metadata, 'original') },
  });
  assert.deepEqual(reused, { publication, inserted: false });
});

test('uses refreshed official status on published editions without scheduling a download', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const { publication: earlier } = addPublication(store, edition('18.0.0'), 'still active');
  const metadata = edition('19.0.0');
  const { publication: newer } = addPublication(store, metadata, 'now superseded');
  const projection = store.getProjectionState();
  store.markProjected(projection.generation);
  const withdrawn = { ...metadata, officialStatus: 'withdrawn' };
  assert.equal(store.enqueueEdition(withdrawn), null);
  assert.equal(store.claimJob({ leaseMs: 1000 }), null);
  assert.equal(store.getPublication(candidate.documentId).revision.revisionId, earlier.revision.revisionId);
  assert.equal(store.listPublications()[0].revision.revisionId, earlier.revision.revisionId);

  const exact = store.getPublication(candidate.documentId, newer.revision.revisionId);
  assert.equal(exact.revision.officialStatus, 'active');
  assert.equal(exact.currentOfficialStatus, 'withdrawn');
  assert.equal(store.getProjectionState().generation, projection.generation + 1);
  assert.equal(store.getProjectionState().dirty, true);

  store.close();
  const reopened = sandbox.open();
  reopened.refreshEdition({ ...withdrawn });
  assert.equal(reopened.getProjectionState().generation, projection.generation + 1);
  reopened.refreshEdition(metadata);
  assert.equal(reopened.listPublications()[0].revision.revisionId, newer.revision.revisionId);
  assert.equal(reopened.getProjectionState().generation, projection.generation + 2);
  assert.equal(reopened.claimJob({ leaseMs: 1000 }), null);
});

test('keeps the latest authoritative status when identical bytes finish an older claim', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const peer = sandbox.open();
  const metadata = edition('19.0.0');
  const { publication } = addPublication(store, metadata, 'unchanged');
  store.enqueueEdition(metadata, { recheck: true });
  const job = store.claimJob({ leaseMs: 1000 });
  assert.equal(peer.enqueueEdition({ ...metadata, officialStatus: 'superseded' }).jobId, job.jobId);
  const result = publish(store, job, storeSource(store, job.edition, 'unchanged'));
  assert.equal(result.inserted, false);
  assert.equal(result.publication.currentOfficialStatus, 'superseded');
  assert.deepEqual(result.publication.revision, publication.revision);
  assert.equal(peer.getEdition(candidate.documentId, metadata.editionKey).officialStatus, 'superseded');
});

test('refreshes default ordering using the current official edition date', (t) => {
  const store = workspace(t).open();
  const older = datedItuEdition('original', '2025-01');
  const { publication } = addPublication(store, older, 'original text');
  addPublication(store, datedItuEdition('amendment', '2025-02'), 'amendment text');
  const generation = store.getProjectionState().generation;

  assert.equal(store.enqueueEdition({ ...older, editionDate: '2025-03' }), null);
  assert.equal(store.getPublication('itu-r-m2160').revision.revisionId, publication.revision.revisionId);
  assert.equal(store.getPublication('itu-r-m2160').revision.editionDate, '2025-01');
  assert.equal(store.getProjectionState().generation, generation + 1);
});

test('verifies the hash before reusing an existing same-size original', (t) => {
  const store = workspace(t).open();
  const metadata = edition('18.0.0');
  const revision = storeSource(store, metadata, 'untouched');
  writeFileSync(revision.blobPath, 'corrupted');
  assert.throws(() => storeSource(store, metadata, 'untouched'), { code: 'CORRUPT_ORIGINAL' });
  assert.equal(readFileSync(revision.blobPath, 'utf8'), 'corrupted');
});

test('rejects a corrupted stored original before committing the publication', (t) => {
  const store = workspace(t).open();
  const metadata = edition('18.0.0');
  store.enqueueEdition(metadata);
  const job = store.claimJob({ leaseMs: 1000 });
  const revision = storeSource(store, metadata, 'untouched');
  writeFileSync(revision.blobPath, 'corrupted');
  const projection = store.getProjectionState();

  assert.throws(() => publish(store, job, revision), { code: 'CORRUPT_ORIGINAL' });
  assert.equal(store.getPublication(candidate.documentId), null);
  assert.equal(store.listJobs()[0].status, 'running');
  assert.deepEqual(store.getProjectionState(), projection);
});

test('rejects corrupted original bytes when reusing an immutable publication', (t) => {
  const store = workspace(t).open();
  const metadata = edition('18.0.0');
  const { publication } = addPublication(store, metadata, 'untouched');
  store.enqueueEdition(metadata, { recheck: true });
  const job = store.claimJob({ leaseMs: 1000 });
  const revision = storeSource(store, metadata, 'untouched');
  writeFileSync(revision.blobPath, 'corrupted');

  assert.throws(() => store.publish({
    jobId: job.jobId,
    leaseToken: job.leaseToken,
    publication: { revision },
  }), { code: 'CORRUPT_ORIGINAL' });
  assert.equal(store.listJobs().find(({ jobId }) => jobId === job.jobId).status, 'running');
  assert.equal(store.getPublication(candidate.documentId).revision.revisionId, publication.revision.revisionId);
});

test('prefers an exact matching legacy note log over a generated text prefix', (t) => {
  const store = workspace(t).open();
  const timestamp = '2026-11-01T00:00:00Z';
  const authored = '[신규 문서 생성] 사용자가 정리한 메모';
  const generated = '[에이전트 드랍 파싱: notes.md] 자동 추출한 메모';
  store.importLegacy({
    specs: [{
      id: candidate.documentId,
      userNotes: [{ timestamp, content: authored }, { timestamp, content: generated }],
    }],
    logs: [
      { specId: candidate.documentId, timestamp, action: 'note', detail: authored },
      { specId: candidate.documentId, timestamp, action: 'ingest', detail: 'Ingested notes' },
    ],
  });
  assert.deepEqual(store.getReadingState(candidate.documentId).userNotes.map(({ origin }) => origin), [
    'legacy-user', 'legacy-generated',
  ]);
});

test('rechecks the baseline when a prior edition date has been corrected', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const peer = sandbox.open();
  const earlier = datedItuEdition('original', '2025-01');
  const { publication: original } = addPublication(store, earlier, 'original text');
  const { publication: february } = addPublication(store, datedItuEdition('amendment', '2025-02'), 'amendment text');
  const target = datedItuEdition('next', '2025-04');
  store.enqueueEdition(target);
  const job = store.claimJob({ leaseMs: 1000 });
  const revision = storeSource(store, job.edition, 'new April text');
  const baselineBeforeCorrection = store.findBaseline(revision);
  assert.equal(baselineBeforeCorrection.revision.revisionId, february.revision.revisionId);

  peer.refreshEdition({ ...earlier, editionDate: '2025-03' });
  const correctedBaseline = store.findBaseline(revision);
  assert.equal(correctedBaseline.revision.revisionId, original.revision.revisionId);
  assert.equal(correctedBaseline.revision.editionDate, '2025-01');
  assert.throws(() => publish(store, job, revision, baselineBeforeCorrection), { code: 'STALE_BASELINE' });
  assert.equal(store.getPublication(target.documentId, revision.revisionId), null);

  const { publication: committed } = publish(store, job, revision, correctedBaseline);
  assert.equal(committed.baselineRevisionId, original.revision.revisionId);
});

test('rechecks the baseline when the target edition date changes after acquisition', (t) => {
  const sandbox = workspace(t);
  const store = sandbox.open();
  const peer = sandbox.open();
  const { publication: february } = addPublication(store, datedItuEdition('one', '2025-02'), 'February text');
  const { publication: march } = addPublication(store, datedItuEdition('two', '2025-03'), 'March text');
  const target = datedItuEdition('three', '2025-04');
  store.enqueueEdition(target);
  const job = store.claimJob({ leaseMs: 1000 });
  const revision = storeSource(store, job.edition, 'third retrieved text');
  assert.equal(store.findBaseline(revision).revision.revisionId, march.revision.revisionId);

  peer.refreshEdition({ ...target, editionDate: '2025-02-15' });
  const correctedBaseline = store.findBaseline(revision);
  assert.equal(correctedBaseline.revision.revisionId, february.revision.revisionId);
  assert.throws(() => publish(store, job, revision, march), { code: 'STALE_BASELINE' });
  assert.equal(store.getPublication(target.documentId, revision.revisionId), null);

  const { publication: committed } = publish(store, job, revision, correctedBaseline);
  assert.equal(committed.baselineRevisionId, february.revision.revisionId);
  assert.equal(committed.revision.editionDate, '2025-04');
});
