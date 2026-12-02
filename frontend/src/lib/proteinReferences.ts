export type ProteinReference = {
  name: string;
  genes: readonly string[];
  accession: string;
  refseqProtein: string;
  refseqTranscript: string;
  pdbEntry: string;
  chains: string;
  annotation: string;
  reviewed: string;
};

export const PROTEIN_REFERENCES: readonly ProteinReference[] = [
  {
    name: 'Hemoglobin subunit alpha',
    genes: ['HBA1', 'HBA2'],
    accession: 'P69905',
    refseqProtein: 'NP_000508.1',
    refseqTranscript: 'NM_000517.6',
    pdbEntry: '4HHB',
    chains: 'A and C',
    annotation: 'Alpha chains assemble with beta chains in adult hemoglobin A. UniProt lists additional combinations with other globin subunits.',
    reviewed: '2026-12-02',
  },
  {
    name: 'Hemoglobin subunit beta',
    genes: ['HBB'],
    accession: 'P68871',
    refseqProtein: 'NP_000509.1',
    refseqTranscript: 'NM_000518.5',
    pdbEntry: '4HHB',
    chains: 'B and D',
    annotation: 'Beta chains pair with alpha chains in adult hemoglobin A. The archived 4HHB experiment includes both subunits.',
    reviewed: '2026-12-02',
  },
];

export function findProteinReferences(input: string): readonly ProteinReference[] {
  const query = input.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!query) return PROTEIN_REFERENCES;
  const matches = PROTEIN_REFERENCES.filter((record) =>
    [record.accession, record.refseqProtein, record.refseqTranscript, ...record.genes]
      .some((id) => id.toLowerCase() === query),
  );
  if (matches.length) return matches;
  return PROTEIN_REFERENCES.filter((record) => record.name.toLowerCase().includes(query));
}

export function structureViewer(record: ProteinReference, source: 'experimental' | 'predicted'): string {
  const url = new URL('https://molstar.org/viewer/');
  if (source === 'experimental') url.searchParams.set('pdb', record.pdbEntry);
  else url.searchParams.set('afdb', record.accession);
  return url.href;
}

export function referenceLinks(record: ProteinReference) {
  return [
    { source: 'UniProtKB', id: record.accession, url: `https://www.uniprot.org/uniprotkb/${record.accession}/entry` },
    { source: 'NCBI RefSeq protein', id: record.refseqProtein, url: `https://www.ncbi.nlm.nih.gov/protein/${record.refseqProtein}` },
    { source: 'NCBI RefSeq transcript', id: record.refseqTranscript, url: `https://www.ncbi.nlm.nih.gov/nuccore/${record.refseqTranscript}` },
    { source: 'RCSB PDB', id: record.pdbEntry, url: `https://www.rcsb.org/structure/${record.pdbEntry}` },
    { source: 'AlphaFold DB', id: record.accession, url: `https://alphafold.ebi.ac.uk/entry/${record.accession}` },
  ];
}
