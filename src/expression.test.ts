import { describe, expect, it } from 'vitest'

import {
  definingJunctions,
  differingIntrons,
  psiSpread,
  quantile,
  readsBySample,
  samplePsi,
  tissueKey,
} from './expression.ts'
import type { Structure } from './types.ts'

function structure(strand: number, exons: [number, number][]): Structure {
  return {
    transcript: 'ENST1.1',
    strand,
    coding: [exons[0]?.[0] ?? 0, exons.at(-1)?.[1] ?? 0],
    exons,
  }
}

function gene(canonical: Structure, isoform: Structure) {
  return {
    canonical: { accession: 'P1-1' },
    locus: 'chr1:1-1000',
    structures: { 'P1-1': canonical, 'P1-2': isoform },
  }
}

describe('definingJunctions', () => {
  it('pairs an exon skip with the canonical intron from the same donor', () => {
    const canonical = structure(1, [
      [100, 200],
      [300, 400],
      [500, 600],
    ])
    const skipping = structure(1, [
      [100, 200],
      [500, 600],
    ])
    expect(definingJunctions(gene(canonical, skipping), 'P1-2')).toEqual({
      chromosome: 'chr1',
      isoform: [201, 499],
      canonical: [201, 299],
      shared: 'donor',
    })
  })

  it('reads the donor at the high end on the minus strand', () => {
    const canonical = structure(-1, [
      [100, 200],
      [300, 400],
    ])
    const later = structure(-1, [
      [100, 250],
      [300, 400],
    ])
    expect(definingJunctions(gene(canonical, later), 'P1-2')).toMatchObject({
      isoform: [251, 299],
      canonical: [201, 299],
      shared: 'donor',
    })
  })

  it('falls back to a shared acceptor, and finds nothing for the canonical', () => {
    const canonical = structure(-1, [
      [100, 200],
      [300, 400],
    ])
    const later = structure(-1, [
      [100, 200],
      [350, 400],
    ])
    expect(definingJunctions(gene(canonical, later), 'P1-2')).toMatchObject({
      isoform: [201, 349],
      shared: 'acceptor',
    })
    expect(
      definingJunctions(gene(canonical, canonical), 'P1-2'),
    ).toBeUndefined()
  })
})

it('parses Snaptron sample counts and matches GTEx tissue names', () => {
  expect(readsBySample(',12:3,40:1')).toEqual([
    [12, 3],
    [40, 1],
  ])
  expect(tissueKey('Cells - EBV-transformed lymphocytes')).toBe(
    tissueKey('Cells_EBV-transformed_lymphocytes'),
  )
})

describe('differingIntrons', () => {
  it('gives all four junctions of a pair of mutually exclusive exons', () => {
    const canonical = structure(1, [
      [100, 200],
      [500, 600],
      [700, 800],
    ])
    const swapped = structure(1, [
      [100, 200],
      [300, 400],
      [700, 800],
    ])
    expect(differingIntrons(gene(canonical, swapped), 'P1-2')).toEqual({
      isoform: [
        [201, 299],
        [401, 699],
      ],
      canonical: [
        [201, 499],
        [601, 699],
      ],
    })
  })
})

describe('samplePsi', () => {
  it('pairs reads by sample and drops samples under the read minimum', () => {
    expect(
      samplePsi(
        [
          [1, 5],
          [2, 2],
          [4, 20],
        ],
        [
          [1, 15],
          [2, 3],
          [3, 10],
        ],
      ),
    ).toEqual([0, 0.25, 1])
  })
})

describe('quantile', () => {
  it('interpolates between sorted values', () => {
    expect(quantile([0, 1, 2, 3], 0.5)).toBe(1.5)
    expect(quantile([0, 1, 2, 3, 4], 0.25)).toBe(1)
  })
})

describe('psiSpread', () => {
  it('is null without samples', () => {
    expect(psiSpread([])).toBeNull()
  })

  it('gives the quartiles and sample count', () => {
    expect(psiSpread([0, 0.5, 1])).toEqual({
      samples: 3,
      low: 0.25,
      high: 0.75,
    })
  })
})
