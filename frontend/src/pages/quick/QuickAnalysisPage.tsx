import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { inspectSequences } from '../../lib/sequence.mjs';
import type { SequenceInspection } from '../../lib/sequence.mjs';

const EXAMPLE = '>synthetic_example\nATGCGTNN';

export function QuickAnalysisPage() {
  const [input, setInput] = useState(EXAMPLE);
  const [molecule, setMolecule] = useState<'DNA' | 'RNA'>('DNA');
  const [results, setResults] = useState<SequenceInspection[]>([]);
  const [error, setError] = useState('');

  function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setResults(inspectSequences(input, molecule));
      setError('');
    } catch (err) {
      setResults([]);
      setError(err instanceof Error ? err.message : 'Could not analyze this input.');
    }
  }

  function changeInput(value: string) {
    setInput(value);
    setResults([]);
    setError('');
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link to="/" className="text-sm text-brand-300 hover:text-brand-200">← Back to Genopedia</Link>
        <div>
          <h1 className="text-3xl font-bold">Quick sequence analysis</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">Inspect raw DNA or RNA and FASTA records in your browser. Your input stays on this device and is not saved or sent to a server.</p>
          <p className="mt-2 text-xs text-slate-500">Research and education only; not for diagnosis or treatment.</p>
        </div>
        <Card variant="glass">
          <form onSubmit={analyze} className="space-y-4">
            <label htmlFor="molecule" className="block text-sm font-medium text-slate-300">Molecule</label>
            <select id="molecule" value={molecule} onChange={event => { setMolecule(event.target.value as 'DNA' | 'RNA'); setResults([]); setError(''); }} className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-100">
              <option value="DNA">DNA</option><option value="RNA">RNA</option>
            </select>
            <label htmlFor="sequence" className="block text-sm font-medium text-slate-300">Sequence or FASTA</label>
            <textarea id="sequence" value={input} onChange={event => changeInput(event.target.value)} rows={8} maxLength={100000} spellCheck={false} className="w-full rounded-xl border border-slate-700 bg-slate-900 p-3 font-mono text-sm text-slate-100" />
            <div className="flex flex-wrap gap-3">
              <Button type="submit">Analyze sequence</Button>
              <Button type="button" variant="outline" onClick={() => changeInput(EXAMPLE)}>Load synthetic example</Button>
              <Button type="button" variant="ghost" onClick={() => changeInput('')}>Clear</Button>
            </div>
          </form>
          {error && <p className="mt-4 text-sm text-red-400" role="alert">{error}</p>}
        </Card>
        {results.length > 0 && <section aria-live="polite" className="space-y-3">
          <h2 className="text-xl font-semibold">Results</h2>
          <p className="text-xs text-slate-400">GC percentage uses unambiguous A, C, G, T or U bases as the denominator, matching Genopedia’s core. Ambiguous and invalid symbols are reported separately.</p>
          {results.map((result, index) => <Card key={`${index}-${result.identifier}`} variant="glass">
            <h3 className="font-semibold">{result.identifier}</h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-slate-400">Length</dt><dd>{result.length} bases</dd></div>
              <div><dt className="text-slate-400">GC content</dt><dd>{(result.gc_fraction * 100).toFixed(1)}%</dd></div>
              <div><dt className="text-slate-400">Ambiguous</dt><dd>{result.ambiguous_count}</dd></div>
              <div><dt className="text-slate-400">Quality</dt><dd>{result.status}</dd></div>
            </dl>
            {result.invalid_symbols.length > 0 && <p className="mt-3 text-sm text-amber-300">Invalid symbols: {result.invalid_symbols.join(', ')}</p>}
            {result.warnings.length > 0 && <p className="mt-3 text-sm text-amber-300">{result.warnings.join('; ')}</p>}
          </Card>)}
        </section>}
      </div>
    </main>
  );
}
