# frozen_string_literal: true

require "minitest/autorun"
require_relative "../lib/tuf_tuf_tufte_3000"

class MarkdownTest < Minitest::Test
   def test_public_converter_uses_the_contract_extensions
      html = TufTufTufte3000::Markdown.fragment(<<~MARKDOWN)
         ## Throughput

         THE MEASURED OPENING qualifies the result (#>Three completed jobs.).

         ```chart:bar caption="Jobs"
         {"items":[{"name":"done","value":3}]}
         ```
      MARKDOWN

      assert_includes(html, "data-chart=\"bar\"")
      assert_includes(html, "Jobs")
      assert_includes(html, '<new-thought>THE MEASURED OPENING</new-thought>')
      assert_includes(html, '<aside class="note"')
   end

   def test_public_converter_rejects_non_contract_front_matter
      error = assert_raises(TufTufTufte3000::Markdown::Error) do
         TufTufTufte3000::Markdown.page("---\ntitle: Queue\nfilter: error\n---\n")
      end

      assert_includes(error.message, "unknown front matter filter")
   end

   def test_check_locates_refusals_and_ignores_layout
      assert_empty TufTufTufte3000::Markdown.check("# Not underlined\n\nText.\n")

      finding = TufTufTufte3000::Markdown.check("Text.\n\n```text\nopen\n").first

      assert_equal 4, finding.fetch(:line)
      assert_match(/fence/i, finding.fetch(:message))
   end
end
