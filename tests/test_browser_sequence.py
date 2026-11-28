"""Check the browser-only implementation against the Python sequence engine."""
import json
import shutil
import subprocess
import unittest
from pathlib import Path

from genopedia.core import SequenceAnalyzer, SequenceRecord

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(shutil.which('node'), 'Node.js is required for browser parity tests')
class BrowserSequenceTests(unittest.TestCase):
    def browser(self, sequence, molecule='DNA'):
        script = """import {inspectSequences} from './frontend/src/lib/sequence.mjs';
let input=''; for await (const chunk of process.stdin) input += chunk;
const value=JSON.parse(input); try { console.log(JSON.stringify({result:inspectSequences(value.sequence,value.molecule)})); }
catch(e) { console.log(JSON.stringify({error:e.message})); }"""
        result = subprocess.run(['node', '--input-type=module', '-e', script], cwd=ROOT,
                                input=json.dumps({'sequence': sequence, 'molecule': molecule}),
                                text=True, capture_output=True, check=True)
        return json.loads(result.stdout)

    def test_synthetic_multirecord_fasta_matches_python_core(self):
        text = '>alpha\nATGCGTNN\n>beta\nAACGTX\n'
        result = self.browser(text)['result']
        self.assertEqual(len(result), 2)
        for actual, identifier, sequence in zip(result, ['alpha', 'beta'], ['ATGCGTNN', 'AACGTX']):
            expected = SequenceAnalyzer().quality_control(SequenceRecord(identifier, sequence)).to_dict()
            for key in ['identifier', 'length', 'gc_fraction', 'ambiguous_count', 'invalid_symbols', 'status', 'warnings']:
                self.assertEqual(actual[key], expected[key], key)
        self.assertEqual(result[0]['length'], 8)
        self.assertEqual(result[0]['gc_fraction'], 0.5)
        self.assertEqual(result[0]['ambiguous_count'], 2)
        self.assertEqual(result[0]['status'], 'warn')

    def test_raw_rna_matches_python_core(self):
        actual = self.browser('aug ccn ry', 'RNA')['result'][0]
        expected = SequenceAnalyzer().quality_control(SequenceRecord('sequence', 'aug ccn ry'), molecule='RNA').to_dict()
        for key in ['identifier', 'length', 'gc_fraction', 'ambiguous_count', 'invalid_symbols', 'status', 'warnings']:
            self.assertEqual(actual[key], expected[key], key)

    def test_rejects_invalid_fasta_and_excessive_input(self):
        self.assertIn('header', self.browser('ACGT\n>second\nGC')['error'])
        self.assertIn('100,000', self.browser('A' * 100001)['error'])
        self.assertIn('100 FASTA records', self.browser(''.join(f'>x{i}\nA\n' for i in range(101)))['error'])


if __name__ == '__main__':
    unittest.main()
