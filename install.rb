#!/usr/bin/env ruby
# frozen_string_literal: true

# Register tuf-tuf-tufte-3000 with another project:
#
#    ruby install.rb /path/to/project [vendor-dir]
#
# One checkout serves every project on a machine. A consuming project LINKS to it
# rather than carrying a second checkout, so an edit to the system is live everywhere
# the moment it is saved, and there is no version to drift. The link is
# gitignored: the project records which system it uses in AGENTS.md, not a copy
# of the system itself.
#
# — links <project>/<vendor-dir> → this directory (default public/tuf-tuf-tufte-3000),
# — links SKILL.md as <project>/.claude/skills/tuf-tuf-tufte-3000/SKILL.md,
# — stamps a marked tuf-tuf-tufte-3000 section into <project>/AGENTS.md.
#
# Re-running is idempotent. Pointing it at the canonical repo itself only does
# the skill + AGENTS.md registration.

require "fileutils"
require "json"
require "pathname"

SRC = __dir__

target = ARGV[0] or abort("usage: install /path/to/project [vendor-dir]")
target = File.expand_path(target)
abort "install: #{target} is not a directory" unless File.directory?(target)
# an absolute vendor argument means the system stays where it is and the project
# only points at it; a relative one is resolved inside the project
vendor = File.expand_path(ARGV[1] || "public/tuf-tuf-tufte-3000", target)

version = JSON.parse(File.read(File.join(SRC, "package.json"), encoding: "UTF-8"))["version"]
commit = `git -C #{SRC} rev-parse --short HEAD 2>/dev/null`.strip
commit = "unknown" if commit.empty?
ENV["SOURCE_DATE"] || Time.now.strftime("%Y-%m-%d")

# realpath, not path: a project that reaches the system through a symlink must
# not be re-linked onto itself
if File.exist?(vendor) && File.realpath(vendor) == File.realpath(SRC)
   puts "install: #{vendor} already points at this system"
else
   FileUtils.rm_rf(vendor) if File.exist?(vendor) || File.symlink?(vendor)
   FileUtils.mkdir_p(File.dirname(vendor))
   File.symlink(Pathname.new(SRC).relative_path_from(Pathname.new(File.dirname(vendor))), vendor)
   puts "install: linked #{vendor} → #{SRC}"
end

# the link is a local fact, not a project asset — keep it out of the index
ignore = File.join(target, ".gitignore")
rel_ignore = vendor.start_with?("#{target}/") ? vendor.sub("#{target}/", "") : nil
if rel_ignore && File.exist?(ignore) && !File.read(ignore, encoding: "UTF-8").lines.map(&:strip).include?(rel_ignore)
   File.write(ignore, "#{File.read(ignore, encoding: "UTF-8").chomp}\n#{rel_ignore}\n")
   puts "install: .gitignore += #{rel_ignore}"
end

# Claude skill — only when the source ships one; the practical manual is
# README.md either way.
skill_src = File.join(SRC, "SKILL.md")
if File.exist?(skill_src)
   skill_dir = File.join(target, ".claude", "skills", "tuf-tuf-tufte-3000")
   FileUtils.mkdir_p(skill_dir)
   skill_target = File.join(skill_dir, "SKILL.md")
   unless File.symlink?(skill_target) && File.realpath(skill_target) == File.realpath(skill_src)
      File.unlink(skill_target) if File.file?(skill_target) || File.symlink?(skill_target)
      File.symlink(Pathname.new(skill_src).relative_path_from(Pathname.new(skill_dir)), skill_target)
   end
   puts "install: skill → #{File.join(skill_dir, "SKILL.md")}"
else
   puts "install: no SKILL.md in source — skill registration skipped (manual: README.md)"
end

# Codex-style agents read AGENTS.md — stamp a marked, replaceable section
agents = File.join(target, "AGENTS.md")
# relative to the project when it sits inside it, absolute when it does not —
# stripping the target prefix off a path that never had it left "home/k/…"
rel = Pathname.new(vendor).relative_path_from(Pathname.new(target)).to_s
section = <<~MD
   ## Design system: tuf-tuf-tufte-3000 v#{version}

   All UI, docs pages, charts, forms, and Markdown content follow the tuf-tuf-tufte-3000 design system, linked at `#{rel}/` — one clone for every project, so an edit to it is live here immediately. Before writing any HTML/CSS/SVG or content Markdown, read `#{rel}/SPECIMEN.md` and `#{rel}/CONTRACT.md`, then verify generated Markdown with `#{rel}/markdown --fix path.md`. Ruby consumers add `gem "tuf-tuf-tufte-3000", path: "#{Pathname.new(SRC).relative_path_from(Pathname.new(target))}"`, require `tuf_tuf_tufte_3000`, render HTML only through `TufTufTufte3000::Markdown`, and render terminals only through `TufTufTufte3000::Terminal`. The `transform` executable is the build command over the same HTML implementation. Reasoning and decision log: `#{rel}/DESIGN.md`.
MD
if File.exist?(agents)
   text = File.read(agents, encoding: "UTF-8")
   text =
      if text =~ /^## Design system: tuf-tuf-tufte-3000 v.*?(?=^## |\z)/m
         text.sub(/^## Design system: tuf-tuf-tufte-3000 v.*?(?=^## |\z)/m, section)
      elsif text =~ /<!-- tuf-tuf-tufte-3000:begin.*?tuf-tuf-tufte-3000:end -->\n?/m
         text.sub(/<!-- tuf-tuf-tufte-3000:begin.*?tuf-tuf-tufte-3000:end -->\n?/m, section)
      else
         "#{text.chomp}\n\n#{section}"
      end
   File.write(agents, text)
else
   File.write(agents, "# Agent instructions\n\n#{section}")
end
puts "install: AGENTS.md section → #{agents}"
puts "install: done (v#{version} @ #{commit})"
