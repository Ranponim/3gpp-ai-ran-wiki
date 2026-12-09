import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { ALL_SPECS } from '../../shared/specs-catalog.mjs';
import { compareDefaultEditions } from '../standards/identity.mjs';
import { openStandardsStore } from '../standards/store.mjs';
import { collectionConfig } from '../standards/run.mjs';
import { selectRanSections } from '../standards/ran-scope.mjs';
import {
  classifyCandidate, collectEditions, downloadEdition, resolveCitation,
} from '../standards/discovery.mjs';
import { threeGppAdapter, SIX_G_WORK_ITEM } from '../standards/sources/3gpp.mjs';
import { ituAdapter, IMT_2030_LIST } from '../standards/sources/itu.mjs';

const archive = 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.300/';
const overviewLookup = 'https://www.3gpp.org/dynareport/38300.htm';
const overviewDetails = 'https://portal.3gpp.org/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=3191';
const requirementsLookup = 'https://www.3gpp.org/dynareport/22870.htm';
const requirementsDetails = 'https://portal.3gpp.org/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=4374';
const requirementsWorkItem = 'https://portal.3gpp.org/Specifications.aspx?WiUid=1050110&q=1';
const nrWorkItem = 'https://portal.3gpp.org/Specifications.aspx?WiUid=750167&q=1';
const ngWorkItem = 'https://portal.3gpp.org/Specifications.aspx?WiUid=750067&q=1';
const report = 'https://www.itu.int/pub/R-REP-M.2576';
const reportEdition = 'https://www.itu.int/pub/publications.aspx?lang=en&parent=R-REP-M.2576-2026';
const pdfUrl = 'https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-M.2576-2026-PDF-E.pdf';
const legacyRecommendation = 'https://www.itu.int/rec/R-REC-M.2150/en';
const phaseOne = ['6g'];
const fixturePaths = new Map([
  [SIX_G_WORK_ITEM, '3gpp-6g-work-item.html'],
  [requirementsWorkItem, '3gpp-6g-requirements-work-item.html'],
  [nrWorkItem, '3gpp-nr-work-item.html'],
  [ngWorkItem, '3gpp-ng-work-item.html'],
  [overviewDetails, '3gpp-38300-details.html'],
  [requirementsDetails, '3gpp-22870-details.html'],
  [archive, '3gpp-38300-archive.html'],
  [IMT_2030_LIST, 'itu-imt2030.html'],
  [report, 'itu-m2576.html'],
  [reportEdition, 'itu-m2576-2026.html'],
  [legacyRecommendation, 'itu-m2150.html'],
]);
const nrOverview = { documentId: 'ts-38-300', authority: '3GPP', code: 'TS 38.300', sourceUrl: archive, track: 'legacy', reason: 'Existing catalog', status: 'admitted' };
const pdf = { authority: 'ITU-R', downloadUrl: pdfUrl, format: 'pdf' };
const pdfBytes = Buffer.from('%PDF-1.7\nFixture');
const instantBudget = { includeLegacy: false, hostIntervalMs: 0 };
const noWait = { hostIntervalMs: 0 };

async function fixtureFetch(url) {
  const redirect = url === overviewLookup ? overviewDetails : url === requirementsLookup ? requirementsDetails : null;
  if (redirect) return new Response(null, { status: 301, headers: { Location: redirect } });
  const path = fixturePaths.get(String(url));
  if (!path) return new Response(null, { status: 404 });
  const html = await readFile(new URL(`./fixtures/standards/${path}`, import.meta.url));
  return new Response(html, { headers: { 'Content-Type': 'text/html' } });
}

async function openTestStore(t, clock = Date.now) {
  const dir = await mkdtemp(join(tmpdir(), 'standards-discovery-'));
  const store = openStandardsStore({ dbPath: join(dir, 'standards.sqlite'), rawDir: join(dir, 'raw'), clock });
  t.after(async () => {
    store.close();
    await rm(dir, { recursive: true, force: true });
  });
  return store;
}

test('3GPP archive versions sort numerically within every release and keep the official ZIP URL', async () => {
  const editions = await threeGppAdapter.listEditions(nrOverview, { fetchPage: fixtureFetch, ...noWait });
  assert.deepEqual(editions.map(({ releaseKey, version }) => [releaseKey, version]), [
    ['19', '19.4.0'], ['19', '19.3.0'], ['18', '18.11.0'], ['18', '18.9.0'],
  ]);
  assert.equal(editions[2].downloadUrl, archive + '38300-ib0.zip');
  assert.equal(editions[2].officialStatus, 'active');
});

test('explicit RAN configuration admits official protocol titles from NR and NG work items', async (t) => {
  const store = await openTestStore(t);
  const expected = {
    'ts-38-201': ['PHY'], 'ts-38-321': ['MAC'], 'ts-38-322': ['RLC'],
    'ts-38-323': ['PDCP'], 'ts-37-324': ['SDAP'], 'ts-38-331': ['RRC'],
    'ts-38-413': ['NG-C'], 'ts-38-414': ['NG-U'], 'ts-38-415': ['NG-U'],
  };
  const options = { store, fetchPage: fixtureFetch, budget: { ...instantBudget, maxCandidates: 0 } };
  assert.deepEqual(collectionConfig({}).enabledTracks, ['6g']);
  assert.equal(collectionConfig({ WIKI_LLM_TIMEOUT_MS: '90000' }).analysis.timeoutMs, 90_000);
  await collectEditions({ ...options, enabledTracks: collectionConfig({}).enabledTracks });
  assert.equal(store.getCandidate('ts-38-321'), null);
  const { enabledTracks } = collectionConfig({ WIKI_ENABLE_RAN: '1' });
  await collectEditions({ ...options, enabledTracks });
  for (const [documentId, layers] of Object.entries(expected)) {
    const candidate = store.getCandidate(documentId);
    assert.equal(candidate?.status, 'admitted', documentId);
    assert.equal(candidate.track, 'ran', documentId);
    assert.deepEqual(candidate.ranLayers, layers, documentId);
    assert.equal(classifyCandidate(candidate, phaseOne), null, documentId);
  }
  assert.equal(store.getCandidate('ts-38-300').ranSectionOnly, true);
  for (const documentId of ['ts-24-501', 'ts-29-502', 'ts-36-321']) {
    assert.equal(store.getCandidate(documentId)?.status, 'candidate', documentId);
  }
});

test('RAN scope can verify a cited protocol but does not promote incidental protocol mentions', () => {
  const metadata = {
    authority: '3GPP', code: 'TS 38.999', documentType: 'ts',
    sourceUrl: 'https://www.3gpp.org/dynareport/38999.htm',
  };
  const tracks = ['6g', 'ran'];
  assert.deepEqual(classifyCandidate({
    ...metadata, title: 'NR; Transport protocol', scope: 'This document specifies the NG-U transport protocol.',
  }, tracks)?.ranLayers, ['NG-U']);
  assert.equal(classifyCandidate({
    ...metadata, title: 'NR; Terminal capabilities', scope: 'This document refers to the RRC protocol.',
  }, tracks), null);
  assert.equal(classifyCandidate({
    ...metadata, title: '5GC; Core network internal interfaces', scope: 'This document specifies NG-U usage.',
  }, tracks), null);
  for (const title of ['NR; RRC operations, administration and maintenance', '5GC; NGAP on internal core interfaces',
    'E-UTRA; MAC protocol specification']) {
    assert.equal(classifyCandidate({
      ...metadata, title, plannedRelease: '18', scope: 'This document specifies the MAC protocol for NR.',
    }, tracks), null, title);
  }
});

test('overview scope keeps RRC states and MAC scheduling and excludes other Layer 2 sublayers', () => {
  const sections = [
    ['5', 'Physical Layer'], ['5.1', 'Waveform, numerology and frame structure'],
    ['6', 'Layer 2'], ['6.2', 'MAC Sublayer'], ['6.2.1', 'Services and Functions'],
    ['6.11', 'Backhaul Adaptation Protocol Sublayer'], ['6.11.3', 'Routing and BH-RLC-channel mapping'],
    ['7', 'RRC'], ['7.6', 'Transport of NAS Messages'],
    ['8', 'NG Identities'], ['8.3', 'User Data Transport on the CN-RAN Interface'],
    ['9', 'Mobility and State Transitions'], ['9.2', 'Intra-NR'],
    ['9.2.1', 'Mobility in RRC_IDLE'], ['9.2.1.1', 'Cell Selection'], ['9.2.2', 'Mobility in RRC_INACTIVE'],
    ['9.2.3', 'Mobility in RRC_CONNECTED'], ['9.2.3.2', 'Handover'],
    ['10', 'Scheduling'], ['10.1', 'Basic Scheduler Operation'], ['10.1.1', 'Void'],
    ['10.1.2', 'O&M Requirements'],
  ].map(([number, title]) => ({ number, id: number, title }));
  const result = selectRanSections({ sections, references: [{ sectionId: '6.11' }, { sectionId: '10.1' }] });
  assert.deepEqual(result.sections.map(({ id }) => id), [
    '5', '5.1', '6.2', '6.2.1', '7', '7.6', '8.3', '9.2.1', '9.2.1.1', '9.2.2', '9.2.3', '9.2.3.2', '10', '10.1',
  ]);
  assert.deepEqual(result.references, [{ sectionId: '10.1' }]);
});

test('RAN catalogue admits scope-only titles and revalidates listed titles against official details within the same budget', async (t) => {
  const store = await openTestStore(t);
  const detailUrl = 'https://portal.3gpp.org/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=';
  const archiveUrl = 'https://www.3gpp.org/ftp/Specs/archive/38_series/';
  const details = (number, title, scope = '') => new Response(
    `<span id="referenceVal">${number}</span><span id="typeVal">Technical Specification (TS)</span>` +
    `<span id="titleVal">${title}</span><span id="scopeVal">${scope}</span>`);
  const fetchPage = async (url) => {
    if (url === nrWorkItem) return new Response('<table>' +
      '<tr><td>38.997</td><td>TS</td><td>NR; Radio interface design</td><td><img onclick="/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=997"></td></tr>' +
      '<tr><td>38.998</td><td>TS</td><td>NR; Radio Resource Control (RRC)</td><td><img onclick="/desktopmodules/Specifications/SpecificationDetails.aspx?specificationId=998"></td></tr>' +
      '</table>');
    if (url === ngWorkItem) return new Response('0 specifications found');
    if (url === detailUrl + '997') return details('38.997', 'NR; Radio interface design', 'The present document specifies the radio link control protocol.');
    if (url === detailUrl + '998') return details('38.998', 'NR; RRC operations, administration and maintenance');
    if (url === archiveUrl + '38.997/') return new Response('<a href="38997-i00.zip">ZIP</a>');
    if (url === archiveUrl + '38.998/') return new Response('<a href="38998-i00.zip">ZIP</a>');
    return new Response(null, { status: 404 });
  };
  const options = {
    store, fetchPage, enabledTracks: ['ran'], adapters: { '3GPP': threeGppAdapter },
    budget: { ...instantBudget, maxRequests: 1 },
  };
  for (let round = 0; round < 12; round++) {
    const result = await collectEditions({ ...options, now: 1000 + round });
    assert.ok(result.requests <= 1);
  }
  assert.equal(store.getCandidate('ts-38-997').status, 'admitted');
  assert.deepEqual(store.getCandidate('ts-38-997').ranLayers, ['RLC']);
  assert.equal(store.getCandidate('ts-38-998').status, 'candidate');
  assert.deepEqual(store.listJobs().map(({ edition }) => edition.documentId), ['ts-38-997']);
});

test('RAN and 6G discovery of the same official document retain one phase-one identity', async (t) => {
  const store = await openTestStore(t);
  const fetchPage = (url) => url === SIX_G_WORK_ITEM
    ? new Response('<table><tr><td>38.321</td><td>TS</td><td>NR; Medium Access Control (MAC) protocol specification</td></tr></table>')
    : fixtureFetch(url);
  await collectEditions({
    store, fetchPage, enabledTracks: ['6g', 'ran'], budget: { ...instantBudget, maxCandidates: 0 },
  });
  const overlap = store.listCandidates().filter(({ documentId }) => documentId === 'ts-38-321');
  assert.equal(overlap.length, 1);
  assert.equal(overlap[0].track, '6g');
  assert.deepEqual(overlap[0].ranLayers, ['MAC']);
});

test('3GPP discovers linked 6G reports outside the seed even when the archive has no posted edition', async () => {
  const options = { fetchPage: fixtureFetch, ...noWait };
  const candidates = await threeGppAdapter.discover({ track: '6g', ...options });
  assert.deepEqual(candidates.map(({ documentId }) => documentId), [
    'tr-38-760-01', 'tr-38-760-02', 'tr-38-760-03', 'tr-38-760-04', 'tr-38-960', 'tr-22-870',
  ]);
  const report = candidates.find(({ documentId }) => documentId === 'tr-38-960');
  assert.equal(ALL_SPECS.some(({ id }) => id === report.documentId), false);
  assert.equal(report.officialStatus, 'draft');
  assert.equal(report.plannedRelease, '20');
  assert.match(report.sourceUrl, /specificationId=4472$/);
  assert.equal(classifyCandidate(report, phaseOne).track, '6g');
  assert.equal(classifyCandidate(candidates[0], phaseOne)?.track, '6g');
  assert.deepEqual(await threeGppAdapter.listEditions(report, options), []);
});

test('3GPP puts an archived draft in its official planned release and excludes drafts outside the official archive', async () => {
  const options = {
    ...noWait,
    fetchPage: async (url) => url === 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.960/'
      ? new Response('<a href="38960-090.zip">Draft</a><a href="38960-k00.zip">Approved</a><a href="38960d0a0.zip">Meeting draft</a>')
      : fixtureFetch(url),
  };
  const candidate = (await threeGppAdapter.discover({ track: '6g', ...options }))
    .find(({ documentId }) => documentId === 'tr-38-960');
  const editions = await threeGppAdapter.listEditions(candidate, options);
  assert.deepEqual(editions.map(({ releaseKey, version, officialStatus }) => [releaseKey, version, officialStatus]), [
    ['20', '20.0.0', 'draft'], ['20', '0.9.0', 'draft'],
  ]);
});

test('3GPP uses the unpadded portal number for an official multipart archive', async () => {
  const [candidate] = await threeGppAdapter.discover({ track: '6g', fetchPage: fixtureFetch, ...noWait });
  const partArchive = 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.760-1/';
  const editions = await threeGppAdapter.listEditions(candidate, {
    ...noWait,
    fetchPage: async (url) => {
      if (url === partArchive) return new Response('<a href="38760-1-010.zip">38760-1-010.zip</a>');
      return fixtureFetch(url);
    },
  });
  assert.equal(editions[0].documentId, 'tr-38-760-01');
  assert.equal(editions[0].downloadUrl, partArchive + '38760-1-010.zip');
});

test('the canonical 3GPP citation lookup resolves a 6G study outside the radio work item', async () => {
  const seen = [];
  const candidate = await resolveCitation({ authority: '3GPP', code: 'TR 22.870' }, {
    ...noWait,
    fetchPage: async (url) => { seen.push(url); return fixtureFetch(url); },
  });
  assert.equal(candidate?.documentId, 'tr-22-870');
  assert.equal(candidate.title, 'Study on 6G Use Cases and Service Requirements');
  assert.equal(candidate.sourceUrl, requirementsDetails);
  assert.equal(classifyCandidate(candidate, phaseOne)?.track, '6g');
  assert.deepEqual(seen, [requirementsLookup, requirementsDetails]);
});

test('3GPP uses authoritative withdrawal and leaves an archive-only status unknown', async () => {
  const first = await threeGppAdapter.listEditions(nrOverview, {
    ...noWait,
    fetchPage: async (url) => {
      const response = await fixtureFetch(url);
      if (url !== overviewDetails) return response;
      return new Response((await response.text()).replace('Under change control', 'Withdrawn under change control'));
    },
  });
  assert.equal(first[0].officialStatus, 'withdrawn');
  assert.equal(first[0].documentId, nrOverview.documentId);
  const archiveOnly = await threeGppAdapter.listEditions(nrOverview, {
    ...noWait,
    fetchPage: (url) => url === archive ? fixtureFetch(url) : Promise.resolve(new Response(null, { status: 404 })),
  });
  assert.equal(archiveOnly[0].officialStatus, 'unknown');
});

test('a 3GPP archive branch without a verified status stays unknown despite global change control', async () => {
  const editions = await threeGppAdapter.listEditions(nrOverview, {
    ...noWait,
    fetchPage: async (url) => {
      const response = await fixtureFetch(url);
      if (url !== overviewDetails) return response;
      return new Response((await response.text()).replace('>Release 19</span>', '>Release 17</span>'));
    },
  });
  assert.equal(editions.find(({ version }) => version === '19.4.0').officialStatus, 'unknown');
  assert.equal(editions.find(({ version }) => version === '18.11.0').officialStatus, 'active');
});

test('ITU follows a dated report link and selects the supported English PDF', async () => {
  const options = { fetchPage: fixtureFetch, ...noWait };
  const candidates = await ituAdapter.discover({ track: '6g', ...options });
  assert.deepEqual(candidates.map(({ documentId }) => documentId), ['itu-r-m2576', 'itu-r-m2577', 'itu-r-m2578']);
  const editions = await ituAdapter.listEditions(candidates[0], options);
  assert.equal(editions.length, 1);
  const [edition] = editions;
  assert.equal(edition.officialStatus, 'in_force');
  assert.equal(edition.editionDate, '2026-11');
  assert.equal(edition.version, 'M.2576-0');
  assert.equal(edition.downloadUrl, pdfUrl);
  assert.equal(edition.language, 'en');
  assert.equal(edition.documentType, 'report');
  assert.deepEqual(edition.availableFormats.map(({ format }) => format), ['pdf', 'docx']);
});

test('ITU orders a current edition ahead of a superseded edition with a later date', async () => {
  const landing = 'https://www.itu.int/rec/R-REC-M.2150/en';
  const fetchPage = async (url) => {
    if (url === landing) {
      return new Response(`
        <tr><td><a href="/rec/R-REC-M.2150-3-202610-I/en">M.2150-3 (10/2026)</a></td><td>Superseded</td></tr>
        <tr><td><a href="/rec/R-REC-M.2150-2-202602-I/en">M.2150-2 (02/2026)</a></td><td>In force (Main)</td></tr>
        <tr><td><a href="/rec/R-REC-M.2150-1-202510-I/en">M.2150-1 (10/2025)</a></td><td>In force</td></tr>`);
    }
    const product = new URL(url).pathname.split('/')[2];
    return new Response(`<a href="/dms_pubrec/itu-r/rec/m/${product}!!PDF-E.pdf">PDF</a>`);
  };
  const candidate = {
    documentId: 'itu-r-m2150', authority: 'ITU-R', code: 'ITU-R M.2150',
    sourceUrl: landing, documentType: 'recommendation', track: 'legacy', reason: 'Existing catalog', status: 'admitted',
  };
  const editions = await ituAdapter.listEditions(candidate, { fetchPage, ...noWait });
  assert.deepEqual(editions.map(({ version, officialStatus, editionDate }) => [version, officialStatus, editionDate]), [
    ['M.2150-2', 'in_force', '2026-02'], ['M.2150-1', 'in_force', '2025-10'], ['M.2150-3', 'superseded', '2026-10'],
  ]);
  assert.ok(compareDefaultEditions(editions[0], editions[2]) > 0);
});

test('canonical citations retain unrelated documents as candidates and resolve report landing pages', async (t) => {
  const options = { fetchPage: fixtureFetch, ...noWait };
  const citation = await resolveCitation({ authority: 'ITU-R', code: 'ITU-R M.2150-3' }, options);
  assert.equal(citation.documentId, 'itu-r-m2150');
  assert.equal(citation.sourceUrl, legacyRecommendation);
  assert.match(citation.title, /IMT-2020/);
  assert.equal(classifyCandidate(citation, phaseOne), null);
  assert.equal(classifyCandidate({ ...citation, title: 'Core network interfaces', release: '20' }, phaseOne), null);
  assert.equal((await resolveCitation({ authority: 'ITU-R', code: 'M.2576' }, options)).sourceUrl, report);
  assert.equal(await resolveCitation({ authority: 'ITU-R', code: 'M.9999' }, options), null);

  const store = await openTestStore(t);
  await collectEditions({
    store, fetchPage: fixtureFetch, enabledTracks: phaseOne, budget: instantBudget,
    adapters: { 'ITU-R': { ...ituAdapter, discover: async () => [] } },
    citations: [{ authority: 'ITU-R', code: 'M.2150-3' }],
  });
  assert.equal(store.getCandidate('itu-r-m2150').status, 'candidate');
  assert.equal(store.getCandidate('itu-r-m2150').track, 'unclassified');
  assert.deepEqual(store.listJobs(), []);
});

test('unconfirmed references are recorded once within the citation budget', async (t) => {
  const store = await openTestStore(t);
  await collectEditions({
    store, fetchPage: fixtureFetch, enabledTracks: phaseOne, budget: { ...instantBudget, maxCitations: 1 },
    adapters: { 'ITU-R': { ...ituAdapter, discover: async () => [] } },
    citations: [
      { authority: 'ITU-R', code: 'M.9998-0' },
      { authority: 'ITU-R', code: 'ITU-R M.9998' },
      { authority: 'ITU-R', code: 'M.9999' },
    ],
  });
  const candidates = store.listCandidates();
  assert.deepEqual(candidates.map(({ documentId, status }) => [documentId, status]), [['itu-r-m9998', 'candidate']]);
  assert.deepEqual(store.listJobs(), []);
});

test('cited ITU metadata and both authority catalogues get a turn with one shared scouting request', async (t) => {
  const store = await openTestStore(t);
  store.upsertCandidate(nrOverview);
  const citations = [
    { authority: 'ITU-R', code: 'M.9999' },
    { authority: 'ITU-R', code: 'M.2150-3' },
  ];
  for (let round = 0; round < 12; round += 1) {
    const result = await collectEditions({
      store, fetchPage: fixtureFetch, citations, enabledTracks: phaseOne, now: 1000 + round,
      budget: { ...instantBudget, maxRequests: 3 },
    });
    assert.ok(result.requests <= 3);
  }
  assert.match(store.getCandidate('itu-r-m2150')?.title ?? '', /IMT-2020/);
  assert.equal(store.getCandidate('itu-r-m2150').status, 'candidate');
  assert.equal(store.getCandidate('tr-38-960')?.track, '6g');
  assert.equal(store.getCandidate('tr-22-870')?.track, '6g');
  assert.equal(store.getCandidate('itu-r-m2576')?.track, '6g');
});

test('legacy titles remain tracked after phase-one admission is disabled', async (t) => {
  const store = await openTestStore(t);
  store.importLegacy();
  store.upsertCandidate({
    documentId: 'itu-r-m2160', authority: 'ITU-R', code: 'ITU-R M.2160', track: '6g', status: 'admitted',
    sourceUrl: 'https://www.itu.int/rec/R-REC-M.2160/en', reason: 'Explicit official 6G scope',
  });
  const checked = [];
  await collectEditions({
    store, enabledTracks: [],
    adapters: {
      'ITU-R': { ...ituAdapter, listEditions: async (candidate) => { checked.push(candidate.documentId); return []; } },
    },
    budget: { hostIntervalMs: 0 },
  });
  assert.ok(checked.includes('itu-r-m2160'));
  assert.equal(store.getCandidate('itu-r-m2160').track, '6g');
});

test('an official status correction refreshes a previously acquired report whose original was removed', async (t) => {
  const store = await openTestStore(t);
  const firstRun = await collectEditions({ store, fetchPage: fixtureFetch, enabledTracks: phaseOne, budget: instantBudget });
  const original = firstRun.jobs.find(({ edition }) => edition.documentId === 'itu-r-m2576');
  assert.ok(original);
  const originalJob = store.claimJob();
  store.completeJob(originalJob.jobId, originalJob.leaseToken, {});
  const fetchPage = async (url) => {
    if (url === report) {
      const html = await (await fixtureFetch(url)).text();
      return new Response(html.replace('In force (Main)', 'Withdrawn'));
    }
    if (url === reportEdition) return new Response(null, { status: 404 });
    return fixtureFetch(url);
  };
  await collectEditions({ store, fetchPage, enabledTracks: phaseOne, budget: instantBudget });
  const stored = store.getEdition('itu-r-m2576', original.edition.editionKey);
  assert.equal(stored.officialStatus, 'withdrawn');
  assert.equal(stored.downloadUrl, pdfUrl);
  assert.equal(store.listJobs().length, 1);
});

test('one authority error leaves other authorities able to discover and queue unseen editions', async (t) => {
  const store = await openTestStore(t);
  const fetchPage = (url) => url === SIX_G_WORK_ITEM
    ? Promise.resolve(new Response(null, { status: 503 }))
    : fixtureFetch(url);
  const { errors, jobs } = await collectEditions({ store, fetchPage, enabledTracks: phaseOne, budget: instantBudget });
  assert.ok(errors.some(({ authority }) => authority === '3GPP'));
  assert.equal(store.getCandidate('itu-r-m2576').status, 'admitted');
  assert.equal(store.getCandidate('itu-r-m2576').track, '6g');
  assert.ok(jobs.some(({ edition }) => edition.documentId === 'itu-r-m2576'));
});

test('first collection queues the latest release, then tracks each branch head and bounds rechecks', async (t) => {
  let now = 1_800_000_000_000;
  const store = await openTestStore(t, () => now);
  store.upsertCandidate(nrOverview);
  const editions = await threeGppAdapter.listEditions(nrOverview, { fetchPage: fixtureFetch, ...noWait });
  let available = editions;
  const adapters = {
    '3GPP': { discover: async () => [], listEditions: async () => available },
  };
  const collect = () => collectEditions({
    store, adapters, enabledTracks: phaseOne, now,
    budget: { ...instantBudget, maxRechecks: 1, recheckAfterMs: 100 },
  });
  await collect();
  assert.deepEqual(store.listJobs().map(({ edition }) => edition.version), ['19.4.0']);
  const first = store.claimJob({ now });
  store.completeJob(first.jobId, first.leaseToken, { validators: { etag: '"original"' } });
  available = [editions[0], { ...editions[2], officialStatus: 'superseded' }];
  await collect();
  assert.equal(store.listJobs().length, 2);
  const other = store.claimJob({ now });
  assert.equal(other.edition.version, '18.11.0');
  store.completeJob(other.jobId, other.leaseToken, {});
  available = [{ ...editions[0], officialStatus: 'withdrawn' }, editions[2]];
  await collect();
  assert.equal(store.getEdition(nrOverview.documentId, '19.4.0').officialStatus, 'withdrawn');
  assert.equal(store.listJobs().length, 2);
  now += 101;
  await collect();
  assert.equal(store.listJobs().length, 3);
});

test('first acquisition takes the newest official date before the status-aware default', async (t) => {
  const store = await openTestStore(t);
  const current = 'R-REC-M.2150-2-202602-I';
  const later = 'R-REC-M.2150-3-202610-I';
  const candidate = {
    documentId: 'itu-r-m2150', authority: 'ITU-R', code: 'ITU-R M.2150',
    sourceUrl: legacyRecommendation, documentType: 'recommendation',
    track: 'legacy', status: 'admitted', reason: 'Existing catalog',
  };
  store.upsertCandidate(candidate);
  const listing = `
    <tr><td><a href="/rec/${current}/en">M.2150-2 (02/2026)</a></td><td>In force</td></tr>
    <tr><td><a href="/rec/${later}/en">M.2150-3 (10/2026)</a></td><td>Superseded</td></tr>`;
  const fetchPage = async (url) => {
    if (url === legacyRecommendation) return new Response(listing);
    const product = new URL(url).pathname.split('/')[2];
    return new Response(`<a href="/dms_pubrec/itu-r/rec/m/${product}!!PDF-E.pdf">PDF</a>`);
  };
  const collect = (now) => collectEditions({
    store, now, fetchPage, enabledTracks: phaseOne, budget: { ...instantBudget, maxRequests: 2 },
    adapters: { 'ITU-R': { ...ituAdapter, discover: async () => [] } },
  });
  assert.deepEqual((await collect(1000)).jobs, []);
  const firstComplete = await collect(1001);
  assert.deepEqual(firstComplete.jobs.map(({ edition }) => edition.editionKey), [later]);
  assert.deepEqual((await collect(1002)).jobs, []);
  const secondComplete = await collect(1003);
  assert.deepEqual(secondComplete.jobs.map(({ edition }) => edition.editionKey), [current]);
});

test('capped ITU sweeps queue the same current edition as a complete uncapped listing', async (t) => {
  const cappedStore = await openTestStore(t);
  const uncappedStore = await openTestStore(t);
  const current = 'R-REC-M.2150-3-202602-I';
  const candidate = {
    documentId: 'itu-r-m2150', authority: 'ITU-R', code: 'ITU-R M.2150',
    sourceUrl: legacyRecommendation, documentType: 'recommendation',
    track: 'legacy', status: 'admitted', reason: 'Existing catalog',
  };
  const listing = `
    <tr><td><a href="/rec/${current}/en">M.2150-3 (02/2026)</a></td><td>In force</td></tr>
    <tr><td><a href="/rec/R-REC-M.2150-2-202312-I/en">M.2150-2 (12/2023)</a></td><td>Superseded</td></tr>
    <tr><td><a href="/rec/R-REC-M.2150-1-202202-I/en">M.2150-1 (02/2022)</a></td><td>Superseded</td></tr>`;
  let withdrawn = false;
  const fetchPage = async (url) => {
    if (url === legacyRecommendation) return new Response(withdrawn ? listing.replace('In force', 'Withdrawn') : listing);
    const product = new URL(url).pathname.split('/')[2];
    return new Response(`<a href="/dms_pubrec/itu-r/rec/m/${product}!!PDF-E.pdf">PDF</a>`);
  };
  const collect = (store, now, maxRequests) => collectEditions({
    store, now, fetchPage, enabledTracks: phaseOne, budget: { ...instantBudget, maxRequests },
    adapters: { 'ITU-R': { ...ituAdapter, discover: async () => [] } },
  });

  cappedStore.upsertCandidate(candidate);
  uncappedStore.upsertCandidate(candidate);
  for (let round = 0; round < 9; round += 1) {
    await collect(cappedStore, 1000 + round, 2);
    await collect(uncappedStore, 1000 + round, 20);
  }
  const acquiredKeys = (store) => store.listJobs().map(({ edition }) => edition.editionKey).sort();
  assert.deepEqual(acquiredKeys(uncappedStore), [current]);
  assert.deepEqual(acquiredKeys(cappedStore), acquiredKeys(uncappedStore));
  withdrawn = true;
  const partial = await collect(cappedStore, 1009, 2);
  assert.deepEqual(partial.jobs, []);
  assert.equal(cappedStore.getEdition(candidate.documentId, current).officialStatus, 'withdrawn');
});

test('four two-request ITU collections acquire the newest edition despite an older selector redirect', async (t) => {
  const store = await openTestStore(t);
  const newest = 'R-REC-M.2150-3-202602-I';
  const older = 'R-REC-M.2150-2-202312-I';
  const olderUrl = `https://www.itu.int/rec/${older}/en`;
  const target = olderUrl + '?view=detail';
  const listing = `
    <tr><td><a href="/rec/${newest}/en">M.2150-3 (02/2026)</a></td><td>In force</td></tr>
    <tr><td><a href="${olderUrl}">M.2150-2 (12/2023)</a></td><td>Superseded</td></tr>`;
  const requests = [];
  const fetchPage = async (url) => {
    requests.push(url);
    if (url === legacyRecommendation) return new Response(listing);
    if (url === olderUrl) return new Response(null, { status: 302, headers: { Location: target } });
    const product = new URL(url).pathname.split('/')[2];
    return new Response(`<a href="/dms_pubrec/itu-r/rec/m/${product}!!PDF-E.pdf">PDF</a>`);
  };
  store.upsertCandidate({
    documentId: 'itu-r-m2150', authority: 'ITU-R', code: 'ITU-R M.2150',
    sourceUrl: legacyRecommendation, documentType: 'recommendation',
    track: 'legacy', status: 'admitted', reason: 'Existing catalog',
  });
  for (let round = 0; round < 4; round += 1) {
    const before = requests.length;
    const result = await collectEditions({
      store, now: 1000 + round, fetchPage, budget: { ...instantBudget, maxRequests: 2 },
      adapters: { 'ITU-R': { listEditions: ituAdapter.listEditions } },
    });
    assert.equal(result.requests, requests.length - before);
    assert.ok(result.requests <= 2);
  }
  assert.deepEqual(store.listJobs().map(({ edition }) => edition.editionKey), [newest]);
  assert.ok(requests.includes(target));
});

test('an ITU selector recovers after a saved redirect target returns 403', async (t) => {
  const store = await openTestStore(t);
  const [candidate] = await ituAdapter.discover({ track: '6g', fetchPage: fixtureFetch, ...noWait });
  store.upsertCandidate({ ...candidate, track: '6g', status: 'admitted' });
  const target = reportEdition + '&temporary=1';
  let redirected = false;
  const requests = [];
  const fetchPage = async (url) => {
    requests.push(url);
    if (url === target) return new Response(null, { status: 403 });
    if (url === reportEdition && !redirected) {
      redirected = true;
      return new Response(null, { status: 302, headers: { Location: target } });
    }
    return fixtureFetch(url);
  };
  const collect = (now) => collectEditions({
    store, now, fetchPage, budget: { ...instantBudget, maxRequests: 2 },
    adapters: { 'ITU-R': { listEditions: ituAdapter.listEditions } },
  });
  assert.deepEqual((await collect(1000)).jobs, []);
  const failed = await collect(1001);
  assert.ok(failed.errors.some(({ message }) => message.includes('403')));
  const recovered = await collect(1002);
  assert.deepEqual(recovered.jobs.map(({ edition }) => edition.editionKey), ['R-REP-M.2576-2026']);
  assert.deepEqual(requests, [report, reportEdition, report, target, report, reportEdition]);
});

test('collection retains partial editions and rotates past an expensive source across runs', async (t) => {
  const store = await openTestStore(t);
  const [candidate] = await ituAdapter.discover({ track: '6g', fetchPage: fixtureFetch, ...noWait });
  store.upsertCandidate({ ...candidate, track: '6g', status: 'admitted' });
  store.upsertCandidate(nrOverview);
  const fetchPage = async (url) => {
    if (url === report) {
      const html = await (await fixtureFetch(url)).text();
      return new Response(html + '<tr><td><a href="/pub/R-REP-M.2576-2025">M.2576-1 (02/2025)</a></td><td>Superseded</td></tr>');
    }
    return fixtureFetch(url);
  };
  const collect = (now) => collectEditions({
    store, now, fetchPage, enabledTracks: phaseOne, budget: { ...instantBudget, maxRequests: 2 },
    adapters: {
      'ITU-R': { ...ituAdapter, discover: async () => [] },
      '3GPP': { ...threeGppAdapter, discover: async () => [] },
    },
  });
  const first = await collect(1000);
  assert.deepEqual(first.jobs, []);
  assert.equal(first.requests, 2);
  assert.equal(store.getCandidate('itu-r-m2576').lastDiscoveryAt, 1000);
  const second = await collect(1001);
  assert.deepEqual(second.jobs.map(({ edition }) => edition.documentId), ['ts-38-300']);
  assert.equal(second.requests, 2);
  const completed = await collect(1002);
  assert.deepEqual(completed.jobs.map(({ edition }) => edition.documentId), ['itu-r-m2576']);
});

test('collection rotates when the first document exhausts its request budget before yielding an edition', async (t) => {
  const store = await openTestStore(t);
  const [candidate] = await ituAdapter.discover({ track: '6g', fetchPage: fixtureFetch, ...noWait });
  store.upsertCandidate({ ...candidate, track: '6g', status: 'admitted' });
  store.upsertCandidate(nrOverview);
  const collect = (now) => collectEditions({
    store, now, fetchPage: fixtureFetch, enabledTracks: phaseOne, budget: { ...instantBudget, maxRequests: 1 },
    adapters: {
      'ITU-R': { ...ituAdapter, discover: async () => [] },
      '3GPP': { ...threeGppAdapter, discover: async () => [] },
    },
  });
  const first = await collect(1000);
  assert.deepEqual(first.jobs, []);
  assert.equal(store.getCandidate('itu-r-m2576').lastDiscoveryAt, 1000);
  const second = await collect(1001);
  assert.deepEqual(second.jobs.map(({ edition }) => edition.documentId), ['ts-38-300']);
});

test('an ITU listing resumes at the next unvisited selector after the newest edition is unavailable', async (t) => {
  const store = await openTestStore(t);
  const current = 'R-REC-M.2150-2-202602-I';
  const later = 'R-REC-M.2150-3-202610-I';
  const candidate = {
    documentId: 'itu-r-m2150', authority: 'ITU-R', code: 'ITU-R M.2150',
    sourceUrl: legacyRecommendation, documentType: 'recommendation',
    track: 'legacy', status: 'admitted', reason: 'Existing catalog',
  };
  store.upsertCandidate(candidate);
  const listing = `
    <tr><td><a href="/rec/${current}/en">M.2150-2 (02/2026)</a></td><td>In force</td></tr>
    <tr><td><a href="/rec/${later}/en">M.2150-3 (10/2026)</a></td><td>Superseded</td></tr>`;
  const selectors = [];
  const fetchPage = async (url) => {
    if (url === legacyRecommendation) return new Response(listing);
    const product = new URL(url).pathname.split('/')[2];
    selectors.push(product);
    if (product === later) return new Response(null, { status: 404 });
    return new Response(`<a href="/dms_pubrec/itu-r/rec/m/${product}!!PDF-E.pdf">PDF</a>`);
  };
  const collect = (now, maxRequests) => collectEditions({
    store, now, fetchPage, enabledTracks: phaseOne, budget: { ...instantBudget, maxRequests },
    adapters: { 'ITU-R': { ...ituAdapter, discover: async () => [] } },
  });
  const first = await collect(1000, 2);
  assert.deepEqual(first.jobs, []);
  assert.deepEqual(selectors, [later]);
  const second = await collect(1001, 2);
  assert.deepEqual(second.jobs.map(({ edition }) => edition.editionKey), [current]);
  assert.deepEqual(selectors, [later, current]);
  await collect(1002, 4);
  assert.deepEqual(selectors.slice(2), [later, current]);
});

for (const maxRequests of [1, 2, 3]) {
  test(`repeated collections with a request budget of ${maxRequests} reach both authorities and both 3GPP work items`, async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'standards-discovery-rotation-'));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const settings = { dbPath: join(directory, 'standards.sqlite'), rawDir: join(directory, 'raw') };
    for (let round = 0; round < 12; round += 1) {
      const store = openStandardsStore(settings);
      try {
        if (round === 0) store.upsertCandidate(nrOverview);
        const result = await collectEditions({
          store, fetchPage: fixtureFetch, enabledTracks: phaseOne, now: 1000 + round,
          budget: { ...instantBudget, maxRequests },
        });
        assert.ok(result.requests <= maxRequests);
      } finally {
        store.close();
      }
    }
    const store = openStandardsStore(settings);
    try {
      assert.equal(store.getCandidate('tr-38-960')?.track, '6g');
      assert.equal(store.getCandidate('tr-22-870')?.track, '6g');
      assert.equal(store.getCandidate('itu-r-m2576')?.track, '6g');
      assert.ok(store.listJobs().some(({ edition }) => edition.documentId === 'ts-38-300'));
    } finally {
      store.close();
    }
  });
}

test('the collection request budget includes the original request and each followed redirect', async (t) => {
  const store = await openTestStore(t);
  const requests = [];
  const fetchPage = async (url) => {
    requests.push(url);
    return new Response(null, { status: 302, headers: { Location: '/redirect' } });
  };
  const { errors } = await collectEditions({
    store, fetchPage, enabledTracks: phaseOne,
    adapters: { '3GPP': threeGppAdapter },
    budget: { ...instantBudget, maxRequests: 1 },
  });
  assert.deepEqual(requests, [SIX_G_WORK_ITEM]);
  assert.ok(errors.some(({ code }) => code === 'REQUEST_BUDGET'));
});

test('catalog scans reserve requests for already admitted documents', async (t) => {
  const store = await openTestStore(t);
  store.upsertCandidate(nrOverview);
  const result = await collectEditions({
    store, fetchPage: fixtureFetch, enabledTracks: phaseOne, budget: { ...instantBudget, maxRequests: 2 },
  });
  assert.equal(result.requests, 2);
  assert.deepEqual(result.jobs.map(({ edition }) => edition.documentId), ['ts-38-300']);
});

test('direct ITU edition listing shares the request budget between selectors', async () => {
  const [candidate] = await ituAdapter.discover({ track: '6g', fetchPage: fixtureFetch, ...noWait });
  const requests = [];
  await assert.rejects(ituAdapter.listEditions(candidate, {
    ...noWait, maxRequests: 1,
    fetchPage: async (url) => {
      requests.push(url);
      return fixtureFetch(url);
    },
  }), { code: 'REQUEST_BUDGET' });
  assert.deepEqual(requests, [report]);
});

test('download rejects unapproved initial URLs and redirects before issuing their requests', async () => {
  const attempted = [];
  const fetchPage = async (url, { redirect }) => {
    attempted.push(url);
    assert.equal(redirect, 'manual');
    return new Response(null, { status: 302, headers: { Location: 'https://www.itu.int.evil.invalid/source.pdf' } });
  };
  await assert.rejects(downloadEdition({ ...pdf, downloadUrl: 'https://itu.int:444/a.pdf' }, { fetchPage, ...noWait }), { code: 'UNAPPROVED_SOURCE' });
  await assert.rejects(downloadEdition({ ...pdf, downloadUrl: 'blob:https://www.itu.int/package.pdf' }, { fetchPage, ...noWait }), { code: 'UNAPPROVED_SOURCE' });
  await assert.rejects(downloadEdition(pdf, { fetchPage, ...noWait }), { code: 'UNAPPROVED_SOURCE' });
  assert.deepEqual(attempted, [pdfUrl]);
});

test('download enforces streamed size even when content length is absent', async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.from('%PDF-1.7\n'));
      controller.enqueue(Buffer.alloc(20));
    },
    cancel() { cancelled = true; },
  });
  await assert.rejects(downloadEdition(pdf, {
    fetchPage: async () => new Response(stream), maxBytes: 16, ...noWait,
  }), { code: 'SOURCE_TOO_LARGE' });
  assert.equal(cancelled, true);
});

test('download checks the Content-Length header before consuming the response body', async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    pull() { throw new Error('The advertised size already exceeds the limit'); },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  await assert.rejects(downloadEdition(pdf, {
    ...noWait, maxBytes: 16,
    fetchPage: async () => new Response(stream, { headers: { 'Content-Length': '100' } }),
  }), { code: 'SOURCE_TOO_LARGE' });
  assert.equal(cancelled, true);
});

test('download preserves the format, final URL and validators on a bounded acquisition', async () => {
  const finalUrl = 'https://www.itu.int/dms_pub/fixture.pdf';
  const fetched = await downloadEdition(pdf, {
    ...noWait,
    maxBytes: 64,
    fetchPage: async (url) => url === pdfUrl
      ? new Response(null, { status: 302, headers: { Location: finalUrl } })
      : new Response(pdfBytes, { headers: { ETag: '"first"', 'Last-Modified': 'Fri, 04 Dec 2026 00:00:00 GMT' } }),
  });
  assert.equal(fetched.finalUrl, finalUrl);
  assert.equal(fetched.filename, 'fixture.pdf');
  assert.deepEqual(fetched.bytes, pdfBytes);
  assert.equal(fetched.validators.etag, '"first"');
  const unchanged = await downloadEdition(pdf, {
    ...noWait,
    validators: fetched.validators,
    fetchPage: async (url, { headers }) => {
      if (url === pdfUrl) {
        assert.equal(headers.get('If-None-Match'), null);
        return new Response(null, { status: 302, headers: { Location: finalUrl } });
      }
      assert.equal(headers.get('If-None-Match'), '"first"');
      return new Response(null, { status: 304 });
    },
  });
  assert.equal(unchanged.notModified, true);
  assert.equal(unchanged.bytes, null);
});

test('download times out a body that stalls after headers', async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(pdfBytes); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(downloadEdition(pdf, {
    ...noWait, timeoutMs: 20, fetchPage: async () => new Response(stream),
  }), { code: 'SOURCE_TIMEOUT' });
  assert.equal(cancelled, true);
});

test('a tracked source returning an HTML login page cannot be published as a PDF', async () => {
  await assert.rejects(downloadEdition(pdf, {
    ...noWait, fetchPage: async () => new Response('<html>Sign in</html>'),
  }), { code: 'INVALID_SOURCE_FORMAT' });
});

const liveSmoke = { skip: process.env.WIKI_STANDARDS_LIVE_SMOKE !== '1', timeout: 100_000 };

test('live 3GPP work item and archive smoke', liveSmoke, async (t) => {
  const candidates = await threeGppAdapter.discover({ track: '6g' });
  assert.ok(candidates.some(({ documentId }) => documentId === 'tr-38-960'));
  const [edition] = await threeGppAdapter.listEditions(nrOverview);
  assert.ok(edition);
  const download = await downloadEdition(edition);
  assert.ok(download.bytes.byteLength > 0);
  t.diagnostic(`Discovered ${candidates.map(({ documentId }) => documentId).join(', ')}`);
  t.diagnostic(`${edition.version} ${download.finalUrl} (${download.bytes.byteLength} bytes)`);
});

test('live ITU IMT-2030 discovery and original smoke', liveSmoke, async (t) => {
  const candidates = await ituAdapter.discover({ track: '6g' });
  const candidate = candidates.find(({ documentId }) => documentId === 'itu-r-m2576');
  assert.ok(candidate);
  const [edition] = await ituAdapter.listEditions(candidate);
  assert.ok(edition);
  const download = await downloadEdition(edition);
  assert.ok(download.bytes.byteLength > 0);
  t.diagnostic(`Discovered ${candidates.map(({ documentId }) => documentId).join(', ')}`);
  t.diagnostic(`${edition.version} ${download.finalUrl} (${download.bytes.byteLength} bytes)`);
});
