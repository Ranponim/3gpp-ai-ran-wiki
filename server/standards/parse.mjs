import { basename, extname } from 'node:path';
import { promisify } from 'node:util';
import { crc32 } from 'node:zlib';
import { SaxesParser } from 'saxes';
import yauzl from 'yauzl';

const MiB = 1024 * 1024;
const maxSourceBytes = 64 * MiB;
const documentPart = 'word/document.xml';
const wordNamespaces = new Set([
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  'http://purl.oclc.org/ooxml/wordprocessingml/main',
]);
const openZip = promisify(yauzl.fromBuffer);

async function withZip(bytes, read) {
  const zip = await openZip(bytes, { lazyEntries: true, autoClose: false, strictFileNames: true });
  try {
    if (zip.entryCount > 4096) throw new Error('ZIP has too many entries');
    const entries = await new Promise((resolve, reject) => {
      const entries = new Map();
      let expandedBytes = 0;
      zip.on('error', reject);
      zip.once('end', () => resolve(entries));
      zip.on('entry', (entry) => {
        expandedBytes += entry.uncompressedSize;
        if (entry.uncompressedSize > maxSourceBytes || expandedBytes > 256 * MiB) {
          reject(new Error('ZIP exceeds the expansion limit'));
        } else if (entries.has(entry.fileName)) {
          reject(new Error('ZIP contains duplicate entry paths'));
        } else {
          entries.set(entry.fileName, entry);
          zip.readEntry();
        }
      });
      zip.readEntry();
    });
    return await read(entries, async (entry, maxBytes = maxSourceBytes) => {
      if (entry.uncompressedSize > maxBytes) throw new Error(`ZIP entry exceeds the size limit: ${entry.fileName}`);
      const stream = await promisify(zip.openReadStream.bind(zip))(entry);
      const chunks = [];
      let size = 0;
      let checksum = 0;
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > maxBytes) throw new Error(`ZIP entry exceeds the size limit: ${entry.fileName}`);
        checksum = crc32(chunk, checksum);
        chunks.push(chunk);
      }
      if (size !== entry.uncompressedSize || checksum !== entry.crc32) {
        throw new Error(`Corrupt ZIP entry: ${entry.fileName}`);
      }
      return Buffer.concat(chunks, size);
    });
  } finally {
    zip.close();
  }
}

function archiveOriginal(filename, entries) {
  const stem = basename(filename, extname(filename)).toLowerCase();
  const originals = [...entries.values()].filter(({ fileName }) =>
    /\.(?:docx|pdf)$/i.test(fileName) && !/(?:^|\/)(?:__MACOSX\/|[.~])/.test(fileName));
  const matching = originals.filter(({ fileName }) =>
    basename(fileName, extname(fileName)).toLowerCase() === stem);
  if (matching.length === 1) return matching[0];
  if (originals.length === 1) return originals[0];
  throw new Error('Archive must identify a single DOCX or PDF original');
}

const normalize = (text) => text.trim().replace(/\s+/gu, ' ');

function readWordXml(bytes, { open, close, text }) {
  const parser = new SaxesParser({ xmlns: true });
  const path = [];
  parser.on('doctype', () => { throw new Error('Document XML includes a DTD'); });
  parser.on('opentag', (tag) => {
    const name = wordNamespaces.has(tag.uri) ? tag.local : null;
    path.push(name);
    if (path.length > 256) throw new Error('Document XML exceeds the nesting limit');
    const attribute = (key) => Object.values(tag.attributes).find(({ uri, local }) => uri === tag.uri && local === key)?.value;
    if (name) open?.(name, path, attribute);
  });
  parser.on('closetag', () => {
    const name = path.at(-1);
    if (name) close?.(name, path);
    path.pop();
  });
  parser.on('text', (value) => text?.(value, path));
  parser.write(new TextDecoder('utf-8', { fatal: true }).decode(bytes)).close();
}

function docxStyles(bytes) {
  const styles = new Map();
  if (!bytes) return styles;
  let style;
  readWordXml(bytes, {
    open(name, path, attribute) {
      const value = attribute('val');
      if (name === 'style' && path.at(-2) === 'styles' && attribute('type') === 'paragraph') {
        style = {};
        styles.set(attribute('styleId'), style);
      } else if (style && name === 'name') style.name = value;
      else if (style && name === 'basedOn') style.parent = value;
      else if (style && name === 'outlineLvl') style.outline = Number(value);
    },
    close(name) {
      if (name === 'style') style = undefined;
    },
  });
  return styles;
}

function paragraphRole(paragraph, styles) {
  const visited = new Set();
  let id = paragraph.style;
  let heading = paragraph.outline >= 0 && paragraph.outline < 9;
  if (paragraph.toc) return 'toc';
  while (id && !visited.has(id)) {
    visited.add(id);
    const { name = '', outline, parent } = styles.get(id) ?? {};
    if (/^toc(?:\s*\d|\s*heading\b)/i.test(id) || /^toc(?:\s*\d|\s*heading\b)/i.test(name)) return 'toc';
    if (/^heading\s*[1-9]$/i.test(id) || /^heading\s*[1-9]$/i.test(name) || (outline >= 0 && outline < 9)) {
      heading = true;
    }
    id = parent;
  }
  return heading ? 'heading' : 'body';
}

function documentBlocks(bytes, styles, entry) {
  const blocks = [];
  const paragraphs = [];
  const tables = [];
  let paragraphIndex = 0;
  let tableIndex = 0;
  let body = false;
  const hidden = (path) => path.includes('del') || path.includes('moveFrom');
  const current = () => paragraphs.at(-1);
  readWordXml(bytes, {
    open(name, path, attribute) {
      if (name === 'body' && path.length === 2 && path[0] === 'document') body = true;
      if (!body || hidden(path)) return;
      const parent = path.at(-2);
      const table = tables.at(-1);
      if (name === 'tbl') {
        const block = { table: tableIndex++, rows: [] };
        tables.push(block);
        blocks.push({ table: block });
      } else if (name === 'tr' && table) {
        table.rows.push([]);
      } else if (name === 'tc' && table?.rows.length) {
        table.rows.at(-1).push([]);
      } else if (name === 'p') {
        const location = { kind: 'docx', part: documentPart, paragraph: paragraphIndex++, ...(entry && { entry }) };
        const row = table?.rows.at(-1);
        if (row?.length) Object.assign(location, { table: table.table, row: table.rows.length - 1, cell: row.length - 1 });
        const cell = row?.at(-1);
        const paragraph = { text: '', location, cell };
        paragraphs.push(paragraph);
        blocks.push(paragraph);
      } else if (current() && parent === 'pPr') {
        if (name === 'pStyle') current().style = attribute('val');
        if (name === 'outlineLvl') current().outline = Number(attribute('val'));
      } else if (current() && parent === 'r') {
        if (name === 'tab') current().text += '\t';
        if (name === 'br' || name === 'cr') current().text += '\n';
        if (name === 'noBreakHyphen') current().text += '‑';
      }
    },
    text(value, path) {
      if (!current() || hidden(path)) return;
      if (path.at(-1) === 't') current().text += value;
      if (path.at(-1) === 'instrText' && /\b(?:TOC\b|PAGEREF\s+_Toc)/i.test(value)) current().toc = true;
    },
    close(name, path) {
      if (!body || hidden(path)) return;
      if (name === 'p') {
        const paragraph = paragraphs.pop();
        paragraph.cell?.push(normalize(paragraph.text));
      }
      if (name === 'tbl') tables.pop();
      if (name === 'body' && path.length === 2) body = false;
    },
  });
  for (const block of blocks) {
    if (block.location) block.role = paragraphRole(block, styles);
  }
  const hasHeadings = blocks.some(({ role }) => role === 'heading');
  return blocks.flatMap((block) => {
    if (block.table) {
      const { table, rows } = block.table;
      return [{ table: { table, part: documentPart, ...(entry && { entry }), rows: rows.map((row) =>
        row.map((cell) => cell.filter(Boolean).join('\n'))) } }];
    }
    if (block.role === 'toc') return [];
    const heading = !block.cell && block.role === 'heading';
    return [{ parts: [{ text: block.text, location: block.location }],
      heading: hasHeadings || block.cell ? heading : undefined }];
  });
}

async function readDocx(bytes, entry) {
  return withZip(bytes, async (entries, readEntry) => {
    const document = entries.get(documentPart);
    const styles = entries.get('word/styles.xml');
    if (!document) throw new Error('DOCX has no main document part');
    return documentBlocks(await readEntry(document, 24 * MiB),
      docxStyles(styles && await readEntry(styles, 2 * MiB)), entry);
  });
}

function pageLines(content, page, entry, height) {
  const lines = [];
  let line;
  let previous;
  for (const [item, fragment] of content.items.entries()) {
    if (!('str' in fragment)) continue;
    const { str, transform, height: fontSize, hasEOL, width } = fragment;
    const [, , , , x, y] = transform;
    if (str.trim()) {
      if (!line || Math.abs(line.y - y) > Math.max(2, Math.max(line.fontSize, fontSize) * 0.46)) {
        line = { parts: [], y, fontSize, firstFontSize: fontSize, margin: y < 52 || y > height - 52 };
        lines.push(line);
        previous = undefined;
      }
      if (fontSize > line.fontSize) {
        line.fontSize = fontSize;
        line.y = y;
      }
      if (line.firstFontSize < line.fontSize * 0.85) line.heading = false;
      const gap = previous && x - previous.right > Math.max(0.8, fontSize * 0.13);
      const separated = previous && (gap || previous.trailingSpace || /^\s/u.test(str));
      line.parts.push({ text: str, separator: separated ? ' ' : '',
        location: { kind: 'pdf', page, item, ...(entry && { entry }) } });
      previous = { right: x + width, trailingSpace: /\s$/u.test(str) };
    } else if (previous && str) {
      previous.trailingSpace = true;
    }
    if (hasEOL) line = undefined;
  }
  return lines;
}

async function readPdf(bytes, entry) {
  if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('Invalid PDF signature');
  const { getDocument, VerbosityLevel } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: new Uint8Array(bytes), stopAtErrors: true, enableXfa: false, verbosity: VerbosityLevel.ERRORS,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 2000) throw new Error('PDF has too many pages');
    const lines = [];
    const margins = new Map();
    let chars = 0;
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent({ disableNormalization: true });
      for (const line of pageLines(content, number, entry, page.view[3])) {
        const text = blockText(line.parts);
        chars += text.length;
        if (chars > 24 * MiB) throw new Error('PDF text exceeds the size limit');
        lines.push(line);
        if (line.margin) {
          const key = text.replace(/\b(?:\d+|[ivxlcdm]+)\b/gi, '#');
          line.marginKey = key;
          if (!margins.has(key)) margins.set(key, new Set());
          margins.get(key).add(number);
        }
      }
      page.cleanup();
    }
    return lines.filter(({ marginKey }) => !marginKey || margins.get(marginKey).size === 1);
  } finally {
    await task.destroy();
  }
}

function blockText(parts) {
  return parts.map(({ text, separator = '' }) => separator + normalize(text)).join('');
}

function clauseHeading(text, styled) {
  const annex = /^(annex|appendix)\s+([\p{Lu}\d]+)(?:(?:\s+|\s*[:–—-]\s*)(.+))?$/iu.exec(text);
  if (annex && (styled || annex[3]?.length <= 130 || !annex[3])) {
    const kind = annex[1].toLowerCase();
    return { id: `${kind}-${annex[2].toLowerCase()}`, number: annex[2].toUpperCase(), title: annex[3] ?? text, division: kind };
  }
  const numbered = /^((?:\d+[a-z]?|[a-z](?=\.\d+))(?:\.\d+[a-z]?)*)(?:[.:])?\s+(.+)$/i.exec(text);
  if (numbered && (styled || (text.length <= 160 && /^[\p{Lu}\p{N}]/u.test(numbered[2]) && /\p{L}/u.test(numbered[2]) && !/[.!?;]$/.test(text)))) {
    const number = numbered[1].toUpperCase();
    return { id: `clause-${number}`, number, title: numbered[2] };
  }
  if (styled || /^(?:foreword|introduction|bibliography|references)$/i.test(text)) {
    const slug = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    if (slug) return { id: `heading-${slug}`, number: null, title: text };
  }
}

// Ranges are half-open UTF-16 offsets into section.text and into the original
// PDF.js item or Word paragraph's text. Line breaks can span source units.
function appendBlock(section, parts) {
  if (section.text) section.text += '\n';
  for (const { text, separator = '', location } of parts) {
    const source = text.trim();
    const offset = text.length - text.trimStart().length;
    section.text += separator;
    for (const match of source.matchAll(/\S+(?: \S+)*|\s+/gu)) {
      const normalized = match[0].trim() ? match[0] : ' ';
      const start = section.text.length;
      section.text += normalized;
      section.locations.push({ ...location, start, end: section.text.length,
        sourceStart: offset + match.index, sourceEnd: offset + match.index + match[0].length });
    }
  }
}

function makeSections(blocks) {
  const sections = [];
  const sightings = new Map();
  let division;
  let current;
  let inContents = false;
  function start(heading) {
    if (heading.division) division = heading.id;
    const key = division && !heading.division && heading.id.startsWith('clause-')
      ? `${division}-${heading.id}` : heading.id;
    const visit = (sightings.get(key) ?? 0) + 1;
    sightings.set(key, visit);
    current = { id: visit === 1 ? key : `${key}-${visit}`, number: heading.number, title: heading.title,
      text: '', locations: [], tables: [] };
    sections.push(current);
  }
  for (const { parts, table, heading } of blocks) {
    if (table) {
      if (!current) start({ id: 'document', number: null, title: 'Document' });
      current.tables.push(table);
      continue;
    }
    const text = blockText(parts);
    if (!text || !/[\p{L}\p{N}]/u.test(text) && !current) continue;
    if (/^(?:table of )?contents$/i.test(text)) {
      inContents = true;
      continue;
    }
    if (/(?:\.\s*){3,}\s*\d+\s*$/.test(text)) continue;
    const next = heading === false ? undefined : clauseHeading(text, heading === true);
    if (inContents && !next) continue;
    if (next) {
      inContents = false;
      start(next);
    }
    if (!current) start({ id: 'document', number: null, title: 'Document' });
    appendBlock(current, parts);
  }
  return sections.filter(({ text }) => /[\p{L}\p{N}]/u.test(text));
}

const explicitReference = /\b(?:(?:3GPP\s+)?(TS|TR)\s*(\d{2})\s*[.-]\s*(\d[\dA-Z]{2})(?:\s*-\s*([\dA-Z]{2}))?|(ITU-[RT])\s+([A-Z]+)\s*[.-]\s*(\d+)(?:\s*-\s*\d+)?)\b/gi;

function clipLocation(location, start, end) {
  const left = Math.max(location.start, start);
  const right = Math.min(location.end, end);
  const direct = location.end - location.start === location.sourceEnd - location.sourceStart;
  return { ...location, start: left, end: right,
    sourceStart: direct ? location.sourceStart + left - location.start : location.sourceStart,
    sourceEnd: direct ? location.sourceEnd - location.end + right : location.sourceEnd };
}

function referencesIn(sections) {
  const references = [];
  for (const section of sections) {
    let first = 0;
    for (const match of section.text.matchAll(explicitReference)) {
      const [quote, type, series, spec, suffix, itu, ituSeries, ituNumber] = match;
      const authority = itu?.toUpperCase() ?? '3GPP';
      const code = itu ? `${ituSeries.toUpperCase()}.${ituNumber}`
        : `${type.toUpperCase()} ${series}.${spec.toUpperCase()}${suffix ? `-${suffix.toUpperCase()}` : ''}`;
      const start = match.index;
      const end = start + quote.length;
      while (first < section.locations.length && section.locations[first].end <= start) first += 1;
      const locations = [];
      for (let at = first; at < section.locations.length && section.locations[at].start < end; at += 1) {
        locations.push(clipLocation(section.locations[at], start, end));
      }
      references.push({ authority, code, sectionId: section.id, quote, locations });
    }
  }
  return references;
}

export async function parseEdition({ filename, bytes }) {
  try {
    if (typeof filename !== 'string' || !(bytes instanceof Uint8Array)
        || bytes.length === 0 || bytes.length > maxSourceBytes) throw new Error('Invalid original filename or size');
    const input = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const format = extname(filename).toLowerCase();
    const read = { '.docx': readDocx, '.pdf': readPdf };
    let blocks;
    if (format === '.zip') {
      blocks = await withZip(input, async (entries, readEntry) => {
        const original = archiveOriginal(filename, entries);
        return read[extname(original.fileName).toLowerCase()](await readEntry(original), original.fileName);
      });
    } else if (read[format]) blocks = await read[format](input);
    else throw new Error(`Unsupported original format: ${format}`);

    const sections = makeSections(blocks);
    if (sections.length === 0) throw new Error('No readable document text');
    return { sections, references: referencesIn(sections) };
  } catch (cause) {
    throw Object.assign(new Error(`Unreadable standard source: ${cause.message}`, { cause }), { code: 'unreadable-source' });
  }
}
