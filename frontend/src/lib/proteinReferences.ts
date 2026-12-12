type RefSeqMapping = {
  gene: string;
  protein: string;
  transcript: string;
};

export type ProteinReference = {
  name: string;
  accession: string;
  refseq: readonly RefSeqMapping[];
  canonicalLength: number;
  structureEntity: number;
  chains: readonly string[];
  annotation: string;
};

const UNIPROT = { release: '2026_04', entryVersion: 220, sequenceVersion: 2 };
export const HEMOGLOBIN_STRUCTURE = {
  id: '4HHB',
  revision: '4.3',
  assembly: 1,
  method: 'X-ray diffraction',
  resolution: '1.74 Å',
  publication: 'https://doi.org/10.1016/0022-2836(84)90472-8',
};

export const PROTEIN_REFERENCES: readonly ProteinReference[] = [
  {
    name: 'Hemoglobin subunit alpha',
    accession: 'P69905',
    refseq: [
      { gene: 'HBA1', protein: 'NP_000549.1', transcript: 'NM_000558.5' },
      { gene: 'HBA2', protein: 'NP_000508.1', transcript: 'NM_000517.6' },
    ],
    canonicalLength: 142,
    structureEntity: 1,
    chains: ['A', 'C'],
    annotation: 'Alpha chains assemble with beta chains in adult hemoglobin A. UniProt lists additional combinations with other globin subunits.',
  },
  {
    name: 'Hemoglobin subunit beta',
    accession: 'P68871',
    refseq: [{ gene: 'HBB', protein: 'NP_000509.1', transcript: 'NM_000518.5' }],
    canonicalLength: 147,
    structureEntity: 2,
    chains: ['B', 'D'],
    annotation: 'Beta chains pair with alpha chains in adult hemoglobin A. The archived 4HHB experiment includes both subunits.',
  },
];

export type ReferenceSource = { source: string; id: string; version: string; url: string };

export function referenceLinks(record: ProteinReference): ReferenceSource[] {
  return [
    {
      source: 'UniProtKB',
      id: record.accession,
      version: `release ${UNIPROT.release}, entry v${UNIPROT.entryVersion}, sequence v${UNIPROT.sequenceVersion}`,
      url: `https://rest.uniprot.org/unisave/${record.accession}?versions=${UNIPROT.entryVersion}`,
    },
    ...record.refseq.flatMap(({ gene, protein, transcript }) => [
      { source: `NCBI RefSeq protein · ${gene}`, id: protein, version: '', url: `https://www.ncbi.nlm.nih.gov/protein/${protein}` },
      { source: `NCBI RefSeq transcript · ${gene}`, id: transcript, version: '', url: `https://www.ncbi.nlm.nih.gov/nuccore/${transcript}` },
    ]),
    {
      source: 'RCSB PDB',
      id: HEMOGLOBIN_STRUCTURE.id,
      version: `revision ${HEMOGLOBIN_STRUCTURE.revision}`,
      url: `https://www.rcsb.org/structure/${HEMOGLOBIN_STRUCTURE.id}`,
    },
  ];
}

export function referenceSourceLabel({ source, id, version }: ReferenceSource): string {
  return version ? `${source} · ${id} · ${version}` : `${source} · ${id}`;
}

export function findProteinReferences(input: string) {
  const query = input.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!query) return { kind: 'browse', records: PROTEIN_REFERENCES, versionedIds: [] };

  const exact = PROTEIN_REFERENCES.filter((record) =>
    [
      record.accession, `${record.accession}@${UNIPROT.entryVersion}`,
      HEMOGLOBIN_STRUCTURE.id, `${HEMOGLOBIN_STRUCTURE.id}@${HEMOGLOBIN_STRUCTURE.revision}`,
      ...record.refseq.flatMap(({ gene, protein, transcript }) => [gene, protein, transcript]),
    ].some((id) => id.toLowerCase() === query),
  );
  if (exact.length) return { kind: 'match', records: exact, versionedIds: [] };

  const versionedIds = PROTEIN_REFERENCES.flatMap((record) =>
    record.refseq.flatMap(({ protein, transcript }) => [protein, transcript]),
  ).filter((id) => id.split('.')[0].toLowerCase() === query);
  if (versionedIds.length) return { kind: 'version-required', records: [], versionedIds };

  const records = PROTEIN_REFERENCES.filter((record) => record.name.toLowerCase().includes(query));
  return { kind: records.length ? 'match' : 'outside', records, versionedIds: [] };
}

export function structureViewer(): string {
  return `https://molstar.org/viewer/?pdb=${HEMOGLOBIN_STRUCTURE.id}`;
}

type ResearchNote = {
  question: string;
  measurement: string;
  savedAt: string;
  sources: string[];
};

const noteKey = (record: ProteinReference) => `genopedia.reference-note.v1.${record.accession}`;

export function readResearchNote(storage: Pick<Storage, 'getItem'>, record: ProteinReference): ResearchNote | null {
  try {
    const raw = storage.getItem(noteKey(record));
    if (!raw) return null;
    const note: ResearchNote = JSON.parse(raw);
    if (typeof note?.question === 'string' && typeof note.measurement === 'string' &&
        typeof note.savedAt === 'string' && Number.isFinite(Date.parse(note.savedAt)) && Array.isArray(note.sources) &&
        note.sources.every((source) => typeof source === 'string')) return note;
  } catch {
    return null;
  }
  return null;
}

export function saveResearchNote(
  storage: Pick<Storage, 'setItem'>, record: ProteinReference, question: string, measurement: string,
): ResearchNote {
  const note = {
    question,
    measurement,
    savedAt: new Date().toISOString(),
    sources: referenceLinks(record).map((source) => `${referenceSourceLabel(source)} — ${source.url}`),
  };
  storage.setItem(noteKey(record), JSON.stringify(note));
  return note;
}

export function exportResearchNote(record: ProteinReference, note: ResearchNote): string {
  return JSON.stringify({
    format: 'genopedia.reference-note.v1',
    accession: record.accession,
    question: note.question,
    measurement: note.measurement,
    savedAt: note.savedAt,
    sources: note.sources,
  }, null, 2);
}
