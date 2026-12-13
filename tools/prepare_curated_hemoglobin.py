"""Generate the display-only C-alpha backbone snapshot from the curated 4HHB coordinate snapshot."""
import hashlib
import json
import sys
from pathlib import Path

SOURCES = [
    ('4HHB', '4HHB.pdb', '4.3', 'https://files.rcsb.org/download/4HHB.pdb',
     'https://www.rcsb.org/structure/4HHB', {'A': 141, 'B': 146, 'C': 141, 'D': 146}, 'CC0 1.0'),
]

def extract(folder):
    output = {}
    for identifier, file, version, coordinates, source, expected, license_ in SOURCES:
        original = (folder / file).read_bytes()
        pdb = original.decode('ascii').splitlines()
        if identifier == '4HHB':
            if not pdb[0].startswith('HEADER') or pdb[0][62:66] != identifier:
                raise ValueError('Not the expected curated PDB entry')
        chains, seen = {}, set()
        for line in pdb:
            if not line.startswith('ATOM  ') or line[12:16].strip() != 'CA' or line[16] not in (' ', 'A'):
                continue
            chain, residue = line[21], line[22:27]
            if (chain, residue) in seen:
                continue
            seen.add((chain, residue))
            if residue[-1] != ' ':
                raise ValueError(f'Unexpected insertion code {identifier} {chain} {residue!r}')
            vals = [float(line[idx:idx+8]) for idx in (30, 38, 46)]
            chains.setdefault(chain, []).append([int(residue), *vals])
        if {k: len(v) for k, v in chains.items()} != expected:
            raise ValueError(f'Unexpected residue counts in {identifier}')
        output[identifier] = dict(version=version, url=source, coordinates=coordinates, license=license_,
                                  sha256=hashlib.sha256(original).hexdigest(), chains=chains)
    return output

if __name__ == '__main__':
    archive = extract(Path(sys.argv[1]))
    print(json.dumps(archive, separators=(',', ':'), allow_nan=False))
