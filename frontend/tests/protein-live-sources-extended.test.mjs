import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchEnsemblGenes, fetchIntactInteractor, fetchInterProEntries, fetchLiveReferenceExtended,
  fetchNcbiGenes, fetchQuickGoAnnotations, fetchReactomeEntries, fetchStringNetwork,
} from '../src/lib/proteinLiveSources.ts';

// Fixtures use values observed live from the seven additional public APIs on
// 2026-12-04 (Ensembl, NCBI Gene, InterPro, STRING, IntAct, QuickGO,
// Reactome, for P69905 / HBA1 / HBA2 / HBB). Frozen snapshots for parsing,
// not claims about what the live sources return today.
const ENSEMBL_XREFS_HBA1 = [
  { id: 'ENSG00000206172', type: 'gene' },
  { type: 'gene', id: 'ENSG00000188536' },
  { type: 'gene', id: 'LRG_1225' },
  { type: 'gene', id: 'LRG_1240' },
];
const ENSEMBL_HBA1 = {
  id: 'ENSG00000206172',
  display_name: 'HBA1',
  description: 'hemoglobin subunit alpha 1 [Source:HGNC Symbol;Acc:HGNC:4823]',
  assembly_name: 'GRCh38',
  seq_region_name: '16',
  start: 176660,
  end: 177527,
  canonical_transcript: 'ENST00000320868.9',
};
const ENSEMBL_HBA2 = {
  id: 'ENSG00000188536',
  display_name: 'HBA2',
  description: 'hemoglobin subunit alpha 2 [Source:HGNC Symbol;Acc:HGNC:4824]',
  assembly_name: 'GRCh38',
  seq_region_name: '16',
  start: 172021,
  end: 173910,
  canonical_transcript: 'ENST00000251595.11',
};
const NCBI_ESEARCH_HBA1 = { esearchresult: { count: '1', idlist: ['3039'] } };
const NCBI_ESEARCH_HBA2 = { esearchresult: { count: '1', idlist: ['3040'] } };
const NCBI_ESUMMARY_ALPHA = {
  result: {
    uids: ['3039', '3040'],
    3039: {
      uid: '3039', name: 'HBA1', description: 'hemoglobin subunit alpha 1',
      chromosome: '16', maplocation: '16p13.3', otheraliases: 'ECYT7, HBA-T3, HBH, METHBA',
    },
    3040: {
      uid: '3040', name: 'HBA2', description: 'hemoglobin subunit alpha 2',
      chromosome: '16', maplocation: '16p13.3', otheraliases: 'ECYT7, HBA-T2, HBH',
    },
  },
};
const INTERPRO_P69905 = {
  count: 6,
  results: [
    {
      metadata: {
        accession: 'IPR000971', name: 'Globin', type: 'domain',
        member_databases: { profile: { PS01033: 'Globin domain profile' }, pfam: { PF00042: 'Globin' } },
      },
    },
    {
      metadata: {
        accession: 'IPR002338', name: 'Hemoglobin, alpha-type', type: 'family',
        member_databases: { cdd: { cd08927: 'Globin_A' }, prints: { PR00612: 'Alpha globin' } },
      },
    },
    {
      metadata: {
        accession: 'IPR009050', name: 'Globin-like', type: 'homologous_superfamily',
        member_databases: { ssf: { SSF46458: 'Globin-like' } },
      },
    },
  ],
};
const STRING_RESOLVE = [
  {
    queryIndex: 0, queryItem: 'P69905', stringId: '9606.ENSP00000251595', ncbiTaxonId: 9606,
    preferredName: 'HBA2',
    annotation: 'Hemoglobin subunit alpha; Involved in oxygen transport from the lung to the various peripheral tissues.',
  },
];
const STRING_NETWORK = [
  { stringId_A: '9606.ENSP00000251595', stringId_B: '9606.ENSP00000494175', preferredName_A: 'HBA2', preferredName_B: 'HBB', score: 0.999 },
  { stringId_A: '9606.ENSP00000251595', stringId_B: '9606.ENSP00000292896', preferredName_A: 'HBA2', preferredName_B: 'HBE1', score: 0.998 },
  { stringId_A: '9606.ENSP00000199708', stringId_B: '9606.ENSP00000354468', preferredName_A: 'HBQ1', preferredName_B: 'CYB5R3', score: 0.902 },
  { stringId_A: '9606.ENSP00000307199', stringId_B: '9606.ENSP00000251595', preferredName_A: 'AHSP', preferredName_B: 'HBA2', score: 0.998 },
];
const INTACT_P69905 = {
  content: [
    {
      interactorAc: 'EBI-714680', interactorName: 'HBA1',
      interactorDescription: 'Hemoglobin subunit alpha', interactorType: 'protein',
      interactorSpecies: 'Homo sapiens',
    },
  ],
};
const QUICKGO_P69905 = {
  numberOfHits: 86,
  results: [
    { goId: 'GO:0004601', goName: null, goAspect: 'molecular_function', goEvidence: 'IDA', reference: 'PMID:19740759' },
    { goId: 'GO:0031720', goName: null, goAspect: 'molecular_function', goEvidence: 'IDA', reference: 'PMID:19740759' },
    { goId: 'GO:0005344', goName: null, goAspect: 'molecular_function', goEvidence: 'IBA', reference: 'GO_REF:0000033' },
  ],
};
const REACTOME_P69905 = {
  results: [
    {
      entries: [
        { dbId: '2168862', stId: 'R-HSA-2168862', name: 'HBA1', type: 'Protein', exactType: 'ReferenceGeneProduct' },
        { dbId: '2230966', stId: 'R-HSA-2230966', name: 'HBA1', type: 'Protein', exactType: 'ReferenceGeneProduct' },
        { dbId: '1008268', stId: 'R-HSA-1008268', name: 'HBA1', type: 'Protein', exactType: 'ReferenceGeneProduct' },
        { dbId: '1237026', stId: 'R-HSA-1237026', name: 'CO-H+-HBA1', type: 'Protein', exactType: 'ReferenceGeneProduct' },
      ],
    },
  ],
};

const jsonResponse = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name) => headers[name.toLowerCase()] ?? null },
  json: async () => body,
});
const notFound = () => jsonResponse(404, { detail: 'Not found' });

test('Ensembl resolves both alpha-globin genes and dedupes them across symbols', async () => {
  const fetchMock = async (url) => {
    if (url.includes('/xrefs/symbol/')) return jsonResponse(200, ENSEMBL_XREFS_HBA1);
    if (url.includes('/lookup/id/ENSG00000206172')) return jsonResponse(200, ENSEMBL_HBA1);
    if (url.includes('/lookup/id/ENSG00000188536')) return jsonResponse(200, ENSEMBL_HBA2);
    throw new Error(`unexpected url ${url}`);
  };
  const live = await fetchEnsemblGenes(['HBA1', 'HBA2'], fetchMock);
  assert.equal(live.status, 'ok');
  assert.deepEqual(live.genes.map((gene) => gene.displayName), ['HBA1', 'HBA2']);
  assert.equal(live.genes[0].ensemblId, 'ENSG00000206172');
  assert.equal(live.genes[0].assembly, 'GRCh38');
  assert.equal(live.genes[0].location, '16:176660-177527');
  assert.equal(live.genes[0].canonicalTranscript, 'ENST00000320868.9');
  assert.equal(live.genes[1].location, '16:172021-173910');
  assert.equal(live.genes[0].url, 'https://www.ensembl.org/Homo_sapiens/Gene/Summary?g=ENSG00000206172');

  assert.deepEqual(await fetchEnsemblGenes(['HBA1'], async () => notFound()), {
    status: 'not_found', genes: [],
  });
  assert.deepEqual(await fetchEnsemblGenes(['HBA1'], async () => { throw new Error('offline'); }), {
    status: 'unavailable', genes: [],
  });
});

test('NCBI Gene resolves symbols to gene records with chromosome and aliases', async () => {
  const fetchMock = async (url) => {
    if (url.includes('esearch.fcgi')) {
      return jsonResponse(200, url.includes('HBA2') ? NCBI_ESEARCH_HBA2 : NCBI_ESEARCH_HBA1);
    }
    if (url.includes('esummary.fcgi')) return jsonResponse(200, NCBI_ESUMMARY_ALPHA);
    throw new Error(`unexpected url ${url}`);
  };
  const live = await fetchNcbiGenes(['HBA1', 'HBA2'], fetchMock);
  assert.equal(live.status, 'ok');
  assert.deepEqual(live.genes.map((gene) => gene.name), ['HBA1', 'HBA2']);
  assert.equal(live.genes[0].geneId, '3039');
  assert.equal(live.genes[0].description, 'hemoglobin subunit alpha 1');
  assert.equal(live.genes[0].chromosome, '16');
  assert.equal(live.genes[0].mapLocation, '16p13.3');
  assert.deepEqual(live.genes[0].aliases, ['ECYT7', 'HBA-T3', 'HBH', 'METHBA']);
  assert.equal(live.genes[0].url, 'https://www.ncbi.nlm.nih.gov/gene/3039');

  const emptySearch = async (url) => (
    url.includes('esearch.fcgi')
      ? jsonResponse(200, { esearchresult: { count: '0', idlist: [] } })
      : jsonResponse(200, { result: { uids: [] } })
  );
  assert.deepEqual(await fetchNcbiGenes(['NOPE'], emptySearch), { status: 'not_found', genes: [] });
});

test('InterPro entries keep Pfam and other member databases', async () => {
  const live = await fetchInterProEntries('P69905', async () => jsonResponse(200, INTERPRO_P69905));
  assert.equal(live.status, 'ok');
  assert.equal(live.count, 6);
  assert.equal(live.entries[0].accession, 'IPR000971');
  assert.equal(live.entries[0].name, 'Globin');
  assert.deepEqual(
    live.entries[0].memberDatabases.filter((member) => member.db === 'pfam'),
    [{ db: 'pfam', id: 'PF00042', name: 'Globin' }],
  );
  assert.equal(live.entries[0].url, 'https://www.ebi.ac.uk/interpro/entry/InterPro/IPR000971/');
  assert.deepEqual(await fetchInterProEntries('P69905', async () => notFound()), {
    status: 'not_found', count: 0, entries: [],
  });
});

test('STRING resolves the protein and ranks partners by combined score', async () => {
  const fetchMock = async (url) => {
    if (url.includes('/resolve?')) return jsonResponse(200, STRING_RESOLVE);
    if (url.includes('/network?')) return jsonResponse(200, STRING_NETWORK);
    throw new Error(`unexpected url ${url}`);
  };
  const live = await fetchStringNetwork('P69905', fetchMock);
  assert.equal(live.status, 'ok');
  assert.equal(live.selfName, 'HBA2');
  // The HBQ1–CYB5R3 edge does not touch the queried protein and is excluded.
  assert.deepEqual(live.partners.map((partner) => partner.name), ['HBB', 'HBE1', 'AHSP']);
  assert.equal(live.partners[0].score, 0.999);
  assert.equal(live.url, 'https://string-db.org/cgi/network?identifiers=P69905&species=9606');
  assert.deepEqual(await fetchStringNetwork('P69905', async () => jsonResponse(200, [])), {
    status: 'not_found', selfName: null, partners: [],
  });
});

test('IntAct interactor, QuickGO annotations and Reactome entries parse', async () => {
  const intact = await fetchIntactInteractor('P69905', async () => jsonResponse(200, INTACT_P69905));
  assert.equal(intact.status, 'ok');
  assert.equal(intact.intactId, 'EBI-714680');
  assert.equal(intact.name, 'HBA1');
  assert.equal(intact.type, 'protein');
  assert.equal(intact.species, 'Homo sapiens');
  assert.deepEqual(await fetchIntactInteractor('P69905', async () => notFound()), {
    status: 'not_found', intactId: null,
  });

  const quickgo = await fetchQuickGoAnnotations('P69905', async () => jsonResponse(200, QUICKGO_P69905));
  assert.equal(quickgo.status, 'ok');
  assert.equal(quickgo.totalHits, 86);
  assert.equal(quickgo.annotations[0].goId, 'GO:0004601');
  assert.equal(quickgo.annotations[0].goName, null);
  assert.equal(quickgo.annotations[0].aspect, 'molecular_function');
  assert.equal(quickgo.annotations[0].evidenceCode, 'IDA');
  assert.deepEqual(
    await fetchQuickGoAnnotations('P69905', async () => jsonResponse(200, { numberOfHits: 0, results: [] })),
    { status: 'not_found', totalHits: 0, annotations: [] },
  );

  const reactome = await fetchReactomeEntries('P69905', async () => jsonResponse(200, REACTOME_P69905));
  assert.equal(reactome.status, 'ok');
  assert.deepEqual(reactome.entries.map((entry) => entry.stId), [
    'R-HSA-2168862', 'R-HSA-2230966', 'R-HSA-1008268', 'R-HSA-1237026',
  ]);
  assert.equal(reactome.entries[3].name, 'CO-H+-HBA1');
  assert.deepEqual(await fetchReactomeEntries('P69905', async () => jsonResponse(200, { results: [] })), {
    status: 'not_found', entries: [],
  });
});

test('extended lookup aggregates all ten sources and isolates failures', async () => {
  const fetchMock = async (url) => {
    if (url.includes('rest.uniprot.org')) {
      return jsonResponse(200, {
        entryType: 'UniProtKB reviewed (Swiss-Prot)', primaryAccession: 'P69905',
        uniProtkbId: 'HBA_HUMAN',
        organism: { scientificName: 'Homo sapiens', taxonId: 9606 },
        proteinDescription: { recommendedName: { fullName: { value: 'Hemoglobin subunit alpha' } } },
        sequence: { length: 142 },
        uniProtKBCrossReferences: [{ database: 'PDB', id: '4HHB' }],
      }, { 'x-uniprot-release': '2026_04' });
    }
    if (url.includes('data.rcsb.org')) {
      return jsonResponse(200, {
        struct: { title: 'THE CRYSTAL STRUCTURE OF HUMAN DEOXYHAEMOGLOBIN AT 1.74 ANGSTROMS RESOLUTION' },
        exptl: [{ method: 'X-RAY DIFFRACTION' }],
        rcsb_entry_info: { resolution_combined: [1.74] },
        rcsb_accession_info: { initial_release_date: '1984-07-17T00:00:00.000+00:00', deposit_date: '1984-03-07T00:00:00.000+00:00' },
        citation: [{ pdbx_database_id_DOI: '10.1016/0022-2836(84)90472-8' }],
      });
    }
    if (url.includes('alphafold.ebi.ac.uk')) {
      return jsonResponse(200, [{
        uniprotAccession: 'P69905', modelEntityId: 'AF-P69905-F1', latestVersion: 6,
        globalMetricValue: 98.06, fractionPlddtVeryHigh: 0.993, fractionPlddtConfident: 0,
        fractionPlddtLow: 0.007, fractionPlddtVeryLow: 0, gene: 'HBA1',
        cifUrl: 'https://alphafold.ebi.ac.uk/files/AF-P69905-F1-model_v6.cif',
        pdbUrl: 'https://alphafold.ebi.ac.uk/files/AF-P69905-F1-model_v6.pdb',
      }]);
    }
    if (url.includes('/xrefs/symbol/')) return jsonResponse(200, ENSEMBL_XREFS_HBA1);
    if (url.includes('/lookup/id/ENSG00000206172')) return jsonResponse(200, ENSEMBL_HBA1);
    if (url.includes('/lookup/id/ENSG00000188536')) return jsonResponse(200, ENSEMBL_HBA2);
    if (url.includes('esearch.fcgi')) {
      return jsonResponse(200, url.includes('HBA2') ? NCBI_ESEARCH_HBA2 : NCBI_ESEARCH_HBA1);
    }
    if (url.includes('esummary.fcgi')) return jsonResponse(200, NCBI_ESUMMARY_ALPHA);
    if (url.includes('interpro/api/entry')) return jsonResponse(200, INTERPRO_P69905);
    if (url.includes('/resolve?')) return jsonResponse(200, STRING_RESOLVE);
    if (url.includes('/network?')) return jsonResponse(200, STRING_NETWORK);
    if (url.includes('intact/ws/interactor')) return jsonResponse(200, INTACT_P69905);
    if (url.includes('QuickGO/services')) return jsonResponse(200, QUICKGO_P69905);
    if (url.includes('reactome.org/ContentService')) return jsonResponse(200, REACTOME_P69905);
    throw new Error(`unexpected url ${url}`);
  };
  const live = await fetchLiveReferenceExtended('P69905', ['HBA1', 'HBA2'], '4HHB', fetchMock);
  for (const key of ['uniprot', 'rcsb', 'alphafold', 'ensembl', 'ncbi', 'interpro', 'string', 'intact', 'quickgo', 'reactome']) {
    assert.equal(live[key].status, 'ok', key);
  }
  assert.equal(live.ensembl.genes.length, 2);
  assert.equal(live.ncbi.genes.length, 2);
  assert.equal(live.interpro.entries.length, 3);
  assert.equal(live.string.partners.length, 3);
  assert.equal(live.quickgo.totalHits, 86);
  assert.equal(live.reactome.entries.length, 4);

  // STRING down: everything else still reports ok.
  const fetchStringDown = async (url) => {
    if (url.includes('string-db.org')) throw new Error('string down');
    return fetchMock(url);
  };
  const partial = await fetchLiveReferenceExtended('P69905', ['HBA1', 'HBA2'], '4HHB', fetchStringDown);
  assert.equal(partial.string.status, 'unavailable');
  assert.equal(partial.uniprot.status, 'ok');
  assert.equal(partial.interpro.status, 'ok');
});
