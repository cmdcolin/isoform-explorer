import { expect, test } from 'vitest'

import {
  JBROWSE,
  elsewhereLinks,
  geneHref,
  href,
  interfaceExplorerHref,
} from './site.ts'

test('a gene link lands on the page, or on one isoform section of it', () => {
  expect(geneHref('TP53')).toBe(href('gene/TP53/'))
  expect(geneHref('TP53', 'P04637-2')).toBe(href('gene/TP53/#P04637-2'))
  expect(geneHref('HLA-A_P04439')).toBe(href('gene/HLA-A_P04439/'))
})

test('outside links name our JBrowse config and the sibling gene search', () => {
  expect(JBROWSE).toMatch(/^https:\/\/jbrowse\.org\/code\/jb2\/main\/\?config=/)
  expect(decodeURIComponent(JBROWSE)).toContain(
    `${href('jbrowse/config.json')}`,
  )
  expect(interfaceExplorerHref('TP53')).toBe(
    'https://cmdcolin.github.io/interface-explorer/genes/?q=TP53',
  )
})

test('other resources link only where the gene is listed, each by the id it takes', () => {
  expect(elsewhereLinks({})).toEqual([])
  expect(
    elsewhereLinks({
      exonSkipDB: 'CD19',
      aspdb: 'CD19',
      appris: 'ENSG00000177455',
    }).map(l => [l.name, l.url]),
  ).toEqual([
    [
      'ExonSkipDB',
      'https://ccsm.uth.edu/ExonSkipDB/gene_search_result_0.cgi?type=quick_search&QueryType=Symbol&quick_search=CD19',
    ],
    [
      'ASpdb',
      'https://biodataai.uth.edu/ASpdb/gene_search_result_0.cgi?type=quick_search&QueryType=Symbol&quick_search=CD19',
    ],
    [
      'APPRIS',
      'https://appris.bioinfo.cnio.es/#/database/id/homo_sapiens/ENSG00000177455?as=hg38&sc=ensembl',
    ],
  ])
})
