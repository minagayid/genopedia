import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLiveReferenceSources } from '../frontend/src/lib/proteinLiveSources.ts';

const uniprot = Response.json({
  proteinDescription:{recommendedName:{fullName:{value:'Fixture human hemoglobin'}}},
  organism:{scientificName:'Homo sapiens'}, uniProtkbId:'HBA_HUMAN', entryType:'reviewed',
});
const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};
const unavailable = () => new Response(null, {status:503});
const nextTick = () => new Promise(resolve => setImmediate(resolve));

test('UniProt settles before Reactome and persists through its failure', async () => {
  const hold = deferred(), updates = new Map();
  const loading = loadLiveReferenceSources('P69905', ['HBA1'], '4HHB', (k,v) => updates.set(k,v),
    new AbortController().signal, async url => {
      if (url.includes('reactome.org')) return hold.promise;
      if (url.includes('rest.uniprot.org')) return uniprot.clone();
      if (url.includes('alphafold.ebi.ac.uk')) return new Response(null,{status:404});
      return unavailable();
    });
  await nextTick();
  try {
    assert.equal(updates.get('uniprot')?.status,'ok');
    assert.equal(updates.get('alphafold')?.status,'not_found');
    assert.equal(updates.has('reactome'),false);
  } finally {
    hold.resolve(unavailable());
    await loading;
  }
  assert.equal(updates.get('reactome')?.status,'unavailable');
  assert.equal(updates.get('uniprot')?.proteinName,'Fixture human hemoglobin');
  assert.equal(updates.size,10);
});

test('abort reaches all outstanding fetches and fences late responses', async () => {
  const hold = deferred(), signals = [], updates = [];
  const controller = new AbortController();
  const loading = loadLiveReferenceSources('P69905', ['HBA1'], '4HHB', (...a) => updates.push(a),
    controller.signal, async (_url, init) => { signals.push(init.signal); return hold.promise; });
  assert.ok(signals.length>=10);
  controller.abort();
  assert.ok(signals.every(s => s.aborted));
  hold.resolve(unavailable());
  await loading;
  assert.deepEqual(updates, []);
});

test('one provider timeout does not delay or erase other providers', async () => {
  const updates = new Map();
  await loadLiveReferenceSources('P69905', ['HBA1'], '4HHB', (k,v) => updates.set(k,v),
    new AbortController().signal, async (url, options) => {
      if (url.includes('rest.uniprot.org')) return uniprot.clone();
      if (url.includes('reactome.org')) return new Promise((_,reject) =>
        options.signal.addEventListener('abort', () => reject(options.signal.reason), { once:true }));
      return unavailable();
    }, 35);
  assert.equal(updates.get('reactome')?.status,'unavailable');
  assert.equal(updates.get('uniprot')?.status,'ok');
});

test('older browsers preserve both timeouts and record cancellation', async () => {
  const modern = AbortSignal.any;
  try {
    AbortSignal.any = undefined;
    const controller = new AbortController(), seen = [];
    const complete = loadLiveReferenceSources('P69905', ['HBA1'], '4HHB', (...args) => seen.push(args),
      controller.signal, async (_url, {signal}) => new Promise((_,reject) =>
        signal.addEventListener('abort', () => reject(signal.reason), {once:true})));
    controller.abort();
    await complete;
    assert.deepEqual(seen,[]);
  } finally {
    AbortSignal.any = modern;
  }
});
