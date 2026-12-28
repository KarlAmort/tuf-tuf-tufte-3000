# frozen_string_literal: true

require "minitest/autorun"
require "tmpdir"
require "open3"
require "rbconfig"
require "json"

# The checker is a native program; the tests speak to it as an editor does, over stdin.
module HouseMarkdown
   PROGRAM = File.expand_path("../markdown", __dir__)

   def self.run(*arguments, input:)
      output, error, = Open3.capture3(PROGRAM, *arguments, stdin_data: input)
      raise error if output.empty? && !error.empty?

      output.force_encoding("UTF-8")
   end

   def self.check(source, path, mode: nil)
      profile = mode ? ["--profile", mode.to_s] : []
      JSON.parse(run("--json", "--stdin", "--check", *profile, path, input: source), symbolize_names: true).fetch(:diagnostics)
   end

   def self.format(source, path) = run("--format-stdin", path, input: source)
end

class HouseMarkdownTest < Minitest::Test
   FRONT = "+++\nmarkdown = 3000.0\n+++\n\n"

   def stamped(body) = FRONT + body

   def codes(source, path = "note.md", **) = HouseMarkdown.check(source, path, **).map { |row| row[:code] }

   # what the fixer writes, it accepts, and a second run changes nothing
   def fixed(source, path = "note.md")
      result = HouseMarkdown.format(source, path)

      assert_equal result, HouseMarkdown.format(result, path)
      assert_empty codes(result, path)
      result
   end

   def test_every_note_declares_its_markdown_version_first
      canonical = stamped("Example\n=======\n\nBody.\n")

      assert_equal canonical, fixed("# Example\n\nBody.\n")
      assert_equal canonical, fixed("---\nmarkdown: 3000.0\n---\n\n# Example\n\nBody.\n")
      assert_includes codes("Body.\n"), "TUF050"
      assert_includes codes(FRONT.sub("3000", "2999") + "Body.\n"), "TUF050"
   end

   def test_source_format_converges_while_code_is_literal
      result = fixed("Subject\n=======\n\n* __Text__ &amp; Unicode\\!\n\nFirst line\nsecond line.\n\n```ruby\n\t__literal__ &amp;\\!\n```\n\n`__literal__ &amp;` stays.")

      ["- **Text** & Unicode!", "First line second line.", "```ruby\n\t__literal__ &amp;\\!\n```", "`__literal__ &amp;`"].each { |part| assert_includes result, part }
   end

   def test_hostile_markup_is_reported
      assert_equal ["TUF020"], codes(stamped("```\nopen\n"))
      assert_equal ["TUF010"], codes(stamped("<!-- hidden -->\n"))
      assert_includes codes(stamped("![](image.jpg)\n")), "TUF006"
      assert_empty codes(stamped("`![](image.jpg)`\n"))
   end

   def test_payloads_are_validated
      chart = stamped("```chart:bar caption=\"Counts\"\n{\"items\":[{\"name\":\"Datum\",\"value\":1}]}\n```\n")

      assert_empty codes(chart)
      assert_includes codes(chart.sub('"items"', '"unknown"')), "CONTRACT"
   end

   def test_nested_lists_are_indented_by_three_spaces
      source = stamped("- Parent\n  - Child\n\nFact.[^one]\n\n[^one]: A citation.\n    Continued.\n")

      assert_includes codes(source), "TUF049"
      assert_includes fixed(source), "\n   - Child\n"
   end

   def test_link_destinations_survive_the_fixer
      source = "[_Company_](https://example.test/Dr._E._Name_%26_Co?oldid=1) and <https://example.test/_first_/_second_?a=1&amp;b=2>, __prose__.\n\n![Image](images/_first_(__second__).png \"A title\")\n"
      result = fixed(source)

      assert_includes result, "[*Company*](https://example.test/Dr._E._Name_%26_Co?oldid=1)"
      assert_includes result, "images/_first_(__second__).png"
      assert_includes result, "https://example.test/_first_/_second_?a=1"
      assert_includes result, "**prose**"
   end

   def test_tables_fit_eighty_columns_and_count_wide_letters
      result = fixed("| Name | Count | Description |\n|---|---|---|\n| Ä | 2 | A long description whose meaningful source words must all remain available after wrapping into the canonical table layout. |\n| Longer | 10 | Recorded. |\n")
      rows = result.lines(chomp: true).grep(/\A\|/)

      assert_equal 1, rows.map(&:length).uniq.length
      assert_operator rows.first.length, :<=, 80
      assert_match(/\| +2 \|/, result)
   end

   def test_the_fixer_turns_old_tags_into_marks_outside_code
      source = "+++\nmarkdown = 3000.0\n+++\n\n{{newthought}}In June{{/newthought}} we claim{{sidenote}}*One*.{{/sidenote}} and{{marginnote}}aside{{/marginnote}} on {{pagebreak page=2 folio=ii}} and <page n=\"3\"></page> with `{{sidenote}}`<side>an (old) tag</side>.\n\n> Words.\n>\n> — Name, *Work*\n\n```text\n{{pagebreak page=4}}\n```\n"

      refute_empty HouseMarkdown.check(source, "tags.md")
      fixed = HouseMarkdown.format(source, "tags.md")

      assert_includes fixed, "IN JUNE we claim (#>*One*.) and (->aside) on [p. 2 = ii] and [p. 3] with `{{sidenote}}` (->an (old) tag).\n\n   Words.\n   — Name, *Work*\n"
      assert_includes fixed, "```text\n{{pagebreak page=4}}\n```"
      assert_equal fixed, HouseMarkdown.format(fixed, "tags.md")
      assert_empty HouseMarkdown.check(fixed, "tags.md")
   end

   def test_the_fixer_names_films_and_posts_by_source_and_id
      source = "https://x.com/jack/status/20?s=20\n\n<https://youtu.be/lytxafTXg6c?t=90>\n\n![A film](https://www.instagram.com/reel/fA9uwTtkSN/ \"Caption\")\n\nSee https://x.com/jack/status/20 there.\n"
      fixed = HouseMarkdown.format(stamped(source), "media.md")

      assert_includes fixed, "   — https://twitter.com/jack/status/20\n\nyoutube:lytxafTXg6c?t=90\n\n![A film](instagram:fA9uwTtkSN \"Caption\")\n\nSee https://x.com/jack/status/20 there.\n"
      assert_equal fixed, HouseMarkdown.format(fixed, "media.md")
      assert_empty HouseMarkdown.check(fixed, "media.md")
   end
end

class HouseMarkdownFilesTest < Minitest::Test
   def run_markdown(*) = Open3.capture3(HouseMarkdown::PROGRAM, "--json", "--scope", "owned", *)

   def in_file(source)
      Dir.mktmpdir do |directory|
         path = File.join(directory, "source.md")
         File.binwrite(path, source)
         yield path, directory
      end
   end

   def test_check_is_read_only_and_fix_writes_once
      source = "# Example\n\n* Datum.\n"
      in_file(source) do |path, _|
         _, _, status = run_markdown("--check", path)

         assert_equal 1, status.exitstatus
         assert_equal source, File.read(path)
         output, _, status = run_markdown("--fix", path)

         assert_equal 0, status.exitstatus, output
         assert_equal [path], JSON.parse(output).fetch("corrected")
         assert_equal "+++\nmarkdown = 3000.0\n+++\n\nExample\n=======\n\n- Datum.\n", File.read(path)
         output, = run_markdown("--fix", path)

         assert_empty JSON.parse(output).fetch("corrected")
      end
   end

   def test_corrections_are_saved_despite_unresolved_findings
      in_file("* Datum.\n\n![](image.jpg)\n") do |path, _|
         output, _, status = run_markdown("--fix", path)
         result = JSON.parse(output)

         assert_equal 1, status.exitstatus
         assert_equal [path], result.fetch("corrected")
         assert_equal(["TUF006"], result.fetch("diagnostics").map { |row| row.fetch("code") })
         assert_includes File.read(path), "- Datum."
      end
   end

   def test_fix_keeps_a_symlink_and_the_permissions_of_its_target
      in_file("* Datum.\n") do |target, directory|
         File.chmod(0o664, target)
         link = File.join(directory, "alias.md")
         File.symlink(target, link)
         run_markdown("--fix", link)

         assert File.symlink?(link)
         assert_equal 0o664, File.stat(target).mode & 0o777
         assert_includes File.read(target), "- Datum."
      end
   end

   def test_invalid_encoding_and_empty_input_are_refused
      source = "Example\n\n\xff".b
      in_file(source) do |path, directory|
         output, = run_markdown("--fix", path)

         assert_equal(["ENCODING"], JSON.parse(output).fetch("diagnostics").map { |row| row.fetch("code") })
         assert_equal source, File.binread(path)
         File.delete(path)
         _, _, status = run_markdown("--check", directory)

         assert_equal 2, status.exitstatus
      end
   end

   def test_scores_require_the_prose_tables
      Dir.mktmpdir do |directory|
         path = File.join(directory, "source.md")
         File.write(path, "---\nmarkdown: 3000.0\n---\n\n# Example\n\nBody.\n")
         environment = { "HOUSE_PROSE_DATA" => File.join(directory, "missing") }
         output, _, status = Open3.capture3(environment, RbConfig.ruby, File.expand_path("../markdown", __dir__), "--json", "--scores", path)

         assert_equal 2, status.exitstatus
         assert_equal(["SETUP"], JSON.parse(output).fetch("diagnostics").map { |row| row.fetch("code") })
         assert_match(/prose tables|language tables/, JSON.parse(output).fetch("diagnostics").first.fetch("message"))
      end
   end
end
