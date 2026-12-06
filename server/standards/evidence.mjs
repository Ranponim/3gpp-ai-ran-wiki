export function evidenceRange(proposal, text, textStart = 0) {
  const quote = proposal?.quote;
  if (typeof quote !== 'string' || !quote.trim()) return null;
  let { start, end } = proposal.location ?? proposal;
  if (start == null && end == null) {
    const index = text.indexOf(quote);
    if (index < 0 || text.indexOf(quote, index + 1) !== -1) return null;
    start = textStart + index;
    end = start + quote.length;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)
    || start < textStart || end > textStart + text.length || end - start !== quote.length
    || text.slice(start - textStart, end - textStart) !== quote) return null;
  return { start, end };
}

function originalLocation(location) {
  const index = (value) => Number.isSafeInteger(value) && value >= 0;
  if (!index(location.sourceStart) || !index(location.sourceEnd) || location.sourceEnd <= location.sourceStart) return false;
  if (location.kind === 'pdf') return index(location.page) && location.page > 0 && index(location.item);
  return location.kind === 'docx' && typeof location.part === 'string' && location.part.length > 0
    && index(location.paragraph);
}

function anchoredRange(section, { start, end }) {
  const anchors = [];
  let cursor = start;
  for (const location of section.locations ?? []) {
    if (location.end <= start) continue;
    if (location.start >= end) break;
    const left = Math.max(location.start, start);
    const right = Math.min(location.end, end);
    if (!Number.isSafeInteger(location.start) || !Number.isSafeInteger(location.end)
      || location.start < 0 || location.end > section.text.length || right <= left
      || !originalLocation(location) || section.text.slice(cursor, left).trim()) return null;

    const { sourceStart, sourceEnd } = location;
    const direct = location.end - location.start === sourceEnd - sourceStart;
    anchors.push({
      ...location, start: left, end: right,
      sourceStart: direct ? sourceStart + left - location.start : sourceStart,
      sourceEnd: direct ? sourceEnd - location.end + right : sourceEnd,
    });
    cursor = right;
  }
  return anchors.length && !section.text.slice(cursor, end).trim() ? { start, end, anchors } : null;
}

export function validateEvidence(evidence, parsedRevisions) {
  if (!evidence || typeof evidence !== 'object') return null;
  const { documentId, revisionId, sectionId, quote } = evidence;
  if (![documentId, revisionId, sectionId].every((id) => typeof id === 'string' && id.length > 0)) return null;
  const publication = parsedRevisions.find(({ revision }) =>
    revision.documentId === documentId && revision.revisionId === revisionId);
  const section = publication?.sections.find(({ id }) => id === sectionId);
  if (!section) return null;
  const range = evidenceRange(evidence, section.text);
  const location = range && anchoredRange(section, range);
  return location ? { documentId, revisionId, sectionId, location, quote } : null;
}
