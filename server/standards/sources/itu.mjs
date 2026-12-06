import { createHash } from 'node:crypto';
import { compareDefaultEditions, compareEditions, documentIdFor } from '../identity.mjs';
import { cells, links, officialUrl, readMarkup, rows, sourceError, textContent, withRequester } from './http.mjs';

export const IMT_2030_LIST = 'https://www.itu.int/en/ITU-R/study-groups/rsg5/rwp5d/imt-2030/Pages/submission-eval.aspx';
const origin = 'https://www.itu.int';
const languageCodes = { E: 'en', F: 'fr', S: 'es', A: 'ar', C: 'zh', R: 'ru' };
const formatOrder = { pdf: 0, docx: 1, zip: 2, doc: 3 };

function parseCode(authority, code) {
  const match = String(code).trim().match(/^(?:(ITU-[RT])\s+)?([A-Z]+)\s*[.]\s*(\d+)(?:-\d+)?$/i);
  if (!match) return null;
  const [, prefix, series, number] = match;
  const body = authority === 'ITU' ? prefix?.toUpperCase() : authority;
  if (!/^ITU-[RT]$/.test(body) || (prefix && prefix.toUpperCase() !== body)) return null;
  return { authority: body, number: `${series.toUpperCase()}.${number}` };
}

function productFor(url) {
  const pathname = url.pathname.toLowerCase();
  let id;
  if (pathname.endsWith('/publications.aspx')) id = url.searchParams.get('parent');
  else if (pathname.startsWith('/pub/') || pathname.startsWith('/rec/')) id = url.pathname.split('/')[2];
  const match = id?.match(/^([RT])-(REC|REP)-([A-Z]+\.\d+)(-[\dA-Z-]+)?$/i);
  if (!match) return null;
  const [, sector, kind, number, edition] = match;
  return {
    id: id.toUpperCase(), authority: `ITU-${sector.toUpperCase()}`,
    number: number.toUpperCase(), edition, documentType: kind.toUpperCase() === 'REP' ? 'report' : 'recommendation',
  };
}

function candidateFor({ authority, number, documentType }, fields = {}) {
  const code = `${authority} ${number}`;
  const sector = authority.at(-1);
  const sourceUrl = documentType === 'report'
    ? `${origin}/pub/${sector}-REP-${number}`
    : `${origin}/rec/${sector}-REC-${number}/en`;
  return {
    documentId: documentIdFor(authority, code), authority, code, sourceUrl, documentType,
    status: 'candidate', track: 'unclassified', reason: 'Official ITU publication catalogue', ...fields,
  };
}

function normalizedStatus(value) {
  if (/\bwithdrawn\b/i.test(value)) return 'withdrawn';
  if (/\b(superseded|replaced|obsolete)\b/i.test(value)) return 'superseded';
  if (/\bin force\b/i.test(value)) return 'in_force';
  if (/\bunder study\b/i.test(value)) return 'under_study';
  if (/\bdraft\b/i.test(value)) return 'draft';
  if (/\bapproved\b/i.test(value)) return 'approved';
  return 'unknown';
}

function numericDate(value) {
  const match = value.match(/\((0[1-9]|1[0-2])\/(\d{4}|\d{2})\)/);
  if (!match) return '';
  const [, month, shortYear] = match;
  if (shortYear.length === 4) return `${shortYear}-${month}`;
  return `${Number(shortYear) >= 70 ? '19' : '20'}${shortYear}-${month}`;
}

function editionSelectors(page, candidate) {
  const code = parseCode(candidate.authority, candidate.code);
  if (!code) return [];
  const editions = new Map();
  for (const row of rows(page.html)) {
    const columns = cells(row);
    for (const { href, label } of links(row)) {
      const url = officialUrl(href, candidate.authority, page.finalUrl);
      const product = url && productFor(url);
      if (!product?.edition || product.authority !== candidate.authority || product.number !== code.number
          || product.documentType !== candidate.documentType) continue;
      const date = numericDate(label)
        || product.edition.match(/(?:^|-)(\d{4})(0[1-9]|1[0-2])(?:-|$)/)?.slice(1).join('-');
      if (!date) continue;
      const version = label.match(/^[A-Z]+\s*\.\s*\d+(?:-\d+)?/i)?.[0].replace(/\s+/g, '') ?? code.number;
      editions.set(product.id, {
        url: url.href, productId: product.id, editionDate: date, version,
        officialStatus: normalizedStatus(columns[2] ?? columns[1] ?? ''),
        title: columns.length >= 3 ? columns[1] : '',
      });
    }
  }
  return [...editions.values()];
}

function titleFrom(page, fallback = '') {
  const heading = page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  return heading ? textContent(heading[1]).replace(/^[A-Z]+\s*\.\s*\d+\s*:\s*/i, '') : fallback;
}

export function candidateFromLegacy(spec) {
  const code = parseCode(spec.body, spec.code);
  if (!code) return null;
  return candidateFor({ ...code, documentType: spec.docType === 'Report' ? 'report' : 'recommendation' }, {
    documentId: spec.id, title: spec.officialTitle, track: 'legacy', status: 'admitted',
    reason: 'Existing wiki catalog',
  });
}

export async function discover({ track, ...options }) {
  if (track !== '6g') return [];
  const page = await readMarkup(IMT_2030_LIST, 'ITU-R', options);
  if (!page) throw sourceError('SOURCE_MARKUP', 'ITU IMT-2030 submission and evaluation listing is unavailable');
  const candidates = new Map();
  for (const { href } of links(page.html)) {
    const url = officialUrl(href, 'ITU-R', page.finalUrl);
    const product = url && productFor(url);
    if (!product || product.authority !== 'ITU-R') continue;
    const candidate = candidateFor(product, {
      reason: 'Listed in the official ITU IMT-2030 submission and evaluation documents',
      scopeEvidence: { kind: 'official-list', url: IMT_2030_LIST, track: '6g' },
    });
    candidates.set(candidate.documentId, candidate);
  }
  if (!candidates.size) throw sourceError('SOURCE_MARKUP', 'ITU IMT-2030 listing has no recognized publication links');
  return [...candidates.values()];
}

function availableFormats(page, candidate, edition) {
  const formats = new Map();
  for (const { href, label } of links(page.html)) {
    const url = officialUrl(href, candidate.authority, page.finalUrl);
    if (!url) continue;
    let item;
    if (/^\/(?:dms_pub|dms_pubrec)\//i.test(url.pathname)) {
      try {
        item = decodeURIComponent(url.pathname.split('/').at(-1));
      } catch {
        continue;
      }
    } else if (/\/rec\/dologin_pub\.asp$/i.test(url.pathname)) {
      item = url.searchParams.get('id');
    }
    if (!item || !item.toUpperCase().startsWith(edition.productId)) continue;
    const tail = item.slice(edition.productId.length);
    const match = tail.match(/^(?:!!|-)(PDF|MSW|DOCX|ZIP)-([ACEFRS])(?:\.(pdf|docx?|zip))?$/i);
    if (!match) continue;
    const [, kind, lang, ext] = match;
    const format = ext?.toLowerCase() ?? (kind === 'MSW' ? (/\bWord 2007\b/i.test(label) ? 'docx' : 'doc') : kind.toLowerCase());
    const language = languageCodes[lang.toUpperCase()];
    formats.set(`${language}/${format}`, { format, language, downloadUrl: url.href });
  }
  return [...formats.values()].sort((left, right) => Number(right.language === 'en') - Number(left.language === 'en')
    || formatOrder[left.format] - formatOrder[right.format]);
}

async function readEdition(candidate, selector, options) {
  const page = await readMarkup(selector.url, candidate.authority, options);
  const formats = page ? availableFormats(page, candidate, selector) : [];
  const preferred = formats.find(({ format }) => format !== 'doc');
  const previous = preferred ? null : options.previousEdition?.(selector.productId);
  if (!preferred && !previous) return null;
  const text = page ? textContent(page.html) : '';
  const fallbackTitle = selector.title || candidate.title || previous?.title;
  const approval = text.match(/\bApproved in\s+(\d{4}-\d{2}(?:-\d{2})?)(?!\d)/i)?.[1];
  const editionDate = approval ?? selector.editionDate;
  const editionStatus = normalizedStatus(text.match(/\bStatus\s*:\s*(In force|Superseded|Replaced|Obsolete|Withdrawn|Under study|Draft|Approved)\b/i)?.[1] ?? '');
  const officialStatus = editionStatus !== 'unknown' ? editionStatus
    : selector.officialStatus !== 'unknown' ? selector.officialStatus
      : previous?.officialStatus ?? 'unknown';
  // Retain the last acquired URL for metadata refresh when the authority removes an original.
  const source = preferred ?? {
    downloadUrl: previous.downloadUrl, format: previous.format, language: previous.language,
  };
  return {
    title: page ? titleFrom(page, fallbackTitle) : fallbackTitle, editionKey: selector.productId,
    releaseKey: editionDate, editionDate, editionUrl: selector.url, version: selector.version, officialStatus,
    availableFormats: formats, sourceAvailable: Boolean(preferred), ...source,
  };
}

function orderedSelectors(landing, candidate, options) {
  const chronological = editionSelectors(landing, candidate)
    .map((selector) => ({ ...selector, authority: candidate.authority, releaseKey: selector.editionDate }))
    .sort((left, right) => compareEditions(right, left));
  if (!chronological.some((selector) => options.previousEdition?.(selector.productId))) {
    return chronological;
  }
  const defaultEdition = chronological.reduce((best, selector) =>
    compareDefaultEditions(selector, best) > 0 ? selector : best);
  const preferred = [...new Set([chronological[0], defaultEdition])];
  const unseen = preferred.filter((selector) => !options.previousEdition(selector.productId));
  return [...new Set([...unseen, ...preferred, ...chronological])];
}

export async function listEditions(candidate, options = {}) {
  const transport = withRequester(options);
  const landing = await readMarkup(candidate.sourceUrl, candidate.authority, transport);
  if (!landing) {
    transport.onContinuation?.(null);
    return [];
  }
  const ordered = orderedSelectors(landing, candidate, transport);
  const declarations = ordered.map(({ productId, url, version, editionDate, officialStatus, title }) =>
    [productId, url, version, editionDate, officialStatus, title]).sort(([left], [right]) => left.localeCompare(right));
  const fingerprint = createHash('sha256').update(JSON.stringify(declarations)).digest('hex');
  const checkpoint = transport.continuation?.fingerprint === fingerprint ? transport.continuation : null;
  const byId = new Map(ordered.map((selector) => [selector.productId, selector]));
  const remaining = checkpoint?.remaining?.map((id) => byId.get(id)).filter(Boolean);
  const selectors = remaining?.length ? remaining : ordered;
  const reviewed = remaining?.length ? checkpoint.reviewed ?? [] : [];
  const redirects = { ...checkpoint?.redirects };
  const observed = [];
  let continuation = null;
  for (let index = 0; index < selectors.length; index += 1) {
    const selector = selectors[index];
    const before = transport.requester.requests;
    try {
      const edition = await readEdition(candidate, selector, {
        ...transport, redirectContinuation: redirects[selector.productId],
      });
      delete redirects[selector.productId];
      if (edition) observed.push(edition);
    } catch (error) {
      if (error.code !== 'REQUEST_BUDGET') {
        if (!redirects[selector.productId]) throw error;
        // The saved destination may have expired. Retry this selector at its canonical URL.
        delete redirects[selector.productId];
      }
      const pending = selectors.slice(index + 1).map(({ productId }) => productId);
      if (transport.requester.requests > before) pending.push(selector.productId);
      else pending.unshift(selector.productId);
      if (error.redirectContinuation) redirects[selector.productId] = error.redirectContinuation;
      continuation = { fingerprint, remaining: pending, reviewed: [...reviewed, ...observed], redirects };
      if (observed.length === 0) {
        transport.onContinuation?.(continuation);
        throw error;
      }
      transport.onError?.(error);
      break;
    }
  }
  transport.onContinuation?.(continuation);
  const editions = continuation ? observed : [...reviewed, ...observed];
  return editions.map((edition) => ({ ...candidate, ...edition }))
    .sort((left, right) => compareDefaultEditions(right, left));
}

export async function resolveCitation({ authority, code }, options = {}) {
  const parsed = parseCode(authority, code);
  if (!parsed) return null;
  const types = parsed.authority === 'ITU-R' ? ['recommendation', 'report'] : ['recommendation'];
  const transport = withRequester(options);
  for (const documentType of types) {
    const candidate = candidateFor({ ...parsed, documentType });
    const page = await readMarkup(candidate.sourceUrl, candidate.authority, transport);
    if (!page) continue;
    const selectors = editionSelectors(page, candidate);
    if (!selectors.length) continue;
    return { ...candidate, title: titleFrom(page, selectors[0].title) };
  }
  return null;
}

export const ituAdapter = { discover, listEditions, resolveCitation, candidateFromLegacy };
