import type { GeneRecord, Layout } from '../../src/types.ts'
import { esc } from './html.ts'

/** The one base of exon 7 that differs, from Lorson et al. (1999). */
export const EXON_7_BASE = { offset: 6, smn1: 'C', smn2: 'T' }

const WIDTH = 1400
const NT = 7
const DRAW_LEFT = 412
const INTRON = 80
const SHOWN_BEFORE = 30
const SHOWN_AFTER = 26
const EXON = 30
const CELL = 30
const FADE = 56

const STYLE = `
.smn-figure text { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
.smn-figure .subtitle { font-size: 20px; fill: var(--text-2); }
.smn-figure .name { font-size: 22px; font-weight: 650; fill: var(--text); }
.smn-figure .small { font-size: 17px; fill: var(--text-2); }
.smn-figure .exon { font-size: 16px; font-weight: 600; text-anchor: middle; }
.smn-figure .base { font-size: 22px; font-weight: 700; text-anchor: middle; fill: var(--text); }
.smn-figure .residue { font-size: 16px; font-weight: 700; text-anchor: middle; fill: var(--surface); font-family: ui-monospace, 'SF Mono', Menlo, monospace; }
.smn-figure .number { font-size: 15px; text-anchor: middle; fill: var(--text-2); }
.smn-figure .end { text-anchor: end; }
`

function transcriptOrder(layout: Layout) {
  return layout.exons.toSorted((a, b) =>
    layout.strand < 0 ? b[0] - a[0] : a[0] - b[0],
  )
}

function fivePrime(layout: Layout, exon: [number, number]) {
  return layout.strand < 0 ? exon[1] : exon[0]
}

/** Each coding base, start codon to stop codon, as its exon's 5′ end and the offset into it. */
function codingBases(layout: Layout) {
  const [low, high] = layout.coding
  return transcriptOrder(layout).flatMap(exon =>
    Array.from({ length: exon[1] - exon[0] + 1 }, (_, offset) => ({
      exon: fivePrime(layout, exon),
      offset,
      position: layout.strand < 0 ? exon[1] - offset : exon[0] + offset,
    })).filter(b => b.position >= low && b.position <= high),
  )
}

/** The canonical exon the isoform's transcript leaves out, with its neighbours. */
export function skippedExon(record: GeneRecord, accession: string) {
  const canonical = record.structures[record.canonical.accession]
  const isoform = record.structures[accession]
  const exons = canonical ? transcriptOrder(canonical) : []
  const kept = new Set(
    isoform ? isoform.exons.map(e => fivePrime(isoform, e)) : [],
  )
  const index = canonical
    ? exons.findIndex(
        (e, i) =>
          i > 0 && i < exons.length - 1 && !kept.has(fivePrime(canonical, e)),
      )
    : -1
  const [before, skipped, after] = exons.slice(index - 1, index + 2)
  if (!canonical || !isoform || index < 0 || !before || !skipped || !after) {
    throw new Error(`${accession} skips no internal exon of ${record.gene}`)
  }
  return { canonical, isoform, before, skipped, after }
}

/**
 * Exons 6, 7 and 8 of SMN1 and SMN2, exon 7 with the base that differs, and
 * the ends of the proteins made with and without it, each codon under the
 * bases it is read from.
 */
export function smnExon7Figure(record: GeneRecord, accession: string) {
  const isoformRecord = record.isoforms.find(i => i.accession === accession)
  const edit = isoformRecord?.edits[0]
  const { canonical, isoform, before, skipped, after } = skippedExon(
    record,
    accession,
  )
  if (!isoformRecord || !edit) {
    throw new Error(`${accession} has no edit`)
  }
  const length = ([s, e]: [number, number]) => e - s + 1
  const left = new Map([
    [
      fivePrime(canonical, before),
      DRAW_LEFT - (length(before) - SHOWN_BEFORE) * NT,
    ],
    [fivePrime(canonical, skipped), DRAW_LEFT + SHOWN_BEFORE * NT + INTRON],
    [
      fivePrime(canonical, after),
      DRAW_LEFT + (SHOWN_BEFORE + length(skipped)) * NT + 2 * INTRON,
    ],
  ])
  const at = (base: { exon: number; offset: number } | undefined) =>
    base ? (left.get(base.exon) ?? 0) + base.offset * NT : 0
  const xBefore = DRAW_LEFT
  const xEndBefore = DRAW_LEFT + SHOWN_BEFORE * NT
  const xSkipped = at({ exon: fivePrime(canonical, skipped), offset: 0 })
  const xEndSkipped = xSkipped + length(skipped) * NT
  const xAfter = at({ exon: fivePrime(canonical, after), offset: 0 })
  const xEndAfter = xAfter + SHOWN_AFTER * NT
  const xBase = xSkipped + (EXON_7_BASE.offset - 1) * NT

  const canonicalBases = codingBases(canonical)
  const isoformBases = codingBases(isoform)
  const firstBase = (bases: typeof canonicalBases, residue: number) =>
    bases[(residue - 1) * 3]
  const baseResidue =
    Math.floor(
      canonicalBases.findIndex(
        b =>
          b.exon === fivePrime(canonical, skipped) &&
          b.offset === EXON_7_BASE.offset - 1,
      ) / 3,
    ) + 1

  const subtitleY = 34
  const smn1Y = 116
  const smn2Y = 290
  const ruleY = 380
  const withY = 434
  const withoutY = 520
  const height = withoutY + 60

  const arc = (
    from: number,
    to: number,
    y: number,
    rise: number,
    strong: boolean,
  ) => {
    const edge = rise > 0 ? y - EXON / 2 : y + EXON / 2
    return `<path d="M${from} ${edge} Q ${(from + to) / 2} ${edge - rise} ${to} ${edge}" fill="none" stroke="var(${strong ? '--text' : '--text-2'})" stroke-width="${strong ? 3 : 1.5}" />`
  }
  const exons = (y: number) =>
    `<rect x="${xBefore - FADE}" y="${y - EXON / 2}" width="${xEndBefore - xBefore + FADE}" height="${EXON}" fill="var(--chain)" /><text x="${xEndBefore - 12}" y="${y + 5}" class="exon end" fill="var(--text)">exon 6</text><rect x="${xSkipped}" y="${y - EXON / 2}" width="${xEndSkipped - xSkipped}" height="${EXON}" fill="var(--caution)" /><text x="${(xBase + NT + xEndSkipped) / 2}" y="${y + 5}" class="exon" fill="var(--surface)">exon 7</text><rect x="${xBase}" y="${y - EXON / 2}" width="${NT}" height="${EXON}" fill="var(--text)" /><rect x="${xAfter}" y="${y - EXON / 2}" width="${xEndAfter - xAfter + FADE}" height="${EXON}" fill="var(--chain)" /><text x="${xAfter + 12}" y="${y + 5}" class="exon" style="text-anchor: start" fill="var(--text)">exon 8</text>`
  const base = (y: number, letter: string, detail: string) =>
    `<text x="${xBase + NT / 2}" y="${y + EXON / 2 + 26}" class="base">${letter}</text><text x="${xBase + NT / 2 + 18}" y="${y + EXON / 2 + 24}" class="small">${detail}</text>`
  const label = (y: number, title: string, detail: string) =>
    `<text x="40" y="${y - 2}" class="name">${esc(title)}</text><text x="40" y="${y + 20}" class="small">${esc(detail)}</text>`

  const smn1 = `${label(smn1Y, 'SMN1', 'exon 7 included')}${arc(xEndBefore, xSkipped, smn1Y, 40, false)}${arc(xEndSkipped, xAfter, smn1Y, 40, false)}${exons(smn1Y)}${base(smn1Y, EXON_7_BASE.smn1, `at base ${EXON_7_BASE.offset} of exon 7, in codon ${baseResidue}`)}`
  const smn2 = `${label(smn2Y, 'SMN2', 'exon 7 mostly skipped')}${arc(xEndBefore, xSkipped, smn2Y, -40, false)}${arc(xEndSkipped, xAfter, smn2Y, -40, false)}${arc(xEndBefore, xAfter, smn2Y, 110, true)}<text x="${(xEndBefore + xAfter) / 2}" y="${smn2Y - EXON / 2 - 66}" class="small" style="text-anchor: middle; fill: var(--text)">most transcripts join exon 6 to exon 8</text>${exons(smn2Y)}${base(smn2Y, EXON_7_BASE.smn2, `at base ${EXON_7_BASE.offset} of exon 7`)}`

  const shared = (y: number, bases: typeof canonicalBases) => {
    const lastShared = firstBase(bases, edit.start - 1)
    const end = at(lastShared) + 3 * NT
    return `<rect x="${xBefore - FADE}" y="${y - CELL / 2}" width="${end - xBefore + FADE}" height="${CELL}" fill="var(--chain)" /><text x="${end - 10}" y="${y + 5}" class="exon end" fill="var(--text)">residues 1–${edit.start - 1}</text>`
  }
  const cells = (
    y: number,
    bases: typeof canonicalBases,
    letters: string,
    colour: string,
  ) => {
    const residues = [...letters].map((letter, i) => {
      const x = at(firstBase(bases, edit.start + i))
      return `<rect x="${x + 1}" y="${y - CELL / 2}" width="${3 * NT - 2}" height="${CELL}" fill="var(${colour})" /><text x="${x + 1.5 * NT}" y="${y + 6}" class="residue">${esc(letter)}</text>`
    })
    const stop = at(firstBase(bases, edit.start + letters.length))
    const first = at(firstBase(bases, edit.start)) + 1.5 * NT
    const last =
      at(firstBase(bases, edit.start + letters.length - 1)) + 1.5 * NT
    return `${residues.join('')}<rect x="${stop + 1}" y="${y - CELL / 2}" width="${3 * NT - 2}" height="${CELL}" fill="none" stroke="var(--text-2)" stroke-width="1.5" /><text x="${stop + 3 * NT + 8}" y="${y + 5}" class="small">stop</text><text x="${first}" y="${y + CELL / 2 + 18}" class="number">${edit.start}</text>${letters.length > 1 ? `<text x="${last}" y="${y + CELL / 2 + 18}" class="number">${edit.start + letters.length - 1}</text>` : ''}`
  }
  const withExon = `${label(withY, `${record.canonical.name}, with exon 7`, `${record.canonical.accession}, ${record.length} residues`)}${shared(withY, canonicalBases)}${cells(withY, canonicalBases, edit.original, '--caution')}`
  const withoutExon = `${label(withoutY, `${isoformRecord.name}, without exon 7`, `${isoformRecord.accession}, ${isoformRecord.length} residues`)}${shared(withoutY, isoformBases)}${cells(withoutY, isoformBases, edit.replacement, '--interface')}`

  const fade = (y: number, h: number, side: 'left' | 'right') =>
    `<rect x="${side === 'left' ? xBefore - FADE : xEndAfter}" y="${y - h / 2 - 1}" width="${FADE + 1}" height="${h + 2}" fill="url(#smn-fade-${side})" />`
  const fades = `<defs><linearGradient id="smn-fade-left"><stop offset="0" style="stop-color: var(--surface)" /><stop offset="1" style="stop-color: var(--surface); stop-opacity: 0" /></linearGradient><linearGradient id="smn-fade-right"><stop offset="0" style="stop-color: var(--surface); stop-opacity: 0" /><stop offset="1" style="stop-color: var(--surface)" /></linearGradient></defs>${[smn1Y, smn2Y].map(y => `${fade(y, EXON, 'left')}${fade(y, EXON, 'right')}`).join('')}${[withY, withoutY].map(y => fade(y, CELL, 'left')).join('')}`

  return `<svg class="smn-figure" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-label="${esc(
    `Exons 6, 7 and 8 of SMN1 and SMN2. Base ${EXON_7_BASE.offset} of exon 7 is ${EXON_7_BASE.smn1} in SMN1 and ${EXON_7_BASE.smn2} in SMN2. SMN1 includes exon 7; most SMN2 transcripts join exon 6 to exon 8. With exon 7, the protein ends in residues ${edit.start}–${edit.end}, ${edit.original}; without it, ${isoformRecord.name} ends in ${edit.replacement}, read from exon 8.`,
  )}"><style>${STYLE}</style><text x="40" y="${subtitleY}" class="subtitle">The last exons of SMN1 and SMN2, to scale with introns shortened, and the codons read from them</text>${smn1}${smn2}<line x1="40" x2="${WIDTH - 40}" y1="${ruleY}" y2="${ruleY}" stroke="var(--border)" stroke-width="1.5" />${withExon}${withoutExon}${fades}</svg>`
}
