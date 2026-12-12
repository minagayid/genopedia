import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeMetrics } from '../src/lib/metricSummary.mjs';

const fixture = { identifier:'PRIVATE', raw:'PRIVATE', warnings:['PRIVATE'], length: 12,
  gc_fraction: 0.375, ambiguous_count: 2, invalid_symbols:['PRIVATE'], status:'fail' };
test('private fields never enter the provider prompt', () => {
  const output = summarizeMetrics([fixture], 'DNA');
  assert.deepEqual(output.included_records,[{record_index:1,length:12,gc_percent:37.5,
    ambiguous_count:2,invalid_symbol_count:1,quality_status:'fail'}]);
  assert.doesNotMatch(JSON.stringify(output),/PRIVATE/);
});
test('provider limit is explicit and input stays unchanged', () => {
  const all = Array(7).fill(fixture);
  const result = summarizeMetrics(all, 'RNA');
  assert.equal(result.total_records,7);
  assert.equal(result.included_records.length,5);
  assert.equal(all.length,7);
});
test('invalid fields are rejected instead of being forwarded', () => {
  for (const field of [{status:'PRIVATE'},{length:'PRIVATE'},{ambiguous_count:-1},{gc_fraction:NaN}]) {
    assert.throws(()=>summarizeMetrics([{...fixture,...field}], 'DNA'));
  }
  assert.throws(()=>summarizeMetrics([fixture], 'PRIVATE'));
});
