# frozen_string_literal: true

require "minitest/autorun"
require "open3"

# A complete document must survive formatting and a pipe larger than 64 KiB.
class SerializationTest < Minitest::Test
   def test_document_serialization_flushes_the_complete_output
      source = "---\ntitle: Evidence\nlang: en\n---\n\n#{"Evidence. " * 10_000}\n\n## Complete\n\nLast datum.\n"
      html, error, status = Open3.capture3(RbConfig.ruby, File.expand_path("../transform", __dir__), stdin_data: source)

      assert_predicate status, :success?, error
      assert_operator html.bytesize, :>, 65_536
      assert html.end_with?("</html>\n")
      assert_includes html, "Last datum."
   end
end
