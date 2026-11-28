export interface SequenceInspection {
  identifier: string;
  length: number;
  gc_fraction: number;
  ambiguous_count: number;
  invalid_symbols: string[];
  status: string;
  warnings: string[];
}
export function inspectSequences(input: string, molecule: 'DNA' | 'RNA'): SequenceInspection[];
