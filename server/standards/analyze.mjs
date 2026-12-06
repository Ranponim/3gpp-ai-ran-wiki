import { evidenceRange, validateEvidence } from './evidence.mjs';
import { compareDefaultEditions, documentIdFor, revisionIdFor } from './identity.mjs';
import { inferredRelationshipTypes, requirementKinds } from './llm.mjs';
import { threeGppDocumentId } from './sources/3gpp.mjs';
import { budgetInteger, officialUrl, sourceError } from './sources/http.mjs';

const emptyInputSize = JSON.stringify({ sections: [], candidates: [] }).length;
const normativeStatuses = new Set(['active', 'approved', 'current', 'effective', 'in_force', 'published', 'valid']);
const studyStatuses = new Set(['draft', 'under_study', 'provisional', 'study', 'study_report', 'report']);
const commonWords = new Set(['the', 'and', 'from', 'this', 'that', 'which', 'with', 'when', 'they',
  'their', 'have', 'shall', 'should', 'must', 'system', 'section', 'specification', 'document', 'refer']);

function canonicalId(authority, code) {
  return authority === '3GPP' ? threeGppDocumentId(code) : documentIdFor(authority, code);
}

function officialRevision(revision) {
  return revision?.documentId && revision.documentId === canonicalId(revision.authority, revision.code)
    && nonempty(revision.editionKey) && typeof revision.sha256 === 'string'
    && /^[0-9a-f]{64}$/.test(revision.sha256) && revision.revisionId === revisionIdFor(revision)
    && officialUrl(revision.sourceUrl, revision.authority)
    && officialUrl(revision.downloadUrl, revision.authority)
    && officialUrl(revision.finalUrl, revision.authority);
}

function relatedRevisions(publications, documentId) {
  const byDocument = new Map();
  for (const publication of publications) {
    const revision = publication?.revision;
    if (!officialRevision(revision) || revision.documentId === documentId
      || typeof publication.publishedAt !== 'string' || !Number.isFinite(Date.parse(publication.publishedAt))
      || !Array.isArray(publication.sections) || !publication.sections.length) continue;
    const editions = byDocument.get(revision.documentId) ?? [];
    editions.push(publication);
    byDocument.set(revision.documentId, editions);
  }
  const edition = (publication) => ({
    ...publication.revision, officialStatus: publication.currentOfficialStatus ?? publication.revision.officialStatus,
  });
  for (const editions of byDocument.values()) {
    editions.sort((left, right) => compareDefaultEditions(edition(right), edition(left))
      || right.publishedAt.localeCompare(left.publishedAt)
      || right.revision.revisionId.localeCompare(left.revision.revisionId));
  }
  return byDocument;
}

function informativeSections(sections) {
  const informative = new Set();
  const informativeAnnexes = new Set();
  const marker = /^(?:(?:annex|appendix)\s+[\p{L}\d]+\s*[:–—-]?\s*)?(?:\(\s*informative\s*\)|informative(?:\s*[:–—-]|$))/iu;
  const exclusion = /^\(?this (?:annex|appendix) (?:is informative\b|does not form an integral part\b)/i;
  for (const { id, title, text } of sections) {
    const scope = /^(?:annex|appendix)-[^-]+/i.exec(id)?.[0];
    const heading = [title, ...text.split('\n', 2)];
    const marked = heading.some((line) => line && (marker.test(line.trim()) || exclusion.test(line.trim())));
    if (scope && (id === scope || /^-\d+$/.test(id.slice(scope.length)))) {
      if (marked) informativeAnnexes.add(scope);
      else informativeAnnexes.delete(scope);
    }
    if (marked || informativeAnnexes.has(scope)) informative.add(id);
  }
  return informative;
}

function classifyRequirement(kind, quote, revision, informative) {
  const documentType = revision.documentType?.toLowerCase();
  const status = revision.officialStatus?.trim().toLowerCase().replaceAll(/[ -]+/g, '_');
  if (kind === 'proposal' || ['tr', 'report'].includes(documentType)
    || revision.documentId.startsWith('tr-') || studyStatuses.has(status)) return 'study-proposal';
  const normativeType = revision.authority === '3GPP' ? documentType === 'ts' : documentType === 'recommendation';
  if (informative || !normativeType || !normativeStatuses.has(status)) return 'informative';
  if (kind === 'requirement' && /\b(?:shall|must|is required to|are required to)\b/i.test(quote)) return 'requirement';
  if (kind === 'recommendation' && /\b(?:should|is recommended|are recommended)\b/i.test(quote)) return 'recommendation';
  return 'informative';
}

function splitsSurrogate(text, boundary) {
  return /[\uD800-\uDBFF]/.test(text[boundary - 1] ?? '') && /[\uDC00-\uDFFF]/.test(text[boundary] ?? '');
}

function* sectionChunks({ revision, sections }, maxSectionChars, maxPayload, onExcluded) {
  const { documentId, revisionId } = revision;
  for (const { id: sectionId, text } of sections) {
    let start = 0;
    while (start < text.length) {
      const chunk = { documentId, revisionId, sectionId, start, text: '' };
      let size = Math.min(maxSectionChars, text.length - start);
      while (size > 0) {
        if (splitsSurrogate(text, start + size)) size -= 1;
        if (size === 0) break;
        chunk.text = text.slice(start, start + size);
        const cost = JSON.stringify(chunk).length;
        if (cost <= maxPayload) break;
        size -= Math.min(size, Math.max(1, Math.ceil((cost - maxPayload) / 2)));
      }
      if (size === 0) {
        if (onExcluded) {
          onExcluded();
          break;
        }
        throw sourceError('analysis-budget', 'Input budget cannot fit one anchored fragment');
      }
      yield chunk;
      if (start + size === text.length) break;
      let next = start + size - Math.min(200, Math.floor(size / 8));
      if (splitsSurrogate(text, next)) next += 1;
      start = next;
    }
  }
}

function* batchSections(source, maxSectionChars, maxPayload, onExcluded) {
  let batch = [];
  let size = 0;
  for (const chunk of sectionChunks(source, maxSectionChars, maxPayload, onExcluded)) {
    const cost = JSON.stringify(chunk).length;
    if (batch.length && size + cost + 1 > maxPayload) {
      yield batch;
      batch = [];
      size = 0;
    }
    size += cost + Number(batch.length > 0);
    batch.push(chunk);
  }
  if (batch.length) yield batch;
}

function words(text) {
  return new Set((text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu) ?? [])
    .filter((word) => !commonWords.has(word) && /\p{L}/u.test(word)));
}

function selectCandidates(sections, candidates, citedBySection, globallyCited, maxChunks, maxPayload) {
  const localWords = words(sections.map(({ text }) => text).join('\n'));
  const localCitations = new Set(sections.flatMap(({ sectionId }) => citedBySection.get(sectionId) ?? []));
  const matches = [];
  for (const candidate of candidates) {
    const { chunk, terms } = candidate;
    const local = localCitations.has(chunk.revisionId);
    let overlap = 0;
    for (const word of terms) if (localWords.has(word)) overlap += 1;
    if (overlap >= 2 || (local && overlap >= 1)) {
      matches.push({ ...candidate, local, cited: globallyCited.has(chunk.revisionId), overlap });
    }
  }
  matches.sort((left, right) => Number(right.local) - Number(left.local)
    || Number(right.cited) - Number(left.cited)
    || right.overlap - left.overlap);
  const selected = [];
  let size = 0;
  for (const { chunk, cost } of matches) {
    if (selected.length >= maxChunks) break;
    const combinedSize = size + cost + Number(selected.length > 0);
    if (combinedSize > maxPayload) continue;
    selected.push(chunk);
    size = combinedSize;
  }
  return selected;
}

function grounded(proposal, sent, parsedRevisions) {
  if (!proposal || Object.hasOwn(proposal, 'location')) return null;
  const { quote, start, end } = proposal;
  let match;
  for (const chunk of sent) {
    if (proposal.documentId !== chunk.documentId || proposal.revisionId !== chunk.revisionId
      || proposal.sectionId !== chunk.sectionId) continue;
    if (start == null && end == null && nonempty(quote)) {
      const first = chunk.text.indexOf(quote);
      if (first >= 0 && chunk.text.indexOf(quote, first + 1) >= 0) return null;
    }
    const range = evidenceRange(proposal, chunk.text, chunk.start);
    if (!range) continue;
    if (match && (match.start !== range.start || match.end !== range.end)) return null;
    match = range;
  }
  return match ? validateEvidence({ ...proposal, ...match }, parsedRevisions) : null;
}

async function extract(model, task, sections, candidates, timeoutMs, signal) {
  const controller = new AbortController();
  const requestSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  requestSignal.throwIfAborted();
  const timer = setTimeout(() => controller.abort(sourceError('analysis-timeout', 'Standards model request timed out')), timeoutMs);
  const aborted = Promise.withResolvers();
  const onAbort = () => aborted.reject(requestSignal.reason);
  requestSignal.addEventListener('abort', onAbort, { once: true });
  let result;
  try {
    result = await Promise.race([
      Promise.resolve().then(() => model.extract({ task, sections, candidates, signal: requestSignal })),
      aborted.promise,
    ]);
    requestSignal.throwIfAborted();
  } catch (error) {
    if (requestSignal.aborted) requestSignal.throwIfAborted();
    if (['analysis-timeout', 'analysis-response', 'analysis-request'].includes(error?.code)) throw error;
    throw sourceError('analysis-request', `Standards model ${task} request failed`);
  } finally {
    clearTimeout(timer);
    requestSignal.removeEventListener('abort', onAbort);
  }
  const fields = task === 'knowledge' ? ['concepts', 'requirements'] : ['relationships'];
  if (!result || typeof result !== 'object' || !fields.every((key) => Array.isArray(result[key]))) {
    throw sourceError('analysis-response', `Invalid standards model ${task} response`);
  }
  return result;
}

function edge(type, sourceEvidence, target, targetEvidence = null, description = null) {
  return {
    type, inferred: targetEvidence !== null, description,
    sourceDocumentId: sourceEvidence.documentId, sourceRevisionId: sourceEvidence.revisionId,
    targetDocumentId: target.documentId, targetRevisionId: target.revisionId,
    sourceEvidence, targetEvidence,
  };
}

function nonempty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function retain(output, item, seen, label, evidence, counterpart) {
  const coordinates = (anchor) => anchor && [anchor.revisionId, anchor.sectionId, anchor.location.start, anchor.location.end];
  const key = JSON.stringify([label, coordinates(evidence), coordinates(counterpart)]);
  if (!seen.has(key)) {
    seen.add(key);
    output.push(item);
  }
}

export async function analyzeRevision({
  revision, parsed, relatedPublications = [], model, budget = {}, signal,
}) {
  const {
    maxSectionChars = 5000, maxInputChars = 24_000, maxRequests = 128,
    maxRelationshipRequests = 24, maxCandidateChunks = 5, timeoutMs = 45_000,
  } = budget;
  budgetInteger(maxSectionChars, 'maxSectionChars', 2);
  budgetInteger(maxInputChars, 'maxInputChars', emptyInputSize + 1);
  budgetInteger(maxRequests, 'maxRequests', 0);
  budgetInteger(maxRelationshipRequests, 'maxRelationshipRequests', 0);
  budgetInteger(maxCandidateChunks, 'maxCandidateChunks', 0);
  budgetInteger(timeoutMs, 'timeoutMs', 1);
  if (!officialRevision(revision)) {
    throw sourceError('analysis-input', 'Standards analysis requires a verified official revision');
  }
  if (typeof model?.extract !== 'function') throw sourceError('analysis-config', 'A standards extraction model is required');
  if (!parsed?.sections?.length || parsed.sections.some(({ text }) => !nonempty(text))) {
    throw sourceError('analysis-input', 'Standards analysis requires parsed section text');
  }
  signal?.throwIfAborted();

  const source = { revision, sections: parsed.sections };
  const reports = [source];
  const payloadLimit = maxInputChars - emptyInputSize;
  const sourceBatches = [];
  for (const batch of batchSections(source, maxSectionChars, payloadLimit)) {
    if (sourceBatches.length >= maxRequests) {
      throw sourceError('analysis-budget', 'Request budget cannot cover every source section');
    }
    sourceBatches.push(batch);
  }

  const concepts = [];
  const requirements = [];
  const relationships = [];
  const unresolvedReferences = [];
  const omitted = { concepts: 0, requirements: 0, relationships: 0, references: 0 };
  const coverage = {
    totalSections: source.sections.length, processedSections: 0, knowledgeRequests: 0, relationshipRequests: 0,
    relationshipBatchesWithoutCandidates: 0, relationshipBatchesOverBudget: 0, relationshipCandidateChunks: 0,
    relationshipSourceSectionsExcluded: 0, relationshipTargetSectionsExcluded: 0, relationshipRequestBudgetExhausted: false,
    omitted,
  };
  const seen = { concepts: new Set(), requirements: new Set(), relationships: new Set() };
  const published = relatedRevisions(relatedPublications, revision.documentId);
  const counterparts = new Map([...published.values()].map(([publication]) => [publication.revision.revisionId, publication]));
  const citedBySection = new Map();
  const globallyCited = new Set();

  for (const reference of parsed.references ?? []) {
    const { authority, code, sectionId, quote, locations } = reference;
    const documentId = canonicalId(authority, code);
    if (documentId === revision.documentId) continue;
    const start = locations?.[0]?.start;
    const end = locations?.at(-1)?.end;
    const evidence = documentId && Number.isSafeInteger(start) && Number.isSafeInteger(end)
      && validateEvidence({ documentId: revision.documentId, revisionId: revision.revisionId,
        sectionId, quote, start, end }, reports);
    if (!evidence) {
      omitted.references += 1;
      continue;
    }
    const suffix = authority !== '3GPP' && quote.match(/\s*-\s*(\d+)$/)?.[1];
    const requestedVersion = suffix ? `${code}-${suffix}` : null;
    const available = published.get(documentId) ?? [];
    const target = requestedVersion ? available.find(({ revision: candidate }) =>
      candidate.version?.replace(/\s+/g, '').toUpperCase() === requestedVersion.toUpperCase()) : available[0];
    if (target) {
      const targetId = target.revision.revisionId;
      counterparts.set(targetId, target);
      globallyCited.add(targetId);
      const citations = citedBySection.get(sectionId) ?? [];
      citations.push(targetId);
      citedBySection.set(sectionId, citations);
      const item = edge('explicit-citation', evidence, target.revision);
      retain(relationships, item, seen.relationships, [item.type, item.targetRevisionId], evidence);
    } else {
      unresolvedReferences.push({ authority, code, documentId, evidence, ...(requestedVersion && { requestedVersion }) });
    }
  }

  const informative = informativeSections(source.sections);
  for (const sections of sourceBatches) {
    const result = await extract(model, 'knowledge', sections, [], timeoutMs, signal);
    coverage.knowledgeRequests += 1;
    for (const item of result.concepts) {
      const evidence = grounded(item?.evidence, sections, reports);
      if (!evidence || !nonempty(item.name) || !nonempty(item.summary)) {
        omitted.concepts += 1;
        continue;
      }
      retain(concepts, { name: item.name.trim(), summary: item.summary.trim(), evidence },
        seen.concepts, item.name.trim().toLowerCase(), evidence);
    }
    for (const item of result.requirements) {
      const evidence = grounded(item?.evidence, sections, reports);
      if (!evidence || !nonempty(item.summary) || !requirementKinds.includes(item.kind)) {
        omitted.requirements += 1;
        continue;
      }
      const summary = item.summary.trim();
      const classification = classifyRequirement(item.kind, evidence.quote, revision, informative.has(evidence.sectionId));
      const normative = classification === 'requirement' || classification === 'recommendation';
      retain(requirements, { summary, classification, normative, evidence },
        seen.requirements, [classification, summary], evidence);
    }
  }
  coverage.processedSections = coverage.totalSections;

  const relationshipBudget = Math.min(maxRelationshipRequests, maxRequests - coverage.knowledgeRequests);
  const comparisonEnabled = counterparts.size > 0 && maxCandidateChunks > 0;
  coverage.relationshipRequestBudgetExhausted = comparisonEnabled && relationshipBudget === 0;
  if (comparisonEnabled && relationshipBudget > 0) {
    // Reserve part of each comparison input for the counterpart excerpts.
    const sourceLimit = Math.ceil(payloadLimit / 2);
    const candidateLimit = payloadLimit - sourceLimit;
    const comparisons = [];
    const candidates = [];
    const targets = [...counterparts.values()].sort((left, right) =>
      left.revision.documentId.localeCompare(right.revision.documentId)
      || left.revision.revisionId.localeCompare(right.revision.revisionId));
    const excludeSource = () => { coverage.relationshipSourceSectionsExcluded += 1; };
    const excludeTarget = () => { coverage.relationshipTargetSectionsExcluded += 1; };
    for (const publication of targets) {
      for (const chunk of sectionChunks(publication, maxSectionChars, candidateLimit, excludeTarget)) {
        candidates.push({ chunk, cost: JSON.stringify(chunk).length, terms: words(chunk.text) });
      }
    }
    for (const sections of batchSections(source, maxSectionChars, sourceLimit, excludeSource)) {
      if (comparisons.length >= relationshipBudget) {
        coverage.relationshipBatchesOverBudget += 1;
        coverage.relationshipRequestBudgetExhausted = true;
        continue;
      }
      const remaining = maxInputChars - JSON.stringify({ sections, candidates: [] }).length;
      const selected = selectCandidates(sections, candidates, citedBySection, globallyCited, maxCandidateChunks, remaining);
      if (selected.length === 0) coverage.relationshipBatchesWithoutCandidates += 1;
      else comparisons.push({ sections, selected });
    }
    for (const { sections, selected } of comparisons) {
      const result = await extract(model, 'relationships', sections, selected, timeoutMs, signal);
      coverage.relationshipRequests += 1;
      coverage.relationshipCandidateChunks += selected.length;
      for (const item of result.relationships) {
        const sourceEvidence = grounded(item?.sourceEvidence, sections, reports);
        const targetEvidence = grounded(item?.targetEvidence, selected, targets);
        if (!sourceEvidence || !targetEvidence || !inferredRelationshipTypes.includes(item.type)
          || !nonempty(item.description)) {
          omitted.relationships += 1;
          continue;
        }
        const target = counterparts.get(targetEvidence.revisionId).revision;
        const relation = edge(item.type, sourceEvidence, target, targetEvidence, item.description.trim());
        retain(relationships, relation, seen.relationships, item.type, sourceEvidence, targetEvidence);
      }
    }
  }
  return { concepts, requirements, relationships, unresolvedReferences, coverage };
}
