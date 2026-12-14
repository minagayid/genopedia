import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { loadDisplayWasm, projectDisplayJs } from '../../lib/hemoglobinDisplay';
import type { DisplayProjection } from '../../lib/hemoglobinDisplay';
import snapshot from '../../assets/hemoglobin-backbones.json';

type Point = [number, number, number, number];
type Structure = { version: string; url: string; coordinates: string; license: string; chains: Record<string, number[][]> };
type Line = { key: string; x1: number; x2: number; y1: number; y2: number; depth: number; color: string };
const EXPERIMENT: Structure = snapshot['4HHB'];
const PREDICTIONS: Record<string, { release: number; mean: number; fractionVeryHigh: number }> = {
  P69905: { release: 6, mean: 98.06, fractionVeryHigh: 99.3 },
  P68871: { release: 6, mean: 97.19, fractionVeryHigh: 97.3 },
};
const COLORS: Record<string, string> = { A: '#67e8f9', B: '#f9a8d4', C: '#22c55e', D: '#fbbf24' };
const CHAIN_LABELS: Record<string, string> = { A: 'text-cyan-300', B: 'text-pink-300', C: 'text-green-400', D: 'text-amber-400' };
const LINK = 'text-brand-300 underline underline-offset-4';
const START = { yaw: 26, pitch: -22 };
const ALL_CHAINS = ['A', 'B', 'C', 'D'] as const;

export const FOUR_HHB_EN = {
  heading: 'Rotate the human hemoglobin backbone',
  yaw: 'Yaw',
  pitch: 'Pitch',
  reset: 'Reset rotation',
  isolate: 'Only the selected subunit in 4HHB',
  image: 'Experimental 4HHB backbone',
  experimental: 'Experimental',
  revision: 'revision',
  method: 'X-ray diffraction',
  chains: 'Displayed experimental chains',
  chain: 'Chain',
  alpha: 'alpha',
  beta: 'beta',
  source: 'RCSB PDB entry',
  notice: 'Display-only experimental alpha-carbon trace. It omits ligands and side chains and shows no newly predicted structure or structural alignment. The bundled 4HHB view works without WebGL or live provider queries.',
};

export type FourHHBCopy = typeof FOUR_HHB_EN;

function project(structure: Structure, selected: readonly string[], yaw: number, pitch: number, projectDisplay: DisplayProjection): Line[] {
  const active = Object.entries(structure.chains).filter(([id]) => selected.includes(id));
  const raw = active.flatMap(([, points]) => points as Point[]);
  if (raw.length < 2) return [];
  const center = raw.reduce(([x, y, z], [, px, py, pz]) => [x + px, y + py, z + pz], [0, 0, 0]).map((v) => v / raw.length);
  const radius = Math.max(1, ...raw.map(([, x, y, z]) => Math.hypot(x - center[0], y - center[1], z - center[2])));
  const scale = 77 / radius;
  const [ry, rp] = [yaw, pitch].map((angle) => angle * Math.PI / 180);
  const cy = Math.cos(ry), sy = Math.sin(ry), cp = Math.cos(rp), sp = Math.sin(rp);
  // Fixed experimental snapshot only. JS keeps chain ordering and gap handling;
  // the optional Rust module only projects centered display coordinates.
  const projectedValues = projectDisplay(
    raw.map(([, px, py, pz]) => [px - center[0], py - center[1], pz - center[2]]),
    { cy, sy, cp, sp, scale },
  );
  let offset = 0;
  return active.flatMap(([id, points]) => {
    const projected = (points as Point[]).map(([residue, px, py, pz]) => {
      const [x, y, depth] = projectedValues[offset++];
      return { residue, x, y, depth, raw: [px, py, pz] };
    });
    return projected.slice(1).flatMap((end, i) => {
      const start = projected[i];
      // Leave a visible gap rather than drawing a bridge across missing residues.
      if (end.residue !== start.residue + 1 || Math.hypot(...end.raw.map((v, j) => v - start.raw[j])) > 4.5) return [];
      return [{ key: id + '-' + end.residue, x1: start.x, x2: end.x, y1: start.y, y2: end.y,
        depth: (start.depth + end.depth) / 2, color: COLORS[id] }];
    });
  }).sort((a, b) => a.depth - b.depth);
}

function Backbone({ label, segments }: { label: string; segments: Line[] }) {
  return <svg role="img" aria-label={label} viewBox="0 0 220 184" className="w-full max-h-72 rounded-lg bg-slate-950">
    <title>{label}</title>
    <circle cx="110" cy="92" r="77" fill="none" stroke="#334155" strokeDasharray="3 5" />
    <path d="M16 166h18m-18 0v-18" fill="none" stroke="#94a3b8" strokeWidth="1.3" />
    {segments.map(({ key, x1, x2, y1, y2, color }) =>
      <line key={key} x1={x1} x2={x2} y1={y1} y2={y2} stroke={color} strokeWidth={1.9} strokeLinecap="round" />)}
  </svg>;
}

type ChainSelection =
  | { selectedChains: readonly string[]; displayedChains?: never }
  | { displayedChains: readonly string[]; selectedChains?: never };

export function FourHHBStructureViewer({
  selectedChains, displayedChains, extraContent, copy = FOUR_HHB_EN, locale = 'en', headingLevel = 3,
}: ChainSelection & { extraContent?: ReactNode; copy?: FourHHBCopy; locale?: string; headingLevel?: 2 | 3 }) {
  const [yaw, setYaw] = useState(START.yaw);
  const [pitch, setPitch] = useState(START.pitch);
  const [isolate, setIsolate] = useState(false);
  const [wasmProject, setWasmProject] = useState<DisplayProjection | null>(null);
  useEffect(() => {
    // The chart renders immediately using JavaScript. A blocked or absent asset is not an error.
    const abort = new AbortController();
    void loadDisplayWasm(`${import.meta.env.BASE_URL}wasm/hemoglobin-viewer.wasm`, abort.signal).then((loaded) => {
      if (!abort.signal.aborted && loaded) setWasmProject(() => loaded);
    });
    return () => abort.abort();
  }, []);
  const experimentalChains = displayedChains ?? (isolate && selectedChains ? selectedChains : ALL_CHAINS);
  const view = useMemo(() => project(EXPERIMENT, experimentalChains, yaw, pitch, wasmProject ?? projectDisplayJs),
    [experimentalChains, yaw, pitch, wasmProject]);
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const [spokenDegrees, visibleDegrees] = useMemo(() => [
    new Intl.NumberFormat(locale, { style: 'unit', unit: 'degree', unitDisplay: 'long' }),
    new Intl.NumberFormat(locale, { style: 'unit', unit: 'degree', unitDisplay: 'narrow' }),
  ], [locale]);
  return <section data-projection-backend={wasmProject ? 'wasm' : 'js'} aria-labelledby="backbone-preview-title" className="mt-5 rounded-xl border border-slate-700 bg-slate-900/40 p-4">
    <Heading id="backbone-preview-title" className="font-semibold">{copy.heading}</Heading>
    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
      <label className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
        <span>{copy.yaw}</span>
        <span className="inline-flex items-center gap-2">
          <input type="range" min={-180} max={180} step={1} value={yaw}
            aria-valuetext={spokenDegrees.format(yaw)} onChange={e => setYaw(e.currentTarget.valueAsNumber)} />
          <span aria-hidden="true" className="tabular-nums"><bdi>{visibleDegrees.format(yaw)}</bdi></span>
        </span>
      </label>
      <label className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
        <span>{copy.pitch}</span>
        <span className="inline-flex items-center gap-2">
          <input type="range" min={-90} max={90} step={1} value={pitch}
            aria-valuetext={spokenDegrees.format(pitch)} onChange={e => setPitch(e.currentTarget.valueAsNumber)} />
          <span aria-hidden="true" className="tabular-nums"><bdi>{visibleDegrees.format(pitch)}</bdi></span>
        </span>
      </label>
      <button type="button" className="rounded border border-slate-500 px-2 py-1" onClick={() => {
        setYaw(START.yaw); setPitch(START.pitch);
      }}>{copy.reset}</button>
      {displayedChains === undefined && (
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={isolate} onChange={e => setIsolate(e.currentTarget.checked)} />
          {copy.isolate}
        </label>
      )}
    </div>
    <div className={extraContent ? "mt-3 grid gap-4 md:grid-cols-2" : "mt-3"}>
      <figure>
        <Backbone label={copy.image} segments={view} />
        <figcaption className="mt-2 space-y-1 text-sm text-slate-300">
          <p><span className="font-semibold">{copy.experimental}</span> · <bdi>4HHB</bdi> · {copy.revision} <bdi>{EXPERIMENT.version}</bdi> · {copy.method}, <bdi>{new Intl.NumberFormat(locale).format(1.74)} Å</bdi></p>
          <ul aria-label={copy.chains} className="flex flex-wrap gap-3">
            {experimentalChains.map(id => <li key={id} className={CHAIN_LABELS[id]}>{copy.chain} {id} · {id === 'A' || id === 'C' ? copy.alpha : copy.beta}</li>)}
          </ul>
          <p><a className={LINK} href={EXPERIMENT.url} target="_blank" rel="noreferrer">{copy.source}</a> · <a className={LINK} href="https://doi.org/10.1016/0022-2836(84)90472-8" target="_blank" rel="noreferrer">Fermi et al. (1984)</a> · {EXPERIMENT.license}</p>
        </figcaption>
      </figure>
      {extraContent}
    </div>
    <p className="mt-3 text-xs text-slate-400">{copy.notice}</p>
  </section>;
}

export function CuratedStructureViewer({ accession, selectedChains }: { accession: string; selectedChains: readonly string[] }) {
  const predicted = PREDICTIONS[accession];
  if (!predicted) return null;
  return <FourHHBStructureViewer selectedChains={selectedChains} extraContent={
    <aside aria-label="Archived AlphaFold prediction" className="space-y-3 rounded-lg border border-slate-700 p-4 text-sm text-slate-300">
        <p className="font-semibold text-slate-100">Archived prediction · single chain</p>
        <p>AF-{accession}-F1 · model v{predicted.release} · mean pLDDT {predicted.mean.toFixed(2)} · {predicted.fractionVeryHigh}% residues in the very-high-confidence category</p>
        <p>These are AlphaFold’s confidence estimates for one chain, not experimental measurements or evidence of the assembled complex. A separate prediction trace is not bundled in this view.</p>
        <p><a className={LINK} href={`https://alphafold.ebi.ac.uk/entry/${accession}`} target="_blank" rel="noreferrer">Open the predicted shape at AlphaFold DB</a></p>
        <p><a className={LINK} href={`https://alphafold.ebi.ac.uk/api/prediction/${accession}`} target="_blank" rel="noreferrer">Source metadata</a> · EMBL-EBI and Google DeepMind · <a className={LINK} href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
      </aside>
  } />;
}
