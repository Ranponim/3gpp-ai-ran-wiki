import { compareDefaultEditions, compareEditions, compareReleases, documentIdFor } from './identity.mjs';
import { threeGppAdapter, threeGppDocumentId } from './sources/3gpp.mjs';
import { ituAdapter } from './sources/itu.mjs';
import { budgetInteger, createOfficialRequester, officialUrl, sourceError } from './sources/http.mjs';
import { classifyRan } from './ran-scope.mjs';

export const officialAdapters = { '3GPP': threeGppAdapter, 'ITU-R': ituAdapter, 'ITU-T': ituAdapter };
const day = 24 * 60 * 60 * 1000;
const supportedDocumentTypes = new Set(['ts', 'tr', 'recommendation', 'report']);
const activeJobStatuses = new Set(['queued', 'running', 'retry']);

function authorityFor(authority, code) {
  const name = String(authority ?? '').trim().toUpperCase();
  return name === 'ITU' ? String(code).match(/^ITU-[RT]\b/i)?.[0].toUpperCase() : name;
}

function adapterFor(adapters, authority) {
  return adapters[authority] ?? (/^ITU-[RT]$/.test(authority) ? adapters.ITU : undefined);
}

function canonicalDocumentId(authority, code) {
  return authority === '3GPP' ? threeGppDocumentId(code) : documentIdFor(authority, code);
}

export function classifyCandidate(metadata, enabledTracks = ['6g']) {
  const { authority, code, sourceUrl, documentType, scopeEvidence, title = '', scope = '' } = metadata;
  const tracks = new Set(enabledTracks);
  if (!canonicalDocumentId(authority, code) || !officialUrl(sourceUrl, authority)
      || !supportedDocumentTypes.has(String(documentType).toLowerCase())) return null;
  const ran = tracks.has('ran') ? classifyRan(metadata) : null;

  if (tracks.has('6g')) {
    if (scopeEvidence?.track === '6g' && officialUrl(scopeEvidence.url, authority)
        && ['work-item', 'official-list'].includes(scopeEvidence.kind)) {
      return { track: '6g', reason: metadata.reason, ...ran };
    }
    if (/\b(?:6G|IMT(?:[\s\u2010-\u2015-]+|\s+for\s+)2030)\b/i.test(`${title} ${scope}`)) {
      return { track: '6g', reason: 'Explicit 6G or IMT-2030 scope in official metadata', ...ran };
    }
  }
  return ran && { track: 'ran', reason: 'RAN protocol scope in official 3GPP metadata', ...ran };
}

export async function resolveCitation(citation, { adapters = officialAdapters, ...options } = {}) {
  const authority = authorityFor(citation.authority, citation.code);
  return await adapterFor(adapters, authority)?.resolveCitation?.({ ...citation, authority }, options) ?? null;
}

function editionIdentity({ documentId, editionKey }) {
  return JSON.stringify([documentId, editionKey]);
}

function chronologicalOrder(left, right) {
  if (left.authority === '3GPP' && right.authority === '3GPP') {
    const unpublishedRelease = Number(left.releaseKey === 'draft') - Number(right.releaseKey === 'draft');
    return -unpublishedRelease || compareReleases(left, right) || compareEditions(left, right);
  }
  return compareEditions(left, right);
}

function editionsToTrack(editions, hasPrevious, authority) {
  const byDate = [...editions].sort((left, right) => chronologicalOrder(right, left));
  if (!hasPrevious || byDate.length === 0) return byDate.slice(0, 1);
  const defaultEdition = byDate.reduce((best, edition) =>
    compareDefaultEditions(edition, best) > 0 ? edition : best);
  const selected = new Set([byDate[0], defaultEdition]);
  if (authority === '3GPP') {
    const releases = new Set();
    for (const edition of byDate) {
      if (releases.has(edition.releaseKey)) continue;
      releases.add(edition.releaseKey);
      selected.add(edition);
    }
  }
  return [...selected];
}

function citationPlaceholder(citation, authority, documentId) {
  const adapter = adapterFor(officialAdapters, authority);
  const placeholder = adapter?.candidateFromLegacy({
    body: authority, id: documentId, code: citation.code, docType: citation.documentType,
  });
  return placeholder ? {
    ...placeholder, status: 'candidate', track: 'unclassified',
    reason: 'Cited document pending official metadata verification',
  } : null;
}

export async function collectEditions({
  store, adapters = officialAdapters, enabledTracks = ['6g'], budget = {}, fetchPage, signal,
  citations = [], now = Date.now(),
}) {
  const {
    includeLegacy = true, maxCandidates = 100, maxCitations = 50, maxDownloads = 20,
    maxRechecks = 4, recheckAfterMs = 7 * day, maxPageBytes, maxRequests = 200,
  } = budget;
  budgetInteger(maxCandidates, 'maxCandidates', 0);
  budgetInteger(maxCitations, 'maxCitations', 0);
  budgetInteger(maxDownloads, 'maxDownloads', 0);
  budgetInteger(maxRechecks, 'maxRechecks', 0);
  budgetInteger(recheckAfterMs, 'recheckAfterMs', 1);
  const checkedAt = typeof now === 'number' ? now : new Date(now).getTime();
  budgetInteger(checkedAt, 'now', 0);

  const requester = createOfficialRequester({ ...budget, fetchPage, signal });
  const options = { fetchPage, requester, signal, maxPageBytes };
  const errors = [];
  const candidates = [];
  const jobs = [];
  const known = new Map(store.listCandidates().map((candidate) => [candidate.documentId, candidate]));

  function report(authority, stage, error, documentId) {
    if (signal?.aborted) signal.throwIfAborted();
    errors.push({ authority, stage, documentId, code: error.code ?? 'SOURCE_FAILURE', message: error.message });
  }

  function save(candidate) {
    const saved = store.upsertCandidate(candidate);
    known.set(saved.documentId, saved);
    candidates.push(saved);
    return saved;
  }

  function admit(candidate) {
    const previous = known.get(candidate.documentId);
    if (candidate.scopeEvidence?.track === 'ran' && previous?.ranMetadataChecked) return previous;
    return save(classify(candidate, previous));
  }

  function classify(candidate, previous, reviewed = false) {
    const scope = classifyCandidate(candidate, enabledTracks);
    if (previous?.status === 'admitted' && ['6g', 'legacy'].includes(previous.track) && scope?.track === 'ran') {
      return { ...candidate, ...scope, ...previous, ranLayers: scope.ranLayers, ranSectionOnly: scope.ranSectionOnly };
    }
    if (scope) return { ...candidate, ...scope, status: 'admitted' };
    if (previous?.status === 'admitted' && !(reviewed && previous.track === 'ran')) {
      return { ...candidate, track: previous.track, reason: previous.reason, status: previous.status };
    }
    return { ...candidate, track: 'unclassified', status: 'candidate', ranLayers: undefined, ranSectionOnly: undefined };
  }

  const legacyIds = new Set();
  if (includeLegacy) {
    for (const spec of store.getLegacyState().specs) {
      legacyIds.add(spec.id);
      const candidate = adapterFor(adapters, spec.body)?.candidateFromLegacy?.(spec);
      if (!candidate) continue;
      const previous = known.get(candidate.documentId);
      if (previous?.status !== 'admitted') {
        save({ ...previous, ...candidate });
      } else if (!previous.documentType) {
        save({ ...candidate, ...previous });
      }
    }
  }

  const tracks = new Set(enabledTracks);
  const needsRanReview = (candidate) => tracks.has('ran')
    && (!candidate.ranMetadataChecked || checkedAt - (candidate.ranMetadataCheckedAt ?? 0) >= recheckAfterMs)
    && (candidate.track === 'ran' || candidate.scopeEvidence?.track === 'ran')
    && adapterFor(adapters, candidate.authority)?.reviewCandidate;
  const isTracked = ({ documentId, status, track, authority }) => status === 'admitted'
    && (track === 'legacy' || legacyIds.has(documentId) || tracks.has(track))
    && adapterFor(adapters, authority)?.listEditions;
  const priorCursor = store.getDiscoveryCursor() ?? {};
  const visitedAdapters = new Set();
  const catalogues = [];
  for (const [authority, adapter] of Object.entries(adapters)) {
    if (!adapter.discover || visitedAdapters.has(adapter)) continue;
    visitedAdapters.add(adapter);
    for (const track of tracks) {
      catalogues.push({ authority, adapter, track, key: JSON.stringify([authority, track]) });
    }
  }
  const references = new Map();
  for (const citation of maxCitations > 0 ? citations : []) {
    const authority = authorityFor(citation.authority, citation.code);
    const documentId = canonicalDocumentId(authority, citation.code);
    if (documentId && !references.has(documentId)) {
      references.set(documentId, { citation, authority, documentId });
    }
  }
  const distinctCitations = [...references.values()];
  const canResolve = ({ authority, documentId }) => known.get(documentId)?.status !== 'admitted'
    && Boolean(adapterFor(adapters, authority)?.resolveCitation);
  const hasCitations = distinctCitations.some(canResolve);
  const canScout = catalogues.length > 0 || hasCitations;
  const isDiscoveryTarget = (candidate) => isTracked(candidate) || needsRanReview(candidate);
  const hasTrackedDocuments = maxCandidates > 0 && [...known.values()].some(isDiscoveryTarget);
  const alternate = hasTrackedDocuments && maxRequests > 0 && maxRequests <= 2 && canScout;
  const catalogueTurn = alternate && priorCursor.catalogueTurn;
  const reserved = hasTrackedDocuments && !catalogueTurn ? Math.max(2, Math.ceil(maxRequests / 2)) : 0;
  const catalogueRequester = requester.withLimit(Math.max(0, maxRequests - reserved));
  const catalogueOptions = { ...options, requester: catalogueRequester };
  const continuations = { ...priorCursor.continuations };
  let nextCatalogue = priorCursor.nextCatalogue;
  let nextCitation = priorCursor.nextCitation;

  async function scanCatalogues() {
    const first = Math.max(0, catalogues.findIndex(({ key }) => key === nextCatalogue));
    for (let offset = 0; offset < catalogues.length && !catalogueRequester.exhausted; offset += 1) {
      const index = (first + offset) % catalogues.length;
      const { authority, adapter, track, key } = catalogues[index];
      nextCatalogue = catalogues[(index + 1) % catalogues.length].key;
      try {
        signal?.throwIfAborted();
        const discovered = await adapter.discover({
          track, ...catalogueOptions, continuation: continuations[key],
          onContinuation: (next) => {
            if (next == null) delete continuations[key];
            else continuations[key] = next;
          },
          onError: (error) => report(authority, 'discover', error),
        });
        for (const candidate of discovered ?? []) admit(candidate);
      } catch (error) {
        report(authority, 'discover', error);
      }
    }
  }

  async function scanCitations() {
    const first = Math.max(0, distinctCitations.findIndex(({ documentId }) => documentId === nextCitation));
    let count = 0;
    for (let offset = 0; offset < distinctCitations.length && count < maxCitations; offset += 1) {
      const index = (first + offset) % distinctCitations.length;
      const reference = distinctCitations[index];
      const { citation, authority, documentId } = reference;
      const previous = known.get(documentId);
      if (previous?.status === 'admitted') continue;
      count += 1;
      let candidate;
      const scoutingAvailable = !catalogueRequester.exhausted;
      if (scoutingAvailable) nextCitation = distinctCitations[(index + 1) % distinctCitations.length].documentId;
      if (scoutingAvailable && canResolve(reference)) {
        try {
          candidate = await resolveCitation(citation, {
            adapters, ...catalogueOptions, onError: (error) => report(authority, 'citation', error, documentId),
          });
        } catch (error) {
          report(authority, 'citation', error, documentId);
        }
      }
      if (candidate) admit(candidate);
      else if (!previous) {
        const placeholder = citationPlaceholder(citation, authority, documentId);
        if (placeholder) save(placeholder);
      }
    }
  }

  const sharedScouting = catalogues.length > 0 && hasCitations && !catalogueRequester.exhausted;
  const citationsFirst = sharedScouting && Boolean(priorCursor.citationsFirst);
  if (citationsFirst) await scanCitations();
  await scanCatalogues();
  if (!citationsFirst) await scanCitations();
  if (canScout && maxRequests > 0) {
    store.setDiscoveryCursor({
      catalogueTurn: alternate && !catalogueTurn,
      citationsFirst: sharedScouting ? !citationsFirst : priorCursor.citationsFirst,
      nextCatalogue, nextCitation, continuations,
    });
  }

  const tracked = [...known.values()].filter(isDiscoveryTarget)
    .sort((left, right) => (left.lastDiscoveryAt ?? -1) - (right.lastDiscoveryAt ?? -1)
      || Number(left.track === 'legacy') - Number(right.track === 'legacy'));
  const pending = [];
  for (const { lastDiscoveryAt: _previousCheck, editionContinuation, ...startingCandidate } of tracked.slice(0, maxCandidates)) {
    if (requester.exhausted) break;
    const { documentId, authority } = startingCandidate;
    let candidate = startingCandidate;
    const adapter = adapterFor(adapters, authority);
    if (needsRanReview(candidate)) {
      try {
        const metadata = await adapter.reviewCandidate(candidate, {
          ...options, redirectContinuation: candidate.ranMetadataRedirect,
        });
        candidate = save(classify({
          ...candidate, ...metadata, ranMetadataChecked: true, ranMetadataCheckedAt: checkedAt,
          ranMetadataRedirect: undefined, lastDiscoveryAt: checkedAt,
        }, candidate, true));
      } catch (error) {
        store.upsertCandidate({
          ...candidate, lastDiscoveryAt: checkedAt,
          ranMetadataRedirect: error.redirectContinuation ?? candidate.ranMetadataRedirect,
        });
        if (error.code !== 'REQUEST_BUDGET') report(authority, 'metadata', error, documentId);
        continue;
      }
      if (requester.exhausted || !isTracked(candidate)) continue;
    }
    let editions;
    let officialMetadata;
    let nextEditionContinuation = editionContinuation;
    try {
      signal?.throwIfAborted();
      editions = await adapter.listEditions(candidate, {
        ...options,
        previousEdition: (editionKey) => store.getEdition(documentId, editionKey),
        continuation: editionContinuation,
        onContinuation: (next) => { nextEditionContinuation = next; },
        onError: (error) => report(authority, 'editions', error, documentId),
        onMetadata: (metadata) => { officialMetadata = metadata; },
      });
    } catch (error) {
      report(authority, 'editions', error, documentId);
    }
    const updated = { ...candidate, ...officialMetadata, editionContinuation: nextEditionContinuation, lastDiscoveryAt: checkedAt };
    const revalidated = officialMetadata && candidate.track === 'ran' ? classify(updated, candidate, true) : updated;
    store.upsertCandidate(revalidated);
    if (!editions || !isTracked(revalidated)) continue;
    if (officialMetadata && candidate.track === 'ran') {
      const { track, status, reason, ranLayers, ranSectionOnly } = revalidated;
      editions = editions.map((edition) => ({ ...edition, track, status, reason, ranLayers, ranSectionOnly }));
    }

    const storedEditions = new Map();
    for (const edition of editions) {
      const previous = store.getEdition(documentId, edition.editionKey);
      if (!previous) continue;
      storedEditions.set(edition.editionKey, previous);
      store.refreshEdition(edition);
    }
    // Refresh known metadata immediately and rank acquisitions once the selector sweep is complete.
    if (nextEditionContinuation) continue;
    const available = editions.filter(({ sourceAvailable }) => sourceAvailable !== false);
    for (const edition of editionsToTrack(available, storedEditions.size > 0, authority)) {
      const previous = storedEditions.get(edition.editionKey);
      const oldUrl = previous?.lastResult?.downloadUrl ?? previous?.downloadUrl;
      const changed = previous && (previous.sourceAvailable === false || oldUrl !== edition.downloadUrl
        || (edition.validators?.etag && previous.lastResult?.validators?.etag !== edition.validators.etag));
      const due = previous && (previous.lastCheckedAt == null || checkedAt - previous.lastCheckedAt >= recheckAfterMs);
      if (!previous || changed || due) {
        pending.push({ edition, recheck: Boolean(previous), lastCheckedAt: previous?.lastCheckedAt ?? 0 });
      }
    }
  }

  const openJobs = new Set(store.listJobs().filter(({ status }) => activeJobStatuses.has(status))
    .map(({ edition }) => editionIdentity(edition)));
  pending.sort((left, right) => Number(left.recheck) - Number(right.recheck)
    || left.lastCheckedAt - right.lastCheckedAt);
  let rechecks = 0;
  for (const item of pending) {
    if (jobs.length >= maxDownloads) break;
    if (openJobs.has(editionIdentity(item.edition))) continue;
    if (item.recheck && rechecks >= maxRechecks) continue;
    const job = store.enqueueEdition(item.edition, { recheck: item.recheck, now: checkedAt });
    if (job) {
      jobs.push(job);
      if (item.recheck) rechecks += 1;
    }
  }
  return { candidates, jobs, errors, requests: requester.requests };
}

function safeFilename(value, format) {
  const name = value?.split(/[/\\]/).at(-1)?.trim();
  return name && /^[^\x00-\x1f\x7f]{1,255}$/.test(name) && name.toLowerCase().endsWith(`.${format}`) ? name : null;
}

function urlFilename(url) {
  const segment = new URL(url).pathname.split('/').at(-1);
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function dispositionFilename(value) {
  const token = value?.match(/(?:^|;)\s*filename\*\s*=\s*UTF-8''([^;]+)/i)?.[1];
  if (token) {
    try {
      return decodeURIComponent(token);
    } catch {
      // Fall back to the plain Content-Disposition filename.
    }
  }
  return value?.match(/(?:^|;)\s*filename\s*=\s*(?:"([^"]+)"|([^;]+))/i)?.slice(1).find(Boolean);
}

function validSignature(bytes, format) {
  if (format === 'pdf') return bytes.subarray(0, 5).toString('ascii') === '%PDF-';
  return bytes.length >= 4 && [0x504b0304, 0x504b0506, 0x504b0708].includes(bytes.readUInt32BE(0));
}

export async function downloadEdition(edition, {
  requester, maxBytes = 64 * 1024 * 1024, validators, force = false, ...transport
} = {}) {
  const { authority, format, downloadUrl } = edition;
  if (!['pdf', 'zip', 'docx'].includes(format)) {
    throw sourceError('UNSUPPORTED_SOURCE_FORMAT', `Unsupported original format: ${format}`);
  }
  const client = requester ?? createOfficialRequester(transport);
  const { bytes, finalUrl, validators: responseValidators, notModified, contentDisposition } = await client.get(downloadUrl, {
    authority, maxBytes, validators: force ? undefined : validators, accept: 'application/octet-stream, */*;q=0.5',
  });
  const filename = [dispositionFilename(contentDisposition), urlFilename(finalUrl), edition.filename, urlFilename(downloadUrl)]
    .map((value) => safeFilename(value, format)).find(Boolean)
    ?? `${edition.documentId ?? 'original'}.${format}`;
  if (!notModified && !validSignature(bytes, format)) {
    throw sourceError('INVALID_SOURCE_FORMAT', `The official download is not a ${format} file`);
  }
  return { filename, bytes, finalUrl, validators: responseValidators, notModified };
}
