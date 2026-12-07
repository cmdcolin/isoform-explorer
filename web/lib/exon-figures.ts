import type { GeneTranscript } from '../../src/gene-transcripts.ts'
import type { GeneRecord } from '../../src/types.ts'
import { esc } from './html.ts'

const WIDTH = 1400
const LEFT = 500
const RIGHT = 1300
const ROW = 58
const UTR = 14
const CODING = 28

const STYLE = `
.exon-figure text { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
.exon-figure .title { font-size: 30px; font-weight: 650; fill: var(--text); }
.exon-figure .subtitle { font-size: 18px; fill: var(--text-2); }
.exon-figure .lede { font-size: 16px; fill: var(--text-2); }
.exon-figure .subset { font-size: 18px; font-weight: 650; }
.exon-figure .name { font-size: 18px; font-weight: 600; fill: var(--text); }
.exon-figure .small { font-size: 15px; fill: var(--text-2); }
.exon-figure .bar-label { font-size: 13px; font-weight: 600; text-anchor: middle; fill: var(--surface); }
.exon-figure .mid { font-size: 14px; text-anchor: middle; fill: var(--caution); font-weight: 600; }
.exon-figure .length { font-size: 15px; font-weight: 600; text-anchor: end; fill: var(--text); }
.exon-figure .exon-number { font-size: 14px; text-anchor: middle; fill: var(--text-2); }
.exon-figure .lacks { fill: var(--caution); font-weight: 600; }
.exon-figure .note { font-size: 17px; font-weight: 600; fill: var(--caution); }
`

export interface Reported {
  summary: string
  cite: string
}

function sentenceCase(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function unversioned(id: string) {
  return id.replace(/\.\d+$/, '')
}

/**
 * The canonical's exons with its second one left out, for drawing the mRNA
 * Sotillo et al. report; its coding span is kept only when the skipped exon is
 * a whole number of codons.
 */
export function skipping(canonical: GeneTranscript, exon: number) {
  const skipped = canonical.exons[exon - 1]
  const inFrame = skipped ? (skipped[1] - skipped[0] + 1) % 3 === 0 : false
  return {
    exons: canonical.exons.filter((_, i) => i !== exon - 1),
    cds: inFrame ? canonical.cds : null,
    skipped,
    inFrame,
  }
}

/**
 * The canonical residues the coding nucleotides of exon `exon` fall in, given
 * the canonical's exon junctions in coding nucleotides from the start codon.
 */
export function residuesOfExon(junctions: number[], exon: number) {
  const edges = [0, ...junctions]
  const from = edges[exon - 1] ?? 0
  const to = edges[exon] ?? from
  return [Math.ceil((from + 1) / 3), Math.ceil(to / 3)] as const
}

/** Transcripts whose exon before `exon` is spliced straight to the one after. */
export function skipsExon(
  transcripts: GeneTranscript[],
  canonical: GeneTranscript,
  exon: number,
) {
  const before = canonical.exons[exon - 2]
  const after = canonical.exons[exon]
  return transcripts.filter(t =>
    t.exons.some(
      (piece, i) =>
        piece[1] === before?.[1] && t.exons[i + 1]?.[0] === after?.[0],
    ),
  )
}

function geometry(
  record: GeneRecord,
  transcripts: GeneTranscript[],
  exon: number,
) {
  const forms = [
    {
      name: `${record.canonical.name} (canonical)`,
      transcripts: record.canonical.transcripts,
    },
    ...record.isoforms.map(i => ({ name: i.name, transcripts: i.transcripts })),
  ]
  const mapped = new Map(
    forms.flatMap(form =>
      form.transcripts.ensembl.map((id): [string, (typeof forms)[number]] => [
        unversioned(id),
        form,
      ]),
    ),
  )
  const coding = transcripts.filter(
    t =>
      t.type === 'protein_coding' &&
      !t.tags.includes('cds_start_NF') &&
      !t.tags.includes('cds_end_NF'),
  )
  const others = transcripts.filter(t => !coding.includes(t))
  const canonical = coding.find(t => t.tags.includes('MANE_Select'))
  const skip = canonical ? skipping(canonical, exon) : null
  const starts = transcripts.flatMap(t => t.exons.map(([s]) => s))
  const ends = transcripts.flatMap(t => t.exons.map(([, e]) => e))
  const [low, high] = [Math.min(...starts), Math.max(...ends)]
  const x = (position: number) =>
    LEFT + ((position - low) / (high - low)) * (RIGHT - LEFT)
  const highlight = skip?.skipped
  const cuts = (s: number, e: number): [number, number, boolean][] =>
    highlight && s <= highlight[1] && e >= highlight[0]
      ? [
          [s, highlight[0] - 1, false],
          [Math.max(s, highlight[0]), Math.min(e, highlight[1]), true],
          [highlight[1] + 1, e, false],
        ]
      : [[s, e, false]]
  const glyph = (
    exons: [number, number][],
    cds: [number, number] | null,
    y: number,
    hollow: boolean,
  ) => {
    const intron = `<line x1="${x(exons[0]?.[0] ?? low)}" y1="${y}" x2="${x(exons.at(-1)?.[1] ?? low)}" y2="${y}" stroke="var(--text-2)" stroke-width="2" />`
    const parts = (a: number, b: number): [number, number, number][] =>
      cds
        ? [
            [a, Math.min(b, cds[0] - 1), UTR],
            [Math.max(a, cds[0]), Math.min(b, cds[1]), CODING],
            [Math.max(a, cds[1] + 1), b, UTR],
          ]
        : [[a, b, UTR]]
    const boxes = exons
      .flatMap(([s, e]) =>
        cuts(s, e).flatMap(([a, b, marked]) =>
          parts(a, b)
            .filter(([from, to]) => to >= from)
            .map(([from, to, h]) => {
              const tone = marked ? 'var(--caution)' : 'var(--text-2)'
              return `<rect x="${x(from)}" y="${y - h / 2}" width="${Math.max(2, x(to + 1) - x(from))}" height="${h}" fill="${hollow ? 'var(--surface)' : tone}" stroke="${tone}" stroke-width="${hollow ? 2 : 0}" />`
            }),
        ),
      )
      .join('')
    return `${intron}${boxes}`
  }
  const label = (title: string, detail: string, y: number) =>
    `<text x="96" y="${y - 2}" class="name">${esc(title)}</text><text x="96" y="${y + 20}" class="small">${esc(detail)}</text>`
  const row = (t: GeneTranscript, y: number) => {
    const form = mapped.get(unversioned(t.id))
    const detail = [
      unversioned(t.id),
      form ? `isoform ${form.name}` : t.type.replace(/_/g, ' '),
      ...(t.tags.includes('MANE_Select') ? ['MANE Select'] : []),
    ].join(' · ')
    return `${label(t.name, detail, y)}${glyph(t.exons, t.cds, y, false)}`
  }
  return { coding, others, canonical, skip, row }
}

function svg(width: number, height: number, label: string, body: string) {
  return `<svg class="exon-figure" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}"><style>${STYLE}</style>${body}</svg>`
}

function splicedExons(transcript: GeneTranscript) {
  const ordered =
    transcript.strand === '-'
      ? [...transcript.exons].sort((p, q) => q[0] - p[0])
      : [...transcript.exons].sort((p, q) => p[0] - q[0])
  const lengths = ordered.map(([s, e]) => e - s + 1)
  const starts = lengths.map((_, i) =>
    lengths.slice(0, i).reduce((sum, n) => sum + n, 0),
  )
  const codingStart = transcript.cds
    ? transcript.strand === '-'
      ? transcript.cds[1]
      : transcript.cds[0]
    : null
  const index = ordered.findIndex(
    ([s, e]) => codingStart !== null && s <= codingStart && codingStart <= e,
  )
  const codingExon = ordered[index]
  const firstCoding =
    codingExon && codingStart !== null
      ? (starts[index] ?? 0) +
        (transcript.strand === '-'
          ? codingExon[1] - codingStart
          : codingStart - codingExon[0])
      : 0
  return {
    lengths,
    starts,
    total: lengths.reduce((sum, n) => sum + n, 0),
    firstCoding,
  }
}

/**
 * The canonical mRNA and the one that skips `exon`, spliced and drawn to the
 * same scale, each over the protein it encodes, aligned codon by codon.
 */
export function exonSkipFigure(
  record: GeneRecord,
  transcripts: GeneTranscript[],
  exon: number,
  reported: Reported,
) {
  const { canonical, skip } = geometry(record, transcripts, exon)
  const junctions = record.exons?.junctions ?? []
  const [lostFrom, lostTo] = residuesOfExon(junctions, exon)
  const codedBefore = junctions[exon - 2] ?? 0
  const codedThrough = junctions[exon - 1] ?? 0
  const exonBases = codedThrough - codedBefore
  const lost = skip?.inFrame ? exonBases / 3 : lostTo - lostFrom + 1
  const fused = Boolean(skip?.inFrame) && codedBefore % 3 !== 0
  const domain = record.features.find(
    f => f.type === 'Domain' && f.start <= lostTo && f.end >= lostFrom,
  )
  const mrna = canonical ? splicedExons(canonical) : null
  const width = 940
  const left = 40
  const right = 900
  const x = (position: number) =>
    left + (position / (mrna?.total ?? 1)) * (right - left)
  const codingX = (nucleotide: number) =>
    x((mrna?.firstCoding ?? 0) + nucleotide)
  const residueX = (residue: number) => codingX(3 * (residue - 1))
  const skippedStart = mrna?.starts[exon - 1] ?? 0
  const skippedLength = mrna?.lengths[exon - 1] ?? 0
  const gapFrom = x(skippedStart)
  const gapTo = x(skippedStart + skippedLength)
  const codingFrom = mrna?.firstCoding ?? 0
  const codingTo = codingFrom + 3 * record.length
  const orange = 'var(--caution)'
  const exonBoxes = (y: number, leaveOut: boolean) =>
    (mrna?.lengths ?? [])
      .map((length, i) => {
        const from = mrna?.starts[i] ?? 0
        const to = from + length
        const pieces: [number, number, number][] = [
          [from, Math.min(to, codingFrom), 16],
          [Math.max(from, codingFrom), Math.min(to, codingTo), 32],
          [Math.max(from, codingTo), to, 16],
        ]
        const skipped = i === exon - 1
        return pieces
          .filter(([a, b]) => b > a)
          .map(([a, b, h]) =>
            skipped && leaveOut
              ? `<rect x="${x(a)}" y="${y - h / 2}" width="${x(b) - x(a)}" height="${h}" fill="${orange}" fill-opacity="0.1" stroke="${orange}" stroke-width="2" stroke-dasharray="5 4" />`
              : `<rect x="${x(a)}" y="${y - h / 2}" width="${x(b) - x(a)}" height="${h}" fill="${skipped ? orange : 'var(--text-2)'}" stroke="var(--surface)" stroke-width="1.5" />`,
          )
          .join('')
      })
      .join('')
  const numbers = (y: number) =>
    (mrna?.lengths ?? [])
      .map(
        (length, i) =>
          `<text x="${x((mrna?.starts[i] ?? 0) + length / 2)}" y="${y}" class="exon-number${i === exon - 1 ? ' lacks' : ''}">${i + 1}</text>`,
      )
      .join('')
  const bar = (y: number, from: number, to: number, fill: string) =>
    `<rect x="${codingX(from)}" y="${y - 10}" width="${codingX(to) - codingX(from)}" height="20" fill="${fill}" />`
  const heading = (y: number, title: string, detail: string) =>
    `<text x="${left}" y="${y}" class="name">${esc(title)}<tspan class="small" dx="12">${esc(detail)}</tspan></text>`
  const canonicalY = 196
  const canonicalProteinY = canonicalY + 46
  const skipY = canonicalProteinY + 156
  const skipProteinY = skipY + 46
  const bottom = skipProteinY + (fused ? 64 : 40)
  const column = `<rect x="${gapFrom}" y="${canonicalY - 44}" width="${gapTo - gapFrom}" height="${skipProteinY + 14 - canonicalY + 44}" fill="${orange}" fill-opacity="0.07" />`
  const canonicalRows = canonical
    ? `${heading(128, canonical.name, `${unversioned(canonical.id)}, MANE Select, UniProt's canonical`)}${numbers(canonicalY - 26)}${exonBoxes(canonicalY, false)}${bar(canonicalProteinY, 0, codedBefore, 'var(--chain)')}${bar(canonicalProteinY, codedBefore, codedThrough, orange)}${bar(canonicalProteinY, codedThrough, 3 * record.length, 'var(--chain)')}<text x="${(gapFrom + gapTo) / 2}" y="${canonicalProteinY + 5}" class="bar-label">residues ${lostFrom}–${lostTo}</text><text x="${codingX(3 * record.length) - 10}" y="${canonicalProteinY + 6}" class="length">${record.length} residues</text>${domain ? `<path d="M${residueX(domain.start)} ${canonicalProteinY + 14} v6 H${residueX(domain.end + 1)} v-6" fill="none" stroke="var(--text-2)" stroke-width="1.5" /><text x="${residueX(domain.start)}" y="${canonicalProteinY + 40}" class="small">${esc(domain.description)}, ${domain.start}–${domain.end}</text>` : ''}`
    : ''
  const skipRows =
    skip && mrna
      ? `${heading(skipY - 82, `${record.gene} without exon ${exon}`, reported.cite)}${exonBoxes(skipY, true)}<path d="M${gapFrom} ${skipY - 16} C ${gapFrom + 10} ${skipY - 58}, ${gapTo - 10} ${skipY - 58}, ${gapTo} ${skipY - 16}" fill="none" stroke="${orange}" stroke-width="2.5" /><text x="${gapTo + 8}" y="${skipY - 34}" class="note">exon ${exon - 1} joins exon ${exon + 1}</text><text x="${(gapFrom + gapTo) / 2}" y="${skipY + 5}" class="mid">${skippedLength} nt</text>${bar(skipProteinY, 0, codedBefore, 'var(--chain)')}<rect x="${gapFrom}" y="${skipProteinY - 10}" width="${gapTo - gapFrom}" height="20" fill="none" stroke="${orange}" stroke-width="2" stroke-dasharray="5 4" />${bar(skipProteinY, codedThrough, 3 * record.length, 'var(--chain)')}<text x="${(gapFrom + gapTo) / 2}" y="${skipProteinY + 5}" class="mid">${lost} fewer</text><text x="${codingX(3 * record.length) - 10}" y="${skipProteinY + 6}" class="length">${record.length - lost} residues, ${skip.inFrame ? 'in frame' : 'out of frame'}</text>${fused ? `<text x="${gapFrom}" y="${skipProteinY + 36}" class="small lacks">codons ${lostFrom} and ${lostTo} fuse into one</text>` : ''}`
      : ''
  return svg(
    width,
    bottom,
    `${record.gene} drawn twice as spliced mRNA: the canonical transcript with exon ${exon}, and the mRNA without it, each over its protein; leaving out exon ${exon}'s ${skippedLength} nucleotides, in frame, removes ${lost} residues`,
    `<text x="${left}" y="50" class="title">${esc(record.gene)} without exon ${exon}: ${lost} residues fewer, ${skip?.inFrame ? 'in frame' : 'out of frame'}</text><text x="${left}" y="82" class="lede">${esc(reported.summary)}</text>${column}${canonicalRows}${skipRows}`,
  )
}

/** Every transcript the annotation lists hold, and which are UniProt isoforms. */
export function transcriptSetsFigure(
  record: GeneRecord,
  transcripts: GeneTranscript[],
  exon: number,
) {
  const { coding, others, canonical, row } = geometry(record, transcripts, exon)
  const across = canonical ? skipsExon(transcripts, canonical, exon) : []
  const frameTop = 58
  const codingTop = frameTop + 36
  const codingBottom = codingTop + 66 + coding.length * ROW
  const otherTop = codingBottom + 26
  const otherBottom = otherTop + 60 + others.length * ROW
  const frameBottom = otherBottom + 22
  const types = sentenceCase(
    [...new Set(others.map(t => t.type.replace(/_/g, ' ')))].join(', '),
  )
  const sets = `<rect x="40" y="${frameTop}" width="${WIDTH - 70}" height="${frameBottom - frameTop}" rx="28" fill="none" stroke="var(--text-2)" stroke-width="2" /><rect x="66" y="${codingTop}" width="${WIDTH - 122}" height="${codingBottom - codingTop}" rx="22" fill="var(--interface)" fill-opacity="0.08" stroke="var(--interface)" stroke-width="2.5" /><rect x="72" y="${codingTop + 6}" width="${WIDTH - 134}" height="${codingBottom - codingTop - 12}" rx="18" fill="none" stroke="var(--partner)" stroke-width="2.5" stroke-dasharray="10 6" /><text x="96" y="${codingTop + 36}" class="subset"><tspan fill="var(--interface)">Complete protein-coding: ${coding.length}</tspan><tspan fill="var(--text-2)"> = </tspan><tspan fill="var(--partner)">UniProt ${esc(record.accession)}'s ${record.isoforms.length + 1} isoforms</tspan></text><rect x="66" y="${otherTop}" width="${WIDTH - 122}" height="${otherBottom - otherTop}" rx="22" fill="var(--chain)" fill-opacity="0.15" stroke="var(--chain)" stroke-width="2" /><text x="96" y="${otherTop + 36}" class="subset" fill="var(--text-2)">${esc(types)}: ${others.length}</text>`
  const rows = [
    ...coding.map((t, i) => row(t, codingTop + 78 + i * ROW)),
    ...others.map((t, i) => row(t, otherTop + 78 + i * ROW)),
  ].join('')
  const footer =
    across.length === 0
      ? `None of the ${transcripts.length} joins exon ${exon - 1} to exon ${exon + 1}`
      : `${across.map(t => t.name).join(', ')} joins exon ${exon - 1} to exon ${exon + 1}`
  return svg(
    WIDTH,
    frameBottom + 56,
    `The ${transcripts.length} transcripts GENCODE 49 lists for ${record.gene}, of which the ${coding.length} complete protein-coding ones are UniProt's isoforms, the rest typed ${types.toLowerCase()}`,
    `<text x="40" y="36" class="subtitle">GENCODE 49's ${transcripts.length} transcripts of ${esc(record.gene)}, to scale on ${esc(record.locus?.split(':')[0] ?? '')}; tall boxes are coding, short boxes are UTR, exon ${exon} in orange</text>${sets}${rows}<text x="40" y="${frameBottom + 38}" class="note">${esc(footer)}</text>`,
  )
}
