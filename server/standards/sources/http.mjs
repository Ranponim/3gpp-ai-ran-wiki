import { setTimeout as delay } from 'node:timers/promises';

const origins3gpp = new Set([
  'https://3gpp.org', 'https://www.3gpp.org', 'https://ftp.3gpp.org', 'https://portal.3gpp.org',
]);
const originsItu = new Set(['https://itu.int', 'https://www.itu.int']);
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const nextRequestAt = new Map();
const pageLimit = 2 * 1024 * 1024;

export function sourceError(code, message, properties = {}) {
  return Object.assign(new Error(message), { code, ...properties });
}

export function officialUrl(value, authority, base) {
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return null;
  }
  const origins = authority === '3GPP' ? origins3gpp : /^ITU(?:-[RT])?$/.test(authority) ? originsItu : null;
  if (url.protocol !== 'https:' || !origins?.has(url.origin) || url.username || url.password) return null;
  url.hash = '';
  return url;
}

function checkedUrl(value, authority, base) {
  const url = officialUrl(value, authority, base);
  if (!url) throw sourceError('UNAPPROVED_SOURCE', `Unapproved ${authority} source URL`);
  return url;
}

export function budgetInteger(value, name, minimum) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new TypeError(`${name} must be an integer of at least ${minimum}`);
  }
  return value;
}

async function waitForHost(host, interval, signal) {
  if (interval === 0) return;
  const now = Date.now();
  const slot = Math.max(now, nextRequestAt.get(host) ?? 0);
  nextRequestAt.set(host, slot + interval);
  if (slot > now) await delay(slot - now, undefined, { signal });
}

function discard(body) {
  body?.cancel().catch(() => {});
}

async function readBounded(response, maxBytes, signal) {
  const length = response.headers.get('content-length');
  if (length !== null && Number(length) > maxBytes) {
    discard(response.body);
    throw sourceError('SOURCE_TOO_LARGE', `Source exceeds ${maxBytes} bytes`);
  }
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const cancel = () => { reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      signal.throwIfAborted();
      if (done) return Buffer.concat(chunks, total);
      total += value.byteLength;
      if (total > maxBytes) throw sourceError('SOURCE_TOO_LARGE', `Source exceeds ${maxBytes} bytes`);
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    cancel();
    reader.releaseLock();
  }
}

function validatorsFor(response, url, previous) {
  const etag = response.headers.get('etag') ?? previous?.etag;
  const lastModified = response.headers.get('last-modified') ?? previous?.lastModified;
  return etag || lastModified ? { etag, lastModified, url: url.href } : null;
}

export function createOfficialRequester({
  fetchPage = globalThis.fetch, maxRequests = 200, timeoutMs = 20_000, maxRedirects = 4, hostIntervalMs = 200,
  signal,
} = {}) {
  budgetInteger(maxRequests, 'maxRequests', 0);
  budgetInteger(timeoutMs, 'timeoutMs', 1);
  budgetInteger(maxRedirects, 'maxRedirects', 0);
  if (typeof hostIntervalMs === 'number') budgetInteger(hostIntervalMs, 'hostIntervalMs', 0);
  let requests = 0;

  const requester = {
    get requests() { return requests; },
    get exhausted() { return requests >= maxRequests; },
    withLimit(limit) {
      const ceiling = Math.min(maxRequests, budgetInteger(limit, 'request limit', 0));
      return {
        cacheKey: requester,
        get requests() { return requests; },
        get exhausted() { return requests >= ceiling; },
        get: (value, options) => requester.get(value, options, ceiling),
      };
    },
    async get(value, { authority, maxBytes = pageLimit, validators, accept = 'text/html', redirectContinuation } = {}, ceiling = maxRequests) {
      budgetInteger(maxBytes, 'maxBytes', 1);
      let url = checkedUrl(value, authority);
      const followed = budgetInteger(redirectContinuation?.followed ?? 0, 'redirect count', 0);
      if (followed > maxRedirects) throw sourceError('SOURCE_REDIRECT', 'Official source redirect limit reached');
      if (redirectContinuation) url = checkedUrl(redirectContinuation.url, authority);
      const timeout = new AbortController();
      const requestSignal = signal ? AbortSignal.any([signal, timeout.signal]) : timeout.signal;
      const timer = setTimeout(() => timeout.abort(sourceError('SOURCE_TIMEOUT', 'Official source request timed out')), timeoutMs);

      async function transfer() {
        for (let redirects = followed; ; redirects += 1) {
          requestSignal.throwIfAborted();
          if (requests >= Math.min(maxRequests, ceiling)) {
            throw sourceError('REQUEST_BUDGET', 'Official request budget exhausted', {
              redirectContinuation: redirects ? { url: url.href, followed: redirects } : undefined,
            });
          }
          requests += 1;
          const interval = typeof hostIntervalMs === 'number' ? hostIntervalMs : hostIntervalMs[url.hostname] ?? 200;
          await waitForHost(url.hostname, budgetInteger(interval, 'hostIntervalMs', 0), requestSignal);
          requestSignal.throwIfAborted();
          const previous = validators?.url === url.href ? validators : null;
          const headers = new Headers({ Accept: accept });
          if (previous?.etag) headers.set('If-None-Match', previous.etag);
          else if (previous?.lastModified) headers.set('If-Modified-Since', previous.lastModified);
          const response = await fetchPage(url.href, { redirect: 'manual', signal: requestSignal, headers });
          if (requestSignal.aborted) {
            discard(response.body);
            requestSignal.throwIfAborted();
          }
          if (response.redirected || (response.url && !officialUrl(response.url, authority))) {
            discard(response.body);
            throw sourceError('UNAPPROVED_SOURCE', 'The transport unexpectedly followed a redirect');
          }

          if (redirectStatuses.has(response.status)) {
            discard(response.body);
            const location = response.headers.get('location');
            if (!location || redirects >= maxRedirects) {
              throw sourceError('SOURCE_REDIRECT', 'Official source redirect limit reached or location missing');
            }
            url = checkedUrl(location, authority, url);
            continue;
          }
          if (response.status === 304 && (previous?.etag || previous?.lastModified)) {
            discard(response.body);
            return { bytes: null, finalUrl: url.href, validators: validatorsFor(response, url, previous), notModified: true };
          }
          if (!response.ok || response.status === 206) {
            discard(response.body);
            throw sourceError('SOURCE_HTTP', `Official source returned HTTP ${response.status}`, {
              status: response.status, retryAfter: response.headers.get('retry-after'),
            });
          }
          const bytes = await readBounded(response, maxBytes, requestSignal);
          return {
            bytes, finalUrl: url.href, validators: validatorsFor(response, url), notModified: false,
            contentDisposition: response.headers.get('content-disposition'),
          };
        }
      }

      let onAbort;
      try {
        requestSignal.throwIfAborted();
        const stopped = new Promise((_, reject) => {
          onAbort = () => reject(requestSignal.reason);
          requestSignal.addEventListener('abort', onAbort, { once: true });
        });
        return await Promise.race([transfer(), stopped]);
      } finally {
        clearTimeout(timer);
        requestSignal.removeEventListener('abort', onAbort);
      }
    },
  };
  return requester;
}

export function withRequester(options) {
  return options.requester ? options : { ...options, requester: createOfficialRequester(options) };
}

export async function readMarkup(value, authority, { requester, maxPageBytes, redirectContinuation, ...transport } = {}) {
  const client = requester ?? createOfficialRequester(transport);
  try {
    const { bytes, finalUrl } = await client.get(value, { authority, maxBytes: maxPageBytes, redirectContinuation });
    return { html: bytes.toString('utf8'), finalUrl };
  } catch (error) {
    if (error.status === 404 || error.status === 410) return null;
    throw error;
  }
}

export function decodeHtml(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|apos|gt|lt|nbsp|ndash|quot);/gi, (entity, token) => {
    if (token[0] === '#') {
      const point = token[1].toLowerCase() === 'x' ? Number.parseInt(token.slice(2), 16) : Number(token.slice(1));
      return point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    }
    return { amp: '&', apos: "'", gt: '>', lt: '<', nbsp: ' ', ndash: '–', quot: '"' }[token.toLowerCase()];
  });
}

export function textContent(html) {
  return decodeHtml(html
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, ' '))
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\s+/g, ' ').trim();
}

export function links(html) {
  return [...html.matchAll(/<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi)]
    .map(([, double, single, bare, body]) => ({ href: decodeHtml(double ?? single ?? bare), label: textContent(body) }));
}

export function rows(html) {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(([, row]) => row);
}

export function cells(row) {
  return [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map(([, cell]) => textContent(cell));
}
