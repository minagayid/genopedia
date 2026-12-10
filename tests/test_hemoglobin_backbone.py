"""Guard the allowlisted human display fixture against provenance or geometry drift."""
import json
import math
import unittest
from pathlib import Path

ASSET = Path(__file__).resolve().parents[1] / 'frontend/src/assets/hemoglobin-backbones.json'

class HemoglobinBackboneTest(unittest.TestCase):
    def test_curated_source_identity(self):
        data = json.loads(ASSET.read_text())
        self.assertEqual(list(data), ['4HHB'])
        self.assertEqual(data['4HHB']['version'], '4.3')
        self.assertEqual(data['4HHB']['sha256'], 'abf382e0fd84b53bd4c08b373d37c0d7fe9fbe1a9a9c3851b2f5f2fbbe627101')
        self.assertEqual(data['4HHB']['license'], 'CC0 1.0')

    def test_expected_four_chains_and_ordered_finite_coordinates(self):
        chains = json.loads(ASSET.read_text())['4HHB']['chains']
        self.assertEqual({k: len(v) for k, v in chains.items()}, {'A': 141, 'B': 146, 'C': 141, 'D': 146})
        for chain in chains.values():
            positions = [p[0] for p in chain]
            self.assertEqual(positions, sorted(set(positions)))
            self.assertTrue(all(len(p) == 4 and all(math.isfinite(x) for x in p) for p in chain))
            contiguous = [math.dist(p[1:], q[1:]) <= 4.5 for p, q in zip(chain, chain[1:]) if q[0] == p[0] + 1]
            self.assertGreater(sum(contiguous), 130)

if __name__ == '__main__':
    unittest.main()
