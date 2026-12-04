import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alphafoldEntryUrl, fetchAlphaFoldPrediction, fetchLiveReference, fetchRcsbEntry,
  fetchUniProtRecord, parseAlphaFoldPrediction, parseRcsbEntry, parseUniProtRecord,
  rcsbEntryUrl, uniprotEntryUrl, uniprotRecordUrl,
} from '../src/lib/proteinLiveSources.ts';

// Fixtures use values observed live from the three public APIs on 2026-12-04
// (UniProtKB P69905, RCSB PDB 4HHB, AlphaFold DB P69905). They are frozen
// snapshots for parsing, not claims about what the live sources return today.
const UNIPROT_P69905 = {
  entryType: 'UniProtKB reviewed (Swiss-Prot)',
  primaryAccession: 'P69905',
  uniProtkbId: 'HBA_HUMAN',
  organism: { scientificName: 'Homo sapiens', commonName: 'Human', taxonId: 9606 },
  proteinDescription: {
    recommendedName: { fullName: { value: 'Hemoglobin subunit alpha' } },
  },
  sequence: { length: 142 },
  uniProtKBCrossReferences: [
    { database: 'PDB', id: '1A00' },
    { database: 'PDB', id: '4HHB' },
    { database: 'AlphaFoldDB', id: 'AF-P69905-F1' },
  ],
};

const RCSB_4HHB = {
  rcsb_id: '4HHB',
  struct: { title: 'THE CRYSTAL STRUCTURE OF HUMAN DEOXYHAEMOGLOBIN AT 1.74 ANGSTROMS RESOLUTION' },
  exptl: [{ method: 'X-RAY DIFFRACTION' }],
  rcsb_entry_info: { resolution_combined: [1.74] },
  rcsb_accession_info: {
    initial_release_date: '1984-07-17T00:00:00.000+00:00',
    deposit_date: '1984-03-07T00:00:00.000+00:00',
  },
  citation: [{ pdbx_database_id_DOI: '10.1016/0022-2836(84)90472-8' }],
};

const ALPHAFOLD_P69905 = [
  {
    uniprotAccession: 'P69905',
    uniprotId: 'HBA_HUMAN',
    uniprotDescription: 'Hemoglobin subunit alpha',
    gene: 'HBA1',
    modelEntityId: 'AF-P69905-F1',
    latestVersion: 6,
    globalMetricValue: 98.06,
    fractionPlddtVeryHigh: 0.993,
    fractionPlddtConfident: 0.0,
    fractionPlddtLow: 0.007,
    fractionPlddtVeryLow: 0.0,
    cifUrl: 'https://alphafold.ebi.ac.uk/files/AF-P69905-F1-model_v6.cif',
    pdbUrl: 'https://alphafold.ebi.ac.uk/files/AF-P69905-F1-model_v6.pdb',
  },
];

const jsonResponse = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  json: async () => body,
});

const notFound = () => jsonResponse(404, { detail: 'Not found' });

test('live source URLs point at the canonical public APIs', () => {
  assert.equal(
    uniprotRecordUrl('P69905'),
    'https://rest.uniprot.org/uniprotkb/P69905.json?fields=accession,id,protein_name,organism_name,length,xref_pdb',
  );
  assert.equal(uniprotEntryUrl('P69905'), 'https://www.uniprot.org/uniprotkb/P69905/entry');
  assert.equal(rcsbEntryUrl('4HHB'), 'https://www.rcsb.org/structure/4HHB');
  assert.equal(alphafoldEntryUrl('P69905'), 'https://alphafold.ebi.ac.uk/entry/P69905');
});

test('UniProt record parses the live fields and keeps only PDB cross-references', () => {
  const parsed = parseUniProtRecord(UNIPROT_P69905, 'P69905', '2026_04');
  assert.equal(parsed.status, 'ok');
  if (parsed.status !== 'ok') return;
  assert.equal(parsed.proteinName, 'Hemoglobin subunit alpha');
  assert.equal(parsed.organism, 'Homo sapiens');
  assert.equal(parsed.taxonId, 9606);
  assert.equal(parsed.uniprotId, 'HBA_HUMAN');
  assert.equal(parsed.entryType, 'UniProtKB reviewed (Swiss-Prot)');
  assert.equal(parsed.length, 142);
  assert.equal(parsed.release, '2026_04');
  assert.deepEqual(parsed.pdbIds, ['1A00', '4HHB']);
  assert.equal(parsed.url, 'https://www.uniprot.org/uniprotkb/P69905/entry');
});

test('UniProt fetch reports not_found on 404 and unavailable on network failure', async () => {
  const calls = [];
  const fetch404 = async (url) => { calls.push(url); return notFound(); };
  assert.deepEqual(await fetchUniProtRecord('P69905', fetch404), {
    status: 'not_found', accession: 'P69905',
  });
  assert.ok(calls[0].includes('/uniprotkb/P69905.json'));

  const fetchThrows = async () => { throw new Error('offline'); };
  assert.deepEqual(await fetchUniProtRecord('P69905', fetchThrows), {
    status: 'unavailable', accession: 'P69905',
  });

  // A malformed accession never reaches the network and invents nothing.
  let called = false;
  const fetchSpy = async () => { called = true; return notFound(); };
  assert.deepEqual(await fetchUniProtRecord('not-an-accession', fetchSpy), {
    status: 'not_found', accession: 'NOT-AN-ACCESSION',
  });
  assert.equal(called, false);
});

test('RCSB entry parses the live 4HHB fields', () => {
  const parsed = parseRcsbEntry(RCSB_4HHB, '4HHB');
  assert.equal(parsed.status, 'ok');
  if (parsed.status !== 'ok') return;
  assert.equal(parsed.title, 'THE CRYSTAL STRUCTURE OF HUMAN DEOXYHAEMOGLOBIN AT 1.74 ANGSTROMS RESOLUTION');
  assert.equal(parsed.method, 'X-RAY DIFFRACTION');
  assert.equal(parsed.resolution, 1.74);
  assert.equal(parsed.releaseDate, '1984-07-17');
  assert.equal(parsed.depositionDate, '1984-03-07');
  assert.equal(parsed.doi, '10.1016/0022-2836(84)90472-8');
  assert.equal(parsed.url, 'https://www.rcsb.org/structure/4HHB');
});

test('RCSB fetch reports not_found on 404 and unavailable on network failure', async () => {
  assert.deepEqual(await fetchRcsbEntry('4HHB', async () => notFound()), {
    status: 'not_found', pdbId: '4HHB',
  });
  assert.deepEqual(await fetchRcsbEntry('4HHB', async () => { throw new Error('offline'); }), {
    status: 'unavailable', pdbId: '4HHB',
  });
  let called = false;
  await fetchRcsbEntry('XXXX', async () => { called = true; return notFound(); });
  assert.equal(called, false);
});

test('AlphaFold prediction parses version and pLDDT confidence', () => {
  const parsed = parseAlphaFoldPrediction(ALPHAFOLD_P69905, 'P69905');
  assert.equal(parsed.status, 'ok');
  if (parsed.status !== 'ok') return;
  assert.equal(parsed.modelId, 'AF-P69905-F1');
  assert.equal(parsed.version, 6);
  assert.equal(parsed.meanPlddt, 98.06);
  assert.equal(parsed.fractionVeryHigh, 0.993);
  assert.equal(parsed.fractionLow, 0.007);
  assert.equal(parsed.gene, 'HBA1');
  assert.equal(parsed.cifUrl, 'https://alphafold.ebi.ac.uk/files/AF-P69905-F1-model_v6.cif');
  assert.equal(parsed.url, 'https://alphafold.ebi.ac.uk/entry/P69905');
});

test('AlphaFold fetch reports not_found for an empty prediction list or 404', async () => {
  assert.deepEqual(parseAlphaFoldPrediction([], 'P69905'), {
    status: 'not_found', accession: 'P69905',
  });
  assert.deepEqual(await fetchAlphaFoldPrediction('P69905', async () => notFound()), {
    status: 'not_found', accession: 'P69905',
  });
  assert.deepEqual(
    await fetchAlphaFoldPrediction('P69905', async () => { throw new Error('offline'); }),
    { status: 'unavailable', accession: 'P69905' },
  );
});

test('combined live lookup keeps each source independent', async () => {
  const fetchMock = async (url) => {
    if (url.includes('rest.uniprot.org')) {
      return jsonResponse(200, UNIPROT_P69905, { 'x-uniprot-release': '2026_04' });
    }
    if (url.includes('data.rcsb.org')) return jsonResponse(200, RCSB_4HHB);
    if (url.includes('alphafold.ebi.ac.uk')) return jsonResponse(200, ALPHAFOLD_P69905);
    throw new Error(`unexpected url ${url}`);
  };
  const live = await fetchLiveReference('P69905', '4HHB', fetchMock);
  assert.equal(live.uniprot.status, 'ok');
  assert.equal(live.rcsb.status, 'ok');
  assert.equal(live.alphafold.status, 'ok');

  // One source failing must not take the others down, and must not invent data.
  const fetchPartial = async (url) => {
    if (url.includes('data.rcsb.org')) throw new Error('rcsb down');
    if (url.includes('alphafold.ebi.ac.uk')) return notFound();
    return jsonResponse(200, UNIPROT_P69905, { 'x-uniprot-release': '2026_04' });
  };
  const partial = await fetchLiveReference('P69905', '4HHB', fetchPartial);
  assert.equal(partial.uniprot.status, 'ok');
  assert.deepEqual(partial.rcsb, { status: 'unavailable', pdbId: '4HHB' });
  assert.deepEqual(partial.alphafold, { status: 'not_found', accession: 'P69905' });
});
