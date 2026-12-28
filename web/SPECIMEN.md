+++
markdown = 3000.0
title = "tuf-tuf-tufte-3000"
lang = "en"
kicker = "Source, rendering, evidence"
abstract = "Markdown in; an Edward Tufte page out: on the web, in print, in the terminal and in Obsidian."
root = "./"
columns = 1
nav = {Source = "SPECIMEN.md", Contract = "CONTRACT.md", Design = "DESIGN.md"}
+++

One stylesheet, one Markdown dialect and one transformer. Prose, numbers, images and annotation share a page; qualifications sit beside the claim; the document is complete without JavaScript.

This file is the manual and the specimen of the web edition: [`SPECIMEN.html`](SPECIMEN.html) is generated from it, and every construct below is live there. The [README](../README.md) says why, and [`obsidian/README.md`](../obsidian/README.md) covers Obsidian.

Set up
------

```console caption="Install the dependencies and the Markdown runner"
bundle install
npm install
bash script/markdown-install
```

The runner is a Crystal program (1.21 or newer, with SQLite and Hunspell 1.7). It checks and formats the dialect, and `transform` refuses to work without it. It installs once per account, in `${XDG_DATA_HOME:-$HOME/.local/share}/house-markdown`.

```console caption="Render, build, test"
ruby transform page.md > page.html
bundle exec rake build
bundle exec rake test
```

Use it in a project
-------------------

`ruby install.rb /path/to/project` links this checkout into the project; nothing is copied, so an edit here is live there. A page needs two lines:

```html-fragment caption="The browser entrypoint"
<link rel="stylesheet" href="/tuf-tuf-tufte-3000/tuf-tuf-tufte-3000.css">
<script type="module" src="/tuf-tuf-tufte-3000/tuf-tuf-tufte-3000.js"></script>
```

Ruby projects use the gem: `TufTufTufte3000::Markdown.page(source)` returns HTML, and `TufTufTufte3000::Terminal.new(width: 80).markdown(source)` returns the same document as terminal text.

The module adds a `?` help panel to every page. `/` focuses search and Escape closes the panel; typing in a field keeps these characters. Register application actions with `registerShortcuts`, so the registry that runs them also lists them. The defaults are the commonest Mac bindings, counted over 38 published lists of shortcuts.

What is where
-------------

| path                                 | contents                              |
|--------------------------------------|---------------------------------------|
| [`CONTRACT.md`](CONTRACT.md)         | the dialect and its exact HTML        |
| [`DESIGN.md`](DESIGN.md)             | why it looks and behaves this way     |
| [`colors.md`](colors.md)             | chart palettes and how to choose one  |
| [`transform`](transform)             | Markdown to HTML                      |
| `lib/`                               | the Ruby gem over `transform`, and    |
|                                      | Terminal                              |
| `../crystal/`                        | the Markdown runner: checks, format,  |
|                                      | rules                                 |
| `tuf-tuf-tufte-3000.css`, `.js`      | the page, and its optional            |
|                                      | enhancements                          |
| `render.js`                          | charts and diagrams, for web and      |
|                                      | Obsidian                              |
| `editions/`                          | print page geometries                 |
| `fonts/`, `discofont-3000/`          | EB Garamond, and the house mono       |
| [`obsidian/`](../obsidian/README.md) | theme, plugin and installer           |
| `shortcuts/`                         | the default key bindings              |

The rest of this page is the specimen.

Notes and quotation
-------------------

SIDENOTES ARE QUALIFICATIONS, sources, or definitions attached to a precise term. (#>The HTML is an empty named link with `role="doc-noteref"` and `aria-describedby`, followed by an `aside` with `role="note"`; the visible number is generated, not duplicated in source.) The marker and note number come from paired counters, while source order and grid placement keep the relationship intact. A ResizeObserver enhancement aligns each note with its reference line; container queries move notes into the reading flow when the margin cannot fit. A margin note qualifies the block rather than a word. (->This note is intentionally unnumbered and remains visible inline when the margin cannot fit.)

   Above all else show the data.
   — Edward Tufte, *The Visual Display of Quantitative Information*, p. 92

Source boundaries
-----------------

[p. 1 = i]

A source page can begin with a Roman printed folio. A sentence may continue [p. 2 = 1] across the next scan page without losing its locator.[^boundary]

[^boundary]: Page markers identify source positions; they do not invent a page count for the browser.

### Ordinary structure

An unattributed quotation remains a quotation:

> Keep the evidence beside the claim.

1. Gather the source.
2. Render the accepted source.
3. Inspect the result.

#### A narrower question

A link can name [the contract](CONTRACT.md), a `code span` can name its syntax, and ~~superseded wording~~ can retain an explicit revision.

##### A specific observation

The same source expresses mathematical relationships as native MathML:

$$x^2 + y^2 = z^2$$

###### An exact qualification

Heading depth records the argument’s hierarchy. **Preserve the evidence** applies at every depth.

- Keep the source locator.
- Keep the literal value.
- Keep uncertainty visible.

Tables
------

Tables report exact values and small datasets. They use whitespace and horizontal hairlines, not cell boxes; scoped headers preserve relationships; numeric columns align on tabular figures; meaningful order beats alphabetic order. The specimen opts into accessible sorting without changing its source order.

| property       | extracted |   correct | precision |
|----------------|----------:|----------:|----------:|
| occupation     |     4,102 |     3,896 |     0.950 |
| date of birth  |     2,988 |     2,779 |     0.930 |
| place of birth |     2,411 |     2,122 |     0.880 |
| **all**        | **9,501** | **8,797** | **0.926** |

{.wide .sortable}

A second table exercises grouping, subordinate detail, missing values, numeric qualifiers and a retained total.

| specimen       |     count | date       |
|----------------|----------:|------------|
| **Rendered**   |           |            |
| Source         | 2 (pages) | 2026-09-07 |
| ↳ Includes printed folios |           |            |
| Result         |         — | 2026-09-07 |
| **Archived**   |           |            |
| ↳ collapsed    |           |            |
| Earlier result |         1 | 2026-08-23 |
| **Total**      |     **3** | **—**      |

{.sortable}

Charts
------

Charts are derived views over validated JSON. The JSON remains in the HTML as machine data; a visible table carries every value for no-JavaScript, non-visual, print, and exact-reading contexts. SVG carries the comparison: range frames span the data, series are labeled at their marks, and no datum animates into place. A request for pie corrects itself to sorted bars.

```chart:line caption="Precision by reviewed batch"
{"x":"batch","y":"precision","series":[{"name":"rules","color":"blue","points":[[1,0.81],[2,0.86],[3,0.91],[4,0.95]]},{"name":"model","points":[[1,0.79],[2,0.84],[3,0.88],[4,0.93]]}],"annotate":[{"x":3,"label":"pins joined"}]}
```

{.wide}

```chart:dotdash caption="Confidence against review time"
{"x":"confidence","y":"seconds","points":[[0.71,38],[0.77,31],[0.82,24],[0.88,18],[0.93,11],[0.97,7]]}
```

```chart:slope caption="Precision before and after review"
{"columns":["run 40","run 41"],"rows":[{"name":"occupation","values":[0.91,0.95]},{"name":"date of birth","values":[0.89,0.93]},{"name":"place of birth","values":[0.84,0.88]}]}
```

```chart:sparkline caption="Statements per minute"
{"unit":"/min","values":[72,76,73,81,86,84,91,94,92,98]}
```

```chart:bar caption="Statements per property"
{"unit":" statements","items":[{"name":"occupation","value":4102},{"name":"date of birth","value":2988},{"name":"place of birth","value":2411}]}
```

```chart:pie caption="Pie intent corrected to ordered comparison"
{"items":[{"name":"accepted","value":61},{"name":"conflict","value":22},{"name":"held","value":13}]}
```

```chart:sankey caption="The pipeline losses are the argument"
{"nodes":["documents","entities","statements","conflicts","accepted"],"links":[[0,1,96],[1,2,74],[1,3,22,{"color":"red"}],[2,4,61],[2,3,13,{"dash":true}]]}
```

{.wide}

Structure and measured hierarchy
--------------------------------

Mermaid is for conventional diagrams of structure, never for evidence encoded as data. It is installed locally and loaded only when a document contains a Mermaid fence.

```mermaid
flowchart LR
   source --> validate --> transform --> lint --> publish
```

An automaton is the grammar as data rather than a hand-drawn picture. `of` records the borrowed grammar; `role` records whether the house kept, narrowed, extended, dropped, or added the transition. Line weight carries the diff in grayscale; the transition table is equally authoritative.

```automaton caption="The document pipeline as an executable state grammar"
{"start":"source","accepting":["publish"],"states":[{"id":"source","of":"gfm","role":"kept"},{"id":"validate","of":"house","role":"added"},{"id":"transform","of":"kramdown","role":"extended"},{"id":"lint","of":"house","role":"added"},{"id":"publish","of":"html","role":"kept"}],"edges":[{"from":"source","to":"validate","on":"parse","of":"house","role":"added"},{"from":"validate","to":"transform","on":"valid","of":"house","role":"added"},{"from":"transform","to":"lint","on":"HTML","of":"house","role":"added"},{"from":"lint","to":"publish","on":"clean","of":"html","role":"kept"}]}
```

{.wide}

A datatree keeps measurement beside containment. Fixed-width numeric columns declare their format; the variable tree column comes last; indentation is three spaces per level.

```datatree caption="The source and its generated artefact"
# root=/tuf-tuf-tufte-3000 size=%8B
  22640B transform
  15022B render.js
  35941B obsidian
  10775B    plugin.js
  25166B    plugin/main.js
```

Process and provenance
----------------------

The same process can be read as topology, a focused operation and an exact data table. A later reference changes focus without duplicating the process definition.

```pipeline caption="The source-to-evidence path"
{"id":"readme-process","focus":"render","cut":"document","cuts":{"document":"Document"},"nodes":[{"id":"render","label":"Render","why":"Keep source and result traceable","status":"live","section":"#process-and-provenance","input":{"name":"source","kind":"text","dimensions":"document \u00d7 revision","extent":"one document","range":"Markdown","sample":"SPECIMEN.md"},"operation":"transform","spec":"The canonical contract","output":{"name":"result","kind":"text","dimensions":"document \u00d7 revision","extent":"one document","range":"HTML","sample":"SPECIMEN.html"}},{"id":"check","label":"Validate","why":"Keep source and result traceable","status":"live","section":"#verification","input":{"name":"source","kind":"text","dimensions":"document \u00d7 revision","extent":"one document","range":"Markdown","sample":"SPECIMEN.md"},"operation":"validate","spec":"The canonical contract","output":{"name":"result","kind":"text","dimensions":"document \u00d7 revision","extent":"one document","range":"diagnostics","sample":"0 errors"}}],"edges":[{"id":"html","from":"render","to":"check","data":"HTML","observations":{"document":{"magnitude":1,"unit":"document","extent":"one revision","range":"HTML","sample":"SPECIMEN.html","status":"observed"}}}]}
```

```pipeline caption="The same path focused on validation"
{"ref":"readme-process","focus":"check"}
```

```promptmap caption="The governing instruction"
{"id":1,"text":"Preserve the source and verify its rendering.","pieces":[{"span":[0,45],"was_bleibt":"self","why":"The complete instruction governs the specimen."}]}
```

The simulation declares both supported network shapes. Its topology and query inventory are readable without contacting a service.

```simulation caption="Two declared simulation topologies"
{"presets":[{"name":"chain","label":"Chain comparison","shape":"chain","nodes":[{"id":"source","label":"Source","scheme":"📄"},{"id":"render","label":"Rendering","scheme":"🔎"}],"warmup":"SELECT ?value WHERE { VALUES ?value { 1 } }","retain":["languages"],"prefetch":false,"queries":[{"code":"one","sparql":"SELECT ?value WHERE { VALUES ?value { 1 } }"}]},{"name":"circle","label":"Circle comparison","shape":"circle","nodes":[{"id":"source","label":"Source","scheme":"📄"},{"id":"render","label":"Rendering","scheme":"🔎"}],"warmup":"SELECT ?value WHERE { VALUES ?value { 1 } }","retain":["languages"],"prefetch":false,"queries":[{"code":"one","sparql":"SELECT ?value WHERE { VALUES ?value { 1 } }"}]}]}
```

Code, math, image, and media
----------------------------

```ruby caption="The generated page is a file task with real prerequisites"
file "SPECIMEN.html" => ["SPECIMEN.md", "transform"] do
   page = IO.popen([RbConfig.ruby, "transform", "SPECIMEN.md"], &:read)
   abort "transform: SPECIMEN.md failed" unless $?.success?
   File.write("SPECIMEN.html", page)
end
```

Inline code is apparatus, while a caption turns a block into cited evidence. Mathematical source stays mathematical:

A SPARQL fence is inert source until `run query` submits it by GET to QLever. The returned SPARQL JSON keeps each term's lexical value, RDF kind, datatype, and language; Wikidata entities receive the first available label from the browser's language order, then `mul` and `en`. `copy markdown` exposes an editable ordinary pipe table. Pasting that table immediately after the fence pre-populates the result without a request:

```sparql caption="Douglas Adams's recorded birth date"
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
SELECT ?item ?born WHERE {
   VALUES ?item { wd:Q42 }
   ?item wdt:P569 ?born .
}
LIMIT 1
```

| item                   | born                 |
|------------------------|----------------------|
| [Douglas Adams][adams] | 1952-03-11T00:00:00Z |

{.sortable}

[adams]: http://www.wikidata.org/entity/Q42

$$\text{precision}=\frac{\text{confirmed claims}}{\text{asserted claims}}$$

```embed
{"kind":"image","local":"assets/obsidian.png","original":{"element":"img","attributes":{"src":"assets/obsidian.png","width":3280,"height":1800},"alt":"The same note in Obsidian as source and as rendering, with notes in the margin","caption":"Source on the left, rendering on the right; the notes occupy the margin without leaving the argument."}}
```

{.wide}

No remote media request occurs until the reader chooses it:

```youtube:YslQ2625TR4 caption="iPhone Resolution by Edward Tufte, Edward Tufte"
@@@@@@@@%@@@@%%%%@@%%%%%%@@@@%%%%%%@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
@@@@@@@@%%%*#***%#@@#***%@@@@@@@##%%@@@@@@%###**##%@#*##@@@@@@@@#%@@@@@@
@@@@@@@@%%@%%%%%#*%%#*#%#%#**%%%@@%%@@@@@@%##%#%%#**##%%%**#%@@@@@@@@@@@
@@@@@@@@%%@%++++++++===--=====++#%%%@@@@@@@%%#%@%++#**%@%######%%@@@@@@@
@@@@@@@@%%@%++++++++======++++++*%%%@@@@@%%**###%+*###@@%#%%#%%%@@@@@@@@
@@@@@@@@%%@%********+==++---=:-=*%%%@@@@@@%**#%@%+#%##@@%####%@@@@@@@@@@
@@@@@@@@%%@%=---+***++=+*+=.:=-+*%%%@@@@@@%***#@%+*###@@#***#**%@@@@@@@@
@@@@@@@@%%@%+++++++**+++*+=++++**%%%@@@@@%%***#%%%%##*%%#*******#%%@@@@@
@@@@@@@@%%%%=======+++-+++=-=+++*%%%@@@@@%*.            .  ..   .=%@@@@@
@@@@@@@@%%@%+=====+**=:+**==-+++*%%%@@@@@%*.          .. ..  .  .=%%@@@@
@@@@@@@@%%@%++********+***+++****%%%@@@@@%*.     .:...   ....::..=%@@@@@
@@@@@@@@%%@%++=++****+-+**==++++*%%%@@@@@%#-. .::..   ..  ....:::+%@@@@@
@@@@@@@@%%%%+=====+**=:+**=-=+++*%%%@@@@@%*-:....         .:::.::=%@@@@@
@@@@@@@@%%%%++=+++***+++**===+++*%%%@@@@@%*:...::...     .::.....=%@@@@@
@@@@@@@@%%@%+++++*********+++****%%%@@@@@%*::--=-:..............:+%@@@@@
@@@@@@@@%%%%=====*****+***==+*++*%%%@@@@@%*::--:::----:--::... ..=%@@@@@
@@@@@@@@%%%%=-+**===++++++=+**+=+%%%@@@@@%*::::--==--::::......:-*%@@@@@
@@@@@@@@@%@@@@@@%%%%%%%%%%%%%@@@@@%%@@@@@%#-:::--::-::--::::.::--+%@@@@@
@@@@@@@@%%@@@@@@@@@@@@@@@@@@@@@@@@%@@@@@@%%****************+++***#@@@@@@
@@@@@@@@@%@@@@@@@@@@@%@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
```

   just setting up my twttr
   — jack, 21 March 2006, https://twitter.com/jack/status/20

Maps
----

The system owns map framing, typography, profiles, controls, and the readable configuration. The consuming project owns tiles and track data because the core makes no network request.

```geo:52.51739,13.39513?z=10 caption="Berlin"
||^              \----------- ^ ^ ^ ^ ^ ^ ^ ^ ^ ^ |       ^
|^ ^ ^ ^ ^        \\\~~^   ^ ------- ^ ^ ^ ^ Bernau bei Berlin ^
| ^ ^ ^ ^ ^       Hohen Neuendorf  \\    ....      |      ^
|  ^ ^ ^ ^         ~~^|  ....        \\  .....     |                 ^
/ ^             ^  ~^ |... ..      ...\....  Panketal     ^         ^
             Hennigsdorf   .... .... ^..\---- ..   |     ^
^ ^       ^     ^  .  \ ^ ^   ...      \\   -..------             ^
 ^ ^     ^    .. ^.~   \-\              |    .       -\\     ^
  ^   ^    .........  ^  \\            /|     ..... ^ ^\\\
     ^   ^ ....^ ^   ^ ~  \|           /       Ahrensfelde
    Falkensee   ^     ~ ^  \\                        .    ^\\         ^
           ...             /                         .. Hönow \
--------- ..              /---                          ...   \\\
 ^ ^ ^  --....       ^   |       /                  ~   ....    \\
  ^ ^ ^ ^ ..^...         \|      \  @               ~    ..       \\
     ^ ^     ..  ~ ^ ^  //\              ~ ~       ~~   .. ^       \\
  ^ ^ ^ ^ ...     ^ ^ //   \\---         \ ~~~     ~    .~..      ^ \\
     ^    .      ~ ^ //^      /\\---\    /|  ~ ^ ^ ~   ... ......  ^ \\\
  ~ ~   ^..     ~ ^// ^      //     \\--/\\ ^~~~~~|~  ~~~ ^ ^ ^....    \
     ~ ^ ^.. ~ ~ ^//                      \\\    ^|\~ ~^ ~ ~ ~   ..... ^
    ^   ... ^ ^ ~\                          \\\-    ~   ^ ~ ^    .....^|
 ^     ~...^     ......   ..   .      .....    |     ~~~ ^   ^ ^ ^.  ^ |
  POTSDAM . ...../   Teltow .....     .    .......\   ^ ~~^ ^ ^ ....  ^|
      ~\\  .....-             // ...  .  Schönefeld ...^  ~~ ^...^  ~~~/
^ ~ ^ ^ \\\--------        //-^    ....         -//|  .....~^ ..^ ^ ^///
 ~   ^ ^  ~ |/ ^  -\-----\//   ^      \        --||      ^.^.... ^ ^ | ^
 Bergholz-Rehbrücke    Großbeeren      -|         \   Zeuthen ^   ^ ||^
 ^ ^ ^ ^  /-/            | ^            |         |  ^ ^ © OpenStreetMap
```

{.wide}

Native controls
---------------

Controls retain native semantics, keyboard behavior, validation, and accessibility APIs. Labels name data; buttons state verbs; output belongs to the input that changes it. Current platform primitives replace framework imitations.

```button
{"action":"open","item":"contract","uri":"CONTRACT.md","label":"Read the contract"}
```

```textfield
{"name":"station","label":"Station","type":"text","value":"Spree","required":true}
```

```search
{"name":"samples","label":"Find samples","value":"morning","required":false}
```

```textarea
{"name":"notes","label":"Field notes","value":"Shaded bank","required":false}
```

```select
{"name":"reach","label":"Reach","value":"upstream","options":[{"value":"upstream","label":"Upstream"},{"value":"downstream","label":"Downstream"}],"required":true}
```

```choice
{"name":"weather","label":"Weather","type":"radio","value":"clear","options":[{"value":"clear","label":"Clear"},{"value":"rain","label":"Rain"}],"required":true}
```

```range
{"name":"depth","label":"Depth","min":0,"max":200,"step":1,"value":42}
```

```meter
{"name":"battery","label":"Battery","min":0,"max":100,"low":20,"high":80,"optimum":100,"value":86}
```

```progress
{"name":"survey","label":"Survey progress","max":5,"value":3}
```

```disclosure
{"summary":"Calibration record","body":"Probe zeroed at 08:10.","open":false}
```

```output
{"name":"discharge","label":"Estimated discharge","value":"18.4 m³/s"}
```

```embed
{"kind":"audio","local":"assets/review.wav","original":{"element":"audio","attributes":{"controls":"","src":"assets/review.wav"},"label":"440 hertz review cue, one second"}}
```

Live application data
---------------------

Dashboard structure is still evidence structure: noun, value, interval, comparison, and history. Cards separate concurrent facts; they do not manufacture hierarchy through shadows or marketing copy. A stream has a bounded live log and a mandatory pause control; reduced-motion readers start paused.

<section data-stream="demo">
   <div class="cards">
      <article class="card">
         <p class="card-title"><span>reviewed</span><time datetime="2026-08-04T19:30:00+02:00">19:30</time></p>
         <p class="metric">74<small>/96</small></p>
         <p class="delta">▲ 8 this run</p>
      </article>
      <article class="card">
         <p class="card-title"><span>precision</span><span>run 41</span></p>
         <p class="metric">92.6<small>%</small></p>
         <p class="delta">▲ 4.2 points</p>
      </article>
   </div>
   <button type="button" data-stream-toggle aria-pressed="true">pause stream</button>
   <figure class="chart" data-chart="sparkline">
      <script type="application/json">{ "values": [72, 76, 73, 81, 86, 84, 91], "unit": "/min" }</script>
      <div class="sparkline" role="img" aria-label="Statements per minute"></div>
      <div class="table-wrap">
         <table class="figure-data" aria-label="Statements per minute data">
            <thead><tr><th scope="col">observation</th><th scope="col">value</th></tr></thead>
            <tbody><tr><td>1</td><td>72</td></tr><tr><td>2</td><td>76</td></tr><tr><td>3</td><td>73</td></tr><tr><td>4</td><td>81</td></tr><tr><td>5</td><td>86</td></tr><tr><td>6</td><td>84</td></tr><tr><td>7</td><td>91</td></tr></tbody>
         </table>
      </div>
      <figcaption>Statements per minute, latest seven observations.</figcaption>
   </figure>
   <div class="feed" role="log" aria-live="polite" aria-label="review throughput">
      <p><time datetime="2026-08-04T19:30:00+02:00">19:30:00</time><span>load rising</span><data value="91">91</data></p>
   </div>
</section>

<button type="button" data-theme-cycle>cycle scheme: <output>auto</output></button>

<button type="button" class="anchor-source" commandfor="definition" command="toggle-popover" style="--anchor: --definition">show definition</button>
<div id="definition" class="anchor-target" popover style="--anchor: --definition">Precision is confirmed claims divided by asserted claims.</div>

Identifiers follow direct labeling: the name carries meaning and the stable identifier is subordinate rather than standing in for a missing legend.

<p>place: <a href="https://www.wikidata.org/wiki/Q64"><span class="wb-itemlink"><span class="wb-itemlink-label" lang="en">Berlin</span> <span class="wb-itemlink-id">(Q64)</span></span></a></p>

Print and editions
------------------

Print drops controls that cannot act, keeps their data and URLs, and puts dark ink on paper. An `edition` in the front matter changes faces, measure and page geometry, never components or meaning. `strict-classic-print` reproduces the 194.7 × 254 mm page of *The Visual Display of Quantitative Information*.

Obsidian
--------

```console caption="Install the vault edition"
bundle exec rake build
ruby ../obsidian/install /path/to/vault
```

The theme and plugin render the same dialect in reading view and live preview, and `/` writes every element of it. They write a film, a post or a place into a note when you type its address, and otherwise leave the note alone. What they ask of which host is listed in [`obsidian/README.md`](../obsidian/README.md).
