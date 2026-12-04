/**
 * Live reference data from UniProtKB, RCSB PDB and AlphaFold DB.
 *
 * All three providers are free public APIs that need no key and allow
 * browser-origin requests (Access-Control-Allow-Origin: *). Every lookup is
 * metadata-first: the page keeps its curated record and only enriches it
 * with live fields. A source that answers 404 reports `not_found`; a source
 * that cannot be reached reports `unavailable`. Neither state invents a
 * record, a structure or an identifier — the UI says so instead.
 *
 * UniProtKB REST: https://rest.uniprot.org/uniprotkb/{accession}.json
 * RCSB PDB Data API: https://data.rcsb.org/rest/v1/core/entry/{pdbId}
 * AlphaFold DB API: https://alphafold.ebi.ac.uk/api/prediction/{accession}
 */

export type LiveStatus = 'ok' | 'not_found' | 'unavailable';

export type UniProtLive =
  | {
      status: 'ok';
      accession: string;
      uniprotId: string;
      proteinName: string;
      organism: string;
      taxonId: number | null;
      entryType: string;
      length: number | null;
      pdbIds: string[];
      release: string | null;
      url: string;
    }
  | { status: 'not_found' | 'unavailable'; accession: string };

export type RcsbLive =
  | {
      status: 'ok';
      pdbId: string;
      title: string;
      method: string;
      resolution: number | null;
      releaseDate: string | null;
      depositionDate: string | null;
      doi: string | null;
      url: string;
    }
  | { status: 'not_found' | 'unavailable'; pdbId: string };

export type AlphaFoldLive =
  | {
      status: 'ok';
      accession: string;
      modelId: string;
      version: number | null;
      meanPlddt: number | null;
      fractionVeryHigh: number | null;
      fractionConfident: number | null;
      fractionLow: number | null;
      fractionVeryLow: number | null;
      gene: string | null;
      cifUrl: string | null;
      pdbUrl: string | null;
      url: string;
    }
  | { status: 'not_found' | 'unavailable'; accession: string };

export type LiveReferenceData = {
  uniprot: UniProtLive;
  rcsb: RcsbLive;
  alphafold: AlphaFoldLive;
};

const UNIPROT_ACCESSION = /^[A-Z0-9]{6}$|^[A-Z0-9]{10}$/;
const PDB_ID = /^[0-9][A-Za-z0-9]{3}$/;

export function uniprotRecordUrl(accession: string): string {
  const fields = ['accession', 'id', 'protein_name', 'organism_name', 'length', 'xref_pdb'].join(',');
  return `https://rest.uniprot.org/uniprotkb/${accession}.json?fields=${fields}`;
}

export function uniprotEntryUrl(accession: string): string {
  return `https://www.uniprot.org/uniprotkb/${accession}/entry`;
}

export function rcsbEntryUrl(pdbId: string): string {
  return `https://www.rcsb.org/structure/${pdbId}`;
}

export function alphafoldEntryUrl(accession: string): string {
  return `https://alphafold.ebi.ac.uk/entry/${accession}`;
}

type FetchFn = typeof fetch;

type FetchOutcome =
  | { kind: 'ok'; status: number; body: unknown; release: string | null }
  | { kind: 'http'; status: number }
  | { kind: 'network' };

async function fetchJson(
  url: string,
  fetchFn: FetchFn,
  timeoutMs: number,
): Promise<FetchOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, { signal: controller.signal });
    if (!response.ok) return { kind: 'http', status: response.status };
    const body: unknown = await response.json();
    const release = response.headers?.get('X-UniProt-Release') ?? null;
    return { kind: 'ok', status: response.status, body, release };
  } catch {
    return { kind: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asDate(value: unknown): string | null {
  const text = asString(value);
  return text ? text.slice(0, 10) : null;
}

export function parseUniProtRecord(
  data: unknown,
  accession: string,
  release: string | null,
): UniProtLive {
  const record = asRecord(data);
  if (!record) return { status: 'unavailable', accession };
  const proteinName = asString(
    asRecord(asRecord(asRecord(record.proteinDescription)?.recommendedName)?.fullName)?.value,
  );
  const organism = asString(asRecord(record.organism)?.scientificName);
  const uniprotId = asString(record.uniProtkbId);
  const entryType = asString(record.entryType);
  if (!proteinName || !organism || !uniprotId || !entryType) {
    return { status: 'unavailable', accession };
  }
  const length = asNumber(asRecord(record.sequence)?.length);
  const taxonId = asNumber(asRecord(record.organism)?.taxonId);
  const xrefs = Array.isArray(record.uniProtKBCrossReferences)
    ? record.uniProtKBCrossReferences
    : [];
  const pdbIds = xrefs
    .map((xref) => asRecord(xref))
    .filter((xref): xref is Record<string, unknown> => xref !== null && xref.database === 'PDB')
    .map((xref) => asString(xref.id))
    .filter((id): id is string => id !== null);
  return {
    status: 'ok',
    accession,
    uniprotId,
    proteinName,
    organism,
    taxonId,
    entryType,
    length,
    pdbIds,
    release,
    url: uniprotEntryUrl(accession),
  };
}

export async function fetchUniProtRecord(
  accession: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<UniProtLive> {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return { status: 'not_found', accession: id };
  const outcome = await fetchJson(uniprotRecordUrl(id), fetchFn, timeoutMs);
  if (outcome.kind === 'http') {
    return { status: outcome.status === 404 ? 'not_found' : 'unavailable', accession: id };
  }
  if (outcome.kind === 'network') return { status: 'unavailable', accession: id };
  return parseUniProtRecord(outcome.body, id, outcome.release);
}

export function parseRcsbEntry(data: unknown, pdbId: string): RcsbLive {
  const record = asRecord(data);
  if (!record) return { status: 'unavailable', pdbId };
  const title = asString(asRecord(record.struct)?.title);
  if (!title) return { status: 'unavailable', pdbId };
  const exptl = Array.isArray(record.exptl) ? asRecord(record.exptl[0]) : null;
  const methodValue = asString(exptl?.method);
  const resolutionList = asRecord(record.rcsb_entry_info)?.resolution_combined;
  const resolution = Array.isArray(resolutionList) ? asNumber(resolutionList[0]) : null;
  const accessionInfo = asRecord(record.rcsb_accession_info);
  const citation = Array.isArray(record.citation) ? asRecord(record.citation[0]) : null;
  return {
    status: 'ok',
    pdbId,
    title,
    method: methodValue ?? 'Not stated',
    resolution,
    releaseDate: asDate(accessionInfo?.initial_release_date),
    depositionDate: asDate(accessionInfo?.deposit_date),
    doi: asString(citation?.pdbx_database_id_DOI),
    url: rcsbEntryUrl(pdbId),
  };
}

export async function fetchRcsbEntry(
  pdbId: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<RcsbLive> {
  const id = pdbId.trim().toUpperCase();
  if (!PDB_ID.test(id)) return { status: 'not_found', pdbId: id };
  const outcome = await fetchJson(`https://data.rcsb.org/rest/v1/core/entry/${id}`, fetchFn, timeoutMs);
  if (outcome.kind === 'http') {
    return { status: outcome.status === 404 ? 'not_found' : 'unavailable', pdbId: id };
  }
  if (outcome.kind === 'network') return { status: 'unavailable', pdbId: id };
  return parseRcsbEntry(outcome.body, id);
}

export function parseAlphaFoldPrediction(data: unknown, accession: string): AlphaFoldLive {
  const entries = Array.isArray(data) ? data : [];
  const entry = entries
    .map((item) => asRecord(item))
    .find((item) => item !== null && item.uniprotAccession === accession) ?? null;
  if (!entry) return { status: 'not_found', accession };
  const modelId = asString(entry.modelEntityId) ?? asString(entry.uniprotAccession);
  if (!modelId) return { status: 'unavailable', accession };
  return {
    status: 'ok',
    accession,
    modelId,
    version: asNumber(entry.latestVersion),
    meanPlddt: asNumber(entry.globalMetricValue),
    fractionVeryHigh: asNumber(entry.fractionPlddtVeryHigh),
    fractionConfident: asNumber(entry.fractionPlddtConfident),
    fractionLow: asNumber(entry.fractionPlddtLow),
    fractionVeryLow: asNumber(entry.fractionPlddtVeryLow),
    gene: asString(entry.gene),
    cifUrl: asString(entry.cifUrl),
    pdbUrl: asString(entry.pdbUrl),
    url: alphafoldEntryUrl(accession),
  };
}

export async function fetchAlphaFoldPrediction(
  accession: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<AlphaFoldLive> {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return { status: 'not_found', accession: id };
  const outcome = await fetchJson(
    `https://alphafold.ebi.ac.uk/api/prediction/${id}`,
    fetchFn,
    timeoutMs,
  );
  if (outcome.kind === 'http') {
    return { status: outcome.status === 404 ? 'not_found' : 'unavailable', accession: id };
  }
  if (outcome.kind === 'network') return { status: 'unavailable', accession: id };
  return parseAlphaFoldPrediction(outcome.body, id);
}

export async function fetchLiveReference(
  accession: string,
  pdbId: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<LiveReferenceData> {
  const [uniprot, rcsb, alphafold] = await Promise.all([
    fetchUniProtRecord(accession, fetchFn, timeoutMs),
    fetchRcsbEntry(pdbId, fetchFn, timeoutMs),
    fetchAlphaFoldPrediction(accession, fetchFn, timeoutMs),
  ]);
  return { uniprot, rcsb, alphafold };
}
