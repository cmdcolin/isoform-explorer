import type { GeneRecord } from '../../src/types.ts'
import { contactStates, isoformLabel, sharedContacts } from './epitope.ts'
import type { Structure } from './epitope.ts'
import { esc } from './html.ts'
import { editEffects, mergeRuns, span } from './loss.ts'
import type { Run } from './loss.ts'

const WIDTH = 1400
const HEIGHT = 800
const LEFT = 330
const RIGHT = 1370
const TICKS = 196
const FIRST_ROW = 262
const ROW = 100
const BAR = 30
const TICK = 46

export interface Binder {
  pdb: string
  name: string
  tone: string
}

export function contactGridFigure(
  record: GeneRecord,
  structures: Structure[],
  binders: Binder[],
) {
  const unit = (RIGHT - LEFT) / record.length
  const from = (residue: number) => LEFT + (residue - 1) * unit
  const to = (residue: number) => LEFT + residue * unit
  const mid = ([start, end]: Run) => (from(start) + to(end)) / 2
  const runRect = (
    [start, end]: Run,
    y: number,
    height: number,
    fill: string,
  ) =>
    `<rect x="${from(start)}" y="${y - height / 2}" width="${Math.max(to(end) - from(start), 3)}" height="${height}" fill="${fill}" />`
  const blocks = binders.flatMap(binder => {
    const structure = structures.find(s => s.pdb === binder.pdb)
    return structure ? [{ ...binder, ...sharedContacts(structure.copies) }] : []
  })
  const forms = [
    { name: `${record.canonical.name} (canonical)`, isoform: null, gaps: [] },
    ...record.isoforms.map(isoform => ({
      name: isoformLabel(isoform),
      isoform,
      gaps: mergeRuns(editEffects(isoform).flatMap(effect => effect.absent)),
    })),
  ]
  const lastRow = FIRST_ROW + (forms.length - 1) * ROW
  const domains = record.features.filter(f => f.type === 'Domain')
  const membrane = record.features
    .filter(f => f.type === 'Transmembrane')
    .map(
      f =>
        `<rect x="${from(f.start)}" y="${TICKS - TICK / 2}" width="${to(f.end) - from(f.start)}" height="${lastRow - TICKS + TICK / 2 + BAR}" fill="var(--chain)" opacity="0.35" /><text x="${to(f.end) + 8}" y="${TICKS + 6}" class="small left">membrane</text>`,
    )
    .join('')
  const scale = [1, ...Array.from({ length: 8 }, (_, i) => (i + 1) * 100)]
    .filter(residue => residue < record.length - 40)
    .concat(record.length)
    .map(
      residue =>
        `<line x1="${mid([residue, residue])}" y1="${lastRow + 62}" x2="${mid([residue, residue])}" y2="${lastRow + 70}" stroke="var(--text-2)" stroke-width="1.5" /><text x="${mid([residue, residue])}" y="${lastRow + 92}" class="small">${residue}</text>`,
    )
    .join('')
  const axis = `<line x1="${LEFT}" y1="${lastRow + 62}" x2="${RIGHT}" y2="${lastRow + 62}" stroke="var(--border)" stroke-width="1.5" />${scale}<text x="${LEFT - 16}" y="${lastRow + 92}" class="small right">residue</text>`
  const contactRuns = blocks.map(block => ({
    ...block,
    runs: mergeRuns(block.contacts.map((p): Run => [p, p])),
  }))
  const guides = contactRuns
    .flatMap(block =>
      block.runs.map(run =>
        runRect(
          run,
          (TICKS + lastRow) / 2,
          lastRow - TICKS,
          `color-mix(in srgb, var(--${block.tone}) 18%, transparent)`,
        ),
      ),
    )
    .join('')
  const ticks = contactRuns
    .map(block => {
      const first = block.runs[0] ?? [0, 0]
      const last = block.runs.at(-1) ?? first
      const centre = (from(first[0]) + to(last[1])) / 2
      return `${block.runs.map(run => runRect(run, TICKS, TICK, `var(--${block.tone})`)).join('')}<text x="${centre}" y="${TICKS - 58}" class="binder" fill="var(--${block.tone})">${esc(block.name)}</text><text x="${centre}" y="${TICKS - 34}" class="small">${esc(`${block.contacts.length} contacts, ${span(first[0], last[1])}`)}</text>`
    })
    .join('')
  const rows = forms
    .map((form, r) => {
      const y = FIRST_ROW + r * ROW
      const lacks = (residue: number) =>
        form.gaps.some(([start, end]) => residue >= start && residue <= end)
      const boxes = domains
        .map(
          (f, i) =>
            `<rect x="${from(f.start)}" y="${y - BAR / 2}" width="${to(f.end) - from(f.start)}" height="${BAR}" rx="9" fill="var(--chain)" />${r === 0 ? `<text x="${mid([f.start, f.end])}" y="${y + BAR / 2 + 24}" class="domain">d${i + 1}</text>` : ''}`,
        )
        .join('')
      const kept = contactRuns
        .flatMap(block =>
          mergeRuns(
            block.contacts
              .filter(residue => !lacks(residue))
              .map((p): Run => [p, p]),
          ).map(run => runRect(run, y, BAR + 14, `var(--${block.tone})`)),
        )
        .join('')
      const gaps = form.gaps
        .map(
          run =>
            `${runRect(run, y, BAR + 6, 'var(--caution)')}<text x="${mid(run)}" y="${y + BAR / 2 + 24}" class="gap">${esc(`lacks ${span(...run)}`)}</text>`,
        )
        .join('')
      const counts = blocks
        .map(block => {
          const present = form.isoform
            ? contactStates(block.contacts, block.observed, form.isoform)
                .present
            : block.contacts.length
          return `<tspan fill="var(--${block.tone})" font-weight="700">${present} of ${block.contacts.length}</tspan>`
        })
        .join('<tspan>  ·  </tspan>')
      return `<text x="40" y="${y - 2}" class="row">${esc(form.name)}</text><text x="40" y="${y + 24}" class="small left">${counts}</text><line x1="${from(1)}" y1="${y}" x2="${to(record.length)}" y2="${y}" stroke="var(--chain)" stroke-width="6" />${boxes}${kept}${gaps}`
    })
    .join('')
  return `<svg class="contact-grid-figure" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${esc(`${record.gene} on one residue axis with its Ig-like domains, ticks at the residues within 5 Å of two antibodies, and a bar per isoform with the residues it lacks in orange`)}"><style>
.contact-grid-figure text { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; text-anchor: middle; }
.contact-grid-figure .title { font-size: 28px; font-weight: 650; fill: var(--text); text-anchor: start; }
.contact-grid-figure .subtitle { font-size: 18px; fill: var(--text-2); text-anchor: start; }
.contact-grid-figure .domain { font-size: 16px; font-weight: 600; fill: var(--text); }
.contact-grid-figure .binder { font-size: 22px; font-weight: 700; }
.contact-grid-figure .small { font-size: 16px; fill: var(--text-2); }
.contact-grid-figure .gap { font-size: 16px; font-weight: 600; fill: var(--text); }
.contact-grid-figure .left { text-anchor: start; }
.contact-grid-figure .right { text-anchor: end; }
.contact-grid-figure .row { font-size: 20px; font-weight: 600; fill: var(--text); text-anchor: start; }
</style><text x="40" y="52" class="title">${esc(`${record.gene} residues within 5 Å of two antibodies, and what each isoform lacks`)}</text><text x="40" y="84" class="subtitle">${esc(`Crystal structures ${blocks.map(block => `${block.pdb} (${block.name})`).join(' and ')}, protein atoms only. Counts at left: contact residues present in each isoform.`)}</text>${membrane}${guides}${ticks}${rows}${axis}</svg>`
}
