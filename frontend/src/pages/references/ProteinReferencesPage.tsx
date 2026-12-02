import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { findProteinReferences, referenceLinks, structureViewer } from '../../lib/proteinReferences';
import type { ProteinReference } from '../../lib/proteinReferences';

const linkStyle = 'font-medium text-brand-300 underline underline-offset-4 hover:text-brand-200';
const panelStyle = 'rounded-xl border border-slate-800 bg-slate-900 p-5';
const buttonStyle = 'rounded-lg border border-brand-500/60 px-4 py-2 text-sm font-medium text-brand-200 hover:bg-brand-500/15';

function RecordView({ record }: { record: ProteinReference }) {
  const [viewer, setViewer] = useState<'experimental' | 'predicted' | null>(null);
  const [question, setQuestion] = useState('');
  const [measurement, setMeasurement] = useState('');
  const [draft, setDraft] = useState<{ question: string; measurement: string } | null>(null);

  function saveNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (question.trim() && measurement.trim()) {
      setDraft({ question: question.trim(), measurement: measurement.trim() });
    }
  }

  return (
    <div className="space-y-5">
      <section className={panelStyle} aria-labelledby="reference-title">
        <h2 id="reference-title" className="text-2xl font-semibold">{record.name}</h2>
        <p className="mt-2 text-sm text-slate-400">Human · {record.genes.join(' / ')} · {record.accession}</p>
        <p className="mt-3 text-slate-200">{record.annotation}</p>
        <p className="mt-2 text-sm text-slate-400">The RefSeq pair below is the representative transcript and protein for {record.genes[0]}. Sources checked {record.reviewed}.</p>
        <ul className="mt-4 space-y-2 text-sm" aria-label="Reference sources">
          {referenceLinks(record).map((link) => (
            <li key={link.source}><a href={link.url} target="_blank" rel="noreferrer" className={linkStyle}>{link.source} · {link.id}</a></li>
          ))}
        </ul>
      </section>

      <section className={panelStyle} aria-labelledby="structure-title">
        <h2 id="structure-title" className="text-xl font-semibold">3D structure</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="font-medium">Experimental · {record.pdbEntry}</h3>
            <p className="mt-2 text-sm text-slate-400">Deoxyhemoglobin crystal structure. Chains {record.chains} correspond to this subunit.</p>
            <button type="button" className={`mt-3 ${buttonStyle}`} aria-pressed={viewer === 'experimental'} onClick={() => setViewer('experimental')}>View experimental structure</button>
          </div>
          <div>
            <h3 className="font-medium">Predicted · AlphaFold DB</h3>
            <p className="mt-2 text-sm text-slate-400">Single-chain prediction. Check the model confidence at the source before interpreting regions.</p>
            <button type="button" className={`mt-3 ${buttonStyle}`} aria-pressed={viewer === 'predicted'} onClick={() => setViewer('predicted')}>View predicted structure</button>
          </div>
        </div>
        {viewer && (
          <div className="mt-5">
            <iframe key={viewer} title={`${record.name} ${viewer} structure`} className="h-[440px] w-full rounded-lg border border-slate-800 bg-white"
              referrerPolicy="no-referrer" src={structureViewer(record, viewer)} />
            <a href={structureViewer(record, viewer)} target="_blank" rel="noreferrer" className={`mt-3 inline-block text-sm ${linkStyle}`}>Open structure in Mol*</a>
          </div>
        )}
      </section>

      <form className={panelStyle} onSubmit={saveNotes} aria-labelledby="research-notes">
        <h2 id="research-notes" className="text-xl font-semibold">Research notes</h2>
        <label htmlFor="study-question" className="mt-4 block text-sm font-medium">Question about this reference</label>
        <textarea required id="study-question" maxLength={500} className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 p-3"
          value={question} onChange={(event) => { setQuestion(event.target.value); setDraft(null); }} />
        <label htmlFor="study-evidence" className="mt-4 block text-sm font-medium">Existing evidence or comparison to check</label>
        <textarea required id="study-evidence" maxLength={700} className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 p-3"
          value={measurement} onChange={(event) => { setMeasurement(event.target.value); setDraft(null); }} />
        <button type="submit" className={`mt-3 ${buttonStyle}`}>Organize research notes</button>
        {draft && <div className="mt-4 space-y-2 text-sm" role="status">
          <p><strong>Reference</strong> · {record.accession} / {record.pdbEntry}</p>
          <p className="whitespace-pre-wrap"><strong>Question</strong> · {draft.question}</p>
          <p className="whitespace-pre-wrap"><strong>Evidence to compare</strong> · {draft.measurement}</p>
        </div>}
      </form>
    </div>
  );
}

export function ProteinReferencesPage() {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [selection, setSelection] = useState('P69905');
  const results = findProteinReferences(submitted);
  const record = results.find((item) => item.accession === selection) ?? results[0];

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(query);
    setSelection(findProteinReferences(query)[0]?.accession ?? '');
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl px-5 py-10">
        <Link to="/" className={linkStyle}>← Back to Genopedia</Link>
        <h1 className="mt-6 text-3xl font-bold">Protein references</h1>
        <p className="mt-2 text-slate-400">Explore curated human hemoglobin records by gene, accession or name.</p>
        <form onSubmit={search} className="mt-6">
          <label htmlFor="reference-query" className="block text-sm font-medium">Gene, reference accession or protein name</label>
          <div className="mt-2 flex flex-wrap gap-3">
            <input id="reference-query" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100}
              placeholder="For example, HBA1 or P69905" className="min-w-56 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2" />
            <button type="submit" className={buttonStyle}>Find reference</button>
          </div>
        </form>
        <div className="mt-5">
          {results.length > 1 && <div className="mb-4 flex flex-wrap gap-2" aria-label="Matching references">
            {results.map((item) => <button type="button" key={item.accession} className={buttonStyle}
              aria-pressed={item.accession === record?.accession} onClick={() => setSelection(item.accession)}>{item.name}</button>)}
          </div>}
          {record ? <RecordView key={record.accession} record={record} /> : <p role="status" className="text-slate-300">No matching record in this reference collection. Try P69905 or P68871.</p>}
        </div>
      </div>
    </main>
  );
}
