import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  findProteinReferences, HEMOGLOBIN_STRUCTURE, readResearchNote, referenceLinks, referenceSourceLabel,
  saveResearchNote, structureViewer,
} from '../../lib/proteinReferences';
import type { ProteinReference } from '../../lib/proteinReferences';
import { alphafoldEntryUrl, fetchLiveReference, rcsbEntryUrl } from '../../lib/proteinLiveSources';
import type { LiveReferenceData } from '../../lib/proteinLiveSources';

const linkStyle = 'font-medium text-brand-300 underline underline-offset-4 hover:text-brand-200';
const panelStyle = 'rounded-xl border border-slate-800 bg-slate-900 p-5';
const buttonStyle = 'rounded-lg border border-brand-500/60 px-4 py-2 text-sm font-medium text-brand-200 hover:bg-brand-500/15';

function RecordView({ record }: { record: ProteinReference }) {
  const [viewer, setViewer] = useState(false);
  const [note, setNote] = useState(() => {
    try {
      return readResearchNote(window.localStorage, record);
    } catch {
      return null;
    }
  });
  const [question, setQuestion] = useState(note?.question ?? '');
  const [measurement, setMeasurement] = useState(note?.measurement ?? '');
  const [storageError, setStorageError] = useState(false);
  const [live, setLive] = useState<LiveReferenceData | null>(null);
  const [liveLoading, setLiveLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLive(null);
    setLiveLoading(true);
    fetchLiveReference(record.accession, HEMOGLOBIN_STRUCTURE.id)
      .then((data) => {
        if (!cancelled) {
          setLive(data);
          setLiveLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLive(null);
          setLiveLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [record.accession]);

  const uniprot = live?.uniprot ?? null;
  const rcsb = live?.rcsb ?? null;
  const alphafold = live?.alphafold ?? null;

  function saveNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim() || !measurement.trim()) return;
    try {
      setNote(saveResearchNote(window.localStorage, record, question.trim(), measurement.trim()));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  return (
    <div className="space-y-5">
      <section className={panelStyle} aria-labelledby="reference-title">
        <h2 id="reference-title" className="text-2xl font-semibold">{record.name}</h2>
        <p className="mt-2 text-sm text-slate-400">Human · {record.refseq.map(({ gene }) => gene).join(' / ')} · {record.accession}</p>
        <p className="mt-3 text-slate-200">{record.annotation}</p>
        <p className="mt-2 text-sm text-slate-400">The RefSeq transcript and protein accessions are listed separately for each gene.</p>
        <ul className="mt-4 space-y-2 text-sm" aria-label="Reference sources">
          {referenceLinks(record).map((link) => (
            <li key={link.id}><a href={link.url} target="_blank" rel="noreferrer" className={linkStyle}>{referenceSourceLabel(link)}</a></li>
          ))}
        </ul>
        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live UniProtKB record">
          <h3 className="font-medium">Live record · UniProtKB</h3>
          {liveLoading && <p className="mt-2 text-sm text-slate-400" role="status">Loading the live UniProtKB record…</p>}
          {!liveLoading && uniprot?.status === 'ok' && (
            <div className="mt-2 text-sm">
              <p>{uniprot.proteinName} · {uniprot.organism} · {uniprot.uniprotId} · {uniprot.entryType}</p>
              <dl className="mt-2 space-y-1">
                <div><dt className="inline font-medium">Sequence length</dt><dd className="inline"> · {uniprot.length ?? 'not stated'} amino acids</dd></div>
                {uniprot.release && <div><dt className="inline font-medium">UniProt release</dt><dd className="inline"> · {uniprot.release}</dd></div>}
                <div><dt className="inline font-medium">Experimental structures</dt><dd className="inline"> · {uniprot.pdbIds.length} PDB entries cross-referenced by UniProtKB</dd></div>
              </dl>
              {uniprot.pdbIds.length > 0 && (
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1" aria-label="Experimental structures for this protein">
                  {uniprot.pdbIds.slice(0, 8).map((pdbId) => (
                    <a key={pdbId} href={rcsbEntryUrl(pdbId)} target="_blank" rel="noreferrer" className={linkStyle}>{pdbId}</a>
                  ))}
                  {uniprot.pdbIds.length > 8 && (
                    <a href={uniprot.url} target="_blank" rel="noreferrer" className={linkStyle}>+{uniprot.pdbIds.length - 8} more at UniProtKB</a>
                  )}
                </p>
              )}
              <p className="mt-2 text-sm">
                <a href={uniprot.url} target="_blank" rel="noreferrer" className={linkStyle}>Open canonical record at UniProtKB</a>
              </p>
            </div>
          )}
          {!liveLoading && uniprot?.status === 'not_found' && (
            <p className="mt-2 text-sm text-amber-200" role="status">UniProtKB has no record for {record.accession}. The accession may be retired or merged — the curated record above is shown instead.</p>
          )}
          {!liveLoading && (live === null || uniprot?.status === 'unavailable') && (
            <p className="mt-2 text-sm text-amber-200" role="status">Live UniProtKB data is unavailable right now — the curated record above is shown instead.</p>
          )}
        </div>
      </section>

      <section className={panelStyle} aria-labelledby="structure-title">
        <h2 id="structure-title" className="text-xl font-semibold">3D structure</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="font-medium">Experimental · {HEMOGLOBIN_STRUCTURE.id}</h3>
            <p className="mt-2 text-sm text-slate-400">Human deoxyhemoglobin crystal structure. This summary is available without WebGL.</p>
            <dl className="mt-3 space-y-1 text-sm">
              <div><dt className="inline font-medium">Archive revision</dt><dd className="inline"> · {HEMOGLOBIN_STRUCTURE.revision}</dd></div>
              <div><dt className="inline font-medium">Method and resolution</dt><dd className="inline"> · {HEMOGLOBIN_STRUCTURE.method}, {HEMOGLOBIN_STRUCTURE.resolution}</dd></div>
              <div><dt className="inline font-medium">Assembly and entity</dt><dd className="inline"> · {HEMOGLOBIN_STRUCTURE.assembly}, entity {record.structureEntity}</dd></div>
              <div><dt className="inline font-medium">Author chains</dt><dd className="inline"> · {record.chains.join(', ')}</dd></div>
              <div><dt className="inline font-medium">UniProt residue coverage</dt><dd className="inline"> · 2–{record.canonicalLength}</dd></div>
            </dl>
            <p className="mt-3 text-sm">
              <a href={HEMOGLOBIN_STRUCTURE.publication} target="_blank" rel="noreferrer" className={linkStyle}>Structure publication</a>
            </p>
            <div className="mt-3 border-t border-slate-800 pt-3" aria-label="Live RCSB PDB entry">
              <h4 className="text-sm font-medium">Live entry · RCSB PDB</h4>
              {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading the live RCSB PDB entry…</p>}
              {!liveLoading && rcsb?.status === 'ok' && (
                <div className="mt-1 text-sm">
                  <p className="text-slate-300">{rcsb.title}</p>
                  <dl className="mt-2 space-y-1">
                    <div><dt className="inline font-medium">Method</dt><dd className="inline"> · {rcsb.method}</dd></div>
                    {rcsb.resolution !== null && <div><dt className="inline font-medium">Resolution</dt><dd className="inline"> · {rcsb.resolution} Å</dd></div>}
                    {rcsb.releaseDate && <div><dt className="inline font-medium">Released</dt><dd className="inline"> · {rcsb.releaseDate}</dd></div>}
                    {rcsb.depositionDate && <div><dt className="inline font-medium">Deposited</dt><dd className="inline"> · {rcsb.depositionDate}</dd></div>}
                  </dl>
                  <p className="mt-2 text-sm">
                    <a href={rcsb.url} target="_blank" rel="noreferrer" className={linkStyle}>Open entry at RCSB PDB</a>
                  </p>
                </div>
              )}
              {!liveLoading && rcsb?.status === 'not_found' && (
                <p className="mt-1 text-sm text-amber-200" role="status">RCSB PDB has no entry {HEMOGLOBIN_STRUCTURE.id} — the curated structure summary above is shown instead.</p>
              )}
              {!liveLoading && (live === null || rcsb?.status === 'unavailable') && (
                <p className="mt-1 text-sm text-amber-200" role="status">Live RCSB PDB data is unavailable right now — the curated structure summary above is shown instead.</p>
              )}
            </div>
            <button type="button" className={`mt-3 ${buttonStyle}`} aria-pressed={viewer} onClick={() => setViewer(!viewer)}>
              {viewer ? 'Hide interactive 3D' : 'View experimental structure'}
            </button>
          </div>
          <div>
            <h3 className="font-medium">Predicted · AlphaFold DB</h3>
            {liveLoading && <p className="mt-2 text-sm text-slate-400" role="status">Loading the live AlphaFold DB prediction…</p>}
            {!liveLoading && alphafold?.status === 'ok' && (
              <div className="mt-2 text-sm">
                <p className="text-slate-300">Single-chain prediction · model {alphafold.modelId} · version {alphafold.version ?? 'not stated'}</p>
                <dl className="mt-2 space-y-1">
                  {alphafold.meanPlddt !== null && <div><dt className="inline font-medium">Mean pLDDT</dt><dd className="inline"> · {alphafold.meanPlddt.toFixed(2)}</dd></div>}
                  {alphafold.fractionVeryHigh !== null && <div><dt className="inline font-medium">Residues with very high confidence</dt><dd className="inline"> · {(alphafold.fractionVeryHigh * 100).toFixed(1)}%</dd></div>}
                </dl>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  <a href={alphafold.url} target="_blank" rel="noreferrer" className={linkStyle}>Open prediction at AlphaFold DB</a>
                  {alphafold.cifUrl && <a href={alphafold.cifUrl} target="_blank" rel="noreferrer" className={linkStyle}>Model file (CIF)</a>}
                  {alphafold.pdbUrl && <a href={alphafold.pdbUrl} target="_blank" rel="noreferrer" className={linkStyle}>Model file (PDB)</a>}
                </p>
                <p className="mt-2 text-sm text-slate-400">Confidence is per-residue pLDDT from AlphaFold DB; a high mean does not prove function or activity.</p>
              </div>
            )}
            {!liveLoading && alphafold?.status === 'not_found' && (
              <p className="mt-2 text-sm text-amber-200" role="status">AlphaFold DB has no prediction for {record.accession}.</p>
            )}
            {!liveLoading && (live === null || alphafold?.status === 'unavailable') && (
              <p className="mt-2 text-sm text-amber-200" role="status">Live AlphaFold DB data is unavailable right now — review confidence at the source.</p>
            )}
            {!liveLoading && alphafold?.status !== 'ok' && (
              <a href={alphafoldEntryUrl(record.accession)} target="_blank" rel="noreferrer" className={`mt-3 inline-block text-sm ${linkStyle}`}>Open prediction at AlphaFold DB</a>
            )}
          </div>
        </div>
        {viewer && (
          <div className="mt-5">
            <iframe title={`${record.name} experimental structure`} className="h-[440px] w-full rounded-lg border border-slate-800 bg-white"
              referrerPolicy="no-referrer" src={structureViewer()} />
            <a href={structureViewer()} target="_blank" rel="noreferrer" className={`mt-3 inline-block text-sm ${linkStyle}`}>Open structure in Mol*</a>
          </div>
        )}
      </section>

      <form className={panelStyle} onSubmit={saveNotes} aria-labelledby="research-notes">
        <h2 id="research-notes" className="text-xl font-semibold">Research Studio</h2>
        <p className="mt-2 text-sm text-slate-400">Save a note with its reference sources in this browser. Use public research information.</p>
        <label htmlFor="study-question" className="mt-4 block text-sm font-medium">Question about this reference</label>
        <textarea required id="study-question" maxLength={500} className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 p-3"
          value={question} onChange={(event) => setQuestion(event.target.value)} />
        <label htmlFor="study-evidence" className="mt-4 block text-sm font-medium">Existing evidence or comparison to check</label>
        <textarea required id="study-evidence" maxLength={700} className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 p-3"
          value={measurement} onChange={(event) => setMeasurement(event.target.value)} />
        <button type="submit" className={`mt-3 ${buttonStyle}`}>Save research notes</button>
        {storageError && <p className="mt-3 text-sm text-amber-200" role="alert">This browser could not save the note. Your edits are still in the form.</p>}
        {note && <div className="mt-4 space-y-2 text-sm">
          <p role="status">Saved note for {record.accession} · <time dateTime={note.savedAt}>{new Date(note.savedAt).toLocaleString()}</time></p>
          <ul className="list-disc space-y-1 break-words pl-5" aria-label="Sources saved with the note">
            {note.sources.map((source) => <li key={source}>{source}</li>)}
          </ul>
        </div>}
      </form>
    </div>
  );
}

export function ProteinReferencesPage() {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [selection, setSelection] = useState('P69905');
  const result = findProteinReferences(submitted);
  const record = result.records.find((item) => item.accession === selection);

  function openQuery(value: string) {
    const next = findProteinReferences(value);
    setSubmitted(value);
    setSelection(next.kind === 'browse' || next.records.length === 1 ? next.records[0]?.accession ?? '' : '');
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    openQuery(query);
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl px-5 py-10">
        <Link to="/" className={linkStyle}>← Back to Genopedia</Link>
        <h1 className="mt-6 text-3xl font-bold">Protein references</h1>
        <p className="mt-2 text-slate-400">Explore curated human hemoglobin records by gene, UniProtKB or RefSeq accession, PDB ID, or name.</p>
        <p className="mt-2 text-sm text-slate-400">Record, structure and source data are fetched live from UniProtKB, RCSB PDB and AlphaFold DB. The curated record stays visible when a source is unreachable.</p>
        <form onSubmit={search} className="mt-6">
          <label htmlFor="reference-query" className="block text-sm font-medium">Gene, source identifier or protein name</label>
          <p id="reference-query-help" className="mt-1 text-sm text-slate-400">Use versioned RefSeq accessions, or add an entry revision with @, as in 4HHB@4.3.</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <input id="reference-query" aria-describedby="reference-query-help" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100}
              placeholder="For example, HBA1 or P69905" className="min-w-56 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2" />
            <button type="submit" className={buttonStyle}>Find reference</button>
          </div>
        </form>
        <div className="mt-5">
          {result.records.length > 1 && <div className="mb-4">
            {result.kind === 'match' && <p role="status" className="mb-2 text-sm text-slate-300">
              {result.records.length} curated records match. Choose a subunit to view its evidence.
            </p>}
            <div className="flex flex-wrap gap-2" aria-label="Matching references">
              {result.records.map((item) => <button type="button" key={item.accession} className={buttonStyle}
                aria-pressed={item.accession === record?.accession} onClick={() => setSelection(item.accession)}>{item.name} · {item.accession}</button>)}
            </div>
          </div>}
          {result.kind === 'version-required' && <div className={panelStyle}>
            <p role="status">This RefSeq accession needs a version. Choose the cataloged accession to inspect its record.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {result.versionedIds.map((id) => <button type="button" key={id} className={buttonStyle}
                onClick={() => { setQuery(id); openQuery(id); }}>{id}</button>)}
            </div>
          </div>}
          {result.kind === 'outside' && <div className={panelStyle}>
            <p role="status">No matching record or accession version in this curated catalog.</p>
            <p className="mt-2 text-sm text-slate-400">Search a public source directly for additional records or versions. Genopedia keeps your lookup text in this page.</p>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <a href="https://www.uniprot.org/uniprotkb?query=organism_id%3A9606" target="_blank" rel="noreferrer" className={linkStyle}>Search human UniProtKB</a>
              <a href="https://www.ncbi.nlm.nih.gov/refseq/" target="_blank" rel="noreferrer" className={linkStyle}>Search NCBI RefSeq</a>
              <a href="https://www.rcsb.org/" target="_blank" rel="noreferrer" className={linkStyle}>Search RCSB PDB</a>
            </div>
          </div>}
          {record && <RecordView key={record.accession} record={record} />}
        </div>
      </div>
    </main>
  );
}
