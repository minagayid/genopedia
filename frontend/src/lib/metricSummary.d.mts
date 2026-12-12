import type { SequenceInspection } from './sequence.mjs';
export function summarizeMetrics(results: SequenceInspection[], molecule: 'DNA' | 'RNA'): {
  molecule: 'DNA' | 'RNA';
  total_records: number;
  included_records: Array<{ record_index: number; length: number; gc_percent: number;
    ambiguous_count: number; invalid_symbol_count: number; quality_status: string }>;
};
