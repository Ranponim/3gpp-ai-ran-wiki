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
