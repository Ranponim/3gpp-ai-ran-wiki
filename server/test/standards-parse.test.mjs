import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import AdmZip from 'adm-zip';
import { parseEdition } from '../standards/parse.mjs';
import { diffSections } from '../standards/diff.mjs';

const fixture = (name) => readFile(new URL(`fixtures/standards/${name}`, import.meta.url));
const parse = async (filename) => parseEdition({ filename, bytes: await fixture(filename) });

test('reads DOCX heading styles, excluding table-of-contents and numbered prose', async () => {
  const { sections } = await parse('sample-clause.docx');
  assert.deepEqual(sections.map(({ id, number, title }) => [id, number, title]), [
    ['clause-1', '1', 'Scope'], ['clause-2', '2', 'References'],
  ]);
  const [scope, references] = sections;
  assert.equal(scope.text, '1 Scope\nThe node shall support handover.\nInterface\nNG-C');
  assert.match(references.text, /7 interfaces follow this procedure\./);
  assert.equal(scope.locations[0].paragraph, 1);
  assert.equal(scope.locations[0].part, 'word/document.xml');
  const requirement = scope.locations.find(({ start }) => start === 8);
  assert.equal(requirement.sourceStart, 2);
  assert.equal(requirement.paragraph, 2);
  assert.equal(scope.text.slice(requirement.start, requirement.end), 'The');
  const cell = scope.locations.find(({ start }) => scope.text.slice(start, start + 4) === 'NG-C');
  assert.deepEqual([cell.table, cell.row, cell.cell, cell.paragraph], [0, 0, 1, 4]);
  assert.deepEqual(scope.tables[0].rows, [['Interface', 'NG-C']]);
});

test('anchors canonical references to the original section', async () => {
  const { references, sections } = await parse('sample-clause.docx');
  assert.deepEqual(references.map(({ authority, code, sectionId, quote }) => [authority, code, sectionId, quote]), [
    ['3GPP', 'TS 38.331', 'clause-2', '3GPP TS 38.331'],
    ['ITU-R', 'M.2160', 'clause-2', 'ITU-R M.2160-0'],
  ]);
  for (const { locations, quote } of references) {
    const section = sections[1];
    assert.equal(section.text.slice(locations[0].start, locations.at(-1).end), quote);
    assert.ok(locations.every(({ paragraph }) => paragraph === 6));
  }
});

test('preserves the complete citation and source range for 3GPP multipart specifications', async () => {
  const docx = new AdmZip(await fixture('sample-clause.docx'));
  const xml = docx.readAsText('word/document.xml').replace('3GPP TS 38.331', '3GPP TS 38.101-1, TS 38.101-2 and TS 38.101-12');
  docx.updateFile('word/document.xml', Buffer.from(xml));
  const { sections, references } = await parseEdition({ filename: 'multipart.docx', bytes: docx.toBuffer() });
  const multipart = references.filter(({ authority }) => authority === '3GPP');
  assert.deepEqual(multipart.map(({ code }) => code), ['TS 38.101-1', 'TS 38.101-2', 'TS 38.101-12']);
  assert.deepEqual(multipart.map(({ quote, locations: [location] }) =>
    [quote, sections[1].text.slice(location.start, location.end), xml.includes(quote)]), [
    ['3GPP TS 38.101-1', '3GPP TS 38.101-1', true],
    ['TS 38.101-2', 'TS 38.101-2', true],
    ['TS 38.101-12', 'TS 38.101-12', true],
  ]);
});

test('derives automatic DOCX clause numbers from direct and styled multilevel numbering', async () => {
  const docx = new AdmZip(await fixture('sample-clause.docx'));
  const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  docx.updateFile('word/styles.xml', Buffer.from(`<w:styles xmlns:w="${word}">
    <w:style w:type="paragraph" w:styleId="ClauseTop"><w:basedOn w:val="Heading1"/>
      <w:pPr><w:numPr><w:numId w:val="7"/></w:numPr></w:pPr></w:style>
    <w:style w:type="paragraph" w:styleId="ClauseChild"><w:basedOn w:val="ClauseTop"/></w:style>
  </w:styles>`));
  docx.addFile('word/numbering.xml', Buffer.from(`<w:numbering xmlns:w="${word}">
    <w:abstractNum w:abstractNumId="3">
      <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/>
        <w:pStyle w:val="ClauseTop"/><w:lvlText w:val="%1."/></w:lvl>
      <w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="decimal"/>
        <w:pStyle w:val="ClauseChild"/><w:lvlText w:val="%1.%2"/></w:lvl>
    </w:abstractNum>
    <w:num w:numId="7"><w:abstractNumId w:val="3"/><w:lvlOverride w:ilvl="0">
      <w:startOverride w:val="2"/></w:lvlOverride></w:num>
  </w:numbering>`));
  docx.updateFile('word/document.xml', Buffer.from(`<w:document xmlns:w="${word}"><w:body>
    <w:p><w:pPr><w:pStyle w:val="Heading1"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="7"/></w:numPr></w:pPr>
      <w:r><w:t>Scope</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="ClauseChild"/></w:pPr><w:r><w:t>Subclause</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="ClauseChild"/></w:pPr><w:r><w:t>Another subclause</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="ClauseTop"/></w:pPr><w:r><w:t>References</w:t></w:r></w:p>
    <w:p><w:pPr><w:pStyle w:val="ClauseChild"/></w:pPr><w:r><w:t>Documents</w:t></w:r></w:p>
  </w:body></w:document>`));
  const { sections } = await parseEdition({ filename: 'automatic.docx', bytes: docx.toBuffer() });
  assert.deepEqual(sections.map(({ id, number, title }) => [id, number, title]), [
    ['clause-2', '2', 'Scope'], ['clause-2.1', '2.1', 'Subclause'], ['clause-2.2', '2.2', 'Another subclause'],
    ['clause-3', '3', 'References'], ['clause-3.1', '3.1', 'Documents'],
  ]);
  assert.equal(sections[0].text, 'Scope');
  assert.deepEqual(sections[0].locations[0], {
    kind: 'docx', part: 'word/document.xml', paragraph: 0, start: 0, end: 5, sourceStart: 0, sourceEnd: 5,
  });
});

test('selects the archive-named original and retains the member path in anchors', async () => {
  const { sections } = await parse('sample-edition.zip');
  assert.equal(sections[0].locations[0].entry, 'original/sample-edition.docx');
  assert.equal(sections[1].id, 'clause-2');
  await assert.rejects(
    parseEdition({ filename: 'ambiguous.zip', bytes: await fixture('sample-edition.zip') }),
    { code: 'unreadable-source' },
  );
});

test('anchors PDF text and references across page boundaries', async () => {
  const { sections, references } = await parse('sample-text.pdf');
  assert.deepEqual(sections.slice(0, 2).map(({ id }) => id), ['clause-1', 'clause-2']);
  assert.equal(sections[0].text, '1 Scope\nThe network shall support\nhandover. See ITU-R\nM.2160-0.');
  assert.deepEqual(sections[0].locations.map(({ page }) => page), [1, 1, 1, 2]);
  const [reference] = references;
  assert.equal(reference.code, 'M.2160');
  assert.deepEqual(reference.locations.map(({ page }) => page), [1, 2]);
  const last = reference.locations.at(-1);
  assert.equal(sections[0].text.slice(last.start, last.end), 'M.2160-0');
  assert.deepEqual([last.sourceStart, last.sourceEnd], [0, 8]);
  assert.ok(Number.isInteger(last.item));
});

test('uses the actual PDF clauses when contents rows omit dot leaders', async () => {
  const { sections } = await parse('sample-text.pdf');
  assert.deepEqual(sections.slice(0, 2).map(({ id, title }) => [id, title]), [
    ['clause-1', 'Scope'], ['clause-2', 'Definitions'],
  ]);
  assert.ok(sections.every(({ id }) => id !== 'clause-1-2' && id !== 'clause-2-2'));
});

test('keeps PDF superscripts in headings and leaves footnotes and numeric table rows in clause text', async () => {
  const { sections } = await parse('sample-text.pdf');
  const clause = sections.find(({ id }) => id === 'clause-4.2');
  assert.equal(clause.title, '5th percentile user data rate');
  assert.match(clause.text, /2 The equation is valid for both configurations/);
  assert.match(clause.text, /0\.675 500/);
  assert.deepEqual(sections.slice(2).map(({ id }) => id), ['clause-4.2', 'annex-a', 'annex-a-clause-1']);
  assert.equal(sections.at(-1).text, '1 Scope\nSupplementary material.');
});

test('fails the whole parse for unreadable content and unsupported formats', async () => {
  await assert.rejects(parse('sample-no-text.pdf'), { code: 'unreadable-source' });
  for (const filename of ['fake.pdf', 'unsupported.doc']) {
    await assert.rejects(parseEdition({ filename, bytes: Buffer.from('invalid format') }), { code: 'unreadable-source' });
  }
  const docx = new AdmZip(await fixture('sample-clause.docx'));
  docx.updateFile('word/document.xml', Buffer.from(docx.readAsText('word/document.xml').replace('</w:body>', '')));
  await assert.rejects(parseEdition({ filename: 'broken.docx', bytes: docx.toBuffer() }), { code: 'unreadable-source' });
});

test('rejects an archive whose original declares an oversized expansion', async () => {
  const bytes = await fixture('sample-edition.zip');
  const directory = bytes.indexOf('PK\x01\x02');
  const originalName = bytes.indexOf('original/sample-edition.docx', directory);
  // The uncompressed size at byte 24 of the central header precedes its name at byte 46.
  bytes.writeUInt32LE(0x10000000, originalName - 22);
  await assert.rejects(parseEdition({ filename: 'sample-edition.zip', bytes }), { code: 'unreadable-source' });
});

test('diffs stable clause IDs and carries both source anchors for changed clauses', () => {
  const old = [{ id: 'clause-1', text: 'A paragraph. ', locations: [{ page: 1 }] },
    { id: 'clause-2', text: 'The node shall send.', locations: [{ page: 1, start: 5 }] },
    { id: 'clause-3', text: 'Retired clause.', locations: [{ page: 2 }] }];
  const current = [{ id: 'clause-1', text: 'A\nparagraph.', locations: [{ page: 5 }] },
    { id: 'clause-2', text: 'The node shall wait.', locations: [{ page: 6 }] },
    { id: 'clause-4', text: 'New clause.', locations: [{ page: 7 }] }];
  assert.deepEqual(diffSections(old, current), {
    added: [{ sectionId: 'clause-4', before: null, after: [{ page: 7 }] }],
    removed: [{ sectionId: 'clause-3', before: [{ page: 2 }], after: null }],
    modified: [{ sectionId: 'clause-2', before: [{ page: 1, start: 5 }], after: [{ page: 6 }] }],
  });
});
