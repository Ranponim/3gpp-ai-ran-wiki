const layerPatterns = [
  ['PHY', /\b(?:PHY|physical layer|physical channels|multiplexing and channel coding)\b/i],
  ['MAC', /\b(?:MAC|medium access control)\b/i],
  ['RLC', /\b(?:RLC|radio link control)\b/i],
  ['PDCP', /\b(?:PDCP|packet data convergence protocol)\b/i],
  ['SDAP', /\b(?:SDAP|service data adaptation protocol)\b/i],
  ['RRC', /\b(?:RRC|radio resource control)\b/i],
  ['NG-U', /\b(?:NG[- ]U|NG user plane|NG data transport|PDU session user plane protocol)\b/i],
  ['NG-C', /\b(?:NG[- ]C|NG control plane|NGAP|NG application protocol|NG signalling transport)\b/i],
];
const excluded = /\b(?:non[- ]access[- ]stratum|NAS protocol|(?:5G )?core network internal|(?:OAM|management and orchestration)|Xn(?:AP|[- ]?[UC])?|F1(?:AP|[- ]?[UC])?|E1(?:AP|[- ]?[UC])?)\b/i;
const overall = /\b(?:NR and NG-RAN overall description|NG-RAN overall description|NG general aspects and principles)\b/i;
const boundary = /\bNG (?:interface|general aspects and principles|layer 1)\b/i;

export function classifyRan({ authority, title = '', scope = '', plannedRelease }) {
  if (authority !== '3GPP' || excluded.test(title)) return null;
  if (!/\b(?:NR|NG-RAN|5G|6G)\b/i.test(title) && !(Number(plannedRelease) >= 15 && /\b(?:NR|NG-RAN|5G|6G)\b/i.test(scope))) return null;
  const directTitle = title.split(';').slice(1).join(';') || title;
  const directScope = scope.match(/\b(?:specifies|defines|describes)\s+(?:the\s+)?([^.;]+)/i)?.[1] ?? '';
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
    const parent = /^\d+(?:\.\d+)+$/.test(number) ? number.slice(0, number.lastIndexOf('.')) : null;
    const inherited = parents.get(parent);
    const inScope = inherited !== false && !excluded.test(title) &&
      (inherited === true || /\bradio (?:interface )?protocol architecture\b/i.test(title)
        || /^(?:layer 2|layer 3)\b/i.test(title) || boundary.test(title)
        || layerPatterns.some(([, pattern]) => pattern.test(title)));
    if (number && (inScope || inherited === false || excluded.test(title))) parents.set(number, inScope);
    return inScope;
  });
  const kept = new Set(sections.map(({ id }) => id));
  return { ...parsed, sections, references: parsed.references?.filter(({ sectionId }) => kept.has(sectionId)) };
}
