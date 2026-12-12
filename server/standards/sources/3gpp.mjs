import { compareDefaultEditions, documentIdFor } from '../identity.mjs';
import { cells, links, officialUrl, readMarkup, rows, sourceError, textContent, withRequester } from './http.mjs';

const portal = 'https://portal.3gpp.org';
const resultsPage = (id) => `${portal}/Specifications.aspx?WiUid=${id}&q=1`;
const workItemPage = (id) => `${portal}/desktopmodules/WorkItem/WorkItemDetails.aspx?workitemId=${id}`;
export const SIX_G_WORK_ITEM = resultsPage('1080072');
// The official work item records identify FS_6G_Radio and FS_6G_REQ as Release 20 studies.
const defaultWorkItems = [
  { id: '1080072', plannedRelease: '20' },
  { id: '1050110', plannedRelease: '20' },
];
// Release 15 study and core work items for New Radio Access Technology.
const ranWorkItems = [{ id: '750167', plannedRelease: '15' }, { id: '750067', plannedRelease: '15' }];
const metadataByRequester = new WeakMap();
const metadataCacheLimit = 100;

function specNumber(code) {
  return String(code).trim().match(/^(?:3GPP\s+)?(TR|TS)\s+(\d{2})\.(\d[\dA-Z]{2})(?:-([\dA-Z]{1,2}))?$/i);
}

export function threeGppDocumentId(code) {
  const match = specNumber(code);
  if (!match) return null;
  const [, kind, series, number, part] = match;
  const base = `${kind} ${series}.${number}`;
  return documentIdFor('3GPP', part ? `${base}-${part.padStart(2, '0')}` : base);
}

function digitsFor(candidate) {
  const match = specNumber(candidate.code);
  return match ? match.slice(2).filter(Boolean) : [];
}

function archiveUrlFor(candidate) {
  const [series, number, part] = digitsFor(candidate);
  return series ? `https://www.3gpp.org/ftp/Specs/archive/${series}_series/${series}.${number}${part ? `-${part}` : ''}/` : null;
}

function statusFor(value) {
  if (/withdrawn/i.test(value)) return 'withdrawn';
  if (/under change control|\bUCC\b/i.test(value)) return 'active';
  if (/draft/i.test(value)) return 'draft';
  return undefined;
}

function candidateFor(code, fields = {}) {
  const match = specNumber(code);
  if (!match) return null;
  const [, kind, series, number, part] = match;
  const base = `${kind.toUpperCase()} ${series}.${number.toUpperCase()}`;
  const label = part ? `${base}-${part.toUpperCase()}` : base;
  const documentId = threeGppDocumentId(label);
  return {
    authority: '3GPP', documentId, code: label, documentType: kind.toLowerCase(),
    sourceUrl: archiveUrlFor({ code: label }), status: 'candidate', track: 'unclassified',
    reason: 'Official 3GPP archive', ...fields,
  };
}

export function candidateFromLegacy(spec) {
  return candidateFor(spec.code, {
    documentId: spec.id, title: spec.officialTitle, track: 'legacy', status: 'admitted',
    reason: 'Existing wiki catalog',
  });
}

function detailUrl(row, listingUrl) {
  // Portal renders the detail action as an onclick on an image inside the spec row.
  const path = row.match(/\/desktopmodules\/Specifications\/SpecificationDetails\.aspx\?specificationId=\d+/i)?.[0];
  return path ? new URL(path, listingUrl).href : listingUrl;
}

async function readWorkItem({ id, plannedRelease }, track, options) {
  if (!/^\d+$/.test(id)) throw new TypeError('3GPP work-item ID must be numeric');
  const listingUrl = resultsPage(id);
  const page = await readMarkup(listingUrl, '3GPP', options);
  if (!page) throw sourceError('SOURCE_MARKUP', `3GPP work-item listing ${id} is unavailable`);
  const candidates = [];
  for (const row of rows(page.html)) {
    const [number, kind, title, status] = cells(row);
    const candidate = candidateFor(`${kind} ${number}`, {
      title, officialStatus: statusFor(status), plannedRelease,
      sourceUrl: detailUrl(row, listingUrl),
      reason: `Linked from official 3GPP work item ${id}`,
      scopeEvidence: { kind: 'work-item', url: listingUrl, detailsUrl: workItemPage(id), track },
    });
    if (candidate) candidates.push(candidate);
  }
  if (candidates.length === 0 && !/\b0 specifications found\b/i.test(page.html)) {
    throw sourceError('SOURCE_MARKUP', `3GPP work-item listing ${id} has no recognized specification rows`);
  }
  return candidates;
}

export async function discover({ track, workItems = track === 'ran' ? ranWorkItems : defaultWorkItems, ...options }) {
  if (!['6g', 'ran'].includes(track)) return [];
  const transport = withRequester(options);
  const candidates = new Map();
  const start = Math.max(0, workItems.findIndex(({ id }) => id === transport.continuation));
  let failure;
  let nextWorkItem = null;
  for (let index = start; index < workItems.length; index += 1) {
    const item = workItems[index];
    const before = transport.requester.requests;
    try {
      for (const candidate of await readWorkItem(item, track, transport)) {
        candidates.set(candidate.documentId, candidate);
      }
    } catch (error) {
      if (transport.signal?.aborted) transport.signal.throwIfAborted();
      failure ??= error;
      transport.onError?.(error);
      if (error.code === 'REQUEST_BUDGET') {
        nextWorkItem = transport.requester.requests > before ? workItems[index + 1]?.id ?? null : item.id;
        break;
      }
    }
  }
  transport.onContinuation?.(nextWorkItem);
  if (failure && candidates.size === 0 && !transport.onError) throw failure;
  return [...candidates.values()];
}

function detailField(html, id) {
  const match = html.match(new RegExp(`<(span|div|p|textarea)\\b[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)</\\1>`, 'i'));
  return match ? textContent(match[2]) : '';
}

function detailPageUrl(candidate) {
  const existing = officialUrl(candidate.sourceUrl, '3GPP');
  if (existing?.hostname === 'portal.3gpp.org' && /\/SpecificationDetails\.aspx$/i.test(existing.pathname)) {
    return existing.href;
  }
  const [series, number, part] = digitsFor(candidate);
  const compact = `${series}${number}${part ? `-${part}` : ''}`;
  return `https://www.3gpp.org/dynareport/${compact}.htm`;
}

async function readMetadata(candidate, options) {
  const page = await readMarkup(detailPageUrl(candidate), '3GPP', options);
  if (!page) return null;
  const number = detailField(page.html, 'referenceVal');
  const type = detailField(page.html, 'typeVal').match(/\((TS|TR)\)/i)?.[1];
  const title = detailField(page.html, 'titleVal');
  const scope = detailField(page.html, 'scopeVal');
  if (threeGppDocumentId(`${type} ${number}`) !== candidate.documentId || !title) return null;
  const status = statusFor(detailField(page.html, 'statusVal'));
  const release = detailField(page.html, 'initialPlannedReleaseVal').match(/\b(?:Release |Rel-)(\d+)\b/i)?.[1];
  const releaseStatuses = {};
  const labels = page.html.matchAll(/<span\b[^>]*\bid=["'][^"']*_lblReleaseName["'][^>]*>\s*Release\s+(\d+)\s*<\/span>\s*<span\b[^>]*\bid=["'][^"']*_lblStatus["'][^>]*>([\s\S]*?)<\/span>/gi);
  for (const [, branch, label] of labels) {
    const branchStatus = statusFor(textContent(label));
    if (branchStatus) releaseStatuses[branch] = branchStatus;
  }
  return {
    title, sourceUrl: page.finalUrl, releaseStatuses, ...(scope && { scope }),
    ...(status && { officialStatus: status }),
    ...(release && { plannedRelease: release }),
  };
}

async function metadataFor(candidate, options) {
  const cacheKey = options.requester.cacheKey ?? options.requester;
  let cache = metadataByRequester.get(cacheKey);
  if (!cache) {
    cache = new Map();
    metadataByRequester.set(cacheKey, cache);
  }
  const { documentId } = candidate;
  if (cache.has(documentId)) return cache.get(documentId);
  let metadata;
  try {
    metadata = await readMetadata(candidate, options);
  } catch (error) {
    if (options.signal?.aborted) options.signal.throwIfAborted();
    if (options.reviewScope) throw error;
    options.onError?.(error);
    return null;
  }
  if (cache.size < metadataCacheLimit) cache.set(documentId, metadata);
  return metadata;
}

function reviewCandidate(candidate, options) {
  return metadataFor(candidate, { ...withRequester(options), reviewScope: true });
}

function editionFromLink(candidate, href, finalUrl, previousEdition) {
  const url = officialUrl(href, candidate.authority, finalUrl);
  if (!url) return null;
  const directory = new URL('.', finalUrl).pathname.toLowerCase();
  if (new URL('.', url).pathname.toLowerCase() !== directory) return null;
  const filename = url.pathname.split('/').at(-1);
  const [series, number, part] = digitsFor(candidate);
  const match = filename.match(/^([\dA-Z]{5})(?:-([\dA-Z]{1,2}))?-([\dA-Z]{3})\.zip$/i);
  if (!match) return null;
  const [, spec, filePart, versionCode] = match;
  if (spec.toUpperCase() !== `${series}${number}`.toUpperCase()
      || filePart?.padStart(2, '0').toUpperCase() !== part?.padStart(2, '0').toUpperCase()) return null;

  const numbers = [...versionCode].map((digit) => Number.parseInt(digit, 36));
  const version = numbers.join('.');
  const draft = numbers[0] < 3;
  const releaseKey = draft ? candidate.plannedRelease ?? 'draft' : String(numbers[0]);
  const branchStatus = candidate.releaseStatuses?.[releaseKey];
  const specStatus = candidate.plannedRelease === releaseKey ? candidate.officialStatus : null;
  const observed = branchStatus ?? specStatus;
  let officialStatus = candidate.officialStatus === 'withdrawn' || observed === 'withdrawn' ? 'withdrawn'
    : draft ? 'draft' : observed ?? previousEdition?.(version)?.officialStatus ?? 'unknown';
  if (officialStatus === 'active' && candidate.documentType === 'tr') officialStatus = 'study_report';
  return {
    ...candidate, editionKey: version, releaseKey, version, officialStatus, downloadUrl: url.href,
    filename, format: 'zip', language: 'en',
  };
}

export async function listEditions(candidate, options = {}) {
  const sourceUrl = archiveUrlFor(candidate);
  if (!sourceUrl) return [];
  const transport = withRequester(options);
  let page = await readMarkup(sourceUrl, '3GPP', transport);
  const [, , part] = digitsFor(candidate);
  if (!page && part?.length === 1) {
    page = await readMarkup(sourceUrl.replace(/-(\w)\/$/, '-0$1/'), '3GPP', transport);
  }
  const metadata = !transport.requester.exhausted || !candidate.ranMetadataChecked
    ? await metadataFor(candidate, transport)
    : null;
  if (metadata) transport.onMetadata?.(metadata);
  if (!page) return [];
  const documentedCandidate = { ...candidate, ...metadata };
  const editions = new Map();
  for (const { href } of links(page.html)) {
    const edition = editionFromLink(documentedCandidate, href, page.finalUrl, transport.previousEdition);
    if (edition) editions.set(edition.editionKey, edition);
  }
  return [...editions.values()].sort((left, right) => compareDefaultEditions(right, left));
}

export async function resolveCitation({ code }, options = {}) {
  const candidate = candidateFor(code);
  if (!candidate) return null;
  const transport = withRequester(options);
  const metadata = await metadataFor(candidate, transport);
  if (metadata) return { ...candidate, ...metadata, reason: 'Verified in the official 3GPP specification portal' };
  const editions = await listEditions(candidate, transport);
  return editions.length ? { ...candidate, officialStatus: editions[0].officialStatus } : null;
}

export function createThreeGppAdapter({ workItems = defaultWorkItems } = {}) {
  return {
    discover: (options) => discover(options.track === '6g' ? { ...options, workItems } : options),
    reviewCandidate,
    listEditions,
    resolveCitation,
    candidateFromLegacy,
  };
}

export const threeGppAdapter = createThreeGppAdapter();
