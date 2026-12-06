const normalized = (text) => text.normalize('NFC').trim().replace(/\s+/gu, ' ');

export function diffSections(previousSections, currentSections) {
  const previous = new Map(previousSections.map((section) => [section.id, section]));
  const current = new Map(currentSections.map((section) => [section.id, section]));
  const added = [];
  const removed = [];
  const modified = [];

  for (const section of currentSections) {
    const before = previous.get(section.id);
    const anchors = { sectionId: section.id, before: before?.locations ?? null, after: section.locations };
    if (!before) added.push(anchors);
    else if (normalized(before.text) !== normalized(section.text)) modified.push(anchors);
  }
  for (const section of previousSections) {
    if (!current.has(section.id)) removed.push({ sectionId: section.id, before: section.locations, after: null });
  }
  return { added, removed, modified };
}
