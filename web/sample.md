---
title: Extraction run 41
lang: en
kicker: 2026-08-04 · 12,847 statements
abstract: 9,501 comparable statements; 8,797 correct; precision 0.93.
nav: sample.md
---

## Quantities

<new-thought>The run extracted</new-thought> 12,847 statements against gold<note>Gold is the hand-verified training set plus pinned corrections; both are truth of equal standing.</note>, a rise of 412 over run 40. Precision moved with it.<side>Precision is statements confirmed by gold over statements asserted.</side>

| property       |      extracted |   correct | precision |
|----------------|---------------:|----------:|----------:|
| occupation     |          4 102 |     3 896 |      0.95 |
| ↳ 312 corrected against run 40 gold |                |           |           |
| **biography**  |                |           |           |
| date of birth  |          2 988 |     2 779 |      0.93 |
| place of birth | 2 411 (pass 2) |     2 122 |      0.88 |
| **all**        |      **9 501** | **8 797** |  **0.93** |

{.wide .sortable}

```chart:line caption="Precision by reviewed batch"
{"x":"batch","y":"precision","series":[{"name":"run 41","points":[[1,0.81],[2,0.88],[3,0.93]]}],"annotate":[{"x":2,"label":"rules pinned"}]}
```

{.wide}

```chart:dotdash caption="Confidence against review time"
{"x":"confidence","y":"seconds","points":[[0.71,38],[0.82,24],[0.93,11],[0.97,7]]}
```

```chart:slope caption="Precision before and after review"
{"columns":["run 40","run 41"],"rows":[{"name":"occupation","values":[0.91,0.95]},{"name":"birth place","values":[0.84,0.88]}]}
```

```chart:sparkline caption="Statements per minute"
{"unit":"/min","values":[72,76,73,81,86,84,91]}
```

```chart:bar caption="Statements per property"
{"unit":" statements","items":[{"name":"occupation","value":4102},{"name":"date of birth","value":2988},{"name":"place of birth","value":2411}]}
```

```chart:pie caption="Pie intent corrected to sorted comparison"
{"items":[{"name":"accepted","value":61},{"name":"conflict","value":22},{"name":"held","value":13}]}
```

```chart:sankey caption="The pipeline losses are the argument"
{"nodes":["documents","entities","statements","conflicts","accepted"],"links":[[0,1,96],[1,2,74],[1,3,22,{"color":"red"}],[2,4,61],[2,3,13,{"dash":true}]]}
```

{.wide}

## Qualities

> Above all else show the data.
>
> — Edward Tufte, *The Visual Display of Quantitative Information*, p. 92

The reviewer pins what the model misread; every pin becomes truth for the next run.

```mermaid
flowchart LR
   ingest --> markdown --> entities --> statements --> review
```

```automaton caption="The review grammar as its own executable data"
{"start":"read","accepting":["keep"],"states":[{"id":"read","of":"review","role":"kept"},{"id":"check","of":"review","role":"extended"},{"id":"keep","of":"house","role":"added"}],"edges":[{"from":"read","to":"check","on":"claim","of":"review","role":"kept"},{"from":"check","to":"keep","on":"source","of":"house","role":"added","note":"A source is required."}]}
```

{.wide}

```datatree caption="Measured repository artefacts"
# root=/ size=%6B
12847B data
  214B    claims.jsonl
  893B    verdicts.jsonl
```

```ruby caption="A pin is a correction rule, not an edit"
correction = Correction.pin!(statement, before: model_value, after: gold_value)
extraction.rerun_downstream_of(:reconcile)
```

```ruby
valid = extracted == correct + rejected
```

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
{"kind":"video","uri":"https://www.youtube.com/watch?v=lytxafTXg6c","original":{"element":"iframe","attributes":{"src":"https://www.youtube.com/watch?v=lytxafTXg6c"},"label":"Source video"}}
```

```map caption="The first reviewed statement in Berlin"
{ "center": [13.405, 52.52], "zoom": 12, "style": "paper", "tracks": [], "profile": ["e"] }
```

{.wide}

## Actions

<form action="#" method="get">
   <fieldset>
      <legend>rerun</legend>
      <label for="s-threshold">confidence threshold: <output for="s-threshold">0.85</output></label>
      <input id="s-threshold" type="range" min="0.5" max="1" step="0.01" value="0.85">
      <button type="submit">run extraction</button>
   </fieldset>
</form>

<details name="sample">
   <summary>review state</summary>
   61 accepted, 22 conflicts, 13 held.
</details>

```embed
{"kind":"image","local":"assets/obsidian.png","original":{"element":"img","id":"review","classes":["evidence"],"attributes":{"src":"assets/obsidian.png"},"alt":"Review image","caption":"Review image"},"representations":[{"kind":"ocr","source":"tesseract","lang":"eng","text":"Review"}]}
```
