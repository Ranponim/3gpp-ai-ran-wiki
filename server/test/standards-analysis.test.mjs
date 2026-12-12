import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeRevision } from '../standards/analyze.mjs';
import { validateEvidence } from '../standards/evidence.mjs';
import { revisionIdFor } from '../standards/identity.mjs';
import { createStandardsModel } from '../standards/llm.mjs';

function revision(fields = {}) {
  const edition = {
    documentId: 'ts-38-300', authority: '3GPP', code: 'TS 38.300', documentType: 'ts',
    editionKey: '19.4.0', officialStatus: 'active', releaseKey: '19',
    sourceUrl: 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.300/',
    downloadUrl: 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.300/38300-j40.zip',
    sha256: 'a'.repeat(64), ...fields,
  };
  return { finalUrl: edition.downloadUrl, ...edition, revisionId: revisionIdFor(edition) };
}

function section(text, id = 'clause-1') {
  return { id, text, locations: [{ kind: 'pdf', page: 3, item: 4, start: 0, end: text.length,
    sourceStart: 2, sourceEnd: 2 + text.length }] };
}

function quoteFrom({ documentId, revisionId }, section, quote, start = section.text.indexOf(quote)) {
  return { documentId, revisionId, sectionId: section.id, start, end: start + quote.length, quote };
}

const mobility = 'The terminal shall support mobility.';
const timing = 'The terminal should verify timing.';
const terminalSection = section([mobility, timing, 'The terminal can enter idle.', 'Refer to TS 38.101-1.'].join('\n'));
const terminal = revision();
const radio = revision({ documentId: 'ts-38-101-01', code: 'TS 38.101-1' });
const radioSection = section('Terminal mobility uses radio measurements.', 'clause-2');
const counterparty = { revision: radio, sections: [radioSection], publishedAt: '2026-12-06T10:00:00.000Z' };
const referenceStart = terminalSection.text.indexOf('TS 38.101-1');
const reference = {
  authority: '3GPP', code: 'TS 38.101-1', sectionId: terminalSection.id, quote: 'TS 38.101-1',
  locations: [{ start: referenceStart, end: referenceStart + 11 }],
};
const parsed = { sections: [terminalSection], references: [reference] };

const emptyModel = { extract: async ({ task }) => task === 'knowledge'
  ? { concepts: [], requirements: [] } : { relationships: [] } };

test('validates exact UTF-16 excerpts and derives clipped original locations', () => {
  const subsection = {
    id: 'clause-2', text: '🎛 Radio\nsignal path',
    locations: [
      { kind: 'pdf', page: 4, item: 7, start: 0, end: 8, sourceStart: 1, sourceEnd: 9 },
      { kind: 'pdf', page: 4, item: 8, start: 9, end: 20, sourceStart: 0, sourceEnd: 11 },
    ],
  };
  const evidence = quoteFrom(terminal, subsection, 'Radio\nsignal', 3);
  assert.deepEqual(validateEvidence(evidence, [{ revision: terminal, sections: [subsection] }]), {
    documentId: 'ts-38-300', revisionId: terminal.revisionId, sectionId: 'clause-2', quote: 'Radio\nsignal',
    location: { start: 3, end: 15, anchors: [
      { kind: 'pdf', page: 4, item: 7, start: 3, end: 8, sourceStart: 4, sourceEnd: 9 },
      { kind: 'pdf', page: 4, item: 8, start: 9, end: 15, sourceStart: 0, sourceEnd: 6 },
    ] },
  });
  const candidates = [{ revision: terminal, sections: [subsection] }];
  assert.equal(validateEvidence({ ...evidence, start: 2, end: 14 }, candidates), null);
  assert.equal(validateEvidence({ ...evidence, quote: 'Radio signal' }, candidates), null);
  const unanchored = { ...subsection, locations: subsection.locations.slice(0, 1) };
  assert.equal(validateEvidence(evidence, [{ revision: terminal, sections: [unanchored] }]), null);
});

test('keeps exact model evidence and counts unsupported items without losing valid siblings', async () => {
  const valid = quoteFrom(terminal, terminalSection, mobility);
  const fabricated = { ...valid, quote: mobility.replace('mobility', 'roaming') };
  const result = await analyzeRevision({ revision: terminal, parsed, model: {
    async extract() {
      return {
        concepts: [
          { name: 'Mobility', summary: 'The terminal supports mobility.', evidence: valid },
          { name: 'Roaming', summary: 'The terminal supports roaming.', evidence: fabricated },
          null,
        ],
        requirements: [
          { summary: mobility, kind: 'requirement', evidence: valid },
          { summary: timing, kind: 'recommendation', evidence: { ...quoteFrom(terminal, terminalSection, timing), start: null, end: null } },
          { summary: 'Invented', kind: 'requirement', evidence: { ...valid, revisionId: 'different-revision' } },
          { summary: 'Idle', kind: 'requirement', evidence: quoteFrom(terminal, terminalSection, 'The terminal can enter idle.') },
        ],
      };
    },
  } });
  assert.deepEqual(result.concepts.map(({ name }) => name), ['Mobility']);
  assert.deepEqual(result.requirements.map(({ classification, normative }) => [classification, normative]),
    [['requirement', true], ['recommendation', true], ['informative', false]]);
  assert.equal(result.requirements[1].evidence.location.start, 37);
  assert.deepEqual(result.coverage.omitted, { concepts: 2, requirements: 1, relationships: 0, references: 0 });
});

test('resolves a quote with omitted offsets only when its exact occurrence is unique', () => {
  const duplicate = section('A B A');
  const evidence = { ...quoteFrom(terminal, duplicate, 'A'), start: null, end: null };
  const candidates = [{ revision: terminal, sections: [duplicate] }];
  assert.equal(validateEvidence(evidence, candidates), null);
  assert.equal(validateEvidence({ ...evidence, start: 4, end: 5 }, candidates).location.start, 4);
});

test('published technical reports and draft text cannot establish normative authority', async () => {
  const itu = {
    documentId: 'itu-r-m2576', code: 'M.2576', authority: 'ITU-R', documentType: 'report',
    sourceUrl: 'https://www.itu.int/pub/R-REP-M.2576', downloadUrl: 'https://www.itu.int/dms_pub/example.pdf',
    officialStatus: 'in_force',
  };
  const cases = [
    [revision({ documentId: 'tr-38-300', code: 'TR 38.300', documentType: 'tr', officialStatus: 'published' }), 'study-proposal'],
    [revision(itu), 'study-proposal'],
    [revision({ officialStatus: 'draft' }), 'study-proposal'],
    [revision({ officialStatus: 'unknown' }), 'informative'],
    [revision({ ...itu, code: 'M.2160', documentId: 'itu-r-m2160', documentType: 'recommendation',
      sourceUrl: 'https://www.itu.int/rec/R-REC-M.2160' }), 'requirement'],
  ];
  for (const [source, classification] of cases) {
    const result = await analyzeRevision({ revision: source, parsed, model: {
      async extract() {
        return { concepts: [], requirements: [
          { summary: mobility, kind: 'requirement', evidence: quoteFrom(source, terminalSection, mobility) },
        ] };
      },
    } });
    assert.equal(result.requirements[0].classification, classification, source.documentId);
    assert.equal(result.requirements[0].normative, classification === 'requirement', source.documentId);
  }
});

test('keeps explicit multipart citations unresolved until the counterpart is a verified publication', async () => {
  const invalid = [
    { ...counterparty, publishedAt: undefined },
    { ...counterparty, revision: revision({ documentId: radio.documentId, code: radio.code, downloadUrl: 'https://example.net/report' }) },
    { ...counterparty, revision: { ...radio, revisionId: 'incorrect' } },
  ];
  for (const publications of [[], ...invalid.map((item) => [item])]) {
    const result = await analyzeRevision({ revision: terminal, parsed, relatedPublications: publications, model: emptyModel });
    assert.deepEqual(result.relationships, []);
    assert.deepEqual(result.unresolvedReferences.map(({ code, documentId }) => [code, documentId]),
      [['TS 38.101-1', 'ts-38-101-01']]);
    assert.equal(result.unresolvedReferences[0].evidence.location.start, referenceStart);
  }
  const result = await analyzeRevision({ revision: terminal, parsed, relatedPublications: [counterparty],
    model: emptyModel, budget: { maxCandidateChunks: 0 } });
  assert.deepEqual(result.unresolvedReferences, []);
  assert.deepEqual(result.relationships.map(({ type, inferred, targetRevisionId, targetEvidence }) =>
    [type, inferred, targetRevisionId, targetEvidence]), [['explicit-citation', false, radio.revisionId, null]]);
});

test('inferred relationships require evidence in both supplied endpoints', async () => {
  const other = section('Timing vocabulary unrelated to scoring.', 'clause-3');
  const sourceEvidence = quoteFrom(terminal, terminalSection, mobility);
  const targetEvidence = quoteFrom(radio, radioSection, 'mobility uses radio measurements');
  const result = await analyzeRevision({
    revision: terminal, parsed,
    relatedPublications: [{ ...counterparty, sections: [other, radioSection] }],
    budget: { maxCandidateChunks: 1 },
    model: { async extract({ task }) {
      if (task === 'knowledge') return { concepts: [], requirements: [] };
      return { relationships: [
        { type: 'functional-dependency', description: 'Radio measurement supports terminal mobility.', sourceEvidence, targetEvidence },
        { type: 'complements', description: 'Uses a near match.', sourceEvidence,
          targetEvidence: { ...targetEvidence, quote: 'mobility uses bogus measurements' } },
        { type: 'revises-replaces', description: 'Targets an unsent clause.', sourceEvidence,
          targetEvidence: quoteFrom(radio, other, 'Timing vocabulary') },
        { type: 'complements', description: 'Targets an unverified edition.', sourceEvidence,
          targetEvidence: { ...targetEvidence, revisionId: 'unpublished' } },
        { type: 'explicit-citation', description: 'An inference cannot claim citation status.', sourceEvidence, targetEvidence },
      ] };
    } },
  });
  assert.deepEqual(result.relationships.map(({ type, inferred }) => [type, inferred]),
    [['explicit-citation', false], ['functional-dependency', true]]);
  assert.equal(result.relationships[1].targetEvidence.location.anchors[0].item, 4);
  assert.equal(result.coverage.omitted.relationships, 4);
  assert.equal(result.coverage.relationshipRequests, 1);
});

test('blocks a revision when a scheduled request times out or has an invalid envelope', async () => {
  await assert.rejects(analyzeRevision({ revision: terminal, parsed, budget: { timeoutMs: 10 },
    model: { extract: () => new Promise(() => {}) } }), { code: 'analysis-timeout' });
  await assert.rejects(analyzeRevision({ revision: terminal, parsed,
    model: { extract: async () => ({ concepts: [], requirements: 'wrong type' }) } }), { code: 'analysis-response' });
  const capture = [];
  await assert.rejects(analyzeRevision({
    revision: terminal, parsed: { sections: [terminalSection, section('z'.repeat(200), 'clause-2')], references: [] },
    budget: { maxSectionChars: 50, maxInputChars: 350 }, model: { async extract(input) {
      capture.push(input.sections[0].sectionId);
      if (capture.includes('clause-2')) throw new Error('provider unavailable');
      return { concepts: [], requirements: [] };
    } },
  }), { code: 'analysis-request' });
  assert.deepEqual([...new Set(capture)], ['clause-1', 'clause-2']);
});

test('covers all source offsets with bounded requests and rejects an insufficient cap upfront', async () => {
  const original = section('Terminal 🛰️ \\ "signal"\n'.repeat(16));
  const seen = Array.from({ length: original.text.length }, () => false);
  const limits = { maxSectionChars: 48, maxInputChars: 350, maxRequests: 100 };
  let requests = 0;
  const model = { async extract({ sections, candidates }) {
    requests += 1;
    assert.ok(JSON.stringify({ sections, candidates }).length <= limits.maxInputChars);
    for (const { start, text } of sections) {
      assert.ok(text.length <= limits.maxSectionChars);
      assert.equal(original.text.slice(start, start + text.length), text);
      assert.doesNotMatch(text, /[\uD800-\uDBFF]$|^[\uDC00-\uDFFF]/);
      seen.fill(true, start, start + text.length);
    }
    return { concepts: [], requirements: [] };
  } };
  const input = { revision: terminal, parsed: { sections: [original], references: [] }, model };
  const result = await analyzeRevision({ ...input, budget: limits });
  assert.ok(seen.every(Boolean));
  assert.ok(requests > 1);
  assert.equal(result.coverage.processedSections, 1);
  requests = 0;
  await assert.rejects(analyzeRevision({ ...input, budget: { ...limits, maxRequests: 1 } }), { code: 'analysis-budget' });
  assert.equal(requests, 0);
});

test('sends a server-configured structured request and rejects unsafe provider responses', async () => {
  const env = { WIKI_LLM_MODEL: 'test-standards', WIKI_LLM_BASE_URL: 'https://model.example/v1', OPENAI_API_KEY: 'unit-token' };
  const model = createStandardsModel({ env, fetch: async (url, options) => {
    assert.equal(String(url), 'https://model.example/v1/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer unit-token');
    assert.equal(options.redirect, 'error');
    const request = JSON.parse(options.body);
    assert.equal(request.model, 'test-standards');
    assert.equal(request.response_format.type, 'json_schema');
    assert.equal(request.response_format.json_schema.strict, true);
    assert.equal(request.response_format.json_schema.schema.additionalProperties, false);
    assert.equal(JSON.parse(request.messages[1].content).sections[0].text, mobility);
    assert.equal(request.max_completion_tokens, 64);
    assert.equal('reasoning_effort' in request, false);
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{"concepts":[],"requirements":[]}' } }] });
  }, maxOutputTokens: 64 });
  const sections = [{ documentId: terminal.documentId, revisionId: terminal.revisionId, sectionId: 'clause-1', start: 0, text: mobility }];
  assert.deepEqual(await model.extract({ task: 'knowledge', sections, candidates: [] }), { concepts: [], requirements: [] });
  const reasoned = createStandardsModel({
    env: { ...env, WIKI_LLM_REASONING_EFFORT: 'none' },
    fetch: async (_url, options) => {
      assert.equal(JSON.parse(options.body).reasoning_effort, 'none');
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{"concepts":[],"requirements":[]}' } }] });
    },
  });
  assert.deepEqual(await reasoned.extract({ task: 'knowledge', sections, candidates: [] }), { concepts: [], requirements: [] });
  const fail = createStandardsModel({ env, fetch: async () => Response.json({
    choices: [{ finish_reason: 'length', message: { content: '{"concepts":[],"requirements":[]}' } }],
  }) });
  await assert.rejects(fail.extract({ task: 'knowledge', sections, candidates: [] }), { code: 'analysis-response' });
  const nonPublic = createStandardsModel({ env, fetch: async () => new Response('unit-token', { status: 403 }) });
  await assert.rejects(nonPublic.extract({ task: 'knowledge', sections, candidates: [] }),
    (error) => error.code === 'analysis-request' && !error.message.includes('unit-token'));
  const bounded = createStandardsModel({ env, maxResponseBytes: 5, fetch: async () => new Response('longer') });
  await assert.rejects(bounded.extract({ task: 'knowledge', sections, candidates: [] }), { code: 'analysis-response' });
});

test('rejects an offset-free quote repeated across overlapping chunks in a single request', async () => {
  const repeated = section('a'.repeat(8) + 'Signal' + 'b'.repeat(28) + 'Signal' + 'c'.repeat(10));
  const proposal = { ...quoteFrom(terminal, repeated, 'Signal'), start: null, end: null };
  const result = await analyzeRevision({
    revision: terminal, parsed: { sections: [repeated] }, budget: { maxSectionChars: 48 },
    model: { extract: async () => ({
      concepts: [{ name: 'Signal', summary: 'This summary has two possible anchors.', evidence: proposal }], requirements: [],
    }) },
  });
  assert.deepEqual(result.concepts, []);
  assert.equal(result.coverage.omitted.concepts, 1);
});

test('a narrow comparison budget still analyzes all source text and preserves explicit citations', async () => {
  const result = await analyzeRevision({
    revision: terminal, parsed, model: emptyModel, budget: { maxInputChars: 270 },
    relatedPublications: [{ ...counterparty, sections: [section(radioSection.text, 'annex-heading-' + 'long-id-'.repeat(10))] }],
  });
  assert.equal(result.coverage.processedSections, 1);
  assert.equal(result.coverage.relationshipRequests, 0);
  assert.deepEqual(result.relationships.map(({ type }) => type), ['explicit-citation']);
});

test('an explicit ITU edition citation resolves only to the cited official edition', async () => {
  const sourceSection = section('See Report ITU-R M.2576-0.');
  const quote = 'ITU-R M.2576-0';
  const start = sourceSection.text.indexOf(quote);
  const cited = { sections: [sourceSection], references: [
    { authority: 'ITU-R', code: 'M.2576', sectionId: sourceSection.id, quote,
      locations: [{ start, end: start + quote.length }] },
  ] };
  const report = {
    authority: 'ITU-R', code: 'M.2576', documentId: 'itu-r-m2576', documentType: 'report', officialStatus: 'in_force',
    sourceUrl: 'https://www.itu.int/pub/R-REP-M.2576', downloadUrl: 'https://www.itu.int/dms_pub/example.pdf',
  };
  const first = revision({ ...report, version: 'M.2576-0', editionKey: 'first', releaseKey: '2024-02', officialStatus: 'superseded' });
  const later = revision({ ...report, version: 'M.2576-1', editionKey: 'later', releaseKey: '2026-02' });
  const publication = (edition) => ({ ...counterparty, revision: edition });
  const inputs = { revision: terminal, parsed: cited, model: emptyModel };
  const unresolved = await analyzeRevision({ ...inputs, relatedPublications: [publication(later)] });
  assert.deepEqual(unresolved.relationships, []);
  assert.equal(unresolved.unresolvedReferences[0].requestedVersion, 'M.2576-0');
  const resolved = await analyzeRevision({ ...inputs, relatedPublications: [publication(later), publication(first)] });
  assert.deepEqual(resolved.unresolvedReferences, []);
  assert.equal(resolved.relationships[0].targetRevisionId, first.revisionId);
});

test('rejects a quote whose location has no valid original coordinates', () => {
  const unanchored = { ...terminalSection, locations: [{
    kind: 'pdf', page: 0, item: 4, start: 0, end: terminalSection.text.length,
  }] };
  assert.equal(validateEvidence(quoteFrom(terminal, unanchored, mobility),
    [{ revision: terminal, sections: [unanchored] }]), null);
});

test('inherits an explicit informative annex marker and keeps a separate normative annex authoritative', async () => {
  const sections = [
    { ...section('Annex A\n(This annex does not form an integral part of this Recommendation.)\n' + mobility, 'annex-a'), title: 'Annex A' },
    { ...section('A.1 Signalling\n' + mobility, 'annex-a-clause-A.1'), title: 'Signalling' },
    { ...section('Annex B (normative): Procedures\n' + mobility, 'annex-b'), title: '(normative): Procedures' },
    { ...section('B.1 Radio\n' + mobility, 'annex-b-clause-B.1'), title: 'Radio' },
    { ...section('Annex C (informative): Illustration\n' + mobility, 'annex-c'), title: '(informative): Illustration' },
    { ...section('C.1 Timing\n' + mobility, 'annex-c-clause-C.1'), title: 'Timing' },
  ];
  const result = await analyzeRevision({ revision: terminal, parsed: { sections }, model: {
    async extract() {
      return { concepts: [], requirements: sections.map((subsection) =>
        ({ summary: mobility, kind: 'requirement', evidence: quoteFrom(terminal, subsection, mobility) })) };
    },
  } });
  assert.deepEqual(result.requirements.map(({ classification, normative }) => [classification, normative]),
    [['informative', false], ['informative', false], ['requirement', true], ['requirement', true],
      ['informative', false], ['informative', false]]);
});

test('rejects unverified source revisions before evidence extraction can start', async () => {
  const bad = [
    revision({ sourceUrl: 'https://example.net/standards/38.300' }),
    revision({ downloadUrl: 'https://example.net/38.300.zip', finalUrl: terminal.finalUrl }),
    revision({ finalUrl: 'https://example.net/38.300.zip' }),
    revision({ finalUrl: undefined }),
    revision({ documentId: 'ts-38-999' }),
    revision({ sha256: 'not-a-hash' }),
    revision({ editionKey: undefined }),
    { ...terminal, revisionId: 'wrong-revision' },
  ];
  let calls = 0;
  const model = { async extract(input) {
    calls += 1;
    return emptyModel.extract(input);
  } };
  for (const source of bad) {
    await assert.rejects(analyzeRevision({ revision: source, parsed, relatedPublications: [counterparty], model }),
      { code: 'analysis-input' });
  }
  assert.equal(calls, 0);
});

test('reports source and target sections that cannot fit the comparison input', async () => {
  const longId = 'x'.repeat(112);
  const longSource = section(terminalSection.text, longId);
  const longTarget = section(radioSection.text, longId);
  const result = await analyzeRevision({
    revision: terminal, parsed: { sections: [longSource], references: [{ ...reference, sectionId: longId }] },
    relatedPublications: [{ ...counterparty, sections: [longTarget] }],
    model: emptyModel, budget: { maxInputChars: 380 },
  });
  assert.equal(result.coverage.processedSections, 1);
  assert.equal(result.coverage.relationshipSourceSectionsExcluded, 1);
  assert.equal(result.coverage.relationshipTargetSectionsExcluded, 1);
  assert.equal(result.coverage.relationshipRequests, 0);
  assert.deepEqual(result.relationships.map(({ type }) => type), ['explicit-citation']);
});

test('does not read counterpart excerpts when knowledge has consumed the request budget', async () => {
  let counterpartReads = 0;
  const target = { ...radioSection, get text() {
    counterpartReads += 1;
    return radioSection.text;
  } };
  const result = await analyzeRevision({
    revision: terminal, parsed, model: emptyModel, budget: { maxRequests: 1 },
    relatedPublications: [{ ...counterparty, sections: [target] }],
  });
  assert.equal(counterpartReads, 0);
  assert.equal(result.coverage.relationshipRequests, 0);
  assert.equal(result.coverage.relationshipRequestBudgetExhausted, true);
  assert.deepEqual(result.relationships.map(({ type }) => type), ['explicit-citation']);
});
