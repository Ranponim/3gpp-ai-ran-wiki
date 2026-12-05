import { compareDefaultEditions, documentIdFor } from '../identity.mjs';
import { cells, links, officialUrl, readMarkup, rows, sourceError, withRequester } from './http.mjs';

export const SIX_G_WORK_ITEM = 'https://portal.3gpp.org/Specifications.aspx?WiUid=1080072&q=1';
const workItemDetails = 'https://portal.3gpp.org/desktopmodules/WorkItem/WorkItemDetails.aspx?workitemId=1080072';
// The official details page identifies FS_6G_Radio as a Rel-20 work item.
const plannedRelease = '20';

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
  if (/under change control/i.test(value)) return 'active';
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

function detailUrl(row) {
  // Portal renders the detail action as an onclick on an image inside the spec row.
  const path = row.match(/\/desktopmodules\/Specifications\/SpecificationDetails\.aspx\?specificationId=\d+/i)?.[0];
  return path ? new URL(path, SIX_G_WORK_ITEM).href : SIX_G_WORK_ITEM;
}

export async function discover({ track, ...options }) {
  if (track !== '6g') return [];
  const page = await readMarkup(SIX_G_WORK_ITEM, '3GPP', options);
  if (!page) throw sourceError('SOURCE_MARKUP', '3GPP 6G work-item listing is unavailable');
  const candidates = new Map();
  for (const row of rows(page.html)) {
    const [number, kind, title, status] = cells(row);
    const candidate = candidateFor(`${kind} ${number}`, {
      title, officialStatus: statusFor(status), plannedRelease,
      sourceUrl: detailUrl(row),
      reason: 'Linked from the official 3GPP 6G Radio work item 1080072',
      scopeEvidence: { kind: 'work-item', url: SIX_G_WORK_ITEM, detailsUrl: workItemDetails, track: '6g' },
    });
    if (candidate) candidates.set(candidate.documentId, candidate);
  }
  if (!candidates.size && !/\b0 specifications found\b/i.test(page.html)) {
    throw sourceError('SOURCE_MARKUP', '3GPP work-item listing has no recognized specification rows');
  }
  return [...candidates.values()];
}

function editionFromLink(candidate, href, finalUrl) {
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
  const officialStatus = candidate.officialStatus === 'withdrawn' ? 'withdrawn'
    : draft ? 'draft'
      : candidate.documentType === 'tr' || /^TR\s/i.test(candidate.code) ? 'study_report' : 'active';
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
  if (!page) return [];
  const editions = new Map();
  for (const { href } of links(page.html)) {
    const edition = editionFromLink(candidate, href, page.finalUrl);
    if (edition) editions.set(edition.editionKey, edition);
  }
  return [...editions.values()].sort((left, right) => compareDefaultEditions(right, left));
}

export async function resolveCitation({ code }, options = {}) {
  const candidate = candidateFor(code);
  if (!candidate) return null;
  const transport = withRequester(options);
  let workItem;
  try {
    workItem = await discover({ ...transport, track: '6g' });
  } catch (error) {
    if (!['SOURCE_HTTP', 'SOURCE_MARKUP'].includes(error.code)) throw error;
  }
  const workItemMatch = workItem?.find(({ documentId }) => documentId === candidate.documentId);
  if (workItemMatch) return workItemMatch;
  const editions = await listEditions(candidate, transport);
  return editions.length ? { ...candidate, officialStatus: editions[0].officialStatus } : null;
}

export const threeGppAdapter = { discover, listEditions, resolveCitation, candidateFromLegacy };
