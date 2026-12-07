---
name: blog-figures-share-one-palette-and-form
description: Blue and orange mean something different in each blog figure, and tissue shares are shown as prose, bullets or a table depending on the post; a design pass would give the figures the site's palette and one chart for tissue shares, and rework the heroes that do not carry their post's point.
---

# Blog figures share one palette and one form

Reviews of the posts (2026-12-07) found the same two problems in every post,
and per-post figure changes that need a design decision rather than a copy
edit.

## One palette

The site's colours are teal for what an isoform keeps, salmon for what it
lacks, blue for contacts and gold for the partner. In the posts, blue is the
canonical arc in the NDUFC2 hero, the isoform arc in every sashimi plot
(`web/lib/sashimi-figure.ts`), the propeptide in PAR3, FBP in PKM, the DHHC
motif in ZDHHC16 and epratuzumab in CD22, and orange `--caution` stands for
"lacked" in CD19 and NDUFC2 but for an isoform's identity in CEBPB. The PAR3
hero colours the canonical's helices salmon, which reads as lacked.

## One form for tissue shares

PAR3 gives its shares in prose, ZDHHC16 in bullets, PKM in a table.
`shareChart` in `web/lib/share-chart.ts` already draws the comparison (junction
share, the middle half of samples, TPM share on one axis) for two panels; with
a one-panel variant sorted by junction share it could replace all three.

## Heroes and figures

- **NDUFC2** (`web/lib/acceptor-figure.ts`): the 7:4 card crop cuts the end of
  the isoform 4 arc. Eliding the middle of the 69 bases would let it fit, at
  the cost of breaking the base-to-residue alignment across the gap.
- **PAR3:** the two drawings differ in about 3% of the hero, invisible at card
  size. Drawing only the outside tail and helix 1 of each, larger, would show
  it.
- **CD19** (`exonSkipFigure`): drawn at genomic scale, introns take most of the
  width and exon 2 is a small block. Spliced mRNAs with introns removed would
  make the one exon the reader compares wide.
- **CD22:** the dot matrix gives no residue positions. One residue axis with
  contact ticks and a bar per isoform, its missing stretch in salmon, puts the
  overlap with CD22-alpha's gap on a common scale.
- **CEBPB:** identity colours under translucent grey overlays go muddy, and the
  9aaTAD is labelled on one bar only. Three teal bars with the region LIP lacks
  in salmon, labelled on every bar.
- **SMN:** the motor-neuron hero shows nothing about exon 7, and the post has
  no figure of the exon. PAGES.md records the anatomical hero as a choice; an
  inline figure of SMN1 and SMN2 exon 7, included against skipped, would carry
  the point either way.

Cards crop to 7:4 by design (PAGES.md); the NDUFC2, CD19, ZDHHC16, CEBPB and
SMN heroes lose 29–37% of their width to it.
