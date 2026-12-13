import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FourHHBStructureViewer } from '../../src/components/references/CuratedStructureViewer';
import './viewer.css';

const CHAINS = { alpha: ['A', 'C'], beta: ['B', 'D'] };

function ResearchViewer() {
  const [subunit, setSubunit] = useState<'alpha' | 'beta'>('alpha');
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-slate-100 md:py-12">
      <p className="text-sm font-semibold text-brand-300">GenoPedia · Research reference</p>
      <h1 className="mt-2 text-3xl font-bold">Human hemoglobin 4HHB</h1>
      <p className="mb-5 mt-3 text-sm text-slate-300">Explore an archived human structure measured by X-ray diffraction. The simplified backbone view is for research and education; it is not a prediction or a diagnostic tool.</p>
      <label className="flex flex-wrap items-center gap-3 text-sm">Subunit to isolate
        <select className="rounded border border-slate-500 bg-slate-900 px-2 py-1"
          value={subunit} onChange={e => setSubunit(e.currentTarget.value === 'beta' ? 'beta' : 'alpha')}>
          <option value="alpha">Alpha (chains A and C)</option>
          <option value="beta">Beta (chains B and D)</option>
        </select>
      </label>
      <FourHHBStructureViewer selectedChains={CHAINS[subunit]} />
      <p className="mt-4 text-sm text-slate-400">This page uses only bundled 4HHB data and local graphics. It does not upload data or contact an AI service. Source links open the public archive or publication.</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<ResearchViewer />);
