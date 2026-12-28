+++
markdown = 3000.0
+++

Color for evidence — semantics to ink
=====================================

Chart color in tuf-tuf-tufte-3000 is **computed from what the color must say, never picked by eye**. Every value below was generated in OKLCH against the system's two surfaces and machine-validated for color-vision deficiency (Machado 2009 ΔE), lightness band, chroma floor, and contrast. The palettes are CSS custom properties in `tuf-tuf-tufte-3000.css`.

Start from semantics, not from color
------------------------------------

Ask what the data relation *is*; the answer picks the palette family:

| The color must say…               | Relation     | Palette family  | Channel doing the work |
|-----------------------------------|--------------|-----------------|------------------------|
| "these are different things"      | nominal      | **categorical** | hue                    |
|                                   | (identity)   | — fixed-order   |                        |
|                                   |              | hues            |                        |
| "these are ranked"                | ordinal      | **ordinal       | lightness              |
|                                   | (S/M/L,      | ramp** — one    |                        |
|                                   | stages,      | hue, stepped    |                        |
|                                   | tiers)       | lightness       |                        |
| "this much"                       | quantitative | **sequential    | lightness              |
|                                   | magnitude    | ramp** — one    |                        |
|                                   |              | hue, light→dark |                        |
| "which side of a baseline"        | polarity (±  | **diverging** — | hue = sign, lightness  |
|                                   | around       | two hues,       | = distance             |
|                                   | zero/target) | neutral         |                        |
|                                   |              | midpoint        |                        |
| "healthy / attention / failing"   | state        | **status** —    | reserved hue +         |
|                                   |              | reserved        | icon/label             |
|                                   |              | tokens, never   |                        |
|                                   |              | themed          |                        |
| "which class, and rank inside it" | nominal ×    | **paired        | hue then lightness     |
|                                   | internal     | families** —    |                        |
|                                   | ordinal      | hue = class,    |                        |
|                                   |              | lightness =     |                        |
|                                   |              | rank            |                        |

Hue carries no innate order (Bertin; Munzner's channel rankings): **never encode magnitude or rank in hue alone, never encode identity in lightness alone.** If swapping two categories would change the meaning, the variable is ordinal and takes a ramp, not hues.

Why OKLCH is the working model
------------------------------

All palettes here are designed in **OKLCH** (CSS `oklch()`, baseline-supported) and shipped as sRGB hex:

- **Perceptual lightness** — equal ΔL steps look equal, so a ramp built as a linear L sweep is visually even, and monotone lightness (the property that makes viridis CVD-robust) holds by construction.
- **Hue linearity** — changing L or C at constant h keeps the perceived hue; ramps don't drift purple the way HSL/Lab blues do.
- **Lightness constancy across hues** — categorical slots at similar L are luminance-balanced, so no slot shouts.

Gotcha that shaped this palette: the sRGB gamut is lopsided in OKLCH — mid-lightness **teals/cyans max out near C 0.10** while yellows allow 0.25+. The teal slot sits at L 0.58 because darker teals cannot reach the identity-chroma floor. When you regenerate, gamut-clamp by reducing C at constant L and h, then re-measure.

Categorical (identity)
----------------------

Muted, bookish hues from the system's own families (madder, teal, ochre, moss…), **assigned in this fixed order, never cycled, never re-sorted by value**. The order is the CVD-safety mechanism: it was chosen by enumerating all orderings and maximizing the minimum adjacent Machado ΔE (light 54.0, dark 46.7 — target ≥ 12).

| Slot | Name      | Light `#fffef8` | Dark `#1a1e18` | OKLCH (light)     |
|-----:|-----------|-----------------|----------------|-------------------|
|    1 | madder    | `#a04038`       | `#c4675e`      | 0.50 / 0.13 / 27  |
|    2 | indigo    | `#585399`       | `#7a76bf`      | 0.48 / 0.11 / 285 |
|    3 | moss      | `#4c7731`       | `#679956`      | 0.52 / 0.11 / 135 |
|    4 | teal      | `#0088a5`       | `#1f9bba`      | 0.58 / 0.14 / 220 |
|    5 | sienna    | `#c16e2d`       | `#c87b43`      | 0.62 / 0.13 / 55  |
|    6 | plum      | `#9b5686`       | `#b871a1`      | 0.55 / 0.11 / 340 |
|    7 | ochre     | `#bb881a`       | `#ba8a2e`      | 0.66 / 0.13 / 80  |
|    8 | verdigris | `#00a085`       | `#2ba38a`      | 0.63 / 0.12 / 175 |

Validated: both modes pass all checks in adjacent mode (stacks, grouped bars, lines). **Scatter, bubble, choropleth, small multiples** compare *any* two marks, and there madder↔moss collapse to ΔE 2.4 under deuteranopia (the red–green axis): use slots that are pairwise safe — light mode **madder, indigo, teal, sienna, verdigris**; dark mode **madder, indigo, sienna, plum**; both modes **madder, indigo, sienna** — and add direct labels beyond three. A 9th series is never a new hue; fold it into "Other" (`--muted`).

Ordinal & sequential (rank & magnitude)
---------------------------------------

One hue, monotone lightness. Default hue is **teal** (the system's evidence color); a second simultaneous magnitude context takes **ochre**. Full ramps for continuous magnitude (heatmaps, choropleths); the ordinal subset keeps every discrete mark ≥ 2:1 against its surface.

Teal, light mode (100→800, light→dark): `#d3edf6 #acdae9 #84c6db #58b3ce #0f9fc0 #0085a1 #006c83 #005366` Ochre: `#f6e6cb #e6cda4 #d6b57e #c69d55 #b68522 #9b6e00 #7e5900`

- **Ordinal, light** (5 discrete steps): `#58b3ce #0f9fc0 #0085a1 #006c83 #005366`
- **Ordinal, dark** (anchor flips — darkest step recedes toward the dark surface): `#0085a1 #0f9fc0 #58b3ce #84c6db #acdae9`

In dark mode a sequential ramp **flips its anchor**: "more" stays the higher-contrast end. Both ordinal ramps pass monotone-L, ΔL ≥ 0.06, and light-end contrast checks.

Diverging (polarity)
--------------------

**teal ↔ madder** — cool vs warm, and safe on the deutan/protan axis (poles ΔE ≥ 31 under CVD; a red↔green diverging pair would collapse). The midpoint is a neutral warm gray at paper lightness — *never a hue*, so "no signal" reads as nothing:

`#00566a #2a7d94 #74a8b8 #b2d0da · #ebe9e5 · #e7c0bb #cc8b84 #a8564e #822c27`

Equal steps per arm; pin the midpoint to the meaningful zero/target, not to the data median. Use diverging only when a true baseline exists.

Valence — good/neutral/bad across cultures
------------------------------------------

The Western mapping (green = good, red = bad, amber = between) is a **locale convention, not a universal**:

- In mainland-Chinese, Taiwanese, Japanese and Korean financial contexts **red = up/prosperity and green = down** — the exact inverse. Trading apps localize the polarity per market.
- White is mourning in much of East Asia; green is sacred in Islam and a cuckold taboo in China; yellow ranges imperial to obscene by region.
- **Blue is the nearest thing to a universally safe, positive-neutral hue** — which is why teal anchors this system's neutral and sequential roles.

Rules, in order of force:

1. **Valence never rides on hue alone.** Pair it with sign (`+/−`), direction (▲/▼), an icon, position, or a word. This is also the CVD rule — one rule covers both. (IBM Carbon's status pattern: color + shape + symbol.)
2. Audience is international or unknown → prefer the **culture-neutral pair teal = ahead / sienna = behind** (cool/warm, no traffic-light reading, CVD-safe) with redundant markers.
3. Audience expects a specific convention → apply it *as a locale setting*: Western `good=moss, bad=madder`; East-Asian-markets `good=madder, bad=moss` — same tokens, swapped mapping, redundant markers unchanged.

Status tokens (fixed, never used as "series 4", always with a word or mark):

| Role    | Light     | Dark      | Contrast (text, light/dark) |
|---------|-----------|-----------|-----------------------------|
| good    | `#3d6b32` | `#98cf8b` | 6.2 / 9.4                   |
| warn    | `#8d6300` | `#e5bf6d` | 5.3 / 9.7                   |
| bad     | `#a04038` | `#ea9891` | 6.3 / 7.6                   |
| neutral | `#477a8a` | `#8bb6c4` | 4.7 / 7.7                   |

These deepen the UI tokens (`--ok`, `--warn`, `--accent`) to text-grade contrast; all clear WCAG 4.5:1 as text on their surface.

Classes with internal order (nominal × ordinal)
-----------------------------------------------

When each class carries its own internal ranking (per-language editions × quality tier; per-source × recency), **hue names the class, lightness carries the rank** — the ColorBrewer-"Paired" idea generalized to N steps:

| Family | light → dark (light mode) | dark mode (flipped anchor) |
|--------|---------------------------|----------------------------|
| teal   | `#63b1c9 #0085a1 #00566a` | `#13748d #4197b0 #67bbd5`  |
| madder | `#d58f8d #ae5c5a #86262b` | `#965351 #bb7472 #e19794`  |
| ochre  | `#bba265 #92731a #614900` | `#7f6522 #a18746 #c6ab6a`  |

Cross-family separation at matched lightness steps: worst ΔE 15.4 under CVD (all pairs ≥ 12 target at the two upper steps; label the darkest step directly). Cap at 3 families × 3 steps — beyond that, split into small multiples.

Color-vision deficiency — the constraints that shaped everything
----------------------------------------------------------------

~8% of men (deutan + protan) cannot use the red–green axis; ~0.01% lose blue–yellow (tritan). Consequences baked into this document:

- The categorical **order** interleaves warm/cool so adjacent marks never differ only along red–green; madder and moss are never adjacent and never share a scatter.
- Ramps carry magnitude in **monotone lightness**, which survives every CVD type (the viridis principle); hue is only a garnish there.
- The diverging pair is **teal↔madder**, not green↔red.
- Confusion pairs to avoid at matched lightness: red↔green, green↔brown, blue↔purple, pink↔gray.

Reference CVD-safe palettes if you need to leave this system: Okabe–Ito (8), Paul Tol bright/muted, viridis/cividis for continuous data.

Regenerate and re-validate
--------------------------

The palettes were computed, not picked: Machado ΔE for colour blindness, lightness bands, chroma and contrast, against the surfaces `#fffef8` and `#1a1e18`. Whoever changes a hue checks the same.

Rules that survive any regeneration: identity band L 0.43–0.77 light / 0.48–0.67 dark; chroma ≥ 0.10; adjacent CVD ΔE ≥ 12 (8–12 only with direct labels/texture); marks ≥ 3:1 on surface or a relief channel ships. Ramps are judged by monotone lightness, not by the categorical rules.
