import type { GeneRecord } from '../../src/types.ts'
import { esc } from './html.ts'

export interface Mrna {
  refseq: string
  length: number
  start: number
  stop: number
  uorf: [number, number]
  polyA: number
}

const WIDTH = 1200
const LEFT = 90
const RIGHT = 1080
const LINE = 196
const FIRST_BAR = 312
const BAR_STEP = 76
const BAR = 24
const COUNTS = ['', 'one', 'two', 'three', 'four', 'five']

export function startCodons(
  record: GeneRecord,
  mrna: Mrna,
  names: Record<string, string>,
) {
  return [
    {
      name: names[record.canonical.accession] ?? record.canonical.name,
      accession: record.canonical.accession,
      first: 1,
      length: record.length,
    },
    ...record.isoforms
      .filter(
        i =>
          i.edits.length === 1 &&
          i.edits[0]?.start === 1 &&
          i.edits[0].added === 0,
      )
      .map(i => ({
        name: names[i.accession] ?? i.name,
        accession: i.accession,
        first: (i.edits[0]?.end ?? 0) + 1,
        length: i.length,
      })),
  ].map(form => ({ ...form, base: mrna.start + 3 * (form.first - 1) }))
}

function ribosome(x: number) {
  return `<ellipse cx="${x}" cy="${LINE - 15}" rx="17" ry="13" fill="var(--surface-2)" stroke="var(--text-2)" stroke-width="2" /><ellipse cx="${x}" cy="${LINE + 10}" rx="14" ry="8" fill="var(--surface-2)" stroke="var(--text-2)" stroke-width="2" />`
}

export function startCodonsFigure(
  record: GeneRecord,
  mrna: Mrna,
  names: Record<string, string>,
) {
  const forms = startCodons(record, mrna, names)
  const x = (base: number) =>
    LEFT + ((base - 1) / (mrna.length - 1)) * (RIGHT - LEFT)
  const residueX = (residue: number) => x(mrna.start + 3 * (residue - 1))
  const named = (pattern: RegExp) =>
    record.features.find(
      f => pattern.test(f.description) || pattern.test(f.type),
    )
  const marks = [
    { feature: named(/9aaTAD/), label: '9aaTAD' },
    { feature: named(/^bZIP$/), label: 'bZIP' },
  ]
  const strand = `<line x1="${x(1)}" y1="${LINE}" x2="${x(mrna.polyA)}" y2="${LINE}" stroke="var(--text-2)" stroke-width="4" /><line x1="${x(mrna.start)}" y1="${LINE}" x2="${x(mrna.stop)}" y2="${LINE}" stroke="var(--text)" stroke-width="9" stroke-linecap="butt" /><circle cx="${x(1) - 14}" cy="${LINE}" r="12" fill="var(--text-2)" /><text x="${x(1) - 14}" y="${LINE + 40}" class="small">cap</text><text x="${x(mrna.polyA) + 8}" y="${LINE + 6}" class="tail">AAAAAA</text><path d="M${x(mrna.uorf[0])} ${LINE + 24} v8 H${x(mrna.uorf[1])} v-8" fill="none" stroke="var(--text-2)" stroke-width="2" /><text x="${x(mrna.start) - 22}" y="${LINE + 44}" class="small" style="text-anchor: end">uORF, ${(mrna.uorf[1] - mrna.uorf[0] + 1) / 3 - 1} codons</text><text x="${x(mrna.stop)}" y="${LINE + 40}" class="small">stop</text>`
  const ribosomes = forms
    .map(
      (form, k) =>
        `${ribosome(x(form.base))}<text x="${x(form.base)}" y="${LINE - 40 - (k % 2) * 24}" class="flag">M${form.first}</text>`,
    )
    .join('')
  const connectors = forms
    .map(
      (form, k) =>
        `<line x1="${x(form.base)}" y1="${LINE + 20}" x2="${x(form.base)}" y2="${FIRST_BAR + k * BAR_STEP - BAR / 2}" stroke="var(--text-2)" stroke-width="1.5" stroke-dasharray="3 5" />`,
    )
    .join('')
  const longest = forms[0]
  const bars = forms
    .map((form, k) => {
      const y = FIRST_BAR + k * BAR_STEP
      const top = y - BAR / 2
      const lacking =
        longest && form.first > longest.first
          ? `<rect x="${x(longest.base)}" y="${top}" width="${x(form.base) - x(longest.base)}" height="${BAR}" fill="var(--caution)" fill-opacity="0.12" stroke="var(--caution)" stroke-width="2" stroke-dasharray="5 4" />`
          : ''
      const lackingLabel =
        longest && form.first - longest.first > 60
          ? `<text x="${x(longest.base) + 10}" y="${y + 5}" class="lack">residues ${longest.first}–${form.first - 1}</text>`
          : ''
      const domains = marks
        .map(({ feature, label }) => {
          const from = feature ? residueX(feature.start) : 0
          const width = feature
            ? Math.max(6, residueX(feature.end + 1) - from)
            : 0
          const middle = from + width / 2
          return feature
            ? feature.start >= form.first
              ? `<rect x="${from}" y="${top}" width="${width}" height="${BAR}" fill="var(--text-2)" /><text x="${middle}" y="${top - 8}" class="small">${esc(label)}</text>`
              : `<rect x="${from}" y="${top + 3}" width="${width}" height="${BAR - 6}" fill="none" stroke="var(--caution)" stroke-width="2" /><text x="${middle}" y="${top - 8}" class="small lacks">no ${esc(label)}</text>`
            : ''
        })
        .join('')
      return `${lacking}<rect x="${x(form.base)}" y="${top}" width="${x(mrna.stop) - x(form.base)}" height="${BAR}" fill="var(--chain)" />${lackingLabel}${domains}<text x="${x(longest?.base ?? form.base) - 14}" y="${y - 3}" class="name">${esc(form.name)}</text><text x="${x(longest?.base ?? form.base) - 14}" y="${y + 17}" class="count">${form.length} residues</text>`
    })
    .join('')
  const height = FIRST_BAR + (forms.length - 1) * BAR_STEP + 44
  return `<svg class="start-codons-figure" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-label="${esc(`One ${record.gene} mRNA with ${forms.length} start codons, a ribosome on each, and the ${forms.length} proteins they make drawn to scale below, each shorter one outlined where it lacks the start of the longest`)}"><style>
.start-codons-figure text { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; text-anchor: middle; }
.start-codons-figure .title { font-size: 28px; font-weight: 650; fill: var(--text); text-anchor: start; }
.start-codons-figure .subtitle { font-size: 18px; fill: var(--text-2); text-anchor: start; }
.start-codons-figure .small { font-size: 16px; fill: var(--text-2); }
.start-codons-figure .tail { font-size: 18px; font-weight: 600; fill: var(--text-2); text-anchor: start; letter-spacing: 1px; }
.start-codons-figure .flag { font-size: 17px; font-weight: 600; fill: var(--text-2); }
.start-codons-figure .name { font-size: 20px; font-weight: 700; fill: var(--text); text-anchor: end; }
.start-codons-figure .count { font-size: 15px; fill: var(--text-2); text-anchor: end; }
.start-codons-figure .lack { font-size: 15px; font-weight: 600; fill: var(--caution); text-anchor: start; }
.start-codons-figure .lacks { fill: var(--caution); font-weight: 600; }
</style><text x="40" y="52" class="title">One ${esc(record.gene)} mRNA, ${COUNTS[forms.length] ?? forms.length} start codons</text><text x="40" y="84" class="subtitle">RefSeq ${esc(mrna.refseq)}, ${mrna.length.toLocaleString()} bases, to scale; the proteins below are aligned codon by codon</text>${strand}${connectors}${bars}${ribosomes}</svg>`
}
