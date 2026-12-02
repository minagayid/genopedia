import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findProteinReferences, referenceLinks, structureViewer } from '../src/lib/proteinReferences.ts';

test('versioned accession resolves the matching record without changing its identity', () => {
  const [result] = findProteinReferences(' np_000508.1 ');
  assert.equal(result.accession, 'P69905');
  assert.equal(findProteinReferences('HBA2')[0].accession, 'P69905');
  assert.equal(findProteinReferences('NP_000508.9').length, 0);
});

test('name search can return multiple records and evidence preserves source labels', () => {
  assert.equal(findProteinReferences('hemoglobin').length, 2);
  const [beta] = findProteinReferences('HBB');
  assert.equal(new URL(structureViewer(beta, 'experimental')).searchParams.get('pdb'), '4HHB');
  assert.equal(new URL(structureViewer(beta, 'predicted')).searchParams.get('afdb'), 'P68871');
  assert.equal(referenceLinks(beta).find(({ source }) => source === 'NCBI RefSeq transcript').id, 'NM_000518.5');
});
