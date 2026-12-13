import { CuratedStructureViewer } from '../../components/references/CuratedStructureViewer';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  findProteinReferences, HEMOGLOBIN_STRUCTURE, readResearchNote, referenceLinks, referenceSourceLabel,
  saveResearchNote, exportResearchNote, structureViewer,
} from '../../lib/proteinReferences';
import type { ProteinReference } from '../../lib/proteinReferences';
import { alphafoldEntryUrl, fetchLiveReferenceExtended, rcsbEntryUrl } from '../../lib/proteinLiveSources';
import type { LiveReferenceExtended } from '../../lib/proteinLiveSources';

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
  const [live, setLive] = useState<LiveReferenceExtended | null>(null);
  const [liveLoading, setLiveLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLive(null);
    setLiveLoading(true);
    fetchLiveReferenceExtended(
      record.accession,
      record.refseq.map(({ gene }) => gene),
      HEMOGLOBIN_STRUCTURE.id,
    )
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
        <CuratedStructureViewer accession={record.accession} selectedChains={record.chains} />
        {viewer && (
          <div className="mt-5">
            <iframe title={`${record.name} experimental structure`} className="h-[440px] w-full rounded-lg border border-slate-800 bg-white"
              referrerPolicy="no-referrer" src={structureViewer()} />
            <a href={structureViewer()} target="_blank" rel="noreferrer" className={`mt-3 inline-block text-sm ${linkStyle}`}>Open structure in Mol*</a>
          </div>
        )}
      </section>

      <section className={panelStyle} aria-labelledby="additional-sources-title">
        <h2 id="additional-sources-title" className="text-xl font-semibold">Additional reference sources</h2>
        <p className="mt-2 text-sm text-slate-400">Live records from Ensembl, NCBI Gene, InterPro, STRING, IntAct, QuickGO and Reactome. Each source is fetched independently; a missing or unreachable source is labelled, never filled in.</p>

        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live Ensembl genes">
          <h3 className="font-medium">Genes · Ensembl</h3>
          {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading Ensembl genes…</p>}
          {!liveLoading && live?.ensembl.status === 'ok' && (
            <ul className="mt-2 space-y-3 text-sm">
              {live.ensembl.genes.map((gene) => (
                <li key={gene.ensemblId}>
                  <a href={gene.url} target="_blank" rel="noreferrer" className={linkStyle}>{gene.displayName} · {gene.ensemblId}</a>
                  <p className="mt-1 text-slate-300">{gene.description}</p>
                  <p className="text-slate-400">
                    {[gene.assembly, gene.location ? `chr ${gene.location}` : null, gene.canonicalTranscript ? `canonical transcript ${gene.canonicalTranscript}` : null].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {!liveLoading && live?.ensembl.status === 'not_found' && (
            <p className="mt-1 text-sm text-amber-200" role="status">Ensembl has no gene record for {record.refseq.map(({ gene }) => gene).join(' / ')}.</p>
          )}
          {!liveLoading && (live === null || live?.ensembl.status === 'unavailable') && (
            <p className="mt-1 text-sm text-amber-200" role="status">Live Ensembl data is unavailable right now.</p>
          )}
        </div>

        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live NCBI Gene records">
          <h3 className="font-medium">Genes · NCBI Gene</h3>
          {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading NCBI Gene records…</p>}
          {!liveLoading && live?.ncbi.status === 'ok' && (
            <ul className="mt-2 space-y-3 text-sm">
              {live.ncbi.genes.map((gene) => (
                <li key={gene.geneId}>
                  <a href={gene.url} target="_blank" rel="noreferrer" className={linkStyle}>{gene.name} · Gene ID {gene.geneId}</a>
                  <p className="mt-1 text-slate-300">{gene.description}</p>
                  <p className="text-slate-400">
                    {[gene.chromosome ? `chromosome ${gene.chromosome}` : null, gene.mapLocation, gene.aliases.length > 0 ? `also known as ${gene.aliases.join(', ')}` : null].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {!liveLoading && live?.ncbi.status === 'not_found' && (
            <p className="mt-1 text-sm text-amber-200" role="status">NCBI Gene has no record for {record.refseq.map(({ gene }) => gene).join(' / ')}.</p>
          )}
          {!liveLoading && (live === null || live?.ncbi.status === 'unavailable') && (
            <p className="mt-1 text-sm text-amber-200" role="status">Live NCBI Gene data is unavailable right now.</p>
          )}
        </div>

        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live InterPro entries">
          <h3 className="font-medium">Domains &amp; families · InterPro</h3>
          {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading InterPro entries…</p>}
          {!liveLoading && live?.interpro.status === 'ok' && (
            <div className="mt-2 text-sm">
              <p>{live.interpro.count} InterPro entries for this protein, including Pfam and other member databases.</p>
              <ul className="mt-2 space-y-3">
                {live.interpro.entries.map((entry) => (
                  <li key={entry.accession}>
                    <a href={entry.url} target="_blank" rel="noreferrer" className={linkStyle}>{entry.accession} · {entry.name}</a>
                    <p className="mt-1 text-slate-400">
                      {entry.type}
                      {entry.memberDatabases.length > 0 && (
                        <> · {entry.memberDatabases.map(({ db, id, name }) => `${db} ${id} ${name}`).join(' · ')}</>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!liveLoading && live?.interpro.status === 'not_found' && (
            <p className="mt-1 text-sm text-amber-200" role="status">InterPro has no entries for {record.accession}.</p>
          )}
          {!liveLoading && (live === null || live?.interpro.status === 'unavailable') && (
            <p className="mt-1 text-sm text-amber-200" role="status">Live InterPro data is unavailable right now.</p>
          )}
        </div>

        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live STRING interaction partners">
          <h3 className="font-medium">Interactions · STRING</h3>
          {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading the STRING interaction network…</p>}
          {!liveLoading && live?.string.status === 'ok' && (
            <div className="mt-2 text-sm">
              <p>Top interaction partners{live.string.selfName ? ` for ${live.string.selfName}` : ''} by combined score.</p>
              <ul className="mt-2 space-y-1">
                {live.string.partners.map((partner) => (
                  <li key={partner.stringId}>{partner.name} · score {partner.score.toFixed(3)}</li>
                ))}
              </ul>
              <p className="mt-2 text-sm">
                <a href={live.string.url} target="_blank" rel="noreferrer" className={linkStyle}>Open interaction network at STRING</a>
              </p>
            </div>
          )}
          {!liveLoading && live?.string.status === 'not_found' && (
            <p className="mt-1 text-sm text-amber-200" role="status">STRING has no interaction network for {record.accession}.</p>
          )}
          {!liveLoading && (live === null || live?.string.status === 'unavailable') && (
            <p className="mt-1 text-sm text-amber-200" role="status">Live STRING data is unavailable right now.</p>
          )}
        </div>

        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live IntAct interactor">
          <h3 className="font-medium">Interactions · IntAct</h3>
          {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading the IntAct interactor record…</p>}
          {!liveLoading && live?.intact.status === 'ok' && (
            <div className="mt-2 text-sm">
              <p>{live.intact.name} · {live.intact.intactId} · {live.intact.type} · {live.intact.species}</p>
              <p className="mt-1 text-slate-300">{live.intact.description}</p>
              <p className="mt-2 text-sm">
                <a href={live.intact.url} target="_blank" rel="noreferrer" className={linkStyle}>Search this protein at IntAct</a>
              </p>
            </div>
          )}
          {!liveLoading && live?.intact.status === 'not_found' && (
            <p className="mt-1 text-sm text-amber-200" role="status">IntAct has no interactor record for {record.accession}.</p>
          )}
          {!liveLoading && (live === null || live?.intact.status === 'unavailable') && (
            <p className="mt-1 text-sm text-amber-200" role="status">Live IntAct data is unavailable right now.</p>
          )}
        </div>

        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live Gene Ontology annotations">
          <h3 className="font-medium">Functions · Gene Ontology (QuickGO)</h3>
          {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading Gene Ontology annotations…</p>}
          {!liveLoading && live?.quickgo.status === 'ok' && (
            <div className="mt-2 text-sm">
              <p>{live.quickgo.totalHits} GO annotations for this protein.</p>
              <ul className="mt-2 space-y-1">
                {live.quickgo.annotations.map((annotation) => (
                  <li key={annotation.goId}>
                    <a href={`https://www.ebi.ac.uk/QuickGO/term/${annotation.goId}`} target="_blank" rel="noreferrer" className={linkStyle}>{annotation.goId}</a>
                    {annotation.goName ? ` · ${annotation.goName}` : ''} · {annotation.aspect} · evidence {annotation.evidenceCode}
                    {annotation.reference ? ` · ${annotation.reference}` : ''}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm">
                <a href={live.quickgo.url} target="_blank" rel="noreferrer" className={linkStyle}>Open all annotations at QuickGO</a>
              </p>
            </div>
          )}
          {!liveLoading && live?.quickgo.status === 'not_found' && (
            <p className="mt-1 text-sm text-amber-200" role="status">QuickGO has no annotations for {record.accession}.</p>
          )}
          {!liveLoading && (live === null || live?.quickgo.status === 'unavailable') && (
            <p className="mt-1 text-sm text-amber-200" role="status">Live QuickGO data is unavailable right now.</p>
          )}
        </div>

        <div className="mt-4 border-t border-slate-800 pt-4" aria-label="Live Reactome entries">
          <h3 className="font-medium">Pathways · Reactome</h3>
          {liveLoading && <p className="mt-1 text-sm text-slate-400" role="status">Loading Reactome entries…</p>}
          {!liveLoading && live?.reactome.status === 'ok' && (
            <div className="mt-2 text-sm">
              <p>Reactome records for this protein. Open an entry to see its pathways at the source.</p>
              <ul className="mt-2 space-y-1">
                {live.reactome.entries.map((entry) => (
                  <li key={entry.stId}>
                    <a href={`https://reactome.org/PathwayBrowser/${entry.stId}`} target="_blank" rel="noreferrer" className={linkStyle}>{entry.stId} · {entry.name}</a>
                    {` · ${entry.type}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!liveLoading && live?.reactome.status === 'not_found' && (
            <p className="mt-1 text-sm text-amber-200" role="status">Reactome has no entry for {record.accession}.</p>
          )}
          {!liveLoading && (live === null || live?.reactome.status === 'unavailable') && (
            <p className="mt-1 text-sm text-amber-200" role="status">Live Reactome data is unavailable right now.</p>
          )}
        </div>
      </section>

      <form className={panelStyle} onSubmit={saveNotes} aria-labelledby="research-notes">
        <h2 id="research-notes" className="text-xl font-semibold">Research Studio</h2>
        <p className="mt-2 text-sm text-slate-400">Notes are stored in this browser only, not synced to your account. Export a saved copy before clearing site data. Use public information only.</p>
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
          <a className={linkStyle} href={'data:application/json;charset=utf-8,' + encodeURIComponent(exportResearchNote(record, note))}
            download={'genopedia-' + record.accession + '.json'}>Export saved note and sources (JSON)</a>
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
        <p className="mt-2 text-sm text-slate-400">Record, structure and source data are fetched live from UniProtKB, RCSB PDB and AlphaFold DB, plus Ensembl, NCBI Gene, InterPro, STRING, IntAct, QuickGO and Reactome. The curated record stays visible when a source is unreachable.</p>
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
