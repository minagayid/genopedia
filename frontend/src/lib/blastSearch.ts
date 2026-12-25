// Sequence validation + BLAST job client for Genopedia sequence search.
// Real alignments come from NCBI BLAST (via the /api/blast Pages Function proxy).
// Research use only — matches are sequence similarity, not clinical findings.

export type SequenceKind = 'nucleotide' | 'protein';

export interface ParsedSequence {
  kind: SequenceKind;
  sequence: string; // cleaned, uppercase; RNA converted to DNA for blastn
  length: number;
}

export interface BlastHit {
  rank: number;
  accession: string;
  title: string;
  evalue: number;
  bitScore: number;
  identityPercent: number;
  alignmentLength: number;
  queryCoveragePercent: number;
  queryFrom: number;
  queryTo: number;
  hitFrom: number;
  hitTo: number;
}

export type BlastJobState =
  | { status: 'waiting'; rid: string }
  | { status: 'ready'; rid: string; hits: BlastHit[]; program: string; database: string }
  | { status: 'failed'; rid?: string; message: string };

const NUCLEOTIDE = new Set('ACGTUNRYWSKMBDHV'.split(''));
const PROTEIN_ONLY = new Set('EFILPQZJO'.split(''));
const PROTEIN = new Set('ACDEFGHIKLMNPQRSTVWYBXZJUO*-'.split(''));

export const MIN_NUCLEOTIDE = 20;
export const MIN_PROTEIN = 15;
export const MAX_NUCLEOTIDE = 10000;
export const MAX_PROTEIN = 5000;

export function parseSequence(raw: string): ParsedSequence {
  const lines = raw.split(/\r?\n/).filter((line) => !line.trim().startsWith('>'));
  const cleaned = lines.join('').replace(/[\s\d]/g, '').toUpperCase();
  if (!cleaned) throw new Error('Paste a DNA, RNA, or protein sequence first.');

  const chars = new Set(cleaned.split(''));
  const invalid = [...chars].filter((c) => !NUCLEOTIDE.has(c) && !PROTEIN.has(c));
  if (invalid.length > 0) {
    throw new Error(
      `Invalid character${invalid.length > 1 ? 's' : ''} in sequence: ${invalid.join(', ')}. ` +
        'Use DNA/RNA bases (A, C, G, T/U) or amino-acid letters only.',
    );
  }

  const isProtein = [...chars].some((c) => PROTEIN_ONLY.has(c));
  if (isProtein) {
    const sequence = cleaned.replace(/[-*]/g, '');
    if (sequence.length < MIN_PROTEIN) {
      throw new Error(`Protein sequence is too short (${sequence.length} aa). Paste at least ${MIN_PROTEIN} amino acids.`);
    }
    if (sequence.length > MAX_PROTEIN) {
      throw new Error(`Protein sequence is too long (${sequence.length} aa). Limit is ${MAX_PROTEIN} amino acids.`);
    }
    return { kind: 'protein', sequence, length: sequence.length };
  }

  const sequence = cleaned.replace(/U/g, 'T');
  if (sequence.length < MIN_NUCLEOTIDE) {
    throw new Error(`Nucleotide sequence is too short (${sequence.length} nt). Paste at least ${MIN_NUCLEOTIDE} bases.`);
  }
  if (sequence.length > MAX_NUCLEOTIDE) {
    throw new Error(`Nucleotide sequence is too long (${sequence.length} nt). Limit is ${MAX_NUCLEOTIDE} bases.`);
  }
  return { kind: 'nucleotide', sequence, length: sequence.length };
}

export const EXAMPLE_NUCLEOTIDE = {
  label: 'Example: human HBB gene (DNA)',
  sequence:
    'ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGG' +
    'CTGCTGGTGGTCTACCCTTGGACCCAGAGGTTCTTTGAGTCCTTTGGGGATCTGTCCACTCCTGATGCTGTTATGGGCAACCCTAAGGTGAAGGCT' +
    'CATGGCAAGAAAGTGCTCGGTGCCTTTAGTGATGGCCTGGCTCACCTGGACAACCTCAAGGGCACCTTTGCCACACTGAGTGAGCTGCACTGTGAC' +
    'AAGCTGCACGTGGATCCTGAGAACTTCAGGCTCCTGGGCAACGTGCTGGTCTGTGTGCTGGCCCATCACTTTGGCAAAGAATTCACCCCACCAGTGC' +
    'AGGCTGCCTATCAGAAAGTGGTGGCTGGTGTGGCTAATGCCCTGGCCCACAAGTATCACTAA',
};

export const EXAMPLE_PROTEIN = {
  label: 'Example: human hemoglobin beta (protein)',
  sequence:
    'MVHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQRFFESFGDLSTPDAVMGNPKVKAHGKKVLGAFSDGLAHLDNLKGTFATLSELHCDKLHVDPENFRLLGNVLVCVLAHHFGKEFTPPVQAAYQKVVAGVANALAHKYH',
};

export async function submitBlast(parsed: ParsedSequence): Promise<string> {
  const response = await fetch('/api/blast', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: parsed.kind, sequence: parsed.sequence }),
  });
  const data = (await response.json().catch(() => null)) as { rid?: string; error?: string } | null;
  if (!response.ok || !data?.rid) {
    throw new Error(data?.error ?? `BLAST submission failed (HTTP ${response.status}). Try again in a few minutes.`);
  }
  return data.rid;
}

export async function pollBlast(rid: string): Promise<BlastJobState> {
  const response = await fetch(`/api/blast?rid=${encodeURIComponent(rid)}`);
  const data = (await response.json().catch(() => null)) as BlastJobState | { error?: string } | null;
  if (!response.ok || !data || !('status' in data)) {
    return { status: 'failed', rid, message: (data as { error?: string })?.error ?? `Could not check BLAST job (HTTP ${response.status}).` };
  }
  return data;
}

export function formatEvalue(evalue: number): string {
  if (evalue === 0) return '0.0';
  if (evalue < 0.001) return evalue.toExponential(1);
  return evalue.toPrecision(2);
}
