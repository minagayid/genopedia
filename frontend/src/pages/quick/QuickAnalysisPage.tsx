import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Dna } from 'lucide-react';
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
  const [aiConsent, setAiConsent] = useState(false);
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setResults(inspectSequences(input, molecule));
      setError('');
      setAiExplanation('');
      setAiError('');
      setAiConsent(false);
    } catch (err) {
      setResults([]);
      setError(err instanceof Error ? err.message : 'Could not analyze this input.');
    }
  }

  function changeInput(value: string) {
    setInput(value);
    setResults([]);
    setError('');
    setAiExplanation('');
    setAiError('');
    setAiConsent(false);
  }

  async function explainMetrics() {
    setAiError('');
    setAiExplanation('');
    if (!aiConsent) { setAiError('Choose the consent box before sending derived metrics.'); return; }
    const records = results.slice(0, 5).map((result, index) => ({
      record_index: index + 1,
      length: result.length,
      gc_percent: Number((result.gc_fraction * 100).toFixed(2)),
      ambiguous_count: result.ambiguous_count,
      invalid_symbol_count: result.invalid_symbols.length,
      quality_status: result.status,
    }));
    const input = 'Explain these derived synthetic-sequence quality metrics in plain language for research and education. Do not infer clinical meaning, disease risk, or treatment. State limitations. Metrics only; no raw sequence or record identifiers were sent. ' + JSON.stringify({ molecule, total_records: results.length, included_records: records });
    if (input.length > 1200) { setAiError('The derived metrics exceed this demo limit; analyze five or fewer records at a time.'); return; }
    setAiLoading(true);
    try {
      const response = await fetch('https://project-ai-gateway.minagayid.workers.dev/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: 'genopedia', consent: true, input }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || payload.error || 'The AI request failed.');
      const text = payload.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) throw new Error('The model returned an empty response.');
      setAiExplanation(text);
    } catch (cause) {
      setAiError(cause instanceof Error ? cause.message : 'Could not reach the AI gateway.');
    } finally { setAiLoading(false); }
  }

  return (
    <div className="min-h-screen bg-slate-950 bg-mesh-dark text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" className="flex items-center gap-2">
          <Dna className="h-7 w-7 text-brand-400" />
          <span className="text-xl font-bold text-gradient">Genopedia</span>
        </Link>
        <Link to="/" className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-slate-500 hover:text-white">Back to workspace</Link>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-16">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="text-center">
            <p className="mx-auto mb-4 inline-block rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1 text-xs font-medium text-brand-300">Browser-local analysis · optional AI API</p>
            <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight md:text-5xl">Quick sequence analysis</h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-400">Inspect raw DNA or RNA and FASTA records in your browser. Raw sequence text and FASTA headers stay on this device; an optional explanation sends only derived metrics after you opt in.</p>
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
        {results.length > 0 && <details className="rounded-2xl border border-brand-500/30 bg-slate-900/70">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5">
            <span className="font-semibold text-slate-100">Optional AI API explanation</span>
            <span className="text-xs font-medium text-brand-300">Cloudflare Workers AI</span>
          </summary>
          <div className="space-y-3 border-t border-slate-800 px-5 pb-5 pt-4">
            <p className="text-sm leading-relaxed text-slate-300">Only the molecule type and up to five derived metric summaries are sent. Raw sequences, FASTA headers, and identifiers stay on this device. This is separate from the trained-model feature. Input limit: 1,200 characters.</p>
            <label className="flex items-start gap-2 text-sm leading-6 text-slate-300"><input type="checkbox" checked={aiConsent} onChange={event => setAiConsent(event.target.checked)} className="mt-1" /> I agree to send these derived metrics to Cloudflare Workers AI for this request.</label>
            <Button type="button" onClick={explainMetrics} disabled={!aiConsent || aiLoading}>{aiLoading ? 'Generating…' : 'Explain derived metrics'}</Button>
            {aiError && <p className="mt-1 text-sm text-red-400" role="alert">{aiError}</p>}
            {aiExplanation && <div className="whitespace-pre-wrap rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm leading-6 text-slate-200" aria-live="polite"><strong>Model explanation · research/education only</strong>{'\n'}{aiExplanation}</div>}
          </div>
        </details>}
        </div>
      </main>
    </div>
  );
}
