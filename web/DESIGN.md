+++
markdown = 3000.0
+++

tuf-tuf-tufte-3000 — design decisions
=====================================

*The decision tree behind the system. Each subject follows the same rubric:*

> **T** — Tufte's own reasoning, from his writings.
> **W1** — what the first wave (tufte-css, Hugo-Tufte, tufte-jekyll, tufte-latex) did with it, and why.
> **Δ** — what has happened in the subject area since.
> **R** — our specific requirements.
> **D** — the decision and its implementation status.

Measurements marked *(measured)* were taken by the protocol in the appendix and are reproducible.

---

Principles
----------

- **The subject chooses the display.** A comparison needs a common scale or aligned columns, a causal explanation its conditions and outcomes, a quotation its attribution. A margin ratio is one designer's choice, not a law.
- **Tables stay tables at every width.** Units live with the measure, absence differs from zero, and qualifiers stay attached to their values. A narrow table scrolls inside its own wrapper. A subordinate row moves with its parent when sorted.
- **Detail sits inside an intelligible whole.** Density is not the goal; a reader needs the values and the relations among them.
- **Observed, inferred, proposed and accepted stay distinguishable.** A probability, a completeness fraction and an index never share a percentage label.
- **Every word on an interface is content, metadata, a control or observed state.** Sentences explain; lists and tables hold parallel items.
- **Source wording is not silently corrected.** OCR and transcription stay marked as such.

Quotations from *Envisioning Information* follow the 1998 sixth printing, and those from *The Cognitive Style of PowerPoint* the September 2003 printing.

0 · Purpose
-----------

A ready-made design with a **fixed formatting contract for input documents** that produces a beautiful, useful rendering of most any data we throw at it:

- internal dashboards of projects,
- statistics and evidence displays,
- long-form text documents,
- and mixtures of all three in one page.

**Non-goal: branding.** The system has no logo treatment, no brand palette, no voice. It is an instrument, not an identity; the reader should remember the evidence, not the interface. (House rule: no static self-referential copy anywhere — everything on a page is content, metadata, or a control.)

The corollary that drives everything below: **the input is dumb, the styles are smart.** An author writes disciplined markdown (or the HTML contracts below); all design decisions live in one stylesheet and are therefore revisable centrally, forever.

---

1 · The input contract (feature set)
------------------------------------

**T.** Tufte integrates text, numbers, and graphics as one stream, not segregated into figure ghettos: "The basic structures for showing data are the sentence, the table, and the graphic. Often two or three of these devices should be combined." (*VDQI* 2nd ed., p. 178. The same page demotes the sentence — "a poor way to show more than two numbers because it prevents comparisons within the data" — and introduces the *text-table* as the in-between form.)

**R.** Everything Hugo-Tufte renders, plus embeds: YouTube, Instagram, TikTok, tweets, maps, audio, runnable/quoted source code — without third-party requests before consent. And a discipline the first wave never wrote down: **no ambiguity, no options** — for anything an author wants to do there is exactly one way to write it; common controls have one data-bearing Markdown fence and composite application interfaces have one HTML island shape; and the intermediate HTML the transformer produces is itself specified, so both ends are lintable.

**D ✓.** The normative contract lives in **`CONTRACT.md`** (single format per construct, the exact intermediate HTML for each, the HTML islands for interactive elements, and the chart payload schemas). `transform` is the reference markdown→HTML transformer; `markdown --check` verifies the source. Summary, one construct per need:

| author writes                                     | renders as               |
|---------------------------------------------------|--------------------------|
| `(#>text)`                                        | numbered note (§6)       |
| `(->text)`                                        | unnumbered sidenote      |
| three-space indent ending in `— Name, *Work*`     | epigraph with            |
|                                                   | attribution              |
| CAPITALS that open a paragraph                    | small-caps run-in        |
| GFM table (+ `#` alignment row)                   | house table (§7)         |
| fenced code block (language required)             | house code figure (§10)  |
| ` ```chart:TYPE ` fence with JSON payload         | house graphic (§8)       |
| ` ```mermaid ` fence                              | mermaid diagram (opt-in  |
|                                                   | script)                  |
| canonical `embed` JSON fence                      | local media or source    |
|                                                   | link + textual readings  |
|                                                   | + source markup (§9)     |
| canonical control JSON fence                      | native labelled control  |
|                                                   | with visible state and   |
|                                                   | shortcut                 |
| HTML island (`<form>`/`<dialog>` per CONTRACT.md) | composite operated       |
|                                                   | interface, passed        |
|                                                   | through verbatim         |
| everything else                                   | plain markdown semantics |

---

2 · Page architecture
---------------------

**T.** A Tufte page is a **single generous text column with an active margin**: "The design of my books and of Feynman's book puts small images, image credit lines, numbered notes, and references out in a narrow righthand column." And a warning against system-building: "Of course, the big-column/little-column format should not be done mechanically; there needs to be worthwhile material that naturally belongs in the margin." (edwardtufte.com, "Sidenotes or footnotes or what?") Measured on his own page (*VDQI* 2nd ed., p. 97): main column **103.9 mm**, gutter **10.9 mm**, margin column **50.5 mm** — margin/main = **48.6%** — with 93.8% of the page left as paper.

**R.** Dashboards need a persistent masthead (path, section nav, scheme control); documents need a TOC region; both need a footer that is metadata only (provenance, license, build stamp — never marketing). Must collapse to one column gracefully; must tolerate arbitrarily long margin content.

**D ✓.** One grid carries the whole document; regions are columns, not wrappers:

```text
[full-start] 1fr [main-start] minmax(0, 60ch) [main-end] gap
[margin-start] clamp(14rem, 22vi, 19rem) [margin-end] 1fr [full-end]
```

- masthead: hairline-ruled row spanning main→margin; brand text is literally `/`.
- main: the argument. margin: sidenotes, TOC, controls, small figures.
- footer: `<footer class="full">`, metadata only (🪩 rule applies).
- placement classes `full/wide/side` are the only layout vocabulary authors see.
- sections are **subgrids**, so the contract holds at any depth.

**Narrow reading containers (< 90 ch)**: the margin column becomes the main column and notes remain visible. This follows the available document width and font metrics, including split panes and enlarged text. Generic non-document grids retain their viewport fallback.

---

3 · White space, measure, rhythm
--------------------------------

**T.** Space is information's frame, and density is not the enemy: "Clutter and confusion are failures of design, not attributes of information." (*Envisioning Information*, opening of ch. 3, "Layering and Separation.") The micro/macro chapter's "most unconventional design strategy": *to clarify, add detail* — detail plus air, never crowding. His own pages, measured (2nd ed. scans, 200 dpi; protocol in the appendix): body line pitch **4.8 mm** (≈13.6 pt leading), main column 103.9 mm ≈ 65 characters, and **87–94% of each page is paper** (p. 93: 94.1%; p. 97: 93.8%; p. 180, with its dense map figure: 87.0%). Caveat: the scans are cropped near the trim, so outer page margins are unreliable — internal ratios (column, gutter, pitch) are solid.

**W1 vs us — measured, 1440 px viewport, each project's own demo document:**

| metric                         | tufte-css     | tuf-tuf-tufte-3000          |
|--------------------------------|---------------|-----------------------------|
| text column                    | 693 px ≈ 65   | 576 px = 60ch ≈ 64 cpl      |
|                                | cpl           | *(measured: 64)*            |
| body text                      | 21px / 30px   | 20px / 30px (1.50)          |
|                                | (1.43)        |                             |
| paragraph spacing              | 21 px margins | 24 px grid row-gap (1 rlh   |
|                                |               | rhythm base 24 px)          |
| sidenote                       | 346 px,       | 304 px, 15.2px/1.42, grid   |
|                                | 16.5px/1.3,   | column                      |
|                                | float −60%    |                             |
| h1                             | 48 px, weight | ~54 px fluid, weight 550,   |
|                                | 400           | `text-box` trimmed          |
| left margin at 1440            | 180 px        | 251 px (grid `1fr` )        |
|                                | (12.5%)       |                             |
| white pixels, whole page       | 87.0%         | 94.6%                       |
| white pixels, text column band | 77.7%         | 91.3%                       |

(Column-band figures measure different demo documents — ours contains more wide graphics that vacate the main column — so treat them as characterization, not verdict. The per-element rows are directly comparable.)

**R.** Long-form must sit in the comfortable center of the Bringhurst band; dashboards may go denser inside cards but never in prose.

**D ✓.** Measure `60ch`; body 1.5 line-height; spacing in `rlh` units derived from the fluid prose size times its 1.5 leading; a 5/4 modular scale `--step--1…--step-4` expressed with `calc()` and `pow()`; headings `text-wrap: balance` + `text-box: trim-both cap alphabetic`; prose `text-wrap: pretty`. Vertical white space between blocks is grid `row-gap`, so it can never collapse-collide.

---

4 · Typography
--------------

**T.** Tufte set his books in Monotype **Bembo** — book typography as an instrument of credibility; text figures in prose; italics and small caps for structure, never bold ladders or uppercase shouting. On the commissioning of ET Book, in his project's own words: "Tufte's earlier books on analytical design were set in real lead in Monotype Bembo. While Monotype Bembo was an excellent book font, when converted to an electronic font, it became thin and spindly (the computer people ignored 'squeeze', the slight spreading of ink when the lead type hits the paper)." — "ET Book is a Bembo-like font for the computer designed by Dmitry Krasny, Bonnie Scranton, and Edward Tufte." (edwardtufte.github.io/et-book; letterform reference: any *VDQI* text page, e.g. the p. 97 exhibit.)

**R.** Long-form must read like an old-school East Coast literary magazine — small-liberal-arts-college comfort: modest x-height serif, oldstyle figures, italic display, air. Technically: variable fonts only; our proprietary **Berkeley Mono** for everything data. The most modern implementation of the concept, not a costume of it.

**D ✓.**

- Text: **EB Garamond variable**, self-hosted subset woff2 (~290 KB total, OFL). Prose register: oldstyle proportional figures, real small caps (`font-variant-caps`), italic for emphasis and display (h3, subtitles, epigraphs — the literary-magazine register). Data register: `tabular-nums lining-nums` — same face, two voices.
- Data: **discofont-3000** (the house build of Berkeley Mono), installed or from `discofont-3000/web`; without it, the mono of the system. The font is sold by U.S. Graphics and is not in this repository. Captions, labels, axes, code, kickers, controls — everything that is *apparatus* — is mono, which is our replacement for Tufte's Gill Sans accents.
- There is no third face. Density changes measure, spacing, or the mono’s width axis; it does not add a new voice.
- Banned: `text-transform` (uppercase is not structure), px type, faux small caps.

---

5 · Color
---------

**T.** From *Envisioning Information*, ch. 5, "Color and Information", verbatim: the fundamental uses of color are "to label (color as noun), to measure (color as quantity), to represent or imitate reality (color as representation), and to enliven or decorate (color as beauty)" — and because misuse is so easy, "avoiding catastrophe becomes the first principle in bringing color to information: **Above all, do no harm.**" He adopts Imhof's first rule: "Pure, bright or very strong colors have loud, unbearable effects when they stand unrelieved over large areas adjacent to each other, but extraordinary effects can be achieved when they are used sparingly on or between dull background tones." And the grand strategy: "use colors found in nature, especially those on the lighter side, such as blues, yellows, and grays of sky and shadow. Nature's colors are familiar and coherent, possessing a widely accepted harmony to the human eye." Add ch. 3's interaction warning — **1 + 1 = 3 or more**: two marks make a third visual event between them. The smallest effective difference rule ("Make all visual distinctions as subtle as possible, but still clear and effective") is *Visual Explanations*, ch. 4.

**R.** Two schemes (paper-warm light, ink-warm dark) from one palette. Accent hues that are **calm, nature-side, never a red/green pair**: each hue must carry an internal *scale* (a ramp from whisper to full voice) so ordered data gets ordered color. One loud color, spent almost exclusively on conflicts and warnings. It still has to grip — restraint is not anemia.

**D ✓.** All color exists once, in the tokens layer, as `oklch()` pairs inside `light-dark()`:

- **Ground**: warm paper (oklch 97.5% / hue 95) and warm ink — Tufte's `#fffff8` instinct, restated perceptually and inverted for dark.
- **Six accents**, nature-side and CVD-robust as a set: red (the loud one — conflicts, warnings, citations only), blue, green, gold, violet, plus mark (highlighter). Blue↔gold is the house *diverging* pair (two "neutral temperament" hues, no red/green semantics); any single hue ramps *sequentially* via `color-mix(in oklab, var(--hue), transparent N%)` — the internal orange-scale-like ladder required above, derived, never hand-picked.
- Rules/washes are ink at 82%/94% transparency — smallest effective difference as arithmetic, not eyeballing.
- Charts inherit `currentColor` and tokens; the palette cannot fork per chart or per scheme. Lint bans hex/rgb/hsl and any `oklch()` outside tokens.

---

6 · Sidenotes & marginalia
--------------------------

**T.** Footnotes force a round trip; marginal notes sit **where they are needed**. In his own words (edwardtufte.com, "Sidenotes or footnotes or what?"): "In scholarly work, the main purpose of footnotes or sidenotes is to acknowledge and credit sources, and to refer to other relevant work" — with two boundary conditions we adopt as rules: "If the marginal materials are simply references, then the standard footnotes … are fine," and "Using sidenotes or footnotes to conduct a continuous running commentary underneath the main text is probably not a good idea." His practice, measured on *VDQI* p. 97: notes and citations sit in a 50.5 mm margin column, top-aligned adjacent to the referencing passage — precisely the alignment behavior our grid placement reproduces.

**R.** Clean semantic HTML; zero layout JS; visible by default at every size; long-note tolerance; one explicit inline source spelling that neither masquerades as a bottom footnote nor admits aliases.

**D ✓.** The house pattern (1:1 pairing):

```html-fragment
<p>… claim<a class="sn" id="r-4" href="#n-4" role="doc-noteref"
      aria-describedby="n-4"></a> …</p>
<aside class="note" id="n-4" role="doc-footnote">the caveat.</aside>
```

Grid keeps each aside in the margin and reserves its full height. A ResizeObserver enhancement supplies the offset from the block top to the actual reference line, batching reads before writes. Long adjacent notes move down rather than overlap. Below the document container’s 90 ch threshold, notes return to the main flow. Without JavaScript, notes remain visible and aligned to their reference block. Sidenotes, which have no number, and margin figures retain their separate meanings.

Two things, two marks. A note `(#>text)` belongs to one word, so it has a number and is a footnote that stays beside its line. An aside `(->text)` belongs to the passage, so it has none and becomes a plain `<aside>`. Both are parentheses, which is how an aside is written anyway: the source reads well where nothing draws it.

---

7 · Tables
----------

**T.** Verbatim, *VDQI* 2nd ed.: "Tables are clearly the best way to show exact numerical values, although the entries can also be arranged in semi-graphical form. Tables are preferable to graphics for many small data sets" (p. 178); "Tables usually outperform graphics in reporting on small data sets of 20 numbers or less" (p. 56). Ordering is content, not alphabet: "There are nearly always better sequences than alphabetical — for example, ordering by content or by data values" (p. 178). And the verdict we encode in the renderer: "Given their low data-density and failure to order numbers along a visual dimension, **pie charts should never be used**" (p. 178). His tables use no vertical rules, thin sparse horizontal rules, white space as separator, aligned numbers.

**R.** Very markdown-looking (authorable as GFM), useful for work: summation rows, per-column alignment, in-cell proportional bars, hover row tracing, and explicit sorting without becoming a spreadsheet cosplay.

**D ✓.** House table: hairline horizontal rules only (strong under `thead` and above `tfoot`, whisper between body rows); headers in mono small; numeric cells `.num` end-aligned tabular-lining; `<tfoot>` carries sums at weight 550; `caption` italic and start-aligned; `.bar { --value: n }` draws in-cell bars from the accent ramp; row hover is a wash tint. `{.sortable}` opts a generated wrapper into no-dependency enhancement: header buttons retain the noun visually, gain a “sort by” accessible name, expose `aria-sort`, and preserve the source order until used.

---

8 · Charts & graphs
-------------------

**T.** All verbatim from *VDQI* 2nd ed. unless noted. The foundation (p. 92, under Playfair's Denmark & Norway chart): "Above all else show the data." The definition (p. 93): "*Data-ink* is the non-erasable core of a graphic, the non-redundant ink arranged in response to variation in the numbers represented" — with the data-ink ratio "= 1.0 − proportion of a graphic that can be erased without loss of data-information." The five principles (p. 105): "Above all else show the data. / Maximize the data-ink ratio. / Erase non-data-ink. / Erase redundant data-ink. / Revise and edit." **Range-frames** (p. 132, on showing high/low in the frame itself): "This is an excellent practice and should be used widely in all sorts of displays, both scientific and unscientific." **Dot-dash plots** (p. 133): "The dot-dash-plot combines the two fundamental graphical designs used in statistical analysis, the marginal frequency distribution and the bivariate distribution." **Small multiples** (p. 42): "Small multiples are economical: once viewers understand the design of one slice, they have immediate access to the data in all the other slices … the constancy of the design allows the viewer to focus on changes in the data rather than on changes in graphical design." **Sparklines** (*Beautiful Evidence*, pp. 46–47): "small, high-resolution graphics usually embedded in a full context of words, numbers, images. Sparklines are datawords: data-intense, design-simple, word-sized graphics." Proportion (p. 190): "If the nature of the data suggests the shape of the graphic, follow that suggestion. Otherwise, move toward horizontal graphics about 50 percent wider than tall."

**R.** The Tufte chart types as first-class citizens, themable by tokens, authorable from data alone, no dependencies, dark-mode free of charge.

**D ✓.** Shared `render.js` renders from inline JSON — `line` (range-frame axes, direct end-labels, event annotations), `dotdash`, `slope`, `sparkline`, `bar` (horizontal, sorted by value, direct value labels), and `sankey` (the rare one: layered flow diagram for pipeline losses — justified exactly when the losses are the argument, as in extraction funnels) — plus CSS-only rectangles (`.bar`, `meter`, `progress`) and hand-authored SVG small multiples. **Mermaid** (flow/sequence diagrams) is a pass-through: a ` ```mermaid ` fence becomes `<pre class="mermaid">`; the locally installed package loads only when one is present. Diagrams of *structure* may use it; diagrams of *data* may not. **Pie is not a type**: per p. 178 ("pie charts should never be used") a `chart:pie` request renders as the sorted bar chart of the same data — the contract accepts the intent and corrects the form. House rules: frame spans data; labels at the data, never legends; red only for the datum that demands it; no gradients, no 3-D, **no animation of data**. Every chart lives in `<figure>` with a `<figcaption>` that says what to notice and a visible, scoped table containing every value. The table is the exact-value, no-JavaScript, non-visual, and print rendering; the SVG is a second view over the same payload. The web entrypoint and the Obsidian bundle import this renderer rather than carrying parallel algorithms.

---

9 · Images & embeds
-------------------

**T.** Images are evidence: caption them with claims, size them to their information, integrate them in the text flow by content rather than whim, and expose provenance where it changes credibility.

**R.** YouTube, Instagram, TikTok, tweets, maps, audio, source files — but **nothing phones home before consent**, ever.

**D ✓.** Every embedded object uses one canonical JSON fence at its source position. It keeps the resolved original URI, original labels/text and uninterpreted markup, an optional deterministic local copy, and ordered OCR/description/transcript/provider-caption readings without merging derived text into source text. Local images render as lazy images, local audio/video through native players, and remote objects as source links, so conversion never creates an unsolicited third-party request.

---

10 · Code
---------

**T.** (Pre-dates him as a web concern; his relevant rule is integration — show the exact artifact, in the run of argument, captioned like evidence.)

**R.** Code is content, not decoration: our mono face, honest wrapping, highlightable lines, captions that argue. A query is also an instrument, but it must remain useful as source, remain inert until asked, expose exact terms rather than strings that merely look right, and turn a live result back into the system's durable Markdown data form.

**D ✓.** Code figures: `<figure><pre><code>` + figcaption; Berkeley Mono at `--step--1`, `tab-size: 3`, wash background with a rule accent (no frame-in- frame); `<mark>` inside `pre` for the line that matters (same mark as prose — one emphasis system everywhere); `scrollbar-gutter: stable`. Syntax-highlighting classes are accepted but muted to the token palette — color hierarchy must not out-shout the prose. Inline `<code>` gets wash + radius, `<kbd>` gets the keycap treatment. A `sparql` fence specializes that figure into one native GET form. Submit alone fetches QLever's standard JSON; the shared web/Obsidian renderer preserves lexical value and RDF metadata, resolves Wikidata labels in browser-language order through URI-bounded `VALUES` batches, emits the ordinary house table, and derives editable copyable Markdown. An immediately following pipe table is the no-request seed and no-JavaScript result. Errors preserve that table and emit one stable `[client.error][sparql]` boundary line.

---

11 · Dashboards, controls, streams
----------------------------------

**T.** An instrument panel is still an evidence display: a number with its noun, its time window, and its history; controls are apparatus and should look like apparatus. The integrity stakes are his *Visual Explanations* theme: "There are right ways and wrong ways to show data; there are displays that reveal the truth and displays that do not." (*VE*, ch. 2, on the Challenger decision displays — the canonical argument that display design is decision quality.)

**R.** Metric cards with sparklines; forms that tell the truth about state; live streams that stay legible; the cassette-deck and car-radio idiom must be buildable from these parts.

**D ✓.** Cards: hairline-separated (gap-as-rule), container-queried, metric in lining tabular with `text-box` trim, delta in green/red, trace beneath. Forms: labels mono; `:user-valid/:user-invalid` (never `:invalid` — the unwritten field is not yet wrong); `field-sizing: content` textareas; `accent-color` from tokens; `base-select` behind `@supports`. Streams: mono, timestamped, tabular numbers, newest first, bounded history; new rows inherit the mark color and fade — **motion as a past tense**; a pause control is mandatory and reduced-motion readers start paused.

---

12 · Motion & schemes
---------------------

**T.** Nothing on a Tufte page moves. The dignity of the page is stillness; change is shown as small multiples (space), not animation (time).

**R/D ✓.** Motion may only mark **state change the reader caused or must notice**: popover open, row arrival, theme swap (one view transition), and a 2 px scroll-progress hairline. All of it inside `prefers-reduced-motion: no-preference` (lint-enforced); data is never animated. Schemes: `color-scheme: light dark` + `data-theme` override cycling auto→light→dark, persisted; `light-dark()` resolves everything — there is no dark stylesheet, and lint keeps it that way.

---

13 · This product's own UI
--------------------------

The special case the system must serve first: a workbench for reviewing extracted statements. Every element it needs maps onto a system component — the app composes, it never invents:

| app element (per spec)                                | system component          |
|-------------------------------------------------------|---------------------------|
| document view ("contains the document, nothing else") | `doc-body` prose on the   |
|                                                       | page grid; TOC as         |
|                                                       | `doc-toc`                 |
| annotated spans, NER color-coding                     | `mark` -family tints from |
|                                                       | the accent ramps (§5) —   |
|                                                       | label = color-as-noun     |
| entity cards in the right sidebar                     | `side` column cards;      |
|                                                       | existing/changed/conflict |
|                                                       | = gray wash / gold / red  |
|                                                       | per §5                    |
| statement matrix, truth vs model lanes                | house table §7: `.num`    |
|                                                       | columns, tfoot sums,      |
|                                                       | in-cell bars, conflict    |
|                                                       | rows in the loud red      |
| training-convergence displays                         | `line` /`slope` charts    |
|                                                       | §8; per-run sparklines in |
|                                                       | metric cards              |
| pipeline funnel (visits→…→statements)                 | `sankey` §8 — the losses  |
|                                                       | are the argument          |
| cassette-deck play controls, pinning, QID menus       | forms §11: buttons,       |
|                                                       | `base-select` ,           |
|                                                       | `:user-valid` ; pin =     |
|                                                       | control, never copy       |
| car-radio run status (fixed bottom-right)             | streaming feed §11 in a   |
|                                                       | `card` ; motion rules §12 |
| Regel/threshold sliders                               | `input[type=range]` +     |
|                                                       | `output` (contract        |
|                                                       | island)                   |
| no static text anywhere                               | the 🪩 HARD RULE —        |
|                                                       | `script/🪩` lints the     |
|                                                       | views                     |

The rule this table encodes: **the app's UI budget is the system's component list.** A view that needs a component not in this document amends this document first (with its T/W1/Δ/R/D reasoning), then ships.

---

14 · Identifiers
----------------

**T.** Direct labelling, the rule §8 already applies to graphics — labels at the data, never a legend across the room — is a rule about names, not about charts. A legend forces a round trip through a key; so does an identifier printed on its own. `Q64` is a legend entry with the legend deleted.

**R.** Statement displays must read as sentences, not as inventory codes; a page renders from a cache and makes no network call while it does; and the markup vocabulary must not fork from Wikibase's, because the consuming app already holds Wikibase-shaped data and markup.

**D ✓.** The normative shapes live in **CONTRACT.md §4**, in Wikibase's own class names (`wb-itemlink`, `wikibase-title`, `wikibase-entitytermsview`, `wikibase-statementgroupview`/`statementview`/`snakview`/`referenceview`): label first in the text face, id subordinate in the data face; the label chosen by the document language from a consumer-supplied cache; a term from another language marked with its language, a term the cache lacks shown as an absence and never replaced by the id; the property named once per statement group with each value's qualifiers and references nested inside that value; rank written only where it departs from normal. `lint` reports a bare id in any text node outside those constructs. **No JavaScript**: the constructs are static markup and the cache is joined before the page is built — resolving a label at render time is the thing the rule exists to forbid.

15 · Source and rendering
-------------------------

**T.** "Sparklines are datawords: data-intense, design-simple, word-sized graphics" (*BE*, p. 47): one stream, no change of register between text and evidence. The typed note is part of that stream.

**R.** In an editor the author reads the source all day and the rendering now and then. Switching between them must not move the reader to another page.

**D ✓.** Each mark of the source has one drawn counterpart, in the same place and of the same extent: `====` a double rule as long as the headline, `>` a hairline in the first column, `|---|` the hairline under the head, a fence the rules above and below its figure. Weight, slant, ink and rules may differ between the views; face, size and column may not. An element without a mark of its own, such as a sidenote, takes no width in the line. The Obsidian edition implements this in the mono; its table is in [obsidian/README.md](../obsidian/README.md).

Appendix — measurement protocol
-------------------------------

Numbers marked *(measured)* were produced on 2026-07-14, headless Chromium, 1440×900, light scheme, each project's own demo document (tufte-css with ET Book woffs; ours, `SPECIMEN.html` served locally):

1. **Element metrics** — `getComputedStyle` + `getBoundingClientRect` on body/paragraph/h1/sidenote; characters-per-line = text length ÷ line boxes from `Range.getClientRects()`.
2. **White-space ratio** — full-page PNG; background sampled at (2,2); a pixel is "paper" if each RGB channel is within 16 of the background; ratio reported for the full page and for the text-column band.
3. **Book scans** — scan at known DPI; measure text block and internal geometry in mm; annotate the scan; compute paper/ink ratio on the text-block crop after thresholding. The scans are not kept here.

**Web-fitness audit** — Chrome 153 on 2026-08-04, clean local load at wide and emulated 390 × 844 viewports: eight charts, one automaton, one Mermaid diagram, native MathML, two adjacent notes, and ten visible data tables rendered with no runtime, console, network, missing-image, third-party-request, or horizontal-overflow failure. With script execution disabled, every data table, note, MathML expression, and Mermaid source remained readable. Sorting, scheme cycling, stream pausing, lazy images, and 75% print line-registration were exercised separately. These checks locked four fixes into tests and lint: MathML is built rather than leaked as TeX, placement hints cannot cross an intervening figure or table, every figure table owns an overflow wrapper, and sidenote markers carry accessible names.

**In millimetres** — `script/measure` on 2026-12-28, Chromium, the specimen and the page of Tufte CSS (`obsidian/tufte.md`), 96 px to 25.4 mm. The book is *VDQI* 2nd ed., p. 97; its column is 103.9 mm wide, and ours is scaled to it.

| measure                                   | book | desktop | tolerance |
|-------------------------------------------|-----:|--------:|----------:|
| gutter between text and margin            | 10.9 |    10.9 |       0.5 |
| margin column                             | 50.5 |    50.5 |       0.5 |
| baseline of a note to that of its line    |    0 |     0.0 |       0.3 |
| film or map in letters, beyond the column |    0 |     0.0 |       0.5 |
| page wider than the screen                |    0 |     0.0 |       0.3 |

A line is 7.9 mm on the desktop, 6.7 on a telephone and 7.1 on paper. Every distance between two blocks is an odd number of quarters of it: 3 between paragraphs, 5 before a figure, 7 before a section, 9 after a figure that ends one, 11 around a rule. A letter in a picture is twice as high as it is wide.
