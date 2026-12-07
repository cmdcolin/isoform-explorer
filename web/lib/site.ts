import { jbrowseUrl } from '../../src/links.ts'
import type { Elsewhere } from '../../src/types.ts'

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/')

export const JBROWSE = jbrowseUrl(
  new URL(`${BASE}jbrowse/config.json`, import.meta.env.SITE).href,
)

export const INTERFACE_EXPLORER =
  'https://cmdcolin.github.io/interface-explorer/'

export const GENCODE_BIOTYPES =
  'https://www.gencodegenes.org/pages/biotypes.html'

export const REPOSITORY = 'https://github.com/cmdcolin/isoform-explorer'

export function href(path = '') {
  return `${BASE}${path}`
}

export function geneHref(page: string, isoform?: string) {
  return href(
    `gene/${encodeURIComponent(page)}/${isoform ? `#${encodeURIComponent(isoform)}` : ''}`,
  )
}

export function interfaceExplorerHref(gene: string) {
  return `${INTERFACE_EXPLORER}genes/?q=${encodeURIComponent(gene)}`
}

const uthSearch = (site: string, symbol: string) =>
  `https://${site}/gene_search_result_0.cgi?type=quick_search&QueryType=Symbol&quick_search=${encodeURIComponent(symbol)}`

export function elsewhereLinks({ exonSkipDB, aspdb, appris }: Elsewhere) {
  return [
    ...(exonSkipDB
      ? [
          {
            name: 'ExonSkipDB',
            what: 'exon skips in TCGA and GTEx',
            url: uthSearch('ccsm.uth.edu/ExonSkipDB', exonSkipDB),
          },
        ]
      : []),
    ...(aspdb
      ? [
          {
            name: 'ASpdb',
            what: 'isoform structures',
            url: uthSearch('biodataai.uth.edu/ASpdb', aspdb),
          },
        ]
      : []),
    ...(appris
      ? [
          {
            name: 'APPRIS',
            what: 'principal isoform',
            url: `https://appris.bioinfo.cnio.es/#/database/id/homo_sapiens/${encodeURIComponent(appris)}?as=hg38&sc=ensembl`,
          },
        ]
      : []),
  ]
}
