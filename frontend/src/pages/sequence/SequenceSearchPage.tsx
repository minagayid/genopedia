import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dna } from 'lucide-react';
import {
  EXAMPLE_NUCLEOTIDE, EXAMPLE_PROTEIN, formatEvalue, parseSequence, pollBlast, submitBlast,
} from '../../lib/blastSearch';
import type { BlastHit, ParsedSequence } from '../../lib/blastSearch';

type Phase =
  | { name: 'idle' }
  | { name: 'running'; parsed: ParsedSequence; rid: string; startedAt: number }
  | { name: 'done'; parsed: ParsedSequence; hits: BlastHit[]; program: string; database: string }
  | { name: 'error'; message: string };

const panelStyle = 'rounded-xl border border-slate-800 bg-slate-900 p-5';
const buttonStyle = 'rounded-lg border border-brand-500/60 px-4 py-2 text-sm font-medium text-brand-200 hover:bg-brand-500/15 disabled:opacity-50';

export function SequenceSearchPage() {
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [elapsed, setElapsed] = useState(0);
  const pollTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (pollTimer.current) window.clearTimeout(pollTimer.current);
  }, []);

  useEffect(() => {
    if (phase.name !== 'running') return;
    const tick = window.setInterval(() => setElapsed(Math.floor((Date.now() - phase.startedAt) / 1000)), 1000);
    return () => window.clearInterval(tick);
  }, [phase]);

  async function runSearch(raw: string) {
    if (pollTimer.current) window.clearTimeout(pollTimer.current);
    let parsed: ParsedSequence;
    try {
      parsed = parseSequence(raw);
    } catch (error) {
      setPhase({ name: 'error', message: error instanceof Error ? error.message : 'Invalid sequence.' });
      return;
    }
    setElapsed(0);
    try {
      const rid = await submitBlast(parsed);
      const startedAt = Date.now();
      setPhase({ name: 'running', parsed, rid, startedAt });
      const poll = async () => {
        const state = await pollBlast(rid);
        if (state.status === 'waiting') {
          // Respectful interval: NCBI asks clients not to poll more than once a minute;
          // 20s keeps the page responsive without hammering the service.
          pollTimer.current = window.setTimeout(poll, 20000);
        } else if (state.status === 'ready') {
          setPhase({ name: 'done', parsed, hits: state.hits, program: state.program, database: state.database });
        } else {
          setPhase({ name: 'error', message: state.message });
        }
      };
      pollTimer.current = window.setTimeout(poll, 15000);
    } catch (error) {
      setPhase({ name: 'error', message: error instanceof Error ? error.message : 'BLAST submission failed.' });
    }
  }

  const running = phase.name === 'running';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Link to="/" className="flex items-center gap-2">
          <Dna className="h-7 w-7 text-brand-400" />
          <span className="text-xl font-bold">Genopedia</span>
        </Link>
        <nav className="flex gap-5 text-sm">
          <Link to="/references" className="text-slate-300 hover:text-white">Protein references</Link>
          <Link to="/sequence" className="font-medium text-brand-300">Sequence search</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-5 pb-16">
        <section>
          <h1 className="text-3xl font-bold">Sequence search</h1>
          <p className="mt-2 max-w-3xl text-slate-400">
            Paste a DNA, RNA, or protein sequence and Genopedia runs a real NCBI BLAST search
            (blastn against nt, blastp against Swiss-Prot), then shows ranked matches with E-values.
            Research use only — sequence similarity is not a clinical finding or advice.
          </p>
        </section>

        <section className={panelStyle} aria-labelledby="sequence-input-title">
          <h2 id="sequence-input-title" className="font-semibold">Paste your sequence</h2>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={7}
            spellCheck={false}
            placeholder={'>optional FASTA header\nATGGTGCATCTGACTCCTGA…  or  MVHLTPEEKSAVTALWGK…'}
            className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-sm text-slate-100 placeholder:text-slate-600"
            aria-label="DNA, RNA, or protein sequence"
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={buttonStyle} disabled={running} onClick={() => runSearch(input)}>
              {running ? 'BLAST running…' : 'Run BLAST search'}
            </button>
            <button
              type="button" className={buttonStyle} disabled={running}
              onClick={() => { setInput(EXAMPLE_NUCLEOTIDE.sequence); runSearch(EXAMPLE_NUCLEOTIDE.sequence); }}
            >
              {EXAMPLE_NUCLEOTIDE.label}
            </button>
            <button
              type="button" className={buttonStyle} disabled={running}
              onClick={() => { setInput(EXAMPLE_PROTEIN.sequence); runSearch(EXAMPLE_PROTEIN.sequence); }}
            >
              {EXAMPLE_PROTEIN.label}
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Nucleotide 20–10,000 bases · protein 15–5,000 amino acids · RNA is converted to DNA for blastn.
            BLAST jobs run on NCBI's free service and usually take 1–5 minutes.
          </p>
        </section>

        {phase.name === 'error' && (
          <section className="rounded-xl border border-red-900 bg-red-950/40 p-5" role="alert">
            <h2 className="font-semibold text-red-200">Search not run</h2>
            <p className="mt-1 text-sm text-red-100">{phase.message}</p>
          </section>
        )}

        {phase.name === 'running' && (
          <section className={panelStyle} role="status" aria-live="polite">
            <h2 className="font-semibold">BLAST job running at NCBI…</h2>
            <p className="mt-1 text-sm text-slate-400">
              {phase.parsed.kind === 'protein' ? 'blastp · Swiss-Prot' : 'blastn · nt'} ·{' '}
              {phase.parsed.length} {phase.parsed.kind === 'protein' ? 'amino acids' : 'bases'} · job {phase.rid} ·{' '}
              waiting {elapsed}s. This page checks every 20 seconds; you can leave it open.
            </p>
          </section>
        )}

        {phase.name === 'done' && (
          <section className={panelStyle} aria-labelledby="blast-results-title">
            <h2 id="blast-results-title" className="font-semibold">
              Ranked BLAST matches · {phase.program} vs {phase.database}
            </h2>
            {phase.hits.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">
                NCBI BLAST finished and found no significant matches for this sequence (E-value ≤ 10).
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Match</th>
                      <th className="py-2 pr-3">E-value</th>
                      <th className="py-2 pr-3">Bit score</th>
                      <th className="py-2 pr-3">Identity</th>
                      <th className="py-2 pr-3">Query cover</th>
                      <th className="py-2">Alignment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {phase.hits.map((hit) => (
                      <tr key={`${hit.rank}-${hit.accession}`} className="border-b border-slate-800/60 align-top">
                        <td className="py-2 pr-3 text-slate-400">{hit.rank}</td>
                        <td className="max-w-md py-2 pr-3">
                          <span className="font-medium text-brand-200">{hit.accession}</span>
                          <span className="block text-slate-300">{hit.title}</span>
                        </td>
                        <td className="py-2 pr-3 font-mono">{formatEvalue(hit.evalue)}</td>
                        <td className="py-2 pr-3">{hit.bitScore}</td>
                        <td className="py-2 pr-3">{hit.identityPercent}%</td>
                        <td className="py-2 pr-3">{hit.queryCoveragePercent}%</td>
                        <td className="py-2 text-slate-400">
                          {hit.alignmentLength} · query {hit.queryFrom}–{hit.queryTo} · hit {hit.hitFrom}–{hit.hitTo}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Source: NCBI BLAST, retrieved live for this search. Research use only.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
