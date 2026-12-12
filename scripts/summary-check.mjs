// Fixed synthetic aggregate fixtures only. No files, user data, retries or backup.
import assert from 'node:assert/strict';
const cases = [[8,50,2,'warn'],[40,25,0,'pass'],[16,37.5,1,'warn']];
for (const [length,gc_percent,ambiguous_count,quality_status] of cases) {
 const row = {record_index:1,length,gc_percent,ambiguous_count,invalid_symbol_count:0,quality_status};
 const input = 'Report only the supplied metrics. State that these summaries cannot identify a cause. Do not infer clinical meaning. '+JSON.stringify({molecule:'DNA',total_records:1,included_records:[row]});
 console.log(JSON.stringify({expected:row,required:'cause unknown, no additional interpretation'}));
 if (!process.argv.includes('--live')) continue;
 const response = await fetch('https://project-ai-gateway.minagayid.workers.dev/v1/chat/completions',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(26000),
  headers:{Origin:'https://genopedia-azure.vercel.app','Content-Type':'application/json'},
  body:JSON.stringify({project:'genopedia',consent:true,groqConsent:false,input})
 });
 assert.equal(response.status,200,'Gateway status '+response.status);
 const {provider,model,choices}=await response.json();
 assert.equal(provider,'cloudflare');
 const answer=choices[0].message.content.trim();
 assert.ok(answer.length);
 console.log(JSON.stringify({provider,model,answer}));
}
