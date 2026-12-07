import { MIN_SAMPLE_READS } from '../../src/expression.ts'
import { esc } from './html.ts'

export interface TissueShare {
  tissue: string
  label?: string
  isoformReads: number
  canonicalReads: number
  tpmShare: number | null
  psi?: PsiSpread | null
}

export interface PsiSpread {
  samples: number
  low: number
  high: number
}

export interface SharePanel {
  title: string
  subtitle: string
  tissues: TissueShare[]
}

const PANEL = 700
const LABEL = 260
const PLOT = 380
const ROW = 40
const LEGEND_ROW = 32

export function junctionShare({ isoformReads, canonicalReads }: TissueShare) {
  const reads = isoformReads + canonicalReads
  return reads > 0 ? isoformReads / reads : null
}

export function percent(share: number) {
  return share === 0
    ? '0%'
    : share < 0.0001
      ? '<0.01%'
      : `${(100 * share).toFixed(share < 0.01 ? 2 : 0)}%`
}

export function psiRange({ low, high }: PsiSpread) {
  return `${percent(low)}–${percent(high)}`
}

function x(share: number) {
  return LABEL + share * PLOT
}

function diamond(cx: number, cy: number, r: number) {
  return `M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`
}

function panel({ title, subtitle, tissues }: SharePanel, top: number) {
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const bottom = top + tissues.length * ROW
  const grid = ticks
    .map(
      t =>
        `<line x1="${x(t)}" y1="${top - 10}" x2="${x(t)}" y2="${bottom}" stroke="var(--border)" stroke-width="1" /><text x="${x(t)}" y="${bottom + 26}" text-anchor="middle" font-size="16" fill="var(--text-2)">${t * 100}%</text>`,
    )
    .join('')
  const rows = tissues
    .map((t, index) => {
      const y = top + index * ROW + ROW / 2
      const junction = junctionShare(t)
      const tip = `${t.tissue}: junction reads ${junction === null ? 'none' : `${percent(junction)} (${t.isoformReads.toLocaleString()} of ${(t.isoformReads + t.canonicalReads).toLocaleString()})`}; transcript TPM ${t.tpmShare === null ? 'not in GTEx' : percent(t.tpmShare)}${t.psi ? `; middle half of ${t.psi.samples.toLocaleString()} samples ${psiRange(t.psi)}` : ''}`
      return `<g><title>${esc(tip)}</title><rect x="0" y="${y - ROW / 2}" width="${PANEL}" height="${ROW}" fill="transparent" /><text x="${LABEL - 16}" y="${y + 6}" text-anchor="end" font-size="18" fill="var(--text)">${esc(t.label ?? t.tissue)}</text>${
        t.tpmShare !== null
          ? `<path d="${diamond(x(t.tpmShare), y + 7, 9)}" fill="var(--caution)" stroke="var(--surface)" stroke-width="2" />`
          : ''
      }${
        t.psi
          ? `<line x1="${x(t.psi.low)}" y1="${y - 7}" x2="${x(t.psi.high)}" y2="${y - 7}" stroke="var(--interface)" stroke-opacity="0.45" stroke-width="8" stroke-linecap="round" />`
          : ''
      }${
        junction !== null
          ? `<circle cx="${x(junction)}" cy="${y - 7}" r="7" fill="var(--interface)" stroke="var(--surface)" stroke-width="2" />`
          : ''
      }</g>`
    })
    .join('')
  return `<text x="20" y="${top - 96}" font-size="24" font-weight="650" fill="var(--text)">${esc(title)}</text><text x="20" y="${top - 66}" font-size="18" fill="var(--text-2)">${esc(subtitle)}</text>${grid}${rows}`
}

function legend(columns: number) {
  const items = [
    `<circle cx="30" cy="-6" r="7" fill="var(--interface)" stroke="var(--surface)" stroke-width="2" /><text x="46" y="0">reads at the shared splice site that use the isoform’s junction</text>`,
    `<path d="${diamond(30, -6, 9)}" fill="var(--caution)" stroke="var(--surface)" stroke-width="2" /><text x="46" y="0">the isoform’s share of the gene’s median transcript TPM</text>`,
    `<line x1="24" y1="-6" x2="36" y2="-6" stroke="var(--interface)" stroke-opacity="0.45" stroke-width="8" stroke-linecap="round" /><text x="46" y="0">the middle half of samples, each with at least ${MIN_SAMPLE_READS} reads at the splice site</text>`,
  ]
  return {
    rows: Math.ceil(items.length / columns),
    svg: `<g font-size="18" fill="var(--text)">${items
      .map(
        (item, index) =>
          `<g transform="translate(${(index % columns) * PANEL} ${38 + Math.floor(index / columns) * LEGEND_ROW})">${item}</g>`,
      )
      .join('')}</g>`,
  }
}

export function shareChart(panels: SharePanel[]) {
  const key = legend(panels.length)
  const top = 156 + key.rows * LEGEND_ROW
  const rows = Math.max(...panels.map(p => p.tissues.length))
  const height = top + rows * ROW + 60
  const dividers = panels
    .slice(1)
    .map(
      (_, index) =>
        `<line x1="${(index + 1) * PANEL}" y1="${top - 20}" x2="${(index + 1) * PANEL}" y2="${height - 10}" stroke="var(--border)" stroke-width="2" />`,
    )
    .join('')
  return `<svg class="share-chart" viewBox="0 0 ${panels.length * PANEL} ${height}" role="img" aria-label="${esc(`Share of each gene's GTEx reads assigned to an isoform, by tissue, measured two ways: ${panels.map(p => p.title).join(' and ')}`)}">${key.svg}${panels
    .map(
      (p, index) =>
        `<g transform="translate(${index * PANEL} 0)">${panel(p, top)}</g>`,
    )
    .join('')}${dividers}</svg>`
}
