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

// ---- Additional free reference sources (no key, CORS-enabled) ----
// Each fetcher below was verified live on 2026-12-04 to return real data
// with Access-Control-Allow-Origin: * and no key. Sources that failed that
// bar are not here: KEGG (real data, no CORS), ChEBI (chemical entities,
// SOAP-only API, no UniProt accession mapping), Pfam standalone (retired
// into InterPro — its data surfaces via InterPro member_databases below),
// IntAct interaction search (endpoint 404s; the interactor record works),
// Reactome pathway listing (pathwaysForEntity 404s; entity records work),
// RNAcentral/Rfam (noncoding RNA, not protein entries).

export type EnsemblGeneOk = {
  ensemblId: string;
  displayName: string;
  description: string;
  assembly: string | null;
  location: string | null;
  canonicalTranscript: string | null;
  url: string;
};

export type EnsemblLive =
  | { status: 'ok'; genes: EnsemblGeneOk[] }
  | { status: 'not_found' | 'unavailable'; genes: [] };

export function ensemblGeneUrl(ensemblId: string): string {
  return `https://www.ensembl.org/Homo_sapiens/Gene/Summary?g=${ensemblId}`;
}

function parseEnsemblGene(data: unknown): EnsemblGeneOk | null {
  const record = asRecord(data);
  if (!record) return null;
  const id = asString(record.id);
  const displayName = asString(record.display_name);
  if (!id || !displayName) return null;
  const seqRegion = asString(record.seq_region_name);
  const start = asNumber(record.start);
  const end = asNumber(record.end);
  return {
    ensemblId: id,
    displayName,
    description: asString(record.description) ?? '',
    assembly: asString(record.assembly_name),
    location:
      seqRegion && start !== null && end !== null ? `${seqRegion}:${start}-${end}` : null,
    canonicalTranscript: asString(record.canonical_transcript),
    url: ensemblGeneUrl(id),
  };
}

export async function fetchEnsemblGenes(
  symbols: string[],
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<EnsemblLive> {
  const unique = [...new Set(symbols.map((symbol) => symbol.trim()).filter(Boolean))];
  const seen = new Set<string>();
  const genes: EnsemblGeneOk[] = [];
  let anyUnavailable = false;
  let anyNotFound = false;
  for (const symbol of unique) {
    const xrefs = await fetchJson(
      `https://rest.ensembl.org/xrefs/symbol/homo_sapiens/${encodeURIComponent(symbol)}?content-type=application/json`,
      fetchFn,
      timeoutMs,
    );
    if (xrefs.kind === 'http') {
      if (xrefs.status === 404) anyNotFound = true;
      else anyUnavailable = true;
      continue;
    }
    if (xrefs.kind === 'network') {
      anyUnavailable = true;
      continue;
    }
    const ids = (Array.isArray(xrefs.body) ? xrefs.body : [])
      .map((item) => asRecord(item))
      .filter(
        (item): item is Record<string, unknown> =>
          item !== null && item.type === 'gene' && typeof item.id === 'string',
      )
      .map((item) => item.id as string)
      .filter((id) => id.startsWith('ENSG') && !seen.has(id));
    ids.forEach((id) => seen.add(id));
    for (const id of ids) {
      const lookup = await fetchJson(
        `https://rest.ensembl.org/lookup/id/${id}?content-type=application/json`,
        fetchFn,
        timeoutMs,
      );
      if (lookup.kind !== 'ok') {
        anyUnavailable = true;
        continue;
      }
      const gene = parseEnsemblGene(lookup.body);
      if (gene) genes.push(gene);
      else anyUnavailable = true;
    }
  }
  if (genes.length > 0) return { status: 'ok', genes };
  if (anyUnavailable) return { status: 'unavailable', genes: [] };
  if (anyNotFound || unique.length > 0) return { status: 'not_found', genes: [] };
  return { status: 'not_found', genes: [] };
}

export type NcbiGeneOk = {
  geneId: string;
  name: string;
  description: string;
  chromosome: string | null;
  mapLocation: string | null;
  aliases: string[];
  url: string;
};

export type NcbiLive =
  | { status: 'ok'; genes: NcbiGeneOk[] }
  | { status: 'not_found' | 'unavailable'; genes: [] };

export function ncbiGeneUrl(geneId: string): string {
  return `https://www.ncbi.nlm.nih.gov/gene/${geneId}`;
}

function parseNcbiGene(record: Record<string, unknown>): NcbiGeneOk | null {
  const geneId = asString(record.uid);
  const name = asString(record.name);
  const description = asString(record.description);
  if (!geneId || !name || !description) return null;
  const aliases = asString(record.otheraliases);
  return {
    geneId,
    name,
    description,
    chromosome: asString(record.chromosome),
    mapLocation: asString(record.maplocation),
    aliases: aliases ? aliases.split(',').map((alias) => alias.trim()).filter(Boolean) : [],
    url: ncbiGeneUrl(geneId),
  };
}

export async function fetchNcbiGenes(
  symbols: string[],
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<NcbiLive> {
  const unique = [...new Set(symbols.map((symbol) => symbol.trim()).filter(Boolean))];
  const ids = new Set<string>();
  let anyUnavailable = false;
  for (const symbol of unique) {
    const term = encodeURIComponent(`${symbol}[Gene Name] AND Homo sapiens[Organism]`);
    const search = await fetchJson(
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=gene&term=${term}&retmode=json`,
      fetchFn,
      timeoutMs,
    );
    if (search.kind !== 'ok') {
      anyUnavailable = true;
      continue;
    }
    const idlist = asRecord(asRecord(search.body)?.esearchresult)?.idlist;
    if (Array.isArray(idlist)) {
      idlist.forEach((id) => {
        if (typeof id === 'string') ids.add(id);
      });
    }
  }
  if (ids.size === 0) {
    return { status: anyUnavailable ? 'unavailable' : 'not_found', genes: [] };
  }
  const summary = await fetchJson(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=gene&id=${[...ids].join(',')}&retmode=json`,
    fetchFn,
    timeoutMs,
  );
  if (summary.kind !== 'ok') return { status: 'unavailable', genes: [] };
  const result = asRecord(asRecord(summary.body)?.result);
  const genes: NcbiGeneOk[] = [];
  if (result) {
    const uids = Array.isArray(result.uids) ? result.uids : [];
    for (const uid of uids) {
      const gene = typeof uid === 'string' ? parseNcbiGene(asRecord(result[uid]) ?? {}) : null;
      if (gene) genes.push(gene);
    }
  }
  return genes.length > 0 ? { status: 'ok', genes } : { status: 'unavailable', genes: [] };
}

export type InterProMemberDb = { db: string; id: string; name: string };
export type InterProEntryOk = {
  accession: string;
  name: string;
  type: string;
  memberDatabases: InterProMemberDb[];
  url: string;
};

export type InterProLive =
  | { status: 'ok'; count: number; entries: InterProEntryOk[] }
  | { status: 'not_found' | 'unavailable'; count: 0; entries: [] };

export function interproEntryUrl(accession: string): string {
  return `https://www.ebi.ac.uk/interpro/entry/InterPro/${accession}/`;
}

export function interproProteinUrl(accession: string): string {
  return `https://www.ebi.ac.uk/interpro/protein/UniProt/${accession}`;
}

export async function fetchInterProEntries(
  accession: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<InterProLive> {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return { status: 'not_found', count: 0, entries: [] };
  const outcome = await fetchJson(
    `https://www.ebi.ac.uk/interpro/api/entry/interpro/protein/UniProt/${id}?page_size=10`,
    fetchFn,
    timeoutMs,
  );
  if (outcome.kind === 'http') {
    return { status: outcome.status === 404 ? 'not_found' : 'unavailable', count: 0, entries: [] };
  }
  if (outcome.kind === 'network') return { status: 'unavailable', count: 0, entries: [] };
  const record = asRecord(outcome.body);
  const results = record && Array.isArray(record.results) ? record.results : [];
  const entries: InterProEntryOk[] = [];
  for (const item of results) {
    const metadata = asRecord(asRecord(item)?.metadata);
    if (!metadata) continue;
    const entryAccession = asString(metadata.accession);
    const name = asString(metadata.name);
    const type = asString(metadata.type);
    if (!entryAccession || !name || !type) continue;
    const memberDatabases: InterProMemberDb[] = [];
    const memberDbs = asRecord(metadata.member_databases);
    if (memberDbs) {
      for (const [db, values] of Object.entries(memberDbs)) {
        const valueRecord = asRecord(values);
        if (!valueRecord) continue;
        for (const [memberId, memberName] of Object.entries(valueRecord)) {
          if (typeof memberName === 'string') {
            memberDatabases.push({ db, id: memberId, name: memberName });
          }
        }
      }
    }
    entries.push({
      accession: entryAccession,
      name,
      type,
      memberDatabases,
      url: interproEntryUrl(entryAccession),
    });
  }
  if (entries.length === 0) return { status: 'not_found', count: 0, entries: [] };
  return { status: 'ok', count: asNumber(record?.count) ?? entries.length, entries };
}

export type StringPartner = { stringId: string; name: string; score: number };

export type StringLive =
  | { status: 'ok'; selfName: string | null; partners: StringPartner[]; url: string }
  | { status: 'not_found' | 'unavailable'; selfName: null; partners: [] };

export function stringNetworkUrl(accession: string): string {
  return `https://string-db.org/cgi/network?identifiers=${accession}&species=9606`;
}

export async function fetchStringNetwork(
  accession: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<StringLive> {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return { status: 'not_found', selfName: null, partners: [] };
  const resolve = await fetchJson(
    `https://string-db.org/api/json/resolve?identifiers=${id}&species=9606`,
    fetchFn,
    timeoutMs,
  );
  if (resolve.kind === 'http') {
    return { status: resolve.status === 404 ? 'not_found' : 'unavailable', selfName: null, partners: [] };
  }
  if (resolve.kind === 'network') return { status: 'unavailable', selfName: null, partners: [] };
  const resolved = Array.isArray(resolve.body) ? asRecord(resolve.body[0]) : null;
  const selfId = resolved ? asString(resolved.stringId) : null;
  const selfName = resolved ? asString(resolved.preferredName) : null;
  if (!selfId) return { status: 'not_found', selfName: null, partners: [] };
  const network = await fetchJson(
    `https://string-db.org/api/json/network?identifiers=${id}&species=9606`,
    fetchFn,
    timeoutMs,
  );
  if (network.kind !== 'ok' || !Array.isArray(network.body)) {
    return { status: 'unavailable', selfName: null, partners: [] };
  }
  const byId = new Map<string, StringPartner>();
  for (const item of network.body) {
    const edge = asRecord(item);
    if (!edge) continue;
    const aId = asString(edge.stringId_A);
    const bId = asString(edge.stringId_B);
    const score = asNumber(edge.score);
    if (!aId || !bId || score === null) continue;
    const partner =
      aId === selfId
        ? { stringId: bId, name: asString(edge.preferredName_B) ?? bId, score }
        : bId === selfId
          ? { stringId: aId, name: asString(edge.preferredName_A) ?? aId, score }
          : null;
    if (!partner) continue;
    const existing = byId.get(partner.stringId);
    if (!existing || partner.score > existing.score) byId.set(partner.stringId, partner);
  }
  const partners = [...byId.values()].sort((a, b) => b.score - a.score).slice(0, 5);
  return { status: 'ok', selfName, partners, url: stringNetworkUrl(id) };
}

export type IntactLive =
  | {
      status: 'ok';
      intactId: string;
      name: string;
      description: string;
      type: string;
      species: string;
      url: string;
    }
  | { status: 'not_found' | 'unavailable'; intactId: null };

export function intactSearchUrl(accession: string): string {
  return `https://www.ebi.ac.uk/intact/search?q=${accession}`;
}

export async function fetchIntactInteractor(
  accession: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<IntactLive> {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return { status: 'not_found', intactId: null };
  const outcome = await fetchJson(
    `https://www.ebi.ac.uk/intact/ws/interactor/findInteractor/${id}?format=json`,
    fetchFn,
    timeoutMs,
  );
  if (outcome.kind === 'http') {
    return { status: outcome.status === 404 ? 'not_found' : 'unavailable', intactId: null };
  }
  if (outcome.kind === 'network') return { status: 'unavailable', intactId: null };
  const content = asRecord(outcome.body)?.content;
  const first = Array.isArray(content) ? asRecord(content[0]) : null;
  const intactId = first ? asString(first.interactorAc) : null;
  const name = first ? asString(first.interactorName) : null;
  if (!first || !intactId || !name) return { status: 'not_found', intactId: null };
  return {
    status: 'ok',
    intactId,
    name,
    description: asString(first.interactorDescription) ?? '',
    type: asString(first.interactorType) ?? 'unknown',
    species: asString(first.interactorSpecies) ?? '',
    url: intactSearchUrl(id),
  };
}

export type QuickGoAnnotation = {
  goId: string;
  goName: string | null;
  aspect: string;
  evidenceCode: string;
  reference: string | null;
};

export type QuickGoLive =
  | { status: 'ok'; totalHits: number; annotations: QuickGoAnnotation[]; url: string }
  | { status: 'not_found' | 'unavailable'; totalHits: 0; annotations: [] };

export function quickGoAnnotationsUrl(accession: string): string {
  return `https://www.ebi.ac.uk/QuickGO/annotations?geneProductId=UniProtKB:${accession}`;
}

export function quickGoTermUrl(goId: string): string {
  return `https://www.ebi.ac.uk/QuickGO/term/${goId}`;
}

export async function fetchQuickGoAnnotations(
  accession: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<QuickGoLive> {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return { status: 'not_found', totalHits: 0, annotations: [] };
  const outcome = await fetchJson(
    `https://www.ebi.ac.uk/QuickGO/services/annotation/search?geneProductId=${id}&limit=5`,
    fetchFn,
    timeoutMs,
  );
  if (outcome.kind === 'http') {
    return { status: outcome.status === 404 ? 'not_found' : 'unavailable', totalHits: 0, annotations: [] };
  }
  if (outcome.kind === 'network') return { status: 'unavailable', totalHits: 0, annotations: [] };
  const record = asRecord(outcome.body);
  const results = record && Array.isArray(record.results) ? record.results : [];
  const annotations: QuickGoAnnotation[] = [];
  for (const item of results) {
    const annotation = asRecord(item);
    if (!annotation) continue;
    const goId = asString(annotation.goId);
    const aspect = asString(annotation.goAspect);
    const evidenceCode = asString(annotation.goEvidence);
    if (!goId || !aspect || !evidenceCode) continue;
    annotations.push({
      goId,
      goName: asString(annotation.goName),
      aspect,
      evidenceCode,
      reference: asString(annotation.reference),
    });
  }
  if (annotations.length === 0) return { status: 'not_found', totalHits: 0, annotations: [] };
  return {
    status: 'ok',
    totalHits: asNumber(record?.numberOfHits) ?? annotations.length,
    annotations,
    url: quickGoAnnotationsUrl(id),
  };
}

export type ReactomeEntryOk = { stId: string; name: string; type: string };

export type ReactomeLive =
  | { status: 'ok'; entries: ReactomeEntryOk[] }
  | { status: 'not_found' | 'unavailable'; entries: [] };

export function reactomeEntryUrl(stId: string): string {
  return `https://reactome.org/PathwayBrowser/${stId}`;
}

export async function fetchReactomeEntries(
  accession: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<ReactomeLive> {
  const id = accession.trim().toUpperCase();
  if (!UNIPROT_ACCESSION.test(id)) return { status: 'not_found', entries: [] };
  const outcome = await fetchJson(
    `https://reactome.org/ContentService/search/query?query=${id}`,
    fetchFn,
    timeoutMs,
  );
  if (outcome.kind === 'http') {
    return { status: outcome.status === 404 ? 'not_found' : 'unavailable', entries: [] };
  }
  if (outcome.kind === 'network') return { status: 'unavailable', entries: [] };
  const record = asRecord(outcome.body);
  const groups = record && Array.isArray(record.results) ? record.results : [];
  const seen = new Set<string>();
  const entries: ReactomeEntryOk[] = [];
  for (const group of groups) {
    const groupRecord = asRecord(group);
    const groupEntries = groupRecord && Array.isArray(groupRecord.entries) ? groupRecord.entries : [];
    for (const item of groupEntries) {
      const entry = asRecord(item);
      if (!entry || entry.exactType !== 'ReferenceGeneProduct') continue;
      const stId = asString(entry.stId);
      const name = asString(entry.name);
      const type = asString(entry.type);
      if (!stId || !name || !type || seen.has(stId)) continue;
      seen.add(stId);
      entries.push({ stId, name, type });
    }
  }
  if (entries.length === 0) return { status: 'not_found', entries: [] };
  return { status: 'ok', entries };
}

export type LiveReferenceExtended = LiveReferenceData & {
  ensembl: EnsemblLive;
  ncbi: NcbiLive;
  interpro: InterProLive;
  string: StringLive;
  intact: IntactLive;
  quickgo: QuickGoLive;
  reactome: ReactomeLive;
};

export async function fetchLiveReferenceExtended(
  accession: string,
  geneSymbols: string[],
  pdbId: string,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<LiveReferenceExtended> {
  const [base, ensembl, ncbi, interpro, string, intact, quickgo, reactome] = await Promise.all([
    fetchLiveReference(accession, pdbId, fetchFn, timeoutMs),
    fetchEnsemblGenes(geneSymbols, fetchFn, timeoutMs),
    fetchNcbiGenes(geneSymbols, fetchFn, timeoutMs),
    fetchInterProEntries(accession, fetchFn, timeoutMs),
    fetchStringNetwork(accession, fetchFn, timeoutMs),
    fetchIntactInteractor(accession, fetchFn, timeoutMs),
    fetchQuickGoAnnotations(accession, fetchFn, timeoutMs),
    fetchReactomeEntries(accession, fetchFn, timeoutMs),
  ]);
  return { ...base, ensembl, ncbi, interpro, string, intact, quickgo, reactome };
}

export type LiveReferenceProgress = { [K in keyof LiveReferenceExtended]?: LiveReferenceExtended[K] | null };

/** Report each provider separately. Undefined means pending; null means an unexpected source failure. */
export async function loadLiveReferenceSources(
  accession: string,
  geneSymbols: string[],
  pdbId: string,
  onSource: <K extends keyof LiveReferenceExtended>(key: K, result: LiveReferenceExtended[K] | null) => void,
  signal: AbortSignal,
  fetchFn: FetchFn = fetch,
  timeoutMs = 12000,
): Promise<void> {
  const scopedFetch: FetchFn = async (input, init) => {
    if (signal.aborted) throw signal.reason;
    const timeoutSignal = init?.signal;
    if (!timeoutSignal) return fetchFn(input, { ...init, signal });
    if (typeof AbortSignal.any === 'function') {
      return fetchFn(input, { ...init, signal: AbortSignal.any([signal, timeoutSignal]) });
    }
    // Older browsers still keep both record cancellation and the provider timeout.
    const controller = new AbortController();
    const abort = () => {
      signal.removeEventListener('abort', abort);
      timeoutSignal.removeEventListener('abort', abort);
      controller.abort();
    };
    if (timeoutSignal.aborted) abort();
    else {
      signal.addEventListener('abort', abort, { once: true });
      timeoutSignal.addEventListener('abort', abort, { once: true });
    }
    return fetchFn(input, { ...init, signal: controller.signal });
  };
  async function publish<K extends keyof LiveReferenceExtended>(key: K, request: Promise<LiveReferenceExtended[K]>) {
    const result = await request.catch(() => null);
    if (!signal.aborted) onSource(key, result);
  }
  await Promise.all([
    publish('uniprot', fetchUniProtRecord(accession, scopedFetch, timeoutMs)),
    publish('rcsb', fetchRcsbEntry(pdbId, scopedFetch, timeoutMs)),
    publish('alphafold', fetchAlphaFoldPrediction(accession, scopedFetch, timeoutMs)),
    publish('ensembl', fetchEnsemblGenes(geneSymbols, scopedFetch, timeoutMs)),
    publish('ncbi', fetchNcbiGenes(geneSymbols, scopedFetch, timeoutMs)),
    publish('interpro', fetchInterProEntries(accession, scopedFetch, timeoutMs)),
    publish('string', fetchStringNetwork(accession, scopedFetch, timeoutMs)),
    publish('intact', fetchIntactInteractor(accession, scopedFetch, timeoutMs)),
    publish('quickgo', fetchQuickGoAnnotations(accession, scopedFetch, timeoutMs)),
    publish('reactome', fetchReactomeEntries(accession, scopedFetch, timeoutMs)),
  ]);
}
