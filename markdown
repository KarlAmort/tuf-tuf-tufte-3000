#!/usr/bin/env ruby
# frozen_string_literal: true

# Compatibility entry point; all checking and correction runs in the single
# installed native executable, never in this gem or checkout.
path = File.join(ENV.fetch("XDG_DATA_HOME", File.join(Dir.home, ".local", "share")), "house-markdown", "markdown")
abort "markdown: missing #{path}; run tuf-tuf-tufte-3000/script/markdown-install" unless File.executable?(path)
exec path, *ARGV
