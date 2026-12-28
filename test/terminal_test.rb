# frozen_string_literal: true

require "minitest/autorun"
require_relative "../lib/tuf_tuf_tufte_3000"

class TerminalTest < Minitest::Test
   SAMPLE = <<~MARKDOWN
      ## Workers

      **Three** jobs [running](/jobs).

      | unit | count |
      |---|--:|
      | fetch | 12 |

      <label>Completed <progress value="3" max="4">3/4</progress></label>
   MARKDOWN

   def test_markdown_and_html_share_the_contract_transform
      terminal = TufTufTufte3000::Terminal.new(width: 48)
      output = terminal.markdown(SAMPLE)

      assert_includes(output, "Workers")
      assert_includes(output, "Three jobs running </jobs>.")
      assert_includes(output, "fetch")
      assert_includes(output, "12")
      assert_includes(output, "█████████░░░ 3/4")
   end

   def test_display_width_and_wrapping_use_terminal_columns
      assert_equal(5, TufTufTufte3000::Terminal.width("🦫 ok"))
      assert_equal(["one two", "three"], TufTufTufte3000::Terminal.wrap("one two three", 8))
   end

   def test_wrapped_list_items_keep_a_hanging_indent
      output = TufTufTufte3000::Terminal.new(width: 20).markdown("- one two three four five six\n")

      assert_equal(1, output.scan("- ").length)
      assert_match(/\n  five six\z/, output)
   end
end
