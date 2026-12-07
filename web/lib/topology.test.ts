import { expect, test } from 'vitest'

import { gene } from './data.ts'
import { nTerminusFigure } from './topology.ts'

const record = gene('F2RL2')
const isoform = record.isoforms.find(i => i.accession === 'O00254-2')

test('the PAR3 drawing labels the N-terminal features from UniProt', () => {
  const svg = isoform ? nTerminusFigure(record, isoform) : ''
  expect(svg).toContain('signal peptide, 1–21')
  expect(svg).toContain('propeptide, 22–38')
  expect(svg).toContain('thrombin site, 38–39')
  expect(svg).toContain('95–120, then 6 more helices')
})

test('isoform 2 lacks residues 1–22 and starts at 23', () => {
  const svg = isoform ? nTerminusFigure(record, isoform) : ''
  expect(svg).toContain('absent: 1–22')
  expect(svg).toContain('1–22 not in isoform 2')
  expect(svg).toContain('propeptide, 23–38')
  expect(svg).toContain('starts at 23')
  expect(svg).toContain('drawn on the canonical’s UniProt topology')
})
