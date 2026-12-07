import { join } from 'node:path'

import { getText } from './cache.ts'
import { list, readJson, record, text, writeJson } from './json.ts'
import { DATA, SITE_DATA } from './paths.ts'
import { ELSEWHERE } from './types.ts'
import type { Elsewhere } from './types.ts'

const EXON_SKIP_DB = 'https://ccsm.uth.edu/ExonSkipDB/tables'
const EXON_SKIP_TABLES = [
  'exon_skip_annotated_with_transcript_4sitematch_with_gsymbol_all_ORF.txt',
  'gtex_exon_skip_annotated_with_transcript_4sitematch_with_gsymbol_all_ORF.txt',
]
const ASPDB = 'https://biodataai.uth.edu/ASpdb/tables/AS_event_info.txt'
const APPRIS =
  'https://apprisws.bioinfo.cnio.es/pub/current_release/datafiles/homo_sapiens/GRCh38/appris_data.principal.txt'

function columns(table: string) {
  return table
    .split('\n')
    .filter(line => line.trim())
    .map(line => line.split('\t'))
}

export function firstColumn(table: string) {
  return new Set(columns(table).flatMap(([first]) => (first ? [first] : [])))
}

export function aspdbSymbols(table: string) {
  return new Map(
    columns(table).flatMap(([accession, symbol]) =>
      accession && symbol ? [[accession, symbol] as const] : [],
    ),
  )
}

export function apprisGenes(table: string) {
  return new Set(
    columns(table)
      .slice(1)
      .flatMap(([, ensg]) => (ensg ? [ensg] : [])),
  )
}

const unversioned = (id: string) => id.split('.')[0] ?? id

export function elsewhereOf(
  proteins: { gene: string; accession: string; ensemblGenes: string[] }[],
  exonSkipped: Set<string>,
  aspdb: Map<string, string>,
  appris: Set<string>,
) {
  return Object.fromEntries(
    proteins.flatMap(({ gene, accession, ensemblGenes }) => {
      const aspdbSymbol = aspdb.get(accession)
      const ensg = ensemblGenes.map(unversioned).find(id => appris.has(id))
      const links: Elsewhere = {
        ...(exonSkipped.has(gene) ? { exonSkipDB: gene } : {}),
        ...(aspdbSymbol ? { aspdb: aspdbSymbol } : {}),
        ...(ensg ? { appris: ensg } : {}),
      }
      return Object.keys(links).length > 0 ? [[accession, links] as const] : []
    }),
  )
}

if (import.meta.main) {
  const proteins = list(readJson(join(SITE_DATA, 'index.json')))
    .map(record)
    .map(row => {
      const page = text(row.page) ?? ''
      const gene = record(readJson(join(SITE_DATA, 'genes', `${page}.json`)))
      return {
        gene: text(row.gene) ?? '',
        accession: text(row.accession) ?? '',
        ensemblGenes: list(gene.ensemblGenes).flatMap(id => text(id) ?? []),
      }
    })
  const exonSkipTables = await Promise.all(
    EXON_SKIP_TABLES.map(table =>
      getText(
        `${EXON_SKIP_DB}/${table}`,
        join(DATA, 'elsewhere', `${table}.gz`),
      ),
    ),
  )
  const elsewhere = elsewhereOf(
    proteins,
    new Set(exonSkipTables.flatMap(table => [...firstColumn(table)])),
    aspdbSymbols(await getText(ASPDB, join(DATA, 'elsewhere', 'aspdb.txt.gz'))),
    apprisGenes(
      await getText(APPRIS, join(DATA, 'elsewhere', 'appris.txt.gz')),
    ),
  )
  writeJson(join(SITE_DATA, ELSEWHERE), elsewhere)
  const links = Object.values(elsewhere)
  console.log(
    `${links.length} of ${proteins.length} proteins: ExonSkipDB ${links.filter(l => l.exonSkipDB).length}, ASpdb ${links.filter(l => l.aspdb).length}, APPRIS ${links.filter(l => l.appris).length}`,
  )
}
