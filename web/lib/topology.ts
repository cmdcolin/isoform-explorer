import type { Feature, GeneRecord, Isoform } from '../../src/types.ts'
import { esc } from './html.ts'
import { type Run, carriedRuns, subtractRuns } from './loss.ts'

const WIDTH = 1400
const ROW = 400
const LEFT = 70
const STEP = 20
const CHAIN = 28
const CHAIN_Y = 185
const TOP = 275
const BOTTOM = 335
const HELIX_X = 1215
const HELIX = 52
const OVERHANG = 14

const edge = (residue: number) => LEFT + residue * STEP

function first(record: Pick<GeneRecord, 'features'>, type: Feature['type']) {
  return record.features
    .filter(f => f.type === type)
    .toSorted((a, b) => a.start - b.start)[0]
}

function trace(d: string, stroke: string) {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${CHAIN}" stroke-linecap="round" stroke-linejoin="round" />`
}

function stretch([start, end]: Run, stroke: string) {
  return trace(
    `M${edge(start - 1) + CHAIN / 2} ${CHAIN_Y}H${edge(end) - CHAIN / 2}`,
    stroke,
  )
}

function bracket([start, end]: Run, text: string, tone: string) {
  const y = CHAIN_Y - 42
  return `<path d="M${edge(start - 1) + 3} ${y + 12}V${y}H${edge(end) - 3}V${y + 12}" fill="none" stroke="var(--${tone})" stroke-width="3" /><text x="${(edge(start - 1) + edge(end)) / 2}" y="${y - 14}" text-anchor="middle" font-size="28" font-weight="600" fill="var(--${tone})">${esc(text)}</text>`
}

function membrane() {
  const heads = (y: number) =>
    Array.from(
      { length: 56 },
      (_, k) => `<circle cx="${12 + k * 25}" cy="${y}" r="8" />`,
    ).join('')
  return `<rect x="0" y="${TOP}" width="${WIDTH}" height="${BOTTOM - TOP}" fill="var(--surface-2)" /><g fill="var(--chain)" opacity="0.55">${heads(TOP + 8)}${heads(BOTTOM - 8)}</g><g font-size="22" fill="var(--text-2)"><text x="${WIDTH - 16}" y="${TOP - 14}" text-anchor="end">outside</text><text x="16" y="${BOTTOM + 30}">cytoplasm</text></g>`
}

function row(
  record: Pick<GeneRecord, 'features' | 'length'>,
  title: string[],
  gaps: Run[],
  lacking: boolean,
  isoform: string,
) {
  const signal = first(record, 'Signal')
  const propeptide = first(record, 'Propeptide')
  const helix = first(record, 'Transmembrane')
  const helices = record.features.filter(f => f.type === 'Transmembrane')
  const cut = record.features.find(
    f => f.type === 'Site' && f.description.startsWith('Cleavage'),
  )
  const straight = Math.max(cut?.end ?? 0, propeptide?.end ?? 0) + 8
  const all: Run = [1, straight]
  const shown = lacking
    ? gaps.reduce<Run[]>(
        (runs, gap) => runs.flatMap(run => subtractRuns(run, [gap])),
        [all],
      )
    : [all]
  const start = shown[0]?.[0] ?? 1
  const from = edge(straight) - CHAIN / 2
  const tail = `M${from} ${CHAIN_Y}C${from + 140} ${CHAIN_Y} ${HELIX_X} ${CHAIN_Y + 10} ${HELIX_X} ${TOP - OVERHANG}`
  const stub = `M${HELIX_X} ${BOTTOM + OVERHANG}Q${HELIX_X} ${BOTTOM + 36} ${HELIX_X + 40} ${BOTTOM + 36}H${HELIX_X + 80}`
  const dots = [0, 1, 2]
    .map(
      k =>
        `<circle cx="${HELIX_X + 112 + k * 22}" cy="${BOTTOM + 36}" r="5" fill="var(--text-2)" />`,
    )
    .join('')
  const chain = [
    ...shown.map(run => stretch(run, 'var(--chain)')),
    trace(tail, 'var(--chain)'),
    trace(stub, 'var(--chain)'),
  ].join('')
  const below = (x: number, text: string, tone: string, anchor: string) =>
    `<text x="${x}" y="${CHAIN_Y + 64}" text-anchor="${anchor}" font-size="27" font-weight="600" fill="var(--${tone})">${esc(text)}</text>`
  const gapMarks = gaps
    .map(([from, to]) =>
      lacking
        ? `<rect x="${edge(from - 1) + 2}" y="${CHAIN_Y - CHAIN / 2}" width="${(to - from + 1) * STEP - 4}" height="${CHAIN}" rx="${CHAIN / 2}" fill="none" stroke="var(--caution)" stroke-width="4" stroke-dasharray="11 7" />`
        : `${stretch([from, to], 'var(--caution)')}${below(edge(from - 1), `${from}–${to} not in isoform ${isoform}`, 'caution', 'start')}`,
    )
    .join('')
  const labelled = (feature: Feature | undefined, name: string) =>
    feature &&
    !(lacking && gaps.some(([a, b]) => a <= feature.start && b >= feature.end))
      ? [
          bracket(
            [Math.max(feature.start, start), feature.end],
            `${name}, ${Math.max(feature.start, start)}–${feature.end}`,
            'text-2',
          ),
        ]
      : []
  const brackets = [
    ...labelled(signal, 'signal peptide'),
    ...labelled(propeptide, 'propeptide'),
    ...(lacking
      ? gaps.map(([from, to]) =>
          bracket([from, to], `absent: ${from}–${to}`, 'caution'),
        )
      : []),
  ].join('')
  const cutMark = cut
    ? `<line x1="${edge(cut.start)}" y1="${CHAIN_Y - 32}" x2="${edge(cut.start)}" y2="${CHAIN_Y + 32}" stroke="var(--text)" stroke-width="5" />${below(edge(cut.start), `thrombin site, ${cut.start}–${cut.end}`, 'text', 'middle')}`
    : ''
  const nTerminus = `<circle cx="${edge(start - 1) + CHAIN / 2}" cy="${CHAIN_Y}" r="9" fill="var(--text)" />${lacking ? below(edge(start - 1), `starts at ${start}`, 'text', 'start') : ''}`
  const helixShape = helix
    ? `<rect x="${HELIX_X - HELIX / 2}" y="${TOP - OVERHANG - 10}" width="${HELIX}" height="${BOTTOM - TOP + 2 * OVERHANG + 20}" rx="${HELIX / 2}" fill="var(--chain)" stroke="var(--text-2)" stroke-width="2" /><text x="${HELIX_X}" y="${(TOP + BOTTOM) / 2 + 10}" text-anchor="middle" font-size="28" font-weight="650" fill="var(--text)">1</text><text x="${HELIX_X - HELIX / 2 - 16}" y="${BOTTOM + 46}" text-anchor="end" font-size="24" fill="var(--text-2)">${helix.start}–${helix.end}, then ${helices.length - 1} more helices</text>`
    : ''
  const heading = title
    .map(
      (text, k) =>
        `<text x="${WIDTH - 24}" y="${44 + k * 32}" text-anchor="end" font-size="${k ? 22 : 30}" font-weight="${k ? 400 : 650}" fill="var(--${k ? 'text-2' : 'text'})">${esc(text)}</text>`,
    )
    .join('')
  return `${membrane()}${heading}${brackets}${chain}${gapMarks}${cutMark}${helixShape}${dots}${nTerminus}`
}

export function nTerminusFigure(record: GeneRecord, isoform: Isoform) {
  const absent = subtractRuns(
    [1, record.length],
    carriedRuns(isoform.segments),
  ).filter(([, end]) => end < (first(record, 'Transmembrane')?.start ?? 0))
  return `<svg class="topology" viewBox="0 0 ${WIDTH} ${ROW * 2}" role="img" aria-label="${esc(`The start of ${record.gene} outside the cell, up to its first transmembrane helix, canonical above and isoform ${isoform.name} below, with the residues the isoform lacks in orange`)}"><g>${row(record, [`Canonical ${record.gene}`, `${record.canonical.accession} · ${record.length} residues`], absent, false, isoform.name)}</g><g transform="translate(0 ${ROW})">${row(record, [`Isoform ${isoform.name}`, `${isoform.accession} · ${isoform.length} residues`, 'drawn on the canonical’s UniProt topology'], absent, true, isoform.name)}</g><line x1="20" y1="${ROW}" x2="${WIDTH - 20}" y2="${ROW}" stroke="var(--border)" stroke-width="2" /></svg>`
}
