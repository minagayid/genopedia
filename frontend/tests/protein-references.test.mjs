import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  findProteinReferences, HEMOGLOBIN_STRUCTURE, readResearchNote, referenceLinks,
  saveResearchNote, exportResearchNote, structureViewer,
} from '../src/lib/proteinReferences.ts';

const matches = (query) => findProteinReferences(query).records.map(({ accession }) => accession);
const record = (query) => findProteinReferences(query).records[0];

test('curated UniProt and RefSeq versions resolve to the correct protein', () => {
  for (const query of [' p69905 ', 'P69905@220', 'HBA1', 'HBA2', 'NP_000549.1', 'NM_000517.6']) {
    assert.deepEqual(matches(query), ['P69905'], query);
  }
  for (const query of ['P68871', 'HBB', 'NP_000509.1', 'NM_000518.5']) {
    assert.deepEqual(matches(query), ['P68871'], query);
  }
  assert.deepEqual(findProteinReferences('NP_000508'), {
    kind: 'version-required', records: [], versionedIds: ['NP_000508.1'],
  });
  for (const query of ['NP_000508.9', 'P69905@219', '4HHB@4.2', 'unsupported']) {
    assert.equal(findProteinReferences(query).kind, 'outside', query);
    assert.deepEqual(matches(query), [], query);
  }
});

test('shared structure and name preserve both matches and expose experimental provenance', () => {
  for (const query of ['4HHB', '4HHB@4.3', 'hemoglobin']) {
    assert.deepEqual(matches(query), ['P69905', 'P68871'], query);
  }
  assert.deepEqual(record('P69905').chains, ['A', 'C']);
  assert.deepEqual(record('P68871').chains, ['B', 'D']);
  assert.equal(HEMOGLOBIN_STRUCTURE.resolution, '1.74 Å');
  assert.equal(new URL(structureViewer()).searchParams.get('pdb'), '4HHB');
  assert.equal(referenceLinks(record('HBB')).find(({ id }) => id === '4HHB').version, 'revision 4.3');
  assert.equal(referenceLinks(record('HBA1')).find(({ id }) => id === 'P69905').version,
    'release 2026_04, entry v220, sequence v2');
});

test('research notes persist a source snapshot and stay scoped to their accession', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
  const alpha = record('P69905');
  const beta = record('P68871');
  const saved = saveResearchNote(storage, alpha, 'Which chains are alpha?', 'Compare the archive annotations.');
  assert.deepEqual(readResearchNote(storage, alpha), saved);
  assert.equal(readResearchNote(storage, beta), null);
  assert.ok(saved.sources.some((source) => source.includes('4HHB · revision 4.3')));
  assert.ok(saved.sources.some((source) => source.includes('HBA1 · NM_000558.5')));
  assert.ok(saved.sources.some((source) => source.includes('HBA2 · NM_000517.6')));
  assert.equal(readResearchNote({ getItem: () => '{' }, alpha), null);
  assert.throws(() => saveResearchNote({ setItem() { throw new Error('storage disabled'); } }, alpha, 'Q', 'E'));
});

test('saved exports keep the original sources and exclude unrelated storage', () => {
  const entry = record('P68871');
  const saved = saveResearchNote({setItem() {}}, entry, 'Public note', 'Check reference');
  const value = JSON.parse(exportResearchNote(entry, {...saved, unrelated: 'private'}));
  assert.deepEqual(value, {format: 'genopedia.reference-note.v1', accession: 'P68871', ...saved});
  assert.equal(readResearchNote({getItem: () => JSON.stringify({...saved, savedAt: 'invalid'})}, entry), null);
});
