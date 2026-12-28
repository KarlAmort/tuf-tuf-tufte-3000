+++
markdown = 3000.0
+++

tuf-tuf-tufte-3000 — the input contract (normative)
===================================================

One construct, one spelling. Anything an author wants to do has exactly one way to write it; anything with two ways to write it is a bug in this document. `transform` turns contract markdown into contract HTML; the single installed Crystal `markdown` runner rejects Markdown violations. [DESIGN.md](DESIGN.md) holds the evidence and decisions; this file describes the rendered language. `crystal/src/markdown/rules.json` is the canonical machine-readable registry, implemented by `crystal/src/markdown/`; the renderer obtains its schemas and acceptance decisions from that runner.

Indentation everywhere is **3 spaces**, never tabs. Markdown continuation blocks retain the format’s necessary 4-space indentation. Paragraphs are one semantic line. A stored or exported book opens with its title as an underlined H1 equal to the front-matter `title`. H1 and H2 are underlined (`=` and `-`), the underline as long as the headline; H3 and below, and headlines that would read as a list, quote or table, use ATX syntax; pipeline, skill and platform sources use ATX throughout, and every model is fed ATX. A source with `lang = "de"` quotes »like this« and ›this‹; `markdown --fix` corrects it. Every source declares its Markdown version first in its front matter as `markdown = 3000.0`; `markdown --fix` stamps it, and the renderer refuses any other version. Ordinary document front matter owns the only H1 when it carries a `title`; a pipeline source instead carries exactly one body H1 byte-identical to `title`, because that immutable Markdown is simultaneously model input and the coordinate space for source pointers.

Front matter serialization
--------------------------

House front matter is TOML between opening and closing `+++` lines. The canonical spelling is one `key = value` assignment per source line, with `markdown = 3000.0` first for documents. Strings use double quotes and escaped line breaks; integers, finite floats and booleans retain their types. Arrays use `[value, value]`; nested records use `{key = value}` inline tables, including arrays of records. Keys containing punctuation or spaces are quoted. Date strings and text identifiers remain quoted strings. Section tables, dotted keys, multiline strings and alternate numeric spellings are outside this contract’s canonical subset.

`markdown --fix` converts legacy YAML headers. `markdown --fix --frontmatter-only PATH…` performs only that migration, verifies metadata equality and byte-identical bodies, and is idempotent; `--check --frontmatter-only` reports remaining migrations without writing. TOML has no null: null metadata, YAML aliases, object tags and malformed headers produce diagnostics without modifying the file. Resolve those values explicitly rather than replacing them with empty text. Skill and provider-platform profiles retain their externally required YAML envelopes; vendor, fixture and immutable ownership is never silently promoted to writable. The renderer retains read compatibility with legacy YAML during migration.

The `identified` profile adds bibliographic admission to the literature contract. A `book` requires a checksum-valid quoted ISBN. A `publication`, `article`, `journal` or `paper` requires ISSN, DOI, PMID or an arXiv identifier; ISSN includes its checksum. Only `website` and `web_article` may use a canonical HTTP(S) URI as their document identifier. Other media types are not admitted by this profile. Every name in `author`, including semicolon-separated names and lists, requires a corresponding `author_ids` entry containing an OpenLibrary author ID, Wikidata QID, checksum-valid ORCID or `viaf:ID`. Edition and work IDs do not identify authors. Missing identifiers are diagnostics; correction never invents them. The literature profile remains available for repairing source conversions before admission.

```toml
markdown = 3000.0
title = "Evidence"
lang = "en"
nav = {Library = "/"}
```

0 · Rendering injectivity
-------------------------

Markdown Law I is *the source is the rendering*. Its testable name is **rendering injectivity**. Let `L` be the body language accepted by the complete Markdown ruleset, let `R` be `transform`’s canonical fragment renderer, and exclude TOML front matter from both. The law is:

`a, b ∈ L ∧ R(a) = R(b) ⇒ a = b`.

Thus every single change to an accepted body either makes the changed source invalid or changes the canonical HTML bytes. The accepted language has no alternate spelling, invisible channel, decorative whitespace, or parser accident which the renderer erases. The source is the primary human interface: it must be easy and enjoyable to read with the eyes and cognitive machinery people actually have, before any preview exists.

The consequences are concrete:

- Markdown comments are forbidden. Hidden prose and hidden control metadata are both failures; make the datum visible or place machine state in its owning non-Markdown format. Comment syntax inside a code span or fenced literal remains data, not a comment.
- One construct has one spelling. Entities, needless escapes, alternate heading and emphasis forms, ambiguous indentation, and semantically empty whitespace are rejected or canonicalized.
- Paragraphs carry semantic rather than display line breaks. A source line is meaningful, not a disposable wrapping hint.
- Pipe tables are already tables in source: their pipes occupy fixed display columns, their text is left-aligned, their numeric and temporal values are right-aligned, and wide Unicode is measured as a terminal displays it.
- Generated and transformed Markdown has no lesser dialect. It is accepted only after the same canonical formatter and complete ruleset accept it.
- TOML front matter is outside rendering injectivity because it configures the document shell rather than the body fragment. Its separate closed schema and canonical serialization govern it.

The restriction can be tested by mutation. Such a test renders the original body, makes atomic deletions and duplications at every syntax, whitespace, and line boundary plus representative content points, adds targeted parser-equivalent substitutions, and asks the complete ruleset to reject every changed body whose canonical HTML is unchanged. A surviving mutation is reported with its file, source location, edit, and literal before/after text, and becomes a permanent regression case. Finite mutation testing is executable evidence for the law rather than a proof over every Unicode string; the law itself remains the design criterion for every syntax and rule.

1 · Markdown
------------

Dialect: kramdown with the GFM parser, automatic heading identifiers, soft source line breaks, no syntax highlighting, and build-time native MathML. The twenty-nine house extensions are front matter, page break, sidenote, margin note, new thought, epigraph, chart, Mermaid, captioned code, embed, width hint, math, datatree, automaton, map, pipeline, prompt map, simulation, button, text field, search, text area, select, choice, range, meter, progress, disclosure, and output.

| construct              | the one spelling    | intermediate HTML (what `transform` must emit)                                        |
|------------------------|---------------------|---------------------------------------------------------------------------------------|
| version                | TOML front matter   | nothing; the renderer accepts exactly this version and refuses any other              |
|                        | `markdown = 3000.0` |                                                                                       |
|                        | as the first key    |                                                                                       |
| library envelope       | a published work's  | nothing; scalars or lists of scalars, a meaningful `title` for each work; any other   |
|                        | front matter:       | key is refused                                                                        |
|                        | `media_type` ,      |                                                                                       |
|                        | `source` ,          |                                                                                       |
|                        | `source_sha256:` ,  |                                                                                       |
|                        | `words` , `author`  |                                                                                       |
|                        | , `editor` ,        |                                                                                       |
|                        | `translator` ,      |                                                                                       |
|                        | `translated` ,      |                                                                                       |
|                        | `publisher` ,       |                                                                                       |
|                        | `date` , `isbn` ,   |                                                                                       |
|                        | `canonical_uri` ,   |                                                                                       |
|                        | `openlibrary` ,     |                                                                                       |
|                        | `openlibrary_work`  |                                                                                       |
|                        | , `number_of_pages` |                                                                                       |
|                        | , `physical_format` |                                                                                       |
|                        | , `subtitle` ,      |                                                                                       |
|                        | `work_title` ,      |                                                                                       |
|                        | `work_year` ,       |                                                                                       |
|                        | `series` , `volume` |                                                                                       |
|                        | , `rating`          |                                                                                       |
| title/meta             | TOML front matter   | masthead + `main > header` ; values are HTML-escaped                                  |
|                        | `title` , `lang` ,  |                                                                                       |
|                        | `kicker` ,          |                                                                                       |
|                        | `abstract`          |                                                                                       |
| pipeline source        | the pipeline        | its exact body H1 is rendered once; the shell uses `title` for `<title>` but does not |
|                        | metadata envelope   | synthesize a second H1                                                                |
|                        | starts `title` ,    |                                                                                       |
|                        | `canonical_uri` ,   |                                                                                       |
|                        | `source_type` and   |                                                                                       |
|                        | includes `lang` ,   |                                                                                       |
|                        | `selection` ;       |                                                                                       |
|                        | corpus inputs also  |                                                                                       |
|                        | use `split` ;       |                                                                                       |
|                        | structured values   |                                                                                       |
|                        | are canonical JSON  |                                                                                       |
|                        | scalars; one exact  |                                                                                       |
|                        | matching body H1 is |                                                                                       |
|                        | required gathered   |                                                                                       |
|                        | prose is foreign    |                                                                                       |
|                        | content: structure  |                                                                                       |
|                        | is canonical, while |                                                                                       |
|                        | voice, casing,      |                                                                                       |
|                        | source-line style,  |                                                                                       |
|                        | and table spacing   |                                                                                       |
|                        | remain verbatim     |                                                                                       |
| mount                  | front matter `base` | `<base href="…">` ; `/` brand points to the mounted document root; omitted documents  |
|                        | — an absolute local | retain `/`                                                                            |
|                        | directory path      |                                                                                       |
| assets                 | front matter `root` | local `.css` links and `.js` modules after the system; remote/scheme-relative paths   |
|                        | and space-separated | are refused                                                                           |
|                        | `assets`            |                                                                                       |
| nav                    | front matter `nav`  | masthead `<nav>` links after the brand, authored labels name destinations in the      |
|                        | — label/path map or | document language; bare paths retain their literal labels; remote paths are refused   |
|                        | space-separated     |                                                                                       |
|                        | local paths to the  |                                                                                       |
|                        | page's own          |                                                                                       |
|                        | artifacts (source   |                                                                                       |
|                        | markdown, data      |                                                                                       |
|                        | files)              |                                                                                       |
| columns                | front matter        | `div.doc-body` with `style="--columns: N"` ; `.columns` for N > 1 (a custom property  |
|                        | `columns = N` (1–9) | is the only thing `style=` may carry)                                                 |
|                        | — how many text     |                                                                                       |
|                        | columns the body is |                                                                                       |
|                        | SET in; the layout  |                                                                                       |
|                        | renders fewer when  |                                                                                       |
|                        | the viewport cannot |                                                                                       |
|                        | carry N at a        |                                                                                       |
|                        | readable measure,   |                                                                                       |
|                        | and one in portrait |                                                                                       |
| headings               | ordinary documents  | `h1` –`h6` with slug ids; only pipeline sources emit body `h1`                        |
|                        | use `##` –`######`; |                                                                                       |
|                        | pipeline sources    |                                                                                       |
|                        | use one exact       |                                                                                       |
|                        | `# title` , then    |                                                                                       |
|                        | lower levels        |                                                                                       |
| emphasis               | `*italic*` ,        | `em` , `strong`                                                                       |
|                        | `**strong**` —      |                                                                                       |
|                        | never `_`           |                                                                                       |
| footnote               | `text[^id]` plus    | linked footnote reference and definition; spaces shown here around `^id` are omitted  |
|                        | `[ ^id ]:` without  |                                                                                       |
|                        | those display       |                                                                                       |
|                        | spaces;             |                                                                                       |
|                        | pipeline-source     |                                                                                       |
|                        | definitions may be  |                                                                                       |
|                        | empty when the      |                                                                                       |
|                        | gathered source     |                                                                                       |
|                        | leaves them         |                                                                                       |
|                        | unresolved          |                                                                                       |
| page break             | `[p. N = F]`, with  | linkable `<span role="doc-pagebreak">` retaining the scan page and the folio; inline  |
|                        | a positive scan     | at a page-crossing sentence, otherwise an unobtrusive block; pages increase strictly  |
|                        | page N and the      |                                                                                       |
|                        | printed folio F,    |                                                                                       |
|                        | Arabic or Roman;    |                                                                                       |
|                        | `[p. N]` if none is |                                                                                       |
|                        | printed             |                                                                                       |
| note                   | `(#>text)`, to its  | numbered `<a role="doc-noteref">` + following                                         |
|                        | own `)` or the end  | `<aside class="note" role="doc-footnote">`                                            |
|                        | of the line         |                                                                                       |
| sidenote               | `(->text)`,         | `<aside class="sidenote">` (unnumbered)                                               |
|                        | likewise            |                                                                                       |
| new thought            | two or more words   | `<new-thought>`                                                                       |
|                        | in CAPITALS that    |                                                                                       |
|                        | open a paragraph    |                                                                                       |
|                        | and are followed by |                                                                                       |
|                        | small letters       |                                                                                       |
| epigraph               | paragraphs indented | `<blockquote class="epigraph"><p>…</p><footer>… <cite>…</cite></footer></blockquote>` |
|                        | by three spaces,    |                                                                                       |
|                        | the last line       |                                                                                       |
|                        | `— Name, *Work*`    |                                                                                       |
| blockquote             | `>` paragraphs (no  | `blockquote`                                                                          |
|                        | attribution line)   |                                                                                       |
| lists                  | `-` for unordered   | `ul` /`ol`                                                                            |
|                        | (never `*` /`+`),   |                                                                                       |
|                        | `1.` for ordered    |                                                                                       |
| table                  | GFM pipe table;     | `.table-wrap > table` with scoped headers, matching `td[data-label]` , numeric        |
|                        | header required;    | classes, optional `tfoot` , and accessible sort buttons added by JS                   |
|                        | `--:` marks numeric |                                                                                       |
|                        | columns; a final    |                                                                                       |
|                        | all-bold row is the |                                                                                       |
|                        | total;              |                                                                                       |
|                        | `{.sortable}` opts  |                                                                                       |
|                        | into sorting;       |                                                                                       |
|                        | layout, row kinds   |                                                                                       |
|                        | and cell formats:   |                                                                                       |
|                        | §1a                 |                                                                                       |
| table continuation row | a body row whose    | merged into the preceding row's first cell as `<small>` , one per continuation row,   |
|                        | first cell starts   | so sorting carries the detail with its row                                            |
|                        | `↳` and whose other |                                                                                       |
|                        | cells are all empty |                                                                                       |
|                        | — subordinate       |                                                                                       |
|                        | detail of the row   |                                                                                       |
|                        | above (name chains, |                                                                                       |
|                        | successor edges,    |                                                                                       |
|                        | component           |                                                                                       |
|                        | breakdowns); full   |                                                                                       |
|                        | column count, so    |                                                                                       |
|                        | the source stays a  |                                                                                       |
|                        | rectangle           |                                                                                       |
| numeric qualifier      | in a right-aligned  | `value <small>qualifier</small>` ; the parentheses are the markdown spelling of the   |
|                        | cell, a trailing    | subordination and are not rendered                                                    |
|                        | parenthetical       |                                                                                       |
|                        | `227735 (2023)` —   |                                                                                       |
|                        | the measurement's   |                                                                                       |
|                        | own qualifier       |                                                                                       |
|                        | (year, unit,        |                                                                                       |
|                        | currency), never    |                                                                                       |
|                        | prose               |                                                                                       |
| code                   | tagged fence;       | plain `pre > code.language-*` , or `figure.code` with `figcaption` when captioned     |
|                        | optional            |                                                                                       |
|                        | `caption="…"`       |                                                                                       |
| SPARQL code            | `sparql` ; optional | `figure.sparql` containing a labelled query field, explicit GET submit, live state,   |
|                        | `caption="…"` ; an  | typed result-table host, editable generated-Markdown field, and optional `figcaption` |
|                        | immediately         | ; the adjacent table remains the no-JavaScript pre-populated result                   |
|                        | following pipe      |                                                                                       |
|                        | table is its        |                                                                                       |
|                        | pre-populated       |                                                                                       |
|                        | result              |                                                                                       |
| chart | ` ` `` chart:TYPE caption="…" ` +     | `figure.chart` containing payload, SVG host, caption, and a visible `.table-wrap > .figure-data` ; pie |  |
|                        | JSON; TYPE ∈ line, dotdash, slope,    | intent renders as sorted bar                                                                                 |
|                        | sparkline, bar, sankey, pie           |                                                                                                              |
| datatree               | ` ` `` datatree caption="…"           | `figure.datatree > pre > code.language-datatree + figcaption`                                                |
|                        | ` + optional ` # root=PATH            |                                                                                                              |
|                        | name=%FORMAT …`, fixed columns, and   |                                                                                                              |
|                        | the variable tree last                |                                                                                                              |
| automaton              | ` ` `` automaton caption="…"          | drawn SVG plus a visible transition table in `figure.automaton`; role changes ink weight, never hue          |
|                        | ` + JSON ` start`, `accepting` ,      |                                                                                                              |
|                        | optional `stack` , `states` , `edges` |                                                                                                              |
|                        | ; every entry has `of` and a contract |                                                                                                              |
|                        | role                                  |                                                                                                              |
| pipeline               | first ` ` `` pipeline caption="…"     | linked compound polygons for the full process, exactly one focused operation, and the same topology as a     |
|                        | ` defines ` id`, `focus` ,            | visible table                                                                                                |
|                        | hierarchical `nodes` , and `edges` ;  |                                                                                                              |
|                        | later fences use `ref` plus `focus`   |                                                                                                              |
| prompt map             | ` ` `` promptmap caption="…"          | collapsed provenance ledger; every resolvable piece points to one later prompt, node, edge, heading,         |
|                        | ` + one JSON object per prompt with ` | catch-all, or the entry itself                                                                               |
|                        | id`, verbatim `text` , and one or     |                                                                                                              |
|                        | more `pieces` carrying                |                                                                                                              |
|                        | character-offset `span` ,             |                                                                                                              |
|                        | `was_bleibt` , and `why`              |                                                                                                              |
| map                    | ` ` `` map caption="…" ` + JSON `     | `figure.map[data-map]` with local frame, caption, and visible configuration table; the consuming project     |
|                        | center`, `zoom` , `style` , `tracks`  | alone may fetch tiles                                                                                        |
|                        | , `profile`                           |                                                                                                              |
| diagram | fence ` ` `` mermaid ` — structure    | `<pre class="mermaid">` (renders only with the opt-in mermaid include) |  |
|                        | only, never data                      |                                                                                                              |
| simulation             | ` ` `` simulation caption="…"         | `figure.simulation[data-simulation]` with payload, widget host, derived Mermaid structure, caption, and a    |
|                        | ` + JSON: optional `query` endpoint   | visible preset table; the widget runs only with the opt-in simulation include                                |
|                        | and `presets` , each with `nodes` ,   |                                                                                                              |
|                        | `shape` , `warmup` , `retain` ,       |                                                                                                              |
|                        | `prefetch` , and `queries` or         |                                                                                                              |
|                        | `replay`                              |                                                                                                              |
| embed | ` ` `` embed ` containing canonical   | `figure.embed` with local media or a source link, caption, textual representations, and preserved source |  |
|                        | one-line JSON (§1b)                   | markup                                                                                                       |
| width hints            | `{.wide}` / `{.margin}` after a       | class on the preceding generated wrapper                                                                     |
|                        | figure or table; tables may add       |                                                                                                              |
|                        | `.sortable`                           |                                                                                                              |
| rules                  | `---`                                 | `hr`                                                                                                         |
| math                   | `$$…$$`                               | build-time KaTeX grammar serialized as native MathML with the TeX source retained in `annotation`            |

Control fences contain canonical one-line JSON. `button` keys are `action`, optional `item`, `uri`, `label`; `action` selects the generated most-frequent Mac binding from the shortcut atlas, while `item` names its subject. Web and Obsidian emit that binding visibly, expose it through `aria-keyshortcuts`, execute it from the keyboard, and list it behind `?`. `textfield`, `search`, `textarea`, `select`, `choice`, `range`, `meter`, `progress`, `disclosure`, and `output` carry only the keys listed in `transform`; every named control has a visible label, ordered choices are `{value,label}` objects, quantitative controls preserve their explicit bounds and value, and search always registers `/`.

`sparql` is the operated specialization of an ordinary tagged code fence, not a second query syntax. The source is a labelled editable field in a native `method="get"` form whose action is exactly `https://qlever.dev/api/wikidata`; JavaScript prevents navigation only to request `application/sparql-results+json`, and no request occurs before submit. SELECT variables retain response order; ASK becomes one boolean cell; unbound values, IRIs, blank nodes, language strings, booleans, numeric XML Schema types, and temporal XML Schema types retain their lexical value and exact binding metadata while receiving their semantic HTML form. Wikidata IRIs receive labels in `navigator.languages` order, then the document language, `mul`, and `en`, through one or more URI-length-bounded `VALUES` GETs after the main result. Failure to resolve a label leaves an explicit absence and never discards the result.

The result table is the ordinary house table. Its Markdown field is editable and copies the current table as a pipe table with reference links and the table’s width/sort hints. Pasting that Markdown immediately after the fence pre-populates the same view without a request; without JavaScript the form still submits to QLever and the adjacent table remains visible. A failed or aborted execution never removes pre-populated data.

Banned in contract markdown: Markdown comments, raw HTML outside the island whitelist, underscore emphasis, `*`/`+` bullets, ordinary-document body H1, ATX H1 and H2, alternate square/angle inline-extension tags, untagged fences, Markdown images, and hand-written iframe. There are no comment waivers.

1a · Data tables
----------------

A pipe table is a data table, and its source is itself a rendering: constant column widths against an **80-character page budget**, so the plain text already reads as the table. `markdown --check` flags a table off this layout; `markdown --fix` rewrites it — widths, padding, the alignment row, and wrapping are the fixer's job, never the author's.

Layout law:

- **Tables preserve comparisons.** Native table layout shares column widths across the header, body and total. A narrow viewport scrolls the table locally when its minimum readable width exceeds the available space; it never turns rows into unrelated cards or clips evidence. Numeric cells remain end-aligned. The page itself must not overflow.
- **Column widths are constant** down the table. A cell pads on the side its alignment leaves free — right-aligned cells pad left, text cells pad right — so figures align in the source exactly as they will on the page.
- **The budget is 80 characters.** Widths are chosen from the column data: every column at least its longest atomic token (a link, a reference link, a code span, a word — an atom never breaks across source rows) and at least its header, the remainder distributed toward natural widths. When the atoms alone exceed 80, the source runs wider; the table wrapper may scroll locally while prose still reflows.
- **The first column is the anchor.** It never wraps in the source and is never blank in a data row. An absent value elsewhere is `—`, never a blank cell — a blank first cell is the continuation spelling below.
- **A long cell wraps into cell-continuation rows.** ↳ rows and group rows may overflow the budget; the header row never wraps.

Sorting moves a parent and its following data-bearing `↳` rows together within their group. If the parent has no value in the selected column, the first present child value supplies the sort key; it is not an aggregate. Missing values remain last in either direction. Sorting controls use the document language.

Every web UI loads the shared browser module as well as the stylesheet. The module reuses the authored `[data-shortcut-overlay]` panel or supplies one with a native `?` button. Help is a viewport-centered popover, 70% of the viewport wide and at most 70% of its current height, with internal scrolling. It is independent of document scroll and citation anchors. `/` always focuses the available search control, and is its visible prompt, at the beginning of the field and in place of any other placeholder; `?` always toggles help. These keys are reserved ahead of contextual actions. Text inputs, selects, editable descendants, textboxes, searchboxes, comboboxes, and input-method composition retain their typing. Escape closes help through the native popover behavior. Contextual actions register through `registerShortcuts`; unavailable actions remain visible but do not execute. Keep native control bindings and browser commands intact. Every key a page reacts to is listed behind `?`; a page is not tested until `?`, `/` and that list have been checked.

An operated table may disclose evidence from its row. Keep the native row and cell semantics; mark the row `data-row-action`, make it keyboard focusable, and expose `aria-expanded`, resolving `aria-controls` while open, and `aria-busy` while loading. Enter and Space toggle; Escape closes. Links and other controls keep their own actions, and selecting text does not open the row. Place the disclosure after that parent’s subordinate rows with a spanning cell. Show failures there with a retry control; do not replace the original evidence. Print and no-script reading retain the original table. Group controls begin disabled and expanded in source HTML; enhancement enables them and applies the requested initial collapse. Repeated generic “open details” buttons add no information.

Every interface term must name necessary content, metadata, a control or observed state; be specific, correct, in the surrounding language, succinct and non-repetitive; and avoid internal flags or identifiers. An identifier is visible only where it helps resolve a source or report a concrete failure. A score must name its measure and expose its derivation; an index must not imply a measured percentage or probability.

Row kinds, one spelling each:

| row                | the one spelling | intermediate HTML                        |
|--------------------|------------------|------------------------------------------|
| header             | first row +      | `thead > tr > th[scope=col]` , `.num`    |
|                    | alignment row;   | from `--:`                               |
|                    | lowercase; the   |                                          |
|                    | unit lives here  |                                          |
|                    | (`revenue m€`,   |                                          |
|                    | `dewiki /7` ),   |                                          |
|                    | never in the     |                                          |
|                    | cells            |                                          |
| data               | one logical row, | one `tr`                                 |
|                    | wrapped as       |                                          |
|                    | needed           |                                          |
| cell continuation  | first cell       | merged by `transform` into the row       |
|                    | blank, at least  | above, same column, space-joined — one   |
|                    | one other filled | semantic row                             |
| subordinate detail | `↳ …` in the     | `<small>` inside the first cell of the   |
|                    | first cell, the  | row above                                |
|                    | rest empty       |                                          |
| group header       | `**name**` in    | `tr.group > th[scope=rowgroup][colspan]` |
|                    | the first cell,  | ; under `{.sortable}` rows sort within   |
|                    | the rest empty   | their group                              |
| collapsed group    | a group-header   | the same rowgroup header containing the  |
|                    | row followed     | canonical table-group toggle; following  |
|                    | immediately by   | rows start collapsed and open in place   |
|                    | `↳ collapsed` in |                                          |
|                    | the first cell   |                                          |
|                    | and empty        |                                          |
|                    | remaining cells  |                                          |
| total              | final row, every | `tfoot`                                  |
|                    | cell `**bold**`  |                                          |

Cell formats by type — the defaults; a deviation is deliberate and named in a caption or ↳ line, and the fixer never rewrites values, only layout:

| type                                     | align | spelling              | example            |
|------------------------------------------|-------|-----------------------|--------------------|
| ordinal, index                           | right | bare integer, no      | `7`                |
|                                          |       | grouping; header `#`  |                    |
| count, measure                           | right | integer,              | `12 847`           |
|                                          |       | narrow-no-break-space |                    |
|                                          |       | grouping (U+202F)     |                    |
|                                          |       | from five digits      |                    |
| year                                     | right | bare, no grouping     | `1943`             |
| date                                     | right | ISO 8601; partial     | `1943-05-16` ,     |
|                                          |       | where partial is the  | `1943-05`          |
|                                          |       | truth                 |                    |
| time, datetime                           | right | `HH:MM` (`:SS`); date | `14:07` ,          |
|                                          |       | before time           | `1943-05-16 14:07` |
| fixed decimal (currency, temperature, …) | right | constant precision    | `21.50` ,          |
|                                          |       | per column, trailing  | `2 411 (pass 2)`   |
|                                          |       | zeros kept; unit and  |                    |
|                                          |       | currency in the       |                    |
|                                          |       | header; a per-cell    |                    |
|                                          |       | deviation is the      |                    |
|                                          |       | numeric qualifier     |                    |
|                                          |       | `(…)`                 |                    |
| ratio, float                             | right | consistent            | `0.93`             |
|                                          |       | significant digits;   |                    |
|                                          |       | bare number, `%` only |                    |
|                                          |       | when the header names |                    |
|                                          |       | it                    |                    |
| delta, signed domain                     | right | explicit ASCII sign,  | `+412` , `-28` ,   |
|                                          |       | zero unsigned         | `0`                |
| range                                    | right | en dash, unspaced; an | `1873–1896` ,      |
|                                          |       | open end stays open   | `1896–`            |
| URI                                      | —     | never bare:           | `[2/7][de-Q64]`    |
|                                          |       | `[datum](uri)` , or   |                    |
|                                          |       | `[datum][ref]` with   |                    |
|                                          |       | the reference         |                    |
|                                          |       | definitions directly  |                    |
|                                          |       | under the table when  |                    |
|                                          |       | inline URLs would     |                    |
|                                          |       | blow the budget       |                    |
| identifier                               | left  | in backticks (code is | `` `Q64` ``        |
|                                          |       | the §4 exemption);    |                    |
|                                          |       | the labelled form is  |                    |
|                                          |       | preferred             |                    |
| enum, string                             | left  | lowercase unless a    | `open`             |
|                                          |       | proper name; absence  |                    |
|                                          |       | is `—`                |                    |
| mark, boolean                            | left  | `✓` `✗` `—`           | `✓`                |
| free text                                | left  | typographic quotes;   | `“…”`              |
|                                          |       | wraps via             |                    |
|                                          |       | continuation rows     |                    |

1b · Embedded content
---------------------

What a writer puts in by hand is one line, with a blank line above and below:

```text
![The army's march](march.png "A caption makes it a figure, none a plate.")

youtube:YslQ2625TR4

   just setting up my twttr
   — jack, 21 March 2006, https://twitter.com/jack/status/20
```

A sound or a film of one's own is written like a picture, by its address. `youtube:ID`, `instagram:ID` and `tiktok:ID` stand for a film, `youtube:ID?t=90` from that second on. The editor turns such a line, or a pasted address, into a fence of that name: title, author and date are its caption, and its body is the picture in ASCII, 72 columns at most, with the words below it if they are too long for a caption. A page shows these letters until the reader asks for the film; of Instagram it shows them and a link, because Instagram has no frame without its own interface. Rendered links to Instagram and Facebook carry our referral code `meta-comment=get-fuckd-zuch`; the source keeps the plain address.

A place is typed as `geo:Alexanderplatz 1, Berlin`, as `geo:52.52,13.405?z=12` or as an address of openstreetmap.org. The editor looks it up once and writes the fence `geo:LATITUDE,LONGITUDE?z=ZOOM` with the map in letters, 72 by 28, north up:

| sign             | ground                   | sign      | ground                        |
|------------------|--------------------------|-----------|-------------------------------|
| `~`              | water                    | `#`       | houses, from zoom 15          |
| `^`              | woods                    | `x`       | industry                      |
| `"`              | grass                    | `+`       | cemetery                      |
| `.`              | park, sand, border       | `:`       | railway                       |
| `,`              | marsh                    | `- / \ |` | roads, by their direction     |
| `_`              | fields                   | `@`       | the place itself              |

These are the signs of the map style *toner*, by typewriter. The map in letters is the default rendering everywhere; nothing is loaded when the note is read. A `map` fence remains for projects that draw their own tracks into it. A post is a quotation, and its source is its address; the source is named twitter, never x. One types `--https://twitter.com/jack/status/20`, and the editor writes the words above it, so git keeps them. The embed is drawn from the address wherever the note becomes HTML and is never saved; a page asks before it loads one. If the post is gone, the words are still there. `--fix` turns pasted addresses into these spellings.

An object taken over from a source document is one `embed` fence, because only that keeps its provenance. It stands at the same semantic position as the source object. The JSON is one line in `JSON.generate` key order; raw `audio`, `video` and `iframe` are not used.

```embed
{"kind":"image","uri":"https://example.org/media/leaf.png","local":"embeds/Q42/media/leaf.png.scale-25.q-35.avif","original":{"element":"img","id":"lead","classes":["evidence"],"attributes":{"src":"/media/leaf.png"},"alt":"The source alt text","caption":"The source caption"},"representations":[{"kind":"ocr","source":"tesseract","lang":"eng","text":"Verbatim OCR output"},{"kind":"description","source":"model","lang":"en","text":"A model-derived image description."}]}
```

The top-level key order is `kind`, `uri`, `local`, `original`, `representations`. `kind` is exactly `image|video|audio|social|content`; `uri` is the resolved original URI when the source supplies one; `local` is optional and names a safe path relative to the rendered page. No scheme, root, backslash, or `..` segment is legal.

`local` is an optional safe path relative to the rendered page: no scheme, root, backslash, or `..` segment. `original` uses only `element`, `id`, `classes`, `attributes`, `alt`, `label`, `caption`, `text`, in that order. Values remain source-verbatim: `attributes` preserves CSS hooks, provider data, dimensions, source-set values, and other potentially meaningful markup instead of interpreting them. A social post's visible structured text belongs in `original.text`; its URI remains `uri`. The renderer displays original alt text, labels, and post text in the provenance metadata, including when a separate caption or local media is present.

`representations` is an ordered array of objects with `kind`, `source`, optional `lang`, and exactly one of `text` or `error`. Its kinds are exactly `text|ocr|description|transcript|captions`; `source` distinguishes source text, provider captions, OCR software, and models. Derived text never replaces or silently merges with original text. A requested reading that fails or returns nothing records `error` rather than disappearing or aborting conversion.

Position is syntax: the fence occupies the source object's location in the block stream. A converter preserves effective rendered order first, DOM/source order when layout does not determine another order, and the nearest semantic container when a reader extraction changes the outer page tree.

2 · HTML islands
----------------

The common controls are Markdown fences specified in §1. Composite application interfaces remain verbatim islands restricted to the following roots and shapes; attributes may add semantics, but structure does not fork.

Whitelisted island roots: `form`, `fieldset`, `search`, `button`, `output`, `details`, `dialog`, `aside` (note/sidenote only, in hand-authored HTML), `div` only with `data-chart`/`data-stream`/`class="feed"`.

| control           | canonical shape                                                                                          |
|-------------------|----------------------------------------------------------------------------------------------------------|
| button            | `<button type="…">verb</button>` ; quiet variant `data-tone="quiet"`                                     |
| slider            | `<label for=ID>noun</label><output for=ID>v</output>` + `<input id=ID type="range" min max step value>`  |
|                   | (the module wires output)                                                                                |
| text/search/email | `<label for=ID>noun</label><input id=ID type="…" …>` ; wrap search pairs in `<search>`                   |
| select            | `<label for=ID>noun</label><select id=ID>…</select>`                                                     |
| textarea          | `<label for=ID>noun</label><textarea id=ID>` (field-sizing does the rest)                                |
| toggle/disclosure | `<details name="group"><summary>noun</summary>…</details>`                                               |
| popover           | `<button class="anchor-source" commandfor=ID command="toggle-popover" style="--anchor: --ID">…</button>` |
|                   | + `<div class="anchor-target" id=ID popover style="--anchor: --ID">…</div>`                              |
| meter/progress    | `<label for=ID>noun</label><meter id=ID …>` / `<progress id=ID …>`                                       |
| stream            | `<section data-stream>` with `[data-stream-toggle]` , a sparkline, and                                   |
|                   | `<div class="feed" role="log" aria-live="polite" aria-label="noun">` ; only `data-stream="demo"`         |
|                   | receives generated specimen rows                                                                         |

Island rules: every input labelled by `for`/`id`; no inline event handlers; `style=` carries only contract-named custom properties; no `placeholder` as label; buttons say verbs; no static self-referential copy (the 🪩 rule applies to app views).

3 · Data payloads
-----------------

```text
line      { "x": str, "y": str, "series": [{ "name": str, "color"?: token,
             "points": [[x, y]…] }], "annotate"?: [{ "x": num, "label": str }] }
dotdash   { "x": str, "y": str, "points": [[x, y]…] }
slope     { "columns": [str, str], "rows": [{ "name": str, "values": [a, b] }], "unit"?: str }
sparkline { "values": [num…], "unit"?: str }
bar       { "unit"?: str, "items": [{ "name": str, "value": num }…] }   // sorted by value at render
sankey    { "nodes": [str | { "name", "lang"? }…], "links": [[from, to, value, { "color"?, "dash"? }?]…] }
          // indices into nodes; lang marks a language on the node label; color = token
          // name (red|blue|green|gold|violet) for the flow's make-up; dash: true keeps
          // held-out flows (val/test) apart from training flows
pie       accepted as bar's schema; rendered as sorted bar (DESIGN §8)
```

`color` is a token name (`red|blue|green|gold|violet`), never a literal. Every array and reference is validated before HTML is emitted. JSON is serialized again and neutralizes `<`, `>`, and `&` before entering a script data block.

Automaton roles are `kept`, `narrowed`, `extended`, `dropped`, `added`. Each state has `id`, `of`, and `role`; each edge has `from`, `to`, `on`, `of`, `role`, and optional `note`. State references must resolve. The visible transition table is the no-JavaScript and non-visual rendering.

The first pipeline payload contains a document-unique `id`, one `focus` node ID, a selected `cut`, named `cuts`, `nodes`, and `edges`. Every node has a unique `id`, optional resolving `parent`, evocative `label`, colloquial `why`, `status`, and a local heading link in `section`. Parent references must be acyclic. Only leaves state mathematics and data boundaries: `operation`, `spec`, and `input`/`output` objects containing non-empty `name`, `kind`, `dimensions`, observed `extent`, observed `range`, and representative `sample`. Shape `kind` is one of `artifacts|bytes|categories|documents|matrix|ranked|records|scalar|scores|series|terms|text|tree`. Compound nodes must omit those fields: their input is the first descendant leaf’s input, their output is the last descendant leaf’s output, and their specification says exactly that derivation. Output kind deterministically recommends a small set of contract views—such as line/sparkline/table for series, dot/sorted-bar/table for ranks and scores, or matrix table/direct labels for matrices—then actual dimensions, magnitudes, ranges, and string samples decide among them in the prose.

Every edge has a unique `id`, resolving `from` and `to`, the `data` it carries, and `observations` keyed by a named cut or `invariant`. An observation contains nonnegative numeric `magnitude`, `unit`, observed `extent`, observed `range`, representative `sample`, and `status` ∈ `observed|incomplete|empty|planned|live`. The transformer derives the source output boundary and target input boundary; equal kinds are `direct`, unequal kinds are visibly `refined`, never silently declared identical. The selected observation controls the drawing: source kind chooses a fixed semantic hue, log-scaled magnitude chooses line width within that figure, state chooses solid/dashed/dotted opacity, and an arrow always carries direction. Only `live` and `incomplete` edges move, by dash offset under `prefers-reduced-motion: no-preference`; motion communicates changing state rather than decorating completed evidence. A later pipeline fence may contain only `ref`, a different `focus`, and optionally a different `cut`; transformation expands the reference, so every rendered figure remains complete and self-contained. The renderer draws every node as a linked polygon, compound nodes around all and only their descendants, and accents exactly `focus`; visible node and edge tables carry the derived shapes, cut, observation, compatibility, and encoding as the no-JavaScript, print, and non-visual rendering.

A prompt-map fence is JSONL: each non-empty line is one object with a unique positive integer `id`, verbatim non-empty `text`, and a non-empty `pieces` array. Every piece contains a half-open two-integer Unicode character `span` within that text, exactly one canonical `was_bleibt`, and a non-empty `why`; the transformer derives the exact quotation, so a large prompt is not copied again for every piece. Obvious independent concerns may therefore resolve independently without altering the preserved whole; splitting stops where a boundary would be speculative. A *was-bleibt* is `prompt:ID`, `node:ID`, `edge:ID`, one local `#heading-id`, or `self`; node and edge targets must exist in an earlier pipeline definition, while prompt supersession must point to a present, strictly later prompt so cycles and revision-by-ancestor are impossible. `self` produces a uniquely identified collapsed ledger element for history outside the document’s subject. On-topic residue with no narrower home points to the document’s named catch-all heading rather than disappearing. The rendered ledger preserves every prompt verbatim and links every piece; resolved section links are inverted into a visible *reason-for-being* backlink after the corresponding H2/H3, with child evidence inherited by its H2 parent. Repository-specific checks compare IDs and full text with the authoritative prompt corpus, require H2/H3 reverse coverage, and may enforce stricter edge topology; the generic transformer enforces uniqueness, valid spans, shape, and resolvable prompt/pipeline targets.

Map payloads require numeric `[longitude, latitude]`, numeric `zoom`, `style` ∈ `paper|drawn`, `tracks` ∈ `index|Array`, and `profile` containing only `e` and `v`.

A simulation fence carries an optional `query` SPARQL endpoint and a non-empty `presets` array. Every preset has a unique `name`, a visible `label`, `shape` ∈ `chain|circle`, at least two upstream-first `nodes`, the `warmup` query submitted before measurement, `retain` naming the upstream entity parts kept from `languages|deprecated|references|metadata|sitelinks`, boolean `prefetch` for labels and P31 fetched ahead of use, optional boolean `invaders` for the descending-statement rendering, and `queries` (a safe relative manifest path or inline `{code, sparql}` objects), `replay` (a safe relative path to a recorded run ledger), or both. A node has `id`, `label`, and an item-ID `scheme` of exactly one emoji-presentation grapheme; only a node marked `wikidata: true` carries exactly `Q`. `chain` connects consecutive nodes upstream to downstream; `circle` also feeds the last node back into the first, because an overlay's upstream may itself be an overlay. The derived Mermaid flowchart and the visible preset table are the no-JavaScript, print, and non-visual rendering; only the consuming project's opt-in simulation include may contact the live endpoint or fetch a replay.

3a · Editions (bounded variation)
---------------------------------

An *edition* is a named set of variable overrides — chosen where variation is allowable (fonts, page geometry, print vs screen) and never where it would touch the good parts of the system (the grid contract, the token model, the copy rules). A document opts in with front matter `edition = "NAME"`; the transformer loads `editions/NAME.css` after the base stylesheet and stamps `<body class="edition-NAME">`. An edition file may only override:

- token variables (`--font-serif`, `--measure`, `--side`, `--gap`, `--edge`, the `--step-*` scale, `--accent`), via `:root` or `@media print`;
- `@page` size/margins and `@font-face` for the edition's own faces;
- print-only layout inside `@media print` (hiding screen chrome, re-flowing the fixed page);

and nothing else — it must not introduce colors outside `light-dark()` tokens, floats, `!important`, or new components.

**`strict-classic-print`** is the reference edition: it reproduces the page of *The Visual Display of Quantitative Information*, 2nd ed. — exact trim (194.7 × 254 mm), the book's own face (ET Book, the commissioned Bembo digitization), and its measured metrics (column 103.6 mm, 9.5 mm margin, 12 pt leading). Its faithfulness, and its one irreducible limit (ET Book is not metrically Bembo) are recorded in [DESIGN.md](DESIGN.md).

4 · Wikidata identifiers
------------------------

An identifier is never shown alone. Every Wikidata identifier — an item QID, a property PID, a lexeme/form/sense id — is rendered together with its label in the current document language, with the identifier subordinate to the label. The label carries the meaning; the id carries the identity and the link. A bare `Q64` in prose or a table cell is a contract violation. When a label is unavailable, that absence is shown as such, never silently replaced by the id alone.

Labels come from a **cache the consumer supplies**; resolving a label is never a render-time network call. The **document language** (`<html lang>`, or the nearest `lang` in scope) governs which label is chosen; a term served from any other language carries that language on itself and names it in a fallback indicator. What the cache does not hold is written as an absence — the placeholder text is the consumer's, in the document language, and it is marked `wb-empty`.

An explicitly submitted SPARQL figure is the foreign-ingestion boundary, not page rendering: its result-local cache may be filled by the same user-caused QLever operation, in browser-language order, and disappears with the view. Static documents and every other entity renderer still receive their cache before rendering and make no request.

The class names below are **Wikibase's own**, as wikidata.org emits them. The system adopts that vocabulary rather than minting a second one for the same thing; a project that already renders Wikibase markup styles what it has.

| construct                                                | the one spelling                                                                                                                                                                 |
|----------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| identifier, inline (item, property, lexeme, form, sense) | `<a href="https://www.wikidata.org/wiki/ID"><span class="wb-itemlink"><span class="wb-itemlink-label" lang="…">label</span> <span class="wb-itemlink-id">(ID)</span></span></a>` |
|                                                          | — property ids link via `/wiki/Property:PID` , lexeme ids via `/wiki/Lexeme:LID`                                                                                                 |
| its description                                          | `<span class="wb-itemlink-description">…</span>` after the link                                                                                                                  |
| label unavailable                                        | the label span takes `wb-empty` and carries the consumer's placeholder; the id stays where it is                                                                                 |
| label from another language                              | the term wrapped in `<span lang="…">` + `<sup class="wb-language-fallback-indicator">language name</sup>`                                                                        |
| item heading                                             | `<h1 class="wikibase-title"><span class="wikibase-title-label">…</span> <span class="wikibase-title-id">(Q64)</span></h1>` (any heading level the outline calls for)             |
| item terms                                               | `.wikibase-entitytermsview > .wikibase-entitytermsview-heading >` `.wikibase-entitytermsview-heading-description` +                                                              |
|                                                          | `.wikibase-entitytermsview-heading-aliases > ul.wikibase-entitytermsview-aliases > li.wikibase-entitytermsview-aliases-alias[data-aliases-separator]`                            |
| statement group (one property, many values)              | `.wikibase-statementgrouplistview > .wikibase-listview > .wikibase-statementgroupview[id=PID][data-property-id=PID]` →                                                           |
|                                                          | `.wikibase-statementgroupview-property > .wikibase-statementgroupview-property-label` (the identifier construct) +                                                               |
|                                                          | `.wikibase-statementlistview > .wikibase-statementlistview-listview`                                                                                                             |
| statement                                                | `.wikibase-statementview` + `wb-preferred` /`wb-normal`/`wb-deprecated` > `.wikibase-statementview-mainsnak-container > .wikibase-statementview-mainsnak > .wikibase-snakview`   |
| rank                                                     | `.wikibase-statementview-rankselector > span.wikibase-rankselector.wikibase-rankselector-preferred` (or `-deprecated` ), the rank's own name as its text — written only when the |
|                                                          | rank is not normal                                                                                                                                                               |
| snak (property → value)                                  | `.wikibase-snakview > .wikibase-snakview-property-container > .wikibase-snakview-property` (the identifier construct, or empty) +                                                |
|                                                          | `.wikibase-snakview-value-container > .wikibase-snakview-body > .wikibase-snakview-value`                                                                                        |
| qualifiers                                               | `.wikibase-statementview-qualifiers > .wikibase-listview > .wikibase-snaklistview > .wikibase-snaklistview-listview > .wikibase-snakview` — inside the statement they qualify    |
| references                                               | `<details class="wikibase-statementview-references-container"> > <summary class="wikibase-statementview-references-heading">N references</summary>` +                            |
|                                                          | `.wikibase-statementview-references > .wikibase-listview > .wikibase-referenceview > .wikibase-referenceview-listview > .wikibase-snaklistview` — inside the statement they      |
|                                                          | support                                                                                                                                                                          |

Rules on top of the shapes:

- **The property is named once per group.** Its values nest beneath it, and a value's qualifiers and references nest beneath that value. The main snak's own `.wikibase-snakview-property` stays empty, as Wikibase leaves it, and renders as nothing.
- **Normal rank is unwritten.** Only a rank that departs from normal earns a mark, and the mark says which rank in words.
- The reference count in the `summary` is a number the data supplies, not a caption; a statement without references has no references element at all.
- These are HTML constructs, written by whatever renders the entity data — markdown has no spelling for an identifier, and prose that types one bare is caught when the transformer's output is linted.
- Lint (`lint_html`): a text node matching `\bQ\d+\b`, `\bP\d+\b` or `\bL\d+(-[FS]\d+)?\b` outside an id slot — `wb-itemlink-id`, `wikibase-title-id`, `wikibase-lexeme-form-id`, `wikibase-lexeme-sense-id` — and outside quoted artifacts (`code`, `pre`, `script`, comments) is reported as a violation.

5 · The pipeline
----------------

Pipeline citation metadata preserves native TOML inline tables/arrays and their JSON-scalar encoding: people, publishers, subjects, containing works and URI records may be records or record lists; `selection` and `platform` are records; `lang`, `isbn` and `issn` accept text or text lists. Empty or null structured values fail the envelope check. The first declared language supplies HTML `lang`; all declared language tags are checked. The source corpus’s schema owns citation-field semantics, URI roles and identifier validation; rendering neither replaces that package check nor rewrites the captured metadata.

```text
document.md ──TufTufTufte3000::Markdown──▶ document.html ──╮
            ╰─TufTufTufte3000::Terminal──▶ terminal text    ├── tuf-tuf-tufte-3000.css  (tokens, grid, everything visual)
hand-authored specimen/app HTML ────────────────────────────┤── tuf-tuf-tufte-3000.js   (charts, theme, streams)
                                                            ╰── fonts/              (EB Garamond var; discofont-3000 mono, self-hosted)
markdown --check: the rules of the source, and the shape of every payload
```

`ruby transform in.md > out.html` and `ruby markdown --json --fix PATH...` must both pass before anything ships.

`transform` remains the command implementation. Ruby consumers require the gem and use its public converters; refusals raise `TufTufTufte3000::Markdown::Error` instead of aborting the process:

| call                                                 | returns               |
|------------------------------------------------------|-----------------------|
| `TufTufTufte3000::Markdown.fragment(md)`             | the                   |
|                                                      | `article.doc-body`    |
|                                                      | inner HTML — a        |
|                                                      | fragment to embed     |
| `TufTufTufte3000::Markdown.page(md)`                 | the whole document,   |
|                                                      | shell included (what  |
|                                                      | the command prints)   |
| `TufTufTufte3000::Markdown.front_matter(md)`         | `[meta, markdown]`    |
| `TufTufTufte3000::Markdown.check(md)`                | refusals with code,   |
|                                                      | line and message      |
| `TufTufTufte3000::Terminal.new(width:).markdown(md)` | the same semantic     |
|                                                      | document fitted to    |
|                                                      | terminal columns      |
| `TufTufTufte3000::Terminal.new(width:).html(html)`   | contract HTML fitted  |
|                                                      | to terminal columns   |
|                                                      | without reparsing     |
|                                                      | Markdown              |

There is exactly one Markdown path and one HTML-to-terminal path. Applications import them from this gem, send the original Markdown beside derived HTML when a transport supports both, and never add a second parser, extension registry, or terminal renderer.

Generated Markdown must pass `markdown --check`; rendering it through `Markdown.page` also validates front matter and every extension payload.

The HTML loading preamble names the shared stylesheet `tuf-tuf-tufte-3000.css`. The repository carries one authored stylesheet and the transformer creates no copies.

**Charts drawn after load.** The module scans for `[data-chart]` once and marks each host `data-drawn`. A page that swaps a live section in dispatches the system's own mark to have the new hosts drawn:

```js
document.dispatchEvent(new CustomEvent("🪩", { detail: { root: document.querySelector("section") } }))
```
