const layerPatterns = [
  ['PHY', /\b(?:PHY|physical layer|physical channels|multiplexing and channel coding)\b/i],
  ['MAC', /\b(?:MAC|medium access control)\b/i],
  ['RLC', /\b(?:RLC|radio link control)\b/i],
  ['PDCP', /\b(?:PDCP|packet data convergence protocol)\b/i],
  ['SDAP', /\b(?:SDAP|service data adaptation protocol)\b/i],
  ['RRC', /\b(?:RRC|radio resource control)\b/i],
  ['NG-U', /\b(?:NG[- ]U|NG user plane|NG data transport|PDU session user plane protocol|user data transport on (?:the )?CN[- ]RAN(?: interface)?)\b/i],
  ['NG-C', /\b(?:NG[- ]C|NG control plane|NGAP|NG application protocol|NG signalling transport)\b/i],
];
const excluded = /\b(?:non[- ]access[- ]stratum|NAS protocol|(?:5G )?core(?: network)? internal|internal (?:5G )?core|core[- ]to[- ]core|O(?:AM|&M)|operations[, ]+administration(?:[,]? and)? maintenance|management and orchestration|Xn(?:AP|[- ]?[UC])?|F1(?:AP|[- ]?[UC])?|E1(?:AP|[- ]?[UC])?)\b/i;
const earlierRadio = /\b(?:E-UTRA|LTE|UTRA|UMTS|GERAN|GSM)\b/i;
const currentRadio = /\b(?:NR|NG-RAN|5G|6G)\b/i;
const outOfScopeSection = /\b(?:BAP|backhaul adaptation protocol|void)\b/i;
const overall = /\b(?:NR and NG-RAN overall description|NG-RAN overall description|NG general aspects and principles)\b/i;
const boundary = /\bNG (?:interface|general aspects and principles|layer 1)\b/i;

export function classifyRan({ authority, title = '', scope = '', plannedRelease }) {
  if (authority !== '3GPP' || excluded.test(title)) return null;
  const [family, ...subtitle] = title.split(';');
  if (earlierRadio.test(family) && !currentRadio.test(family)) return null;
  const directTitle = subtitle.join(';') || title;
  const directScope = scope.match(/\b(?:specifies|defines|describes)\s+(?:the\s+)?([^.;]+)/i)?.[1]
    ?.split(/\b(?:and |but )?(?:refers to|references|relates to|mentions)\b/i)[0] ?? '';
  if (excluded.test(directScope)) return null;
  if (!currentRadio.test(title) && !(Number(plannedRelease) >= 15 && currentRadio.test(directScope))) return null;
  const subject = directTitle + ' ' + directScope;
  const ranSectionOnly = overall.test(subject);
  const ranLayers = ranSectionOnly && /overall description/i.test(subject)
    ? layerPatterns.map(([name]) => name)
    : layerPatterns.filter(([name, pattern]) => pattern.test(subject) || (name.startsWith('NG-') && boundary.test(subject)))
        .map(([name]) => name);
  return ranLayers.length ? { ranLayers, ranSectionOnly } : null;
}

export function selectRanSections(parsed) {
  const parents = new Map();
  const sections = parsed.sections.filter(({ title, number }) => {
    const heading = title.replaceAll('_', ' ');
    const parent = /^\d+(?:\.\d+)+$/.test(number) ? number.slice(0, number.lastIndexOf('.')) : null;
    const inherited = parents.get(parent);
    const excludedSection = inherited === false || excluded.test(heading) || outOfScopeSection.test(heading);
    const inScope = !excludedSection &&
      (inherited === true || /\bradio (?:interface )?protocol architecture\b/i.test(heading)
        || /^scheduling$/i.test(heading) || boundary.test(heading)
        || layerPatterns.some(([, pattern]) => pattern.test(heading)));
    if (number && (inScope || excludedSection)) parents.set(number, inScope);
    return inScope;
  });
  const kept = new Set(sections.map(({ id }) => id));
  return { ...parsed, sections, references: parsed.references?.filter(({ sectionId }) => kept.has(sectionId)) };
}

export function scopeRanPublication(revision, parsed) {
  return revision.track === 'ran' && revision.ranSectionOnly ? selectRanSections(parsed) : parsed;
}
