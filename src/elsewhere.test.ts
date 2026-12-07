import { describe, expect, it } from 'vitest'

import {
  apprisGenes,
  aspdbSymbols,
  elsewhereOf,
  firstColumn,
} from './elsewhere.ts'

describe('gene lists', () => {
  it('reads ExonSkipDB symbols from the first column', () => {
    expect([
      ...firstColumn(
        'TP53\tENST1\t1\t2\tIn-frame\nTP53\tENST1\t3\t4\tFrame-shift\nCD19\tENST2\n',
      ),
    ]).toEqual(['TP53', 'CD19'])
  })

  it('maps ASpdb accessions to symbols', () => {
    expect([
      ...aspdbSymbols('P15391\tCD19\tP15391-1\nA0AV96\tRBM47\n'),
    ]).toEqual([
      ['P15391', 'CD19'],
      ['A0AV96', 'RBM47'],
    ])
  })

  it('reads APPRIS gene ids after the header', () => {
    expect([
      ...apprisGenes(
        'Gene name\tGene ID\nTP53\tENSG00000141510\tENST1\nTP53\tENSG00000141510\tENST2\n',
      ),
    ]).toEqual(['ENSG00000141510'])
  })
})

describe('elsewhereOf', () => {
  it('links only the resources that list the gene, and drops proteins with none', () => {
    expect(
      elsewhereOf(
        [
          {
            gene: 'TP53',
            accession: 'P04637',
            ensemblGenes: ['ENSG00000141510.20'],
          },
          {
            gene: 'CD19',
            accession: 'P15391',
            ensemblGenes: ['ENSG00000177455.15'],
          },
          { gene: 'NONE', accession: 'Q00000', ensemblGenes: [] },
        ],
        new Set(['TP53', 'CD19']),
        new Map([['P15391', 'CD19']]),
        new Set(['ENSG00000141510']),
      ),
    ).toEqual({
      P04637: { exonSkipDB: 'TP53', appris: 'ENSG00000141510' },
      P15391: { exonSkipDB: 'CD19', aspdb: 'CD19' },
    })
  })
})
