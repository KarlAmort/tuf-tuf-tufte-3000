# frozen_string_literal: true

require "cgi"
require "json"
require "minitest/autorun"
require "pathname"
require "rubygems"

class PackageTest < Minitest::Test
   ROOT = Pathname.new(__dir__).join("..").realpath
   VERSION = "3002.0"
   PACKAGE_VERSION = "#{VERSION}.0"
   MARKDOWN = %w[
      CONTRACT.md DESIGN.md ../README.md SPECIMEN.md SKILL.md THIRD-PARTY.md colors.md ../obsidian/README.md discofont-3000/README.md
   ].freeze

   def json(path)
      JSON.parse(ROOT.join(path).read(encoding: "UTF-8"))
   end

   def local?(uri)
      !uri.empty? && !uri.start_with?("/", "#", "http:", "https:", "data:", "mailto:", "youtube:", "instagram:", "tiktok:")
   end

   def assert_resolves(source, uri)
      path = CGI.unescapeHTML(uri).split(/[#?]/, 2).first
      target = source.dirname.join(path).cleanpath
      tree = ROOT.join("..").to_s # the web edition links to README.md and obsidian/ beside it
      assert target.to_s.start_with?("#{tree}/"), "#{source.relative_path_from(ROOT)} escapes the project through #{path}"
      assert target.exist?, "#{source.relative_path_from(ROOT)} links to missing #{path}"
   end

   def test_release_metadata_agrees
      package = json("package.json")

      assert_equal PACKAGE_VERSION, package.fetch("version")
      assert_equal PACKAGE_VERSION, json("package-lock.json").fetch("version")
      assert_equal PACKAGE_VERSION, json("package-lock.json").dig("packages", "", "version")
      assert_equal PACKAGE_VERSION, json("../obsidian/manifest.json").fetch("version")
      assert_equal PACKAGE_VERSION, json("../obsidian/plugin/manifest.json").fetch("version")
      assert_equal "https://github.com/KarlAmort/tuf-tuf-tufte-3000.git", package.dig("repository", "url")
   end

   def test_ruby_gem_matches_the_release_and_contains_what_transform_reads
      specification = Gem::Specification.load(ROOT.join("tuf-tuf-tufte-3000.gemspec").to_s)

      assert_equal "tuf-tuf-tufte-3000", specification.name
      ruby_version = VERSION.sub(/-(.*)/) { ".pre.#{$1.tr('-', '.')}" }
      assert_equal Gem::Version.new(ruby_version), specification.version
      assert_includes specification.files, "lib/tuf_tuf_tufte_3000/markdown.rb"
      assert_includes specification.files, "lib/tuf_tuf_tufte_3000/terminal.rb"
      assert_includes specification.files, "CONTRACT.md"
      assert_includes specification.files, "transform"
      assert_includes specification.files, "shortcuts/choices.json"
      assert_includes json("package.json").fetch("files"), "shortcuts/choices.json"
      assert_includes specification.files, "styles/manifest.json"
      assert_includes specification.files, "styles/house/style.json"
   end

   def test_documentation_links_stay_inside_the_tree
      MARKDOWN.each do |name|
         source = ROOT.join(name)
         fence = false
         source.each_line do |line|
            fence = !fence if line.start_with?("```")
            next if fence
            prose = line.gsub(/`[^`]*`/, "")
            prose.scan(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/) do |match|
               uri = match.first
               assert_resolves(source, uri) if local?(uri)
            end
         end
      end
   end

   def test_rendered_specimen_assets_resolve
      source = ROOT.join("SPECIMEN.html")
      source.read(encoding: "UTF-8").scan(/\b(?:href|src)="([^"]+)"/) do |match|
         uri = match.first
         assert_resolves(source, uri) if local?(uri)
      end
   end

   def test_style_registry_starts_with_the_linked_house_style
      entries = json("styles/manifest.json")
      record = json("styles/house/style.json")

      assert_equal ["house/style.json"], entries
      assert_equal "house", record.fetch("id")
      assert ROOT.join("styles/house/style.css").symlink?
      assert_equal ROOT.join("tuf-tuf-tufte-3000.css").realpath, ROOT.join("styles/house/style.css").realpath
   end

   def test_discofont_is_the_default_face
      css = ROOT.join("tuf-tuf-tufte-3000.css").read
      mono = ROOT.join("discofont-3000/discofont-3000.css").read
      dots = ROOT.join("dotdotdot.css").read

      assert_includes css, '--font-mono: "discofont-3000", ui-monospace'
      assert_match(/body \{.*?font-family: var\(--font-mono\)/m, css)
      assert_includes mono, 'font-family: "discofont-3000"'
      assert_includes dots, '@import url("discofont-3000/discofont-3000.css")'
      refute ROOT.join("🪩-3000.css").exist?
   end

   def test_specimen_embed_assets_resolve
      %w[SPECIMEN.md sample.md].each do |name|
         source = ROOT.join(name)
         source.read(encoding: "UTF-8").scan(/^```embed\n(.*?)\n```$/m) do |match|
            local = JSON.parse(match.first)["local"]
            assert_resolves(source, local) if local
         end
      end
   end

   def test_every_tufte_and_control_extension_has_cross_layer_evidence
      contract = ROOT.join("CONTRACT.md").read
      transform = ROOT.join("transform").read
      css = ROOT.join("tuf-tuf-tufte-3000.css").read
      obsidian = ROOT.join("../obsidian/markdown.js").read + ROOT.join("../obsidian/marks.js").read
      bridge = ROOT.join("../obsidian/obsidian.css").read
      specimen = ROOT.join("SPECIMEN.md").read

      {
         ".note" => "(#>", ".sidenote" => "(->", "new-thought" => "SIDENOTES ARE QUALIFICATIONS",
         "epigraph" => "— Edward Tufte"
      }.each do |kind, source|
         assert_includes contract, kind.delete_prefix(".")
         assert_includes specimen, source
         assert_includes transform, kind.delete_prefix(".")
         assert_includes css, kind.start_with?(".") || kind.include?("-") ? kind : ".#{kind}"
         assert_includes obsidian, kind.delete_prefix(".")
      end
      assert_match(/@media \(width < 52rem\).*?\.note/m, css)
      assert_match(/@container \(inline-size >= 42rem\).*?\.note/m, bridge)

      controls = %w[button textfield search textarea select choice range meter progress disclosure output]
      controls.each do |kind|
         assert_includes specimen, "```#{kind}"
         assert_includes obsidian, "#{kind}:"
      end
      choices = json("shortcuts/choices.json")
      assert_equal "⌘N", choices.fetch("new")
      assert_equal "⌘S", choices.fetch("save")
      assert_includes transform, "shortcuts/choices.json"
      assert_includes obsidian, "../web/shortcuts/choices.json"
      assert_includes obsidian, "aria-keyshortcuts"
      assert_includes obsidian, "button.click()"
   end
end
