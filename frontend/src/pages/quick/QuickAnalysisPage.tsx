import { useState, useRef, useEffect } from 'react';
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
  const active = useRef(0);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => {
    active.current++;
    pending.current?.abort();
  }, []);
  const [groqConsent, setGroqConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    changeInput(input);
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
    active.current++;
    pending.current?.abort();
    setAiLoading(false);
    setGroqConsent(false);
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
    const requestId = ++active.current;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort(), 26000);
    setAiConsent(false);
    setGroqConsent(false);
    setAiLoading(true);
    try {
      const response = await fetch('https://project-ai-gateway.minagayid.workers.dev/v1/chat/completions', {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: 'genopedia', consent: aiConsent, groqConsent, input }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || payload.error || 'The AI request failed.');
      const text = payload.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) throw new Error('The model returned an empty response.');
      if (payload.provider !== 'groq' && payload.provider !== 'cloudflare') throw new Error('Unknown AI provider.');
      if (active.current === requestId) setAiExplanation((payload.provider === 'groq' ? 'Groq' : 'Cloudflare') + ' · ' + text);
    } catch (cause) {
      if (active.current === requestId) setAiError(cause instanceof Error ? cause.message : 'Could not reach the AI gateway.');
    } finally {
      clearTimeout(timer);
      if (active.current === requestId) {
        pending.current = null;
        setAiLoading(false);
      }
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link to="/" className="text-sm text-brand-300 hover:text-brand-200">← Back to Genopedia</Link>
        <div>
          <h1 className="text-3xl font-bold">Quick sequence analysis</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">Inspect raw DNA or RNA and FASTA records in your browser. Raw sequence text and FASTA headers stay on this device; an optional explanation sends only derived metrics after you opt in.</p>
          <p className="mt-2 text-xs text-slate-500">Research and education only; not for diagnosis or treatment.</p>
        </div>
        <Card variant="glass">
          <form onSubmit={analyze} className="space-y-4">
            <label htmlFor="molecule" className="block text-sm font-medium text-slate-300">Molecule</label>
            <select id="molecule" value={molecule} onChange={event => { setMolecule(event.target.value as 'DNA' | 'RNA'); changeInput(input); }} className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-100">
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
        {results.length > 0 && <section className="space-y-3" aria-labelledby="ai-metrics-heading">
          <h2 id="ai-metrics-heading" className="sr-only">Optional AI metrics explanation</h2>
          <Card variant="glass">
            <h2 className="text-xl font-semibold">Optional AI explanation of metrics</h2>
            <p className="mt-2 text-sm text-slate-300">Only the molecule type and up to five derived metric summaries are sent. Raw sequences, FASTA headers, and identifiers are not sent. This is not the trained-model feature. Input limit: 1,200 characters. Free demo limit: 8 per app per UTC day, 12 across the three apps, and 3 per IP per minute.</p>
            <label className="mt-4 flex items-start gap-2 text-sm leading-6 text-slate-300"><input type="checkbox" disabled={aiLoading} checked={aiConsent} onChange={event => { setAiConsent(event.target.checked); setGroqConsent(false); }} className="mt-1" /> I agree to send these derived metrics to Cloudflare Workers AI for this request.</label>
            <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" disabled={!aiConsent || aiLoading} checked={groqConsent} onChange={event => setGroqConsent(event.target.checked)} /> Optional: allow Groq to receive these same derived metrics once if Cloudflare inference fails and backup is enabled.</label>
            <Button type="button" onClick={explainMetrics} disabled={!aiConsent || aiLoading}>{aiLoading ? 'Generating…' : 'Explain derived metrics'}</Button>
            {aiError && <p className="mt-3 text-sm text-red-400" role="alert">{aiError}</p>}
            {aiExplanation && <div className="mt-4 whitespace-pre-wrap rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm leading-6 text-slate-200" aria-live="polite"><strong>Model explanation · research/education only</strong>{'\n'}{aiExplanation}</div>}
          </Card>
        </section>}
      </div>
    </main>
  );
}
