// Cloudflare Pages Function: proxy to NCBI BLAST URLAPI (free, real alignments).
// POST {kind, sequence} -> {rid}; GET ?rid= -> {status: waiting|ready|failed, hits?}
// Research use only. Polling is client-driven at respectful intervals.

const NCBI = 'https://blast.ncbi.nlm.nih.gov/Blast.cgi';
const RID_PATTERN = /^[A-Z0-9-]{6,32}$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function tag(xml, name) {
  const match = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return match ? match[1].trim() : '';
}

function decodeEntities(text) {
  return text
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

export function parseBlastXml(xml) {
  const program = tag(xml, 'BlastOutput_program');
  const database = tag(xml, 'BlastOutput_db');
  const queryLength = Number(tag(xml, 'BlastOutput_query-len')) || 0;
  const hits = [];
  const hitBlocks = xml.split('<Hit>').slice(1);
  for (const block of hitBlocks.slice(0, 25)) {
    const accession = decodeEntities(tag(block, 'Hit_accession') || tag(block, 'Hit_id'));
    const title = decodeEntities(tag(block, 'Hit_def'));
    const hsp = block.split('<Hsp>')[1] ?? '';
    const identity = Number(tag(hsp, 'Hsp_identity')) || 0;
    const alignLen = Number(tag(hsp, 'Hsp_align-len')) || 0;
    const queryFrom = Number(tag(hsp, 'Hsp_query-from')) || 0;
    const queryTo = Number(tag(hsp, 'Hsp_query-to')) || 0;
    hits.push({
      rank: hits.length + 1,
      accession,
      title,
      evalue: Number(tag(hsp, 'Hsp_evalue')),
      bitScore: Math.round((Number(tag(hsp, 'Hsp_bit-score')) || 0) * 10) / 10,
      identityPercent: alignLen ? Math.round((identity / alignLen) * 1000) / 10 : 0,
      alignmentLength: alignLen,
      queryCoveragePercent: queryLength
        ? Math.round(((Math.abs(queryTo - queryFrom) + 1) / queryLength) * 1000) / 10
        : 0,
      queryFrom,
      queryTo,
      hitFrom: Number(tag(hsp, 'Hsp_hit-from')) || 0,
      hitTo: Number(tag(hsp, 'Hsp_hit-to')) || 0,
    });
  }
  return { program, database, hits };
}

export async function onRequestPost({ request }) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }
  const kind = payload?.kind;
  const sequence = typeof payload?.sequence === 'string' ? payload.sequence.toUpperCase() : '';
  if (kind !== 'nucleotide' && kind !== 'protein') return json({ error: 'Unknown sequence kind.' }, 400);
  const alphabet = kind === 'protein' ? /^[ACDEFGHIKLMNPQRSTVWYBXZJUO]+$/ : /^[ACGTNRYWSKMBDHV]+$/;
  const min = kind === 'protein' ? 15 : 20;
  const max = kind === 'protein' ? 5000 : 10000;
  if (!alphabet.test(sequence) || sequence.length < min || sequence.length > max) {
    return json({ error: 'Sequence failed validation. Check the alphabet and length, then try again.' }, 400);
  }

  const form = new URLSearchParams({
    CMD: 'Put',
    PROGRAM: kind === 'protein' ? 'blastp' : 'blastn',
    DATABASE: kind === 'protein' ? 'swissprot' : 'nt',
    QUERY: sequence,
    EXPECT: '10',
    HITLIST_SIZE: '25',
    FILTER: 'L',
  });
  let text;
  try {
    const response = await fetch(NCBI, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    text = await response.text();
  } catch {
    return json({ error: 'Could not reach NCBI BLAST. Try again in a few minutes.' }, 502);
  }
  const rid = text.match(/RID\s*=\s*([A-Z0-9-]+)/)?.[1];
  if (!rid) {
    return json({ error: 'NCBI BLAST did not accept the job (queue may be busy). Try again in a few minutes.' }, 502);
  }
  return json({ rid });
}

export async function onRequestGet({ request }) {
  const rid = new URL(request.url).searchParams.get('rid') ?? '';
  if (!RID_PATTERN.test(rid)) return json({ error: 'Invalid BLAST job id.' }, 400);

  let info;
  try {
    const response = await fetch(`${NCBI}?CMD=Get&FORMAT_OBJECT=SearchInfo&RID=${encodeURIComponent(rid)}`);
    info = await response.text();
  } catch {
    return json({ status: 'failed', rid, message: 'Could not reach NCBI BLAST to check the job.' });
  }
  if (/Status=WAITING/.test(info)) return json({ status: 'waiting', rid });
  if (/Status=FAILED|Status=UNKNOWN/.test(info)) {
    return json({ status: 'failed', rid, message: 'NCBI BLAST reported this job as failed or expired. Submit the search again.' });
  }
  if (!/Status=READY/.test(info)) return json({ status: 'waiting', rid });

  let xml;
  try {
    const response = await fetch(`${NCBI}?CMD=Get&FORMAT_TYPE=XML&RID=${encodeURIComponent(rid)}`);
    xml = await response.text();
  } catch {
    return json({ status: 'failed', rid, message: 'BLAST finished but results could not be downloaded. Submit again.' });
  }
  if (!xml.includes('<BlastOutput>')) {
    return json({ status: 'failed', rid, message: 'BLAST results were not in the expected format. Submit again.' });
  }
  const { program, database, hits } = parseBlastXml(xml);
  return json({ status: 'ready', rid, program, database, hits });
}
