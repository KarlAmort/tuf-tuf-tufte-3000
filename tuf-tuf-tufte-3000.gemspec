# frozen_string_literal: true

require_relative "lib/tuf_tuf_tufte_3000/version"

Gem::Specification.new do |spec|
   spec.name = "tuf-tuf-tufte-3000"
   spec.version = TufTufTufte3000::VERSION
   spec.authors = ["Karl Amort"]
   spec.email = ["karl@amort.berlin"]
   spec.summary = "Source-first document and data presentation"
   spec.homepage = "https://github.com/KarlAmort/tuf-tuf-tufte-3000"
   spec.license = "MIT"
   spec.required_ruby_version = ">= 3.3"

   spec.files = Dir[
      "lib/**/*.rb",
      "transform",
      "shortcuts/choices.json",
      "discofont-3000/{README.md,demo.*,discofont-3000.css,font-profile}",
      "markdown",
      "*.css",
      "*.js",
      "CONTRACT.md",
      "DESIGN.md",
      "LICENSE",
      "THIRD-PARTY.md",
      "licenses/*",
      "README.md",
      "SPECIMEN.md",
      "styles/**/*",
      "editions/**/*",
      "fonts/**/*"
   ]
   spec.require_paths = ["lib"]
   spec.bindir = "."
   spec.executables = ["transform", "markdown"]

   spec.add_runtime_dependency "kramdown", "~> 2.5"
   spec.add_runtime_dependency "kramdown-parser-gfm", "~> 1.1"
   spec.add_runtime_dependency "nokogiri", "~> 1.19"
   spec.add_runtime_dependency "unicode-display_width", "~> 3.2"

   spec.metadata = {
      "source_code_uri" => spec.homepage
   }
end
