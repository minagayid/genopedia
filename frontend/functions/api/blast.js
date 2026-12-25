// Cloudflare Pages Function: proxy to NCBI BLAST URLAPI (free, real alignments).
// POST {kind, sequence} -> {rid}; GET ?rid= -> {status: waiting|ready|failed, hits?}
// Research use only. Polling is client-driven at respectful intervals.

const NCBI = 'https://blast.ncbi.nlm.nih.gov/Blast.cgi';
const RID_PATTERN = /^(ebi:)?[A-Za-z0-9-]{6,64}$/;
const EBI = 'https://www.ebi.ac.uk/Tools/services/rest/ncbiblast';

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
      identityPercent: identity <= 100 ? Math.round(identity * 10) / 10 : (alignLen ? Math.round((identity / alignLen) * 1000) / 10 : 0),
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

export async function onRequestPost({ request, env }) {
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

  if (kind === 'protein') {
    // EBI requires a contact email for fair use; kept in a Pages env var, never in code.
    const email = env?.EBI_CONTACT_EMAIL;
    if (!email) return json({ error: 'Protein BLAST is not configured yet (missing EBI contact).' }, 503);
    const form = new URLSearchParams({
      email, program: 'blastp', database: 'uniprotkb_swissprot', stype: 'protein',
      sequence, exp: '10', alignments: '50', scores: '50',
    });
    let text;
    try {
      const response = await fetch(`${EBI}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/plain' },
        body: form.toString(),
      });
      text = (await response.text()).trim();
    } catch {
      return json({ error: 'Could not reach EBI BLAST. Try again in a few minutes.' }, 502);
    }
    if (!/^[A-Za-z0-9-]{6,64}$/.test(text)) {
      return json({ error: 'EBI BLAST did not accept the job (fair-use limit may apply). Try again in a few minutes.' }, 502);
    }
    return json({ rid: `ebi:${text}` });
  }

  const form = new URLSearchParams({
    CMD: 'Put',
    PROGRAM: 'blastn',
    DATABASE: 'nt',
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

export function parseEbiJson(data, queryLength = 0) {
  const hits = (data?.hits ?? []).slice(0, 25).map((hit, index) => {
    const hsp = hit.hit_hsps?.[0] ?? {};
    const alignLen = Number(hsp.hsp_align_len) || 0;
    const identity = Number(hsp.hsp_identity) || 0;
    const queryFrom = Number(hsp.hsp_query_from) || 0;
    const queryTo = Number(hsp.hsp_query_to) || 0;
    return {
      rank: index + 1,
      accession: hit.hit_acc ?? hit.hit_id ?? '',
      title: hit.hit_desc ?? '',
      evalue: Number(hsp.hsp_expect),
      bitScore: Math.round((Number(hsp.hsp_bit_score) || 0) * 10) / 10,
      identityPercent: identity <= 100 ? Math.round(identity * 10) / 10 : (alignLen ? Math.round((identity / alignLen) * 1000) / 10 : 0),
      alignmentLength: alignLen,
      queryCoveragePercent: queryLength
        ? Math.round(((Math.abs(queryTo - queryFrom) + 1) / queryLength) * 1000) / 10
        : 0,
      queryFrom, queryTo,
      hitFrom: Number(hsp.hsp_hit_from) || 0,
      hitTo: Number(hsp.hsp_hit_to) || 0,
    };
  });
  return { program: 'blastp', database: 'uniprotkb_swissprot', hits };
}

export async function onRequestGet({ request }) {
  const rid = new URL(request.url).searchParams.get('rid') ?? '';
  if (!RID_PATTERN.test(rid)) return json({ error: 'Invalid BLAST job id.' }, 400);

  if (rid.startsWith('ebi:')) {
    const jobId = rid.slice(4);
    let status;
    try {
      const response = await fetch(`${EBI}/status/${encodeURIComponent(jobId)}`, { headers: { Accept: 'text/plain' } });
      status = (await response.text()).trim();
    } catch {
      return json({ status: 'failed', rid, message: 'Could not reach EBI BLAST to check the job.' });
    }
    if (status === 'RUNNING' || status === 'PENDING' || status === 'QUEUED') return json({ status: 'waiting', rid });
    if (status !== 'FINISHED') {
      return json({ status: 'failed', rid, message: `EBI BLAST reported this job as ${status.toLowerCase() || 'unknown'}. Submit the search again.` });
    }
    try {
      const response = await fetch(`${EBI}/result/${encodeURIComponent(jobId)}/json`, { headers: { Accept: 'application/json' } });
      const data = await response.json();
      const queryLength = Number(data?.query_len) || 0;
      const { program, database, hits } = parseEbiJson(data, queryLength);
      return json({ status: 'ready', rid, program, database, hits });
    } catch {
      return json({ status: 'failed', rid, message: 'BLAST finished but results could not be downloaded. Submit again.' });
    }
  }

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
