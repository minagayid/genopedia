// Browser-local equivalent of genopedia.core.SequenceAnalyzer quality control.
// Keep parity tests in tests/test_browser_sequence.py in sync with the Python core.
const ALPHABETS = { DNA: 'ACGTNRYKMSWBDHV', RNA: 'ACGUNRYKMSWBDHV' };
const UNAMBIGUOUS = 'ACGTU';
const MAX_INPUT = 100000;
const MAX_RECORDS = 100;

export function inspectSequences(input, molecule) {
  if (!Object.hasOwn(ALPHABETS, molecule)) throw new Error('Select DNA or RNA.');
  if (input.length > MAX_INPUT) throw new Error('Input exceeds 100,000 characters.');
  if (!input.trim()) throw new Error('Enter a sequence or FASTA text.');
  const lines = input.replace(/\r\n?/g, '\n').split('\n');
  const fasta = lines.some(line => line.startsWith('>'));
  const records = [];
  if (fasta) {
    let current = null;
    for (const line of lines) {
      if (line.startsWith('>')) {
        if (current) records.push(current);
        const identifier = line.slice(1).trim().split(/\s+/)[0];
        if (!identifier) throw new Error('Each FASTA header needs an identifier.');
        current = { identifier, sequence: '' };
        if (records.length >= MAX_RECORDS) throw new Error('Limit is 100 FASTA records.');
      } else if (line.trim()) {
        if (!current) throw new Error('FASTA sequence data must follow a header.');
        current.sequence += line;
      }
    }
    if (current) records.push(current);
  } else records.push({ identifier: 'sequence', sequence: input });
  return records.map(record => {
    const sequence = record.sequence.replace(/\s/g, '').toUpperCase();
    const alphabet = ALPHABETS[molecule];
    const symbols = Array.from(sequence);
    const informative = symbols.filter(base => UNAMBIGUOUS.includes(base));
    const invalid = [...new Set(symbols.filter(base => !alphabet.includes(base)))].sort();
    const ambiguous = symbols.filter(base => alphabet.includes(base) && !UNAMBIGUOUS.includes(base)).length;
    const warnings = [];
    if (!sequence) warnings.push('sequence is empty');
    if (invalid.length) warnings.push('sequence contains invalid symbols');
    if (ambiguous) warnings.push('sequence contains ambiguous bases');
    return {
      identifier: record.identifier,
      length: symbols.length,
      gc_fraction: informative.length ? informative.filter(base => base === 'G' || base === 'C').length / informative.length : 0,
      ambiguous_count: ambiguous,
      invalid_symbols: invalid,
      status: !sequence || invalid.length ? 'fail' : warnings.length ? 'warn' : 'pass',
      warnings,
    };
  });
}
