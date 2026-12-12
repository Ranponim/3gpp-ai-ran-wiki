import { createHash } from 'node:crypto';

export function documentIdFor(authority, code) {
  const body = String(authority ?? '').trim().toUpperCase();
  const label = String(code ?? '').trim().toUpperCase();
  if (body === '3GPP') {
    const match = label.match(/^(?:3GPP\s+)?(TR|TS)\s*-?\s*(\d{2})[.-](\d[\dA-Z]{2})(?:-([\dA-Z]{2}))?$/);
    return match ? match.slice(1).filter(Boolean).join('-').toLowerCase() : null;
  }

  const match = label.match(/^(?:(ITU-[RT])\s+)?([A-Z]+)[.\s-]?(\d+)(?:-\d+)?$/);
  if (!match) return null;
  const [, prefix, series, number] = match;
  const ituBody = body === 'ITU' ? prefix : body;
  if (ituBody !== 'ITU-R' && ituBody !== 'ITU-T') return null;
  if (prefix && prefix !== ituBody) return null;
  return `${ituBody}-${series}${number}`.toLowerCase();
}

export function revisionIdFor({ documentId, editionKey, sha256 }) {
  return createHash('sha256')
    .update(JSON.stringify([documentId, editionKey, sha256]))
    .digest('hex');
}

const naturalOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function isItu(edition) {
  return /^ITU(?:-|$)/i.test(edition.authority);
}

export function compareReleases(left, right) {
  return naturalOrder.compare(left.releaseKey, right.releaseKey);
}

function editionDate(edition) {
  const date = edition.editionDate ?? edition.publicationDate ?? edition.releaseKey;
  const match = String(date).match(/^(\d{4})[-/]?(\d{2})(?:[-/]?(\d{2}))?/);
  if (!match) return '';
  const [, year, month, day = '00'] = match;
  return year + month + day;
}

export function compareEditions(left, right) {
  if (isItu(left) && isItu(right)) {
    const dateOrder = naturalOrder.compare(editionDate(left), editionDate(right));
    if (dateOrder) return dateOrder;
  }
  return naturalOrder.compare(left.version, right.version);
}

function statusRank(edition) {
  const status = String(edition.officialStatus ?? '').trim().toLowerCase().replaceAll(/[ -]+/g, '_');
  if (['active', 'approved', 'current', 'effective', 'in_force', 'published', 'valid'].includes(status)) return 4;
  if (['study', 'study_report', 'report', 'final'].includes(status)) return 3;
  if (['draft', 'under_study', 'provisional'].includes(status)) return 1;
  if (['superseded', 'withdrawn', 'obsolete', 'replaced'].includes(status)) return 0;
  return 2;
}

function englishRank(edition) {
  return Number(/^(?:en|eng|english)(?:$|[-_])/i.test(edition.language));
}

export function compareDefaultEditions(left, right) {
  const releaseOrder = isItu(left) && isItu(right) ? 0 : compareReleases(left, right);
  return statusRank(left) - statusRank(right)
    || releaseOrder
    || compareEditions(left, right)
    || englishRank(left) - englishRank(right);
}
