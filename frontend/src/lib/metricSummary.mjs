// Explicit allowlist. No identifiers, input strings or warning text cross this boundary.
export function summarizeMetrics(results, molecule) {
  if (!['DNA', 'RNA'].includes(molecule) || !Array.isArray(results) || !results.length) {
    throw new Error('Choose a molecule and calculate the local metrics first.');
  }
  const included_records = results.slice(0, 5).map((row, i) => {
    if (!Number.isSafeInteger(row.length) || row.length < 0 ||
        !Number.isSafeInteger(row.ambiguous_count) || row.ambiguous_count < 0 ||
        row.ambiguous_count > row.length || !Number.isFinite(row.gc_fraction) ||
        row.gc_fraction < 0 || row.gc_fraction > 1 ||
        !Array.isArray(row.invalid_symbols) || !['pass','warn','fail'].includes(row.status)) {
      throw new Error('Recalculate the local metrics before sharing.');
    }
    return {
      record_index: i + 1, length: row.length,
      gc_percent: Number((row.gc_fraction * 100).toFixed(2)),
      ambiguous_count: row.ambiguous_count, invalid_symbol_count: row.invalid_symbols.length,
      quality_status: row.status,
    };
  });
  return { molecule, total_records: results.length, included_records };
}
