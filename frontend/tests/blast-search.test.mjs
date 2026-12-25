import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSequence, EXAMPLE_NUCLEOTIDE, EXAMPLE_PROTEIN } from '../src/lib/blastSearch.ts';
import { parseBlastXml } from '../functions/api/blast.js';

test('detects nucleotide and converts RNA to DNA', () => {
  assert.equal(parseSequence(EXAMPLE_NUCLEOTIDE.sequence).kind, 'nucleotide');
  const rna = parseSequence('AUGUGCAUCUGACUCCUGAGGAGAAGUCUGCCGUUACUGCCCUGUGGGGCAAGG');
  assert.equal(rna.kind, 'nucleotide');
  assert.ok(!rna.sequence.includes('U'));
});

test('detects protein', () => {
  const parsed = parseSequence('>HBB\n' + EXAMPLE_PROTEIN.sequence);
  assert.equal(parsed.kind, 'protein');
  assert.equal(parsed.length, 147);
});

test('rejects invalid and short sequences', () => {
  assert.throws(() => parseSequence('ACGT12345!@#$%ACGTACGTACGT'), /Invalid character/);
  assert.throws(() => parseSequence('ACGTACGT'), /too short/);
  assert.throws(() => parseSequence('   '), /Paste/);
});

test('parses NCBI BLAST XML hits with E-values', () => {
  const xml = `<BlastOutput><BlastOutput_program>blastp</BlastOutput_program><BlastOutput_db>swissprot</BlastOutput_db><BlastOutput_query-len>146</BlastOutput_query-len><Hit><Hit_id>sp|P68871|HBB_HUMAN</Hit_id><Hit_def>hemoglobin subunit beta [Homo sapiens]</Hit_def><Hit_accession>P68871</Hit_accession><Hit_hsps><Hsp><Hsp_bit-score>308.5</Hsp_bit-score><Hsp_evalue>1e-110</Hsp_evalue><Hsp_query-from>1</Hsp_query-from><Hsp_query-to>146</Hsp_query-to><Hsp_hit-from>1</Hsp_hit-from><Hsp_hit-to>146</Hsp_hit-to><Hsp_identity>146</Hsp_identity><Hsp_align-len>146</Hsp_align-len></Hsp></Hit_hsps></Hit></BlastOutput>`;
  const { hits } = parseBlastXml(xml);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].accession, 'P68871');
  assert.equal(hits[0].evalue, 1e-110);
  assert.equal(hits[0].identityPercent, 100);
  assert.equal(hits[0].queryCoveragePercent, 100);
});
