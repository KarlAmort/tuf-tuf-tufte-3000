# frozen_string_literal: true

require "bundler"
require "fileutils"
require "json"

SPECIMEN_SOURCE = "SPECIMEN.md"
SPECIMEN_PAGE = "SPECIMEN.html"
SPECIMEN_PREREQUISITES = [SPECIMEN_SOURCE, "transform", "tuf-tuf-tufte-3000.css", "tuf-tuf-tufte-3000.js", "styles.js", "styles/manifest.json", "render.js", "package-lock.json"].freeze
OBSIDIAN_PLUGIN = "obsidian/plugin/main.js"
OBSIDIAN_PLUGIN_STYLE = "obsidian/plugin/styles.css"
SHORTCUT_CHOICES = "shortcuts/choices.json"

file SPECIMEN_PAGE => SPECIMEN_PREREQUISITES + [SHORTCUT_CHOICES] do
   page = IO.popen([RbConfig.ruby, "transform", SPECIMEN_SOURCE], &:read)
   abort "transform: #{SPECIMEN_SOURCE} failed" unless $?.success?
   File.write(SPECIMEN_PAGE, page)
end

file OBSIDIAN_PLUGIN_STYLE => ["obsidian/styles.css", "obsidian/xterm.css"] do
   xterm = File.read("obsidian/xterm.css", encoding: "UTF-8")
   house = File.read("obsidian/styles.css", encoding: "UTF-8")
   File.write(OBSIDIAN_PLUGIN_STYLE, "@layer components {\n#{xterm}\n}\n\n#{house}")
end

file OBSIDIAN_PLUGIN => ["obsidian/plugin.js", "obsidian/checker.js", "obsidian/checker.data.js", "obsidian/control.js", "obsidian/indent.js", "obsidian/mark.js", "obsidian/marks.js", "obsidian/live.js", "obsidian/markdown.js", "obsidian/post.js", "obsidian/slash.js", "obsidian/snippets.js", "obsidian/template.md", "obsidian/socket.js", "obsidian/terminal.js", "obsidian/toner.js", "render.js", SHORTCUT_CHOICES, OBSIDIAN_PLUGIN_STYLE] do
   command = ["node_modules/.bin/esbuild", "obsidian/plugin.js", "--bundle", "--format=cjs", "--platform=browser", "--target=es2022", "--external:obsidian", "--external:@codemirror/*", "--loader:.md=text", "--minify", "--banner:js=/* eslint-disable no-cond-assign */\n/* global module, require */", "--outfile=#{OBSIDIAN_PLUGIN}"]
   abort "build: Obsidian plugin" unless system(*command)
end

desc "Build the specimen page and the Obsidian plugin"
task build: [SPECIMEN_PAGE, OBSIDIAN_PLUGIN]

# sample.md keeps the legacy spellings on purpose; README.md is written for GitHub
NOTES = FileList["*.md", "obsidian/*.md", "discofont-3000/*.md"].exclude("sample.md", "README.md")

desc "Zip the Obsidian theme and plugin for a release, without the licensed font"
task(release: OBSIDIAN_PLUGIN) { ruby "obsidian/release", "pkg", verbose: false }

desc "Check the Markdown of this repository"
task(:check) { sh "./markdown", "--check", *NOTES, verbose: false }

desc "Correct the Markdown of this repository"
task(:fix) { sh "./markdown", "--fix", *NOTES, verbose: false }

desc "Run the Ruby and JavaScript tests"
multitask test: FileList["test/*_test.{rb,mjs}"].map { |path|
   name = "test:#{File.basename(path, ".*")}"
   task(name) { sh(path.end_with?(".rb") ? RbConfig.ruby : "node", path, verbose: false) }
   name
}

task default: :build
