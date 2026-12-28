# frozen_string_literal: true

require "json"
require "minitest/autorun"
require "open3"
require "pathname"
require "tmpdir"

class ObsidianTest < Minitest::Test
   ROOT = Pathname.new(__dir__).join("..").realpath
   INSTALL = ROOT.join("../obsidian/install").to_s
   MARK = "🦫"
   DISCO = "🪩"

   def write(path, value)
      path.dirname.mkpath
      path.write("#{JSON.pretty_generate(value)}\n")
   end

   def install(vault, font, secret, endpoint = "wss://terminal.example/session")
      environment = { "TERMINAL_TOKEN_FILE" => secret.to_s, "TERMINAL_ENDPOINT" => endpoint, "TUF_FONT" => font.to_s }
      output, error, status = Open3.capture3(environment, RbConfig.ruby, INSTALL, vault.to_s)
      assert_predicate status, :success?, "#{output}\n#{error}"
      output
   end

   def test_installs_complete_marked_mobile_vault_idempotently
      Dir.mktmpdir("tuf-obsidian-") do |directory|
         vault = Pathname.new(directory)
         font = vault.join("variable.woff2")
         font.write("font")
         secret = vault.join("TERMINAL_TOKEN")
         secret.write("#{'t' * 64}\n")
         write(vault.join(".obsidian/appearance.json"), { "baseFontSize" => 18 })
         write(vault.join(".obsidian/core-plugins.json"), { "canvas" => true })
         write(vault.join(".obsidian/community-plugins.json"), ["another-plugin"])

         install(vault, font, secret)
         paths = {
            theme: vault.join(".obsidian/themes/tuf-tuf-tufte-3000/theme.css"),
            main: vault.join(".obsidian/plugins/tuf-tuf-tufte-3000/main.js"),
            manifest: vault.join(".obsidian/plugins/tuf-tuf-tufte-3000/manifest.json"),
            styles: vault.join(".obsidian/plugins/tuf-tuf-tufte-3000/styles.css"),
            template: vault.join("templates/tuf-tuf-tufte-3000.md")
         }
         snapshot = paths.transform_values { |path| path.read(encoding: "UTF-8") }

         assert snapshot.values.all? { |value| !value.empty? }
         assert_operator paths[:main].size, :<, 1280 * 1024
         assert_includes snapshot[:theme], "--accent: var(--blue)"
         assert_includes snapshot[:theme], 'font-family: "discofont-3000"'
         assert_includes snapshot[:theme], "--font-text-theme: var(--font-mono)"
         assert_includes snapshot[:theme], "--font-interface-theme: var(--font-mono)"
         assert_includes snapshot[:theme], "--font-monospace-theme: var(--font-mono)"
         assert_includes snapshot[:theme], 'url("data:font/woff2;base64,Zm9udA==")'
         refute_match(/url\("(?!data:)/, snapshot[:theme].gsub(%r{/\*.*?\*/}m, ""), "Obsidian resolves no relative url()")
         assert_includes snapshot[:styles], "--tuf-mark"
         assert_includes snapshot[:styles], ".tuf-terminal-screen"
         assert_includes snapshot[:styles], ".xterm-helper-textarea"
         assert_includes snapshot[:main], "tuf-tuf-tufte-3000-control"
         assert_includes snapshot[:main], "tuf-tuf-tufte-3000-terminal-vibes"
         assert_includes snapshot[:main], "terminal: failed 1."
         assert_includes snapshot[:main], "registerObsidianProtocolHandler"
         assert_includes snapshot[:main], "promptmap"
         assert_includes snapshot[:main], "pipeline"
         assert_includes snapshot[:main], "https://qlever.dev/api/wikidata"
         assert_includes snapshot[:main], "shortcuts/choices.json"
         assert_includes snapshot[:main], "aria-keyshortcuts"
         assert_includes snapshot[:main], "show keyboard shortcuts"
         assert_includes snapshot[:main], %("-":"sidenote","#":"note")
         assert_includes snapshot[:main], "[p. "
         assert_includes snapshot[:template], MARK
         assert_includes snapshot[:template], DISCO
         %w[chart:line chart:dotdash chart:slope chart:sparkline chart:bar chart:sankey chart:pie mermaid automaton datatree pipeline promptmap ruby sparql map embed].each do |kind|
            assert_includes snapshot[:template], "```#{kind}"
         end
         %w[button textfield search textarea select choice range meter progress disclosure output].each do |kind|
            assert_includes snapshot[:template], "```#{kind}"
         end
         css = [snapshot[:theme], snapshot[:styles]].join.gsub(%r{/\*.*?\*/}m, "")
         refute_includes css, "!important"
         manifest = JSON.parse(snapshot[:manifest])
         assert_equal false, manifest.fetch("isDesktopOnly")
         assert_includes manifest.fetch("description"), "Terminal Vibes"

         appearance = JSON.parse(vault.join(".obsidian/appearance.json").read)
         assert_equal 18, appearance.fetch("baseFontSize")
         assert_equal "tuf-tuf-tufte-3000", appearance.fetch("cssTheme")
         assert_equal({ "canvas" => true, "slash-command" => true, "templates" => true }, JSON.parse(vault.join(".obsidian/core-plugins.json").read))
         assert_equal ["another-plugin", "tuf-tuf-tufte-3000"], JSON.parse(vault.join(".obsidian/community-plugins.json").read)
         assert_empty Dir[vault.join(".obsidian/**/*.woff2")]

         data = paths[:main].dirname.join("data.json")
         assert_equal({ "terminalToken" => "t" * 64, "terminalEndpoint" => "wss://terminal.example/session" }, JSON.parse(data.read))
         data.write("#{JSON.pretty_generate({ "color" => "gold", "terminalToken" => "a" * 64, "terminalEndpoint" => "wss://mine.example/" })}\n")
         install(vault, font, secret, "")
         assert_equal snapshot, paths.transform_values { |path| path.read(encoding: "UTF-8") }
         assert_equal({ "color" => "gold", "terminalToken" => "t" * 64, "terminalEndpoint" => "wss://mine.example/" }, JSON.parse(data.read))
         assert_equal 1, JSON.parse(vault.join(".obsidian/community-plugins.json").read).count("tuf-tuf-tufte-3000")

         saved = data.read
         _output, error, status = Open3.capture3({ "TERMINAL_TOKEN_FILE" => secret.to_s, "TERMINAL_ENDPOINT" => "ws://terminal.example/" }, RbConfig.ruby, INSTALL, vault.to_s)
         refute_predicate status, :success?
         assert_includes error, "wss://"
         assert_equal saved, data.read
      end
   end

   def test_release_holds_its_files_with_their_licences_and_no_licensed_font
      Dir.mktmpdir("tuf-release-") do |directory|
         font = Pathname.new(directory).join("licensed.woff2")
         font.write("licensed font " * 9)
         secret = Pathname.new(directory).join("token")
         secret.write("s" * 64)
         environment = { "TUF_FONT" => font.to_s, "TERMINAL_TOKEN_FILE" => secret.to_s, "TERMINAL_ENDPOINT" => "wss://private.example/" }
         output, error, status = Open3.capture3(environment, RbConfig.ruby, ROOT.join("../obsidian/release").to_s, directory)
         assert_predicate status, :success?, "#{output}\n#{error}"
         zip = Dir[File.join(directory, "*.zip")].fetch(0)
         names, = Open3.capture2("unzip", "-Z1", zip)
         assert_equal %w[LICENSES.txt main.js manifest.json styles.css].map { "plugins/tuf-tuf-tufte-3000/#{_1}" } + %w[manifest.json theme.css].map { "themes/tuf-tuf-tufte-3000/#{_1}" }, names.lines(chomp: true).sort
         bytes, = Open3.capture2("unzip", "-p", zip, binmode: true)
         fonts = [font.to_s, *Dir[ROOT.join("discofont-3000/**/*.{woff2,ttf,otf}")]]
         fonts.each do |path|
            source = File.binread(path)
            refute bytes.include?([source].pack("m0")), path
            refute bytes.include?(source), path
         end
         refute_includes bytes, "s" * 64
         refute_includes bytes, "private.example"
         refute_includes bytes, directory
         assert_includes bytes, 'font-family: "discofont-3000"'.b
         refute_match(/url\("?(?!"?data:)/n, bytes[/\/\* tuf-tuf-tufte-3000 v.*/mn].gsub(%r{/\*.*?\*/}mn, ""), "Obsidian resolves no relative url()")
      end
   end

   def test_manifests_follow_the_rules_of_obsidian
      plugin, theme = %w[../obsidian/plugin/manifest.json ../obsidian/manifest.json].map { JSON.parse(ROOT.join(_1).read) }
      [plugin, theme].each do |manifest|
         %w[name author version minAppVersion].each { |key| refute_empty manifest.fetch(key) }
         assert_match(/\A\d+\.\d+\.\d+\z/, manifest.fetch("version"))
      end
      assert_equal "tuf-tuf-tufte-3000", plugin.fetch("id")
      assert_match(/\A.{1,249}\.\z/, plugin.fetch("description"))
      refute theme.key?("id")
   end
end
