# frozen_string_literal: true

require "minitest/autorun"

load File.expand_path("../transform", __dir__)

class TransformTest < Minitest::Test
   def page(body, meta = {})
      front = { "title" => "Evidence", "lang" => "en" }.merge(meta)
      source = front.map { |key, value| "#{key}: #{value}" }.join("\n")
      TufTufTufte.page("---\n#{source}\n---\n\n#{body}\n")
   end

   def test_front_matter_declares_the_markdown_source_version
      meta, = TufTufTufte.front_matter("---\nmarkdown: 3000.0\ntitle: Evidence\n---\n\nBody.\n")

      assert_equal 3000.0, meta.fetch("markdown")
      assert_includes page("Argument.", "markdown" => "3000.0"), "<h1>Evidence</h1>"
      ["2999.0", "'3000.0'", "next"].each do |version|
         assert_raises(TufTufTufte::Error) { page("Argument.", "markdown" => version) }
      end
   end

   def test_front_matter_accepts_the_library_envelope
      source = "---\nmarkdown: 3000.0\ntitle: null\nlang: de\nmedia_type: book\nsource: archive:de/001/abc.md\nsource_sha256: 0c06\nwords: 70264\nisbn:\n- '9780000000002'\nauthor: Ada Example\n---\n\nBody.\n"
      meta, = TufTufTufte.front_matter(source)

      assert_nil meta.fetch("title")
      assert_equal ["9780000000002"], meta.fetch("isbn")
      assert_includes TufTufTufte.page(source), "<h1>/</h1>"
      assert_raises(TufTufTufte::Error) { TufTufTufte.page(source.sub("words: 70264", "words:\n   extent: 70264")) }
      assert_raises(TufTufTufte::Error) { TufTufTufte.page(source.sub("media_type: book", "shelf: fiction")) }
   end

   def test_navigation_labels_are_authored_in_the_document_language
      html = TufTufTufte.page("---\ntitle: Belege\nlang: de\nnav:\n   Rechtsnachfolge: continuity.jsonl\n---\n\nBelegt.\n")

      assert_includes html, '<nav><a href="continuity.jsonl">Rechtsnachfolge</a></nav>'
   end

   def test_page_escapes_metadata_and_rejects_remote_assets
      html = page("Argument.", "title" => "A & B < C", "abstract" => 'One "claim" & its source.')

      assert_includes html, "<title>A &amp; B &lt; C</title>"
      assert_includes html, '<meta name="description" content="One &quot;claim&quot; &amp; its source.">'
      assert_raises(TufTufTufte::Error) { page("Argument.", "assets" => "https://example.org/app.js") }
   end

   def test_page_loads_the_canonical_stylesheet
      html = page("Argument.")

      assert_includes html, %(<link rel="stylesheet" href="tuf-tuf-tufte-3000.css">)
   end

   def test_page_mounts_its_document_root_at_base
      html = page("Argument.", "base" => "/evidence")

      assert_includes html, %(<base href="/evidence/">)
      assert_includes html, %(<a class="brand" href="/evidence/">/</a>)
   end

   def test_page_rejects_nonlocal_base
      assert_raises(TufTufTufte::Error) { page("Argument.", "base" => "https://example.org/") }
      assert_raises(TufTufTufte::Error) { page("Argument.", "base" => "/../elsewhere") }
      assert_raises(TufTufTufte::Error) { page("Argument.", "base" => "%") }
   end

   def test_pipeline_source_owns_one_verbatim_body_h1
      source = <<~MARKDOWN
         ---
         title: Evidence
         canonical_uri: https://example.test/evidence
         source_type: webpage
         lang: en
         selection: '{"type":"whole_document"}'
         ---

         # Evidence

         Argument.
      MARKDOWN

      html = TufTufTufte.page(source)

      assert_equal 1, html.scan("<h1").length
      assert_includes html, "<h1 id=\"evidence\">Evidence</h1>"
      error = assert_raises(TufTufTufte::Error) { TufTufTufte.page(source.sub("# Evidence", "# Other")) }
      assert_includes error.message, "pipeline title"
   end

   def test_pipeline_structured_citations_preserve_native_and_json_metadata
      meta = {
         "title" => "Work", "canonical_uri" => "https://example.test/work",
         "source_type" => "encyclopedia_article", "lang" => %w[de en],
         "publisher" => { "name" => "Publisher", "qid" => "Q1" },
         "author" => [{ "name" => "Author" }],
         "selection" => { "type" => "whole_document" },
         "uris" => [{ "uri" => "https://example.test/_work_", "role" => "access" }]
      }
      source = "#{Psych.dump(meta)}---\n\n# Work\n\nOriginal.\n"

      assert_equal meta, TufTufTufte.front_matter(source).first
      html = TufTufTufte.page(source)

      assert_includes html, '<html lang="de">'
      assert_equal 1, html.scan("<h1").length
      encoded = meta.transform_values { |value| value.is_a?(Hash) || value.is_a?(Array) ? JSON.generate(value) : value }

      assert_equal meta, TufTufTufte.front_matter("#{Psych.dump(encoded)}---\n\n# Work\n").first
      [meta.merge("title" => ["Work"]), meta.merge("uris" => []), meta.merge("publisher" => { "name" => nil }),
       meta.merge("lang" => ["de", 1]), meta.merge("uris" => ["https://example.test/work"])].each do |invalid|
         assert_raises(TufTufTufte::Error) { TufTufTufte.page("#{Psych.dump(invalid)}---\n\n# Work\n") }
      end
   end

   def test_footnotes_remain_footnotes
      html = page("Claim.[^1]\n\n[^1]: Citation.")

      assert_includes html, 'class="footnote"'
      assert_includes html, "Citation."
   end

   def test_page_puts_scheme_and_contextual_shortcuts_behind_question_mark
      html = page("Argument.")

      assert_includes html, 'aria-keyshortcuts="?">?</button>'
      assert_includes html, "data-shortcut-overlay"
      assert_includes html, "data-shortcut-groups"
      assert_includes html, '<select id="page-style" data-style-select>'
      assert_includes html, '<option value="house">House</option>'
      assert_includes html, '<select id="page-scheme" data-theme-select>'
      assert_includes html, '<a href="/">style guide</a>'
      refute_match(/<header class="masthead">.*data-theme-cycle/m, html)
   end

   def test_german_options_use_the_document_language
      html = page("Belege.", "lang" => "de")

      assert_includes html, "Tastenkürzel und Optionen anzeigen"
      assert_includes html, '<label for="page-scheme">Farbschema</label>'
      assert_includes html, '<option value="auto">automatisch</option>'
      refute_includes html, ">show shortcuts and options<"
      refute_includes html, ">style guide<"
   end

   def test_control_fences_render_native_labelled_controls
      html = page(<<~MARKDOWN)
         ```button
         {"action":"new","item":"note","uri":"notes/new","label":"New note"}
         ```

         ```button
         {"action":"open","uri":"https://example.org/evidence","label":"Open evidence"}
         ```

         ```textfield
         {"name":"title","label":"Title","type":"text","value":"Evidence","required":true}
         ```

         ```search
         {"name":"query","label":"Search","value":""}
         ```

         ```select
         {"name":"scheme","label":"Scheme","value":"auto","options":[{"value":"auto","label":"Auto"},{"value":"dark","label":"Dark"}]}
         ```

         ```choice
         {"name":"format","label":"Format","type":"radio","value":"html","options":[{"value":"html","label":"HTML"},{"value":"pdf","label":"PDF"}]}
         ```

         ```range
         {"name":"zoom","label":"Zoom","min":50,"max":200,"step":10,"value":100}
         ```

         ```meter
         {"name":"coverage","label":"Coverage","min":0,"max":100,"low":40,"high":80,"optimum":100,"value":83}
         ```

         ```progress
         {"name":"import","label":"Import","max":100,"value":62}
         ```

         ```textarea
         {"name":"notes","label":"Notes","value":"Measured."}
         ```

         ```output
         {"name":"total","label":"Total","value":"42"}
         ```

         ```disclosure
         {"summary":"Method","body":"Measured twice.","open":true}
         ```
      MARKDOWN

      assert_includes html, 'class="control-button" href="notes/new" data-action="new" data-item="note" data-shortcut="⌘N" aria-keyshortcuts="Meta+N"'
      assert_includes html, 'class="control-button" href="https://example.org/evidence" data-action="open"'
      assert_includes html, '<input id="control-title" name="title" type="text" value="Evidence" required>'
      assert_includes html, '<search><label for="control-query">Search</label><input id="control-query" name="query" type="search" value="" aria-keyshortcuts="/"></search>'
      assert_includes html, '<option value="auto" selected>Auto</option>'
      assert_includes html, '<fieldset class="choices"><legend>Format</legend>'
      assert_includes html, '<input id="control-zoom" name="zoom" type="range" min="50" max="200" step="10" value="100">'
      assert_includes html, '<label for="control-zoom">Zoom</label><output for="control-zoom">100</output>'
      refute_includes html, '<label for="control-zoom">Zoom <output'
      assert_includes html, '<meter id="control-coverage" min="0" max="100" low="40" high="80" optimum="100" value="83">83</meter>'
      assert_includes html, '<progress id="control-import" max="100" value="62">62</progress>'
      assert_includes html, "<details open><summary>Method</summary><p>Measured twice.</p></details>"
   end

   def test_control_fences_refuse_unknown_actions_and_noncanonical_payloads
      error = assert_raises(TufTufTufte::Error) { page("```button\n{\"action\":\"defenestrate\",\"label\":\"Now\"}\n```") }
      assert_includes error.message, "absent from shortcuts/choices.json"
      assert_raises(TufTufTufte::Error) { page("```search\n{\"label\":\"Search\",\"name\":\"query\"}\n```") }
   end

   def test_atx_h2_and_deeper_headings
      html = page("## Results\n\n### Method\n\nMeasured.")

      assert_includes html, '<h2 id="results">Results</h2>'
      assert_includes html, '<h3 id="method">Method</h3>'
   end

   def test_document_body_does_not_start_a_separate_article_outline_at_h2
      html = page("## Results\n\nMeasured.")

      assert_includes html, '<div class="doc-body">'
      refute_includes html, '<article class="doc-body">'
      assert_operator html.index("<h1>Evidence</h1>"), :<, html.index('<h2 id="results">')
      refute_includes html, "<h2>Keyboard</h2>"
   end

   def test_numeric_heading_ids_begin_with_a_letter
      html = page("## 2 implementations · 1 fixture\n\nMeasured.")

      assert_includes html, '<h2 id="section-2-implementations--1-fixture">2 implementations · 1 fixture</h2>'
   end

   def test_task_list_checkboxes_have_accessible_labels_and_canonical_boolean_attributes
      html = page("- [x] Verified.\n- [ ] Running.")

      assert_includes html, '<input type="checkbox" class="task-list-item-checkbox" aria-label="Verified." disabled checked>Verified.'
      assert_includes html, '<input type="checkbox" class="task-list-item-checkbox" aria-label="Running." disabled>Running.'
      refute_includes html, 'disabled="disabled"'
      refute_includes html, 'checked="checked"'
   end

   def test_chart_fallback_precedes_the_final_figcaption
      html = page(<<~MARKDOWN)
         ```chart:bar caption="Reviewed claims"
         {"items":[{"name":"kept","value":12}]}
         ```
      MARKDOWN

      chart = html[%r{<figure class="chart".*?</figure>}m]

      assert_operator chart.index('<div class="chart"'), :<, chart.index('<table class="figure-data"')
      assert_operator chart.index('<table class="figure-data"'), :<, chart.index("<figcaption>Reviewed claims</figcaption>")
      assert_match %r{</div>\s*<figcaption>Reviewed claims</figcaption>\s*</figure>\z}, chart
   end

   def test_long_fence_keeps_contract_examples_literal
      html = page(<<~MARKDOWN)
         ````markdown
         ```search
         {"name":"query","label":"Search","value":""}
         ```
         ````
      MARKDOWN

      assert_includes html, '<pre><code class="language-markdown">```search'
      assert_includes html, '{"name":"query","label":"Search","value":""}'
      refute_includes html, "<search>"
   end

   def test_raw_popover_uses_the_canonical_boolean_attribute
      html = page('<div id="definition" popover>Definition.</div>')

      assert_includes html, '<div id="definition" popover>Definition.</div>'
      refute_includes html, 'popover=""'
   end

   def test_comments_are_refused_while_literal_comment_syntax_remains_literal
      error = assert_raises(TufTufTufte::Error) { page("Visible.\n\n<!-- hidden -->") }
      assert_match(/Markdown comment at line \d+/, error.message)

      html = page("`<!-- literal -->`\n\n```text\n<!-- literal -->\n```")

      assert_includes html, "&lt;!-- literal --&gt;"
   end

   def test_inline_tufte_extensions_render_and_notes_follow_their_blocks
      html = page("A MEASURED OPENING introduces a claim (#>Archive (Berlin), *folio 3*.) and its denominator, a->b (->The reviewed set.")

      assert_match %r{<p><new-thought>A MEASURED OPENING</new-thought> introduces a claim<a class="sn".*?</p>\s*<aside class="note" id="sn-1" role="doc-footnote">Archive \(Berlin\), <em>folio 3</em>\.</aside>\s*<aside class="sidenote">The reviewed set\.</aside>}m, html
      refute_includes html, "<note>"
   end

   def test_pagebreak_keeps_scan_page_and_printed_folio_at_the_exact_boundary
      html = page("Before [p. 3 = ii]after.\n\n[p. 4 = 1]\n\n## Chapter")

      assert_includes html, '<span class="pagebreak" id="page-3" role="doc-pagebreak" aria-label="Printed page ii (scan page 3)" data-page="3" data-folio="ii">ii</span>'
      assert_includes html, '<div class="pagebreak-row"><span class="pagebreak" id="page-4" role="doc-pagebreak" aria-label="Printed page 1 (scan page 4)" data-page="4" data-folio="1">1</span></div>'
      assert_operator html.index("page-3"), :<, html.index("after")
   end

   def test_pagebreak_refuses_ambiguous_or_nonmonotonic_spelling
      assert_raises(TufTufTufte::Error) { page("<page n=\"3\"></page>") }
      assert_raises(TufTufTufte::Error) { page("[p. 3]\n\n[p. 2]") }
      refute_includes page("[p. 0] and [p. 3](https://example.org) and `[p. 4]`"), "pagebreak"
   end

   def test_marks_refuse_nesting_tables_and_the_spellings_of_old
      ["Claim (#>).", "Claim (#>one (->two)).", "| a   |\n|-----|\n| b (#>c) |", "Claim<note>c</note>.", "Claim<side>c</side>.", "<new-thought>In June</new-thought> we",
       "Claim{{sidenote}}old{{/sidenote}}.", "{{pagebreak page=3}}", "Datum <sidenote>aside</sidenote>."].each do |source|
         assert_raises(TufTufTufte::Error, source) { page(source) }
      end
      assert_includes page("Claim (#>a < b, `)`, [c](https://example.org/a_(b)), *c*) goes on."), 'a &lt; b, <code>)</code>, <a href="https://example.org/a_(b)">c</a>, <em>c</em></aside>'
      assert_includes page("Claim (#>to the end\nand on."), ">to the end</aside>"
      assert_includes page("`(#>Literal)`"), "<code>(#&gt;Literal)</code>"
   end

   def test_a_new_thought_is_two_words_in_capitals_that_go_on_small
      assert_includes page("IN JUNE 1812 Napoleon crossed."), "<p><new-thought>IN JUNE 1812</new-thought> Napoleon crossed.</p>"
      ["NASA launched.", "THE END", "TABLE 3 shows.", "It was IN JUNE then.", "- IN JUNE we go"].each { |source| refute_includes page(source), "<new-thought>", source }
      refute_includes page("THE ARMY of 1812\n================\n\nText."), "<new-thought>"
   end

   def test_an_indented_paragraph_is_an_epigraph
      html = page("   The beginning is an argument.\n   The end is one.\n\n   So is this.\n   — Author, *Work*")

      assert_includes html, '<blockquote class="epigraph">'
      assert_match %r{argument\.<br ?/?>\s*The end is one\.</p>\s*<p>So is this\.</p>}, html
      assert_includes html, "<footer>Author, <cite>Work</cite></footer>"
      assert_includes page("   No name.\n"), '<blockquote class="epigraph">'
      refute_includes page("- item\n\n   still the item\n"), "blockquote"
   end

   def test_an_address_becomes_what_it_plays_and_loads_nothing_unasked
      address = "https://www.youtube.com/watch?v=lytxafTXg6c"
      ["youtube:lytxafTXg6c", address, "<#{address}>", "https://youtu.be/lytxafTXg6c?si=abc", %(![A film](youtube:lytxafTXg6c "Tufte & friends"))].each do |source|
         html = page(source)

         assert_includes html, 'data-embed="https://www.youtube-nocookie.com/embed/lytxafTXg6c"', source
         refute_includes html, "<iframe", source
      end
      assert_includes page(%(![A film](youtube:lytxafTXg6c "Tufte & friends"))), "<figcaption>Tufte &amp; friends — <a"
      assert_includes page("youtube:lytxafTXg6c?t=90"), "/lytxafTXg6c?start=90"
      ["--https://twitter.com/jack/20", "   — https://twitter.com/jack/status/20", "https://x.com/jack/status/20"].each { |source| assert_includes page(source), "Tweet.html?dnt=true&amp;id=20", source }
      quoted = page("   just setting up my twttr\n   — jack, 21 March 2006, https://twitter.com/jack/status/20")
      assert_includes quoted, '<a href="https://twitter.com/jack/status/20">twitter.com/jack/status/20</a>'
      assert_includes quoted, "epigraph"
      assert_match(/just setting up my twttr.*Tweet\.html\?dnt=true&amp;id=20.*<footer>/m, quoted)
      refute_includes quoted, "<iframe"
      cat = page("```instagram:fA9uwTtkSN caption=\"Cat\"\n@#\n```")
      assert_includes cat, '<figcaption>Cat — <a href="https://www.instagram.com/p/fA9uwTtkSN/?meta-comment=get-fuckd-zuch">Instagram</a>'
      assert_match(%r{<pre class="letters"[^>]*>@#</pre>}, cat)
      refute_includes cat, "data-embed"
      assert_includes page("https://www.instagram.com/p/fA9uwTtkSN/?x=1"), "https://www.instagram.com/p/fA9uwTtkSN/"
      assert_includes page("https://www.tiktok.com/@nasa/video/7665075736742530317"), "tiktok.com/player/v1/7665075736742530317"
      map = page("```geo:52.52,13.405?z=12 caption=\"Berlin\"\n~~ @ <\n```")
      assert_match(%r{<figure class="place">\s*<pre class="letters" role="img" aria-label="Map: Berlin">~~ @ &lt;</pre>}, map)
      assert_includes map, "mlat=52.52&amp;mlon=13.405#map=12/52.52/13.405"
      assert_includes page("https://www.openstreetmap.org/#map=12/52.52/13.405"), "geo:52.52,13.405?z=12 — <a"
      assert_includes page("[a](https://facebook.com/x?y=1#z) and [b](https://notfacebook.com/x)"), 'href="https://facebook.com/x?y=1&amp;meta-comment=get-fuckd-zuch#z">a</a> and <a href="https://notfacebook.com/x"'
      {
         "https://facebook.com" => "https://facebook.com?C", "https://www.instagram.com/p/a/" => "https://www.instagram.com/p/a/?C",
         "https://facebook.com/x?" => "https://facebook.com/x?C", "https://facebook.com/x?a=1&b=2#top" => "https://facebook.com/x?a=1&amp;b=2&amp;C#top",
         "https://facebook.com/x?meta-comment=old&a=1" => "https://facebook.com/x?a=1&amp;C", "https://facebook.com.example.org/x" => "https://facebook.com.example.org/x"
      }.each { |plain, coded| assert_includes page("See [it](#{plain})."), %(href="#{coded.sub("C", "meta-comment=get-fuckd-zuch")}"), plain }
      pictured = page("```youtube:lytxafTXg6c caption=\"Feynman\"\n @#<\n  =\n```")
      assert_match(%r{aria-label="Feynman"> @#&lt;\n  =</pre>\s*<button[^>]*data-embed="https://www\.youtube-nocookie\.com/embed/lytxafTXg6c"}, pictured)
      assert_includes pictured, "<figcaption>Feynman — <a"
      assert_includes page("![Birds](birds.mp3)"), '<audio controls preload="none" src="birds.mp3"'
      assert_includes page(%(![Map](map.png "Minard"))), '<figure><img src="map.png" alt="Map" loading="lazy"><figcaption>Minard</figcaption></figure>'
      refute_includes page("See #{address} and https://twitter.com/jack/status/20 there."), "data-embed"
      refute_includes page("https://example.org/page"), "<figure"
   end

   def test_every_data_fence_has_a_rendering_and_visible_source_data
      fences = <<~MARKDOWN
         ## Suspicion meter

         ```chart:bar caption="Reviewed claims"
         { "unit": " claims", "items": [{ "name": "kept", "value": 12 }] }
         ```

         ```automaton caption="Parser states"
         { "start": "start", "accepting": ["done"], "states": [{ "id": "start", "of": "gfm", "role": "kept" }, { "id": "done", "of": "house", "role": "added" }], "edges": [{ "from": "start", "to": "done", "on": "line", "of": "house", "role": "added" }] }
         ```

         ```pipeline caption="Evidence route"
         { "id": "evidence", "focus": "score", "cut": "all", "cuts": { "all": "all terms", "small": "small set" }, "nodes": [{ "id": "seed", "label": "Seed cabinet", "why": "Names before numbers.", "status": "done", "section": "#seed-cabinet" }, { "id": "score", "parent": "seed", "label": "Suspicion meter", "why": "Ask chance first.", "input": { "name": "counts", "kind": "series", "dimensions": "year × term", "extent": "12 rows", "range": "0–51", "sample": "term, 1943, 7" }, "operation": "test", "spec": "z=(o-e)/sqrt(v)", "output": { "name": "leads", "kind": "ranked", "dimensions": "candidate × score", "extent": "3 rows", "range": "1.96–8.4", "sample": "word, 3.1" }, "status": "live", "section": "#suspicion-meter" }], "edges": [{ "id": "counts", "from": "seed", "to": "score", "data": "counts", "observations": { "all": { "magnitude": 12, "unit": "rows", "extent": "12 rows", "range": "0–51", "sample": "term, 1943, 7", "status": "observed" }, "small": { "magnitude": 3, "unit": "rows", "extent": "3 rows", "range": "2–8", "sample": "word, 3", "status": "observed" } } }] }
         ```

         ```pipeline caption="The same route focused elsewhere"
         { "ref": "evidence", "focus": "seed", "cut": "small" }
         ```

         ```promptmap caption="Requirement resolution"
         {"id":1,"text":"Name the inputs and explain the handoff.","pieces":[{"span":[0,15],"was_bleibt":"node:score","why":"The scoring leaf specifies them."},{"span":[20,39],"was_bleibt":"edge:counts","why":"The measured edge is the handoff."}]}
         {"id":2,"text":"History","pieces":[{"span":[0,7],"was_bleibt":"self","why":"It remains verbatim without false topical coverage."}]}
         {"id":3,"text":"Use final","pieces":[{"span":[4,9],"was_bleibt":"prompt:4","why":"The later prompt replaces this fragment."}]}
         {"id":4,"text":"Final input","pieces":[{"span":[6,11],"was_bleibt":"node:score","why":"The scoring leaf is its semantic remainder."}]}
         ```

         ```datatree caption="Repository bytes"
         # root=. size=%6dB tree=%s
             12B README.md
         ```

         ```map caption="Track start"
         { "center": [13.405, 52.52], "zoom": 12, "style": "paper", "tracks": [], "profile": ["e"] }
         ```
      MARKDOWN
      html = page(fences)

      assert_includes html, 'data-chart="bar"'
      assert_includes html, '<table class="figure-data"'
      assert_includes html, 'class="automaton"'
      assert_includes html, '<th scope="col">from</th>'
      assert_includes html, '<figure class="pipeline" data-pipeline>'
      assert_includes html, '<th scope="col">operation</th>'
      assert_includes html, '<th scope="col">compatibility</th>'
      assert_equal 2, html.scan('<figure class="pipeline" data-pipeline>').size
      assert_includes html, '"section":"#suspicion-meter"'
      assert_includes html, '"cut":"small"'
      assert_includes html, ">small set</td>"
      assert_includes html, '<figure class="promptmap">'
      assert_includes html, 'href="#suspicion-meter"'
      assert_includes html, 'href="#edge-counts"'
      assert_includes html, 'id="prompt-2"'
      assert_includes html, 'data-was-bleibt="prompt:4"'
      assert_includes html, 'href="#prompt-4"'
      assert_includes html, 'raison d’être: <a href="#prompt-4">prompt 4</a>'
      assert_includes html, '<figure class="datatree">'
      assert_includes html, '<figure class="map" data-map>'
   end

   def test_width_hint_applies_to_the_preceding_figure
      html = page(<<~MARKDOWN)
         ```chart:bar caption="Reviewed claims"
         { "items": [{ "name": "kept", "value": 12 }] }
         ```
         {.wide}
      MARKDOWN

      assert_includes html, '<figure class="chart wide" data-chart="bar">'
      refute_includes html, "{.wide}"
   end

   def test_table_hint_never_reaches_across_an_earlier_table
      html = page(<<~MARKDOWN)
         | first | value |
         |---|---:|
         | a | 1 |

         | second | value |
         |---|---:|
         | b | 2 |

         {.wide .sortable}
      MARKDOWN

      wrappers = html.scan(/<div class="([^"]*table-wrap[^"]*)">/).flatten

      assert_equal ["table-wrap", "table-wrap wide sortable"], wrappers
   end

   def test_table_cells_carry_their_column_heading_for_narrow_rows
      html = page(<<~MARKDOWN)
         | item | statements |
         |---|---:|
         | Ada | 51 |
      MARKDOWN

      assert_includes html, '<td data-label="item">Ada</td>'
      assert_includes html, '<td class="num" data-label="statements">51</td>'
   end

   def test_collapsed_group_uses_the_canonical_table_widget
      html = page(<<~MARKDOWN)
         | item | statements |
         |---|---:|
         | **recent** | |
         | Ada | 51 |
         | **history** | |
         | ↳ collapsed | |
         | Grace | 42 |
      MARKDOWN

      assert_includes html, '<tr class="group"><th scope="rowgroup" colspan="2">recent</th></tr>'
      assert_includes html, '<tr class="group" data-table-group="collapsed"><th scope="rowgroup" colspan="2"><button type="button" data-table-group-toggle aria-expanded="true" disabled>history</button></th></tr>'
      refute_includes html, "↳"
   end

   def test_captioned_and_plain_code_have_distinct_semantics
      html = page(<<~MARKDOWN)
         ```ruby caption="The whole check"
         abort "no" unless valid
         ```

         ```ruby
         valid = true
         ```
      MARKDOWN

      assert_includes html, '<figure class="code">'
      assert_includes html, "<figcaption>The whole check</figcaption>"
      assert_includes html, '<pre><code class="language-ruby">valid = true'
   end

   def test_sparql_code_is_an_explicit_get_view_with_markdown_state
      html = page(<<~MARKDOWN)
         ```sparql caption="Ten works"
         SELECT ?work ?published WHERE {
            ?work wdt:P577 ?published .
         }
         LIMIT 10
         ```

         | work | published |
         |---|---:|
         | [A work](https://www.wikidata.org/entity/Q1) | 2024-01-01 |

         {.sortable}
      MARKDOWN

      assert_includes html, '<figure class="sparql" data-sparql>'
      assert_includes html, '<form method="get" action="https://qlever.dev/api/wikidata" data-sparql-form>'
      assert_includes html, '<textarea id="sparql-query-1" name="query" required spellcheck="false" autocomplete="off">SELECT ?work ?published WHERE {'
      assert_includes html, '<button type="submit">run query</button>'
      assert_includes html, '<button type="button" data-sparql-copy disabled>copy markdown</button>'
      assert_includes html, '<output for="sparql-query-1" data-sparql-status aria-live="polite">query: ready.</output>'
      assert_includes html, "<details data-sparql-markdown hidden>"
      assert_includes html, "<figcaption>Ten works</figcaption>"
      assert_match %r{</figure>\s*<div class="table-wrap sortable">}, html
   end

   def test_embed_renders_local_media_reading_and_original_markup
      payload = { kind: "image", uri: "https://example.org/a.png", local: "assets/a.avif",
                  original: { element: "img", id: "hero", classes: ["evidence"], attributes: { src: "/a.png" }, alt: "Leaf" },
                  representations: [{ kind: "ocr", source: "tesseract", lang: "eng", text: "LEAF" }] }
      html = page("```embed\n#{JSON.generate(payload)}\n```")

      assert_includes html, '<figure class="embed embed-image">'
      assert_includes html, '<img src="assets/a.avif" alt="Leaf" loading="lazy">'
      assert_includes html, 'data-kind="ocr" data-source="tesseract" lang="eng"'
      assert_includes html, "<dt>id</dt><dd><code>hero</code></dd>"
   end

   def test_image_dimensions_precede_lazy_loading_and_reject_css_values
      payload = { kind: "image", local: "assets/a.png", original: { attributes: { width: 640, height: 480 }, alt: "Evidence" } }
      html = page("```embed\n#{JSON.generate(payload)}\n```")

      assert_includes html, 'alt="Evidence" width="640" height="480" loading="lazy"'
      payload[:original][:attributes] = { width: "100%", height: "auto" }
      html = page("```embed\n#{JSON.generate(payload)}\n```")

      refute_includes html, 'width="100%"'
      refute_includes html, 'height="auto"'
   end

   def test_footnote_fragments_use_valid_matching_ids
      html = page("Evidence.[^source]\n\n[^source]: The source.")

      assert_includes html, 'id="fn-source"'
      assert_includes html, 'href="#fn-source"'
      assert_includes html, 'id="fnref-source"'
      assert_includes html, 'href="#fnref-source"'
      refute_match(/(?:id|href)="[^"]*fn(?:ref)?:/, html)
   end

   def test_embed_keeps_source_text_and_labels_when_a_caption_is_present
      payload = { kind: "social", uri: "https://example.org/post/42",
                  original: { element: "blockquote", alt: "Source alt", label: "Source label",
                              caption: "Source caption", text: "A source post with <literal> text." },
                  representations: [] }
      html = page("```embed\n#{JSON.generate(payload)}\n```")

      assert_includes html, "<dt>alt</dt><dd><code>Source alt</code></dd>"
      assert_includes html, "<dt>label</dt><dd><code>Source label</code></dd>"
      assert_includes html, "<dt>text</dt><dd><code>A source post with &lt;literal&gt; text.</code></dd>"
      assert_includes html, "<figcaption>Source caption"
   end

   def test_embed_rejects_variation_and_unsafe_local_paths
      assert_raises(TufTufTufte::Error) { page("```embed\n{ \"kind\": \"image\" }\n```") }
      payload = { kind: "image", local: "embeds/source/../a.avif", original: { element: "img" } }
      assert_raises(TufTufTufte::Error) { page("```embed\n#{JSON.generate(payload)}\n```") }
   end

   def test_simulation_renders_presets_derived_mermaid_and_emoji_scheme_law
      preset = { name: "datastore", label: "datastore scaling", shape: "chain",
                 nodes: [{ id: "wikidata", label: "Wikidata", scheme: "Q", wikidata: true },
                         { id: "overlay", label: "overlay", scheme: "🪩" }],
                 warmup: "SELECT ?s WHERE { ?s ?p ?o } LIMIT 1", retain: ["languages"], prefetch: true,
                 replay: "simulation/runs.jsonl" }
      circle = preset.merge(name: "circle", label: "overlay circle", shape: "circle", replay: nil,
                            nodes: [{ id: "a", label: "a", scheme: "🦫" }, { id: "b", label: "b", scheme: "🕺" }],
                            queries: [{ code: "probe", sparql: "SELECT * WHERE { ?s ?p ?o } LIMIT 5" }]).compact
      body = ->(*presets) { "```simulation caption=\"Overlay simulation\"\n#{JSON.generate(query: "/api/query", presets: presets)}\n```" }
      html = page(body.call(preset, circle))

      assert_includes html, '<figure class="simulation" data-simulation>'
      assert_includes html, "s0_wikidata[&quot;Wikidata Q&quot;]"
      assert_includes html, "s0_wikidata --&gt; s0_overlay"
      assert_includes html, "s1_b --&gt; s1_a"
      assert_includes html, "<td>Q → 🪩</td>"
      assert_includes html, "<td>live 1 queries</td>"

      assert_raises(TufTufTufte::Error) { page(body.call(preset.merge(nodes: preset[:nodes].map { |node| node.merge(scheme: "x", wikidata: false) }))) }
      assert_raises(TufTufTufte::Error) { page(body.call(preset.merge(replay: "/etc/passwd"))) }
      assert_raises(TufTufTufte::Error) { page(body.call(preset.merge(replay: nil).compact)) }
   end

   def test_display_math_is_native_mathml_with_its_tex_source
      html = page('$$\text{precision}=\frac{a}{b}$$')

      assert_includes html, '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">'
      assert_includes html, "<mfrac>"
      assert_includes html, '<annotation encoding="application/x-tex">\text{precision}=\frac{a}{b}</annotation>'
      refute_includes html, '\\['
   end

   def test_unknown_or_malformed_contract_input_is_refused
      assert_raises(TufTufTufte::Error) { page("```chart:ring caption=\"x\"\n{}\n```") }
      assert_raises(TufTufTufte::Error) { page("```chart:bar caption=\"x\"\nnot json\n```") }
      assert_raises(TufTufTufte::Error) { page("```pipeline caption=\"x\"\n{\"focus\":\"lost\",\"nodes\":[],\"edges\":[]}\n```") }
      assert_raises(TufTufTufte::Error) { page("```pipeline caption=\"x\"\n{\"ref\":\"missing\",\"focus\":\"lost\"}\n```") }
      assert_raises(TufTufTufte::Error) { page("```promptmap caption=\"x\"\n{\"id\":1,\"text\":\"x\",\"pieces\":[{\"span\":[0,1],\"was_bleibt\":\"node:missing\",\"why\":\"x\"}]}\n```") }
      assert_raises(TufTufTufte::Error) { page("Argument.", "edition" => "missing") }
      assert_raises(TufTufTufte::Error) { page("Argument.", "mystery" => "value") }
   end

   def test_page_output_has_no_trailing_whitespace
      html = page("```text\nart   \n```\n")

      refute(html.lines.any? { |line| line.match?(/[ \t]+\n\z/) })
   end

   def test_page_keeps_the_exact_lines_of_preformatted_code
      html = page("```console\nfirst\n   second\n\nthird\n```\n")

      assert_includes html, ">first\n   second\n\nthird\n</code></pre>"
   end
end
