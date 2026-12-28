require "option_parser"
require "./check"
require "./scope"
require "./scores"
require "./index"
require "./model"
require "./reader"

module HouseMarkdown
  class CLI
    VERSION = "house-markdown 4 (Crystal #{Crystal::VERSION}; rules #{Rules::VERSION}; #{Rules::DIGEST})"
    getter diagnostics = [] of Diagnostic
    getter corrected = [] of String
    getter skipped = [] of String
    getter scores = [] of JSON::Any
    property frontmatter_only = false
    @scorer : Scores? = nil
    @index : Index? = nil

    def persist(path : String, original : String, candidate : String) : Nil
      destination = File.realpath(path)
      temporary = File.tempname(".#{File.basename(destination)}", ".partial", dir: File.dirname(destination))
      begin
        File.open(temporary, "w", File.info(destination).permissions) do |file|
          file.chmod(File.info(destination).permissions)
          file.print(candidate)
          file.flush
          file.fsync
        end
        raise Invalid.new("Source changed during correction") unless File.realpath(path) == destination && File.read(path) == original
        File.rename(temporary, destination)
        raise Invalid.new("Correction readback failed") unless File.read(path) == candidate
      ensure
        File.delete(temporary) if File.exists?(temporary)
      end
    end

    def file(path : String, scope : Scope, fix : Bool) : Nil
      if scope.ownership == "excluded"
        skipped << path
        return
      end
      if scope.ownership == "unclassified"
        diagnostics << Diagnostic.new(path, "SCOPE", 1, "Declare ownership in .markdown.json or with --scope")
        return
      end
      original = File.read(path)
      unless original.valid_encoding?
        diagnostics << Diagnostic.new(path, "ENCODING", 1, "Source is not valid UTF-8")
        return
      end
      # Foreign/immutable inputs retain their bytes and dialect. Their syntax
      # is not silently promoted to the house language by a filename.
      if scope.ownership.in?("vendor", "immutable")
        return
      end
      if scope.profile == "model"
        candidate, _ = Model.new(original).run
        raise Invalid.new("Model formatter did not converge") unless Model.new(candidate).run[0] == candidate
        if candidate != original
          if fix && scope.writable?
            persist(path, original, candidate)
            corrected << path
          else
            diagnostics << Diagnostic.new(path, "MODEL", 1, "Model input requires deletion-only correction")
          end
        end
        return
      end
      source = Source.new(original, path, scan: !frontmatter_only)
      if frontmatter_only
        return if scope.profile.in?("skill", "platform") || source.skill?
        candidate = Format.migrate(source)
        parsed = Source.new(candidate, path, scan: false)
        raise Invalid.new("Metadata migration changed values or body") unless parsed.metadata == source.metadata && parsed.body == source.body
        raise Invalid.new("Metadata migration did not converge") unless Format.migrate(parsed) == candidate
        if candidate != original
          if fix && scope.writable?
            persist(path, original, candidate)
            corrected << path
          else
            diagnostics << Diagnostic.new(path, "TUF052", 1, "Use TOML front matter between +++ delimiters; run --fix")
          end
        end
        return
      end
      if fix && scope.writable?
        candidate = Format.run(source, scope.profile)
        parsed = Source.new(candidate, path)
        raise Invalid.new("Formatter did not converge") unless Format.run(parsed, scope.profile) == candidate
        findings = Check.run(parsed, scope.profile)
        case
        when candidate != source.text && findings.none? { |row| row.code.in?("CONTRACT", "TUF010", "TUF020", "ENCODING") }
          persist(path, source.text, candidate)
          corrected << path
        when candidate != source.text
          # Another error stops the formatting, but not the spelling of the marks
          tagged = Marks.convert(source)
          if tagged.text != source.text
            persist(path, source.text, tagged.text)
            corrected << path
          end
          findings = Check.run(tagged, scope.profile)
        end
        diagnostics.concat(findings)
      else
        diagnostics.concat(Check.run(source, scope.profile))
      end
      if scorer = @scorer
        measured = Source.new(File.read(path), path)
        version = scorer.version
        cached = @index.try(&.cached(path, Digest::SHA256.hexdigest(measured.text), version))
        if cached
          result, vector = cached
          scorer.vectors[path] = vector
          scorer.languages[path] = result["lang"].as_s? || ""
        else
          result = scorer.measure(measured)
          @index.try(&.store(result, scorer.vectors[path]? || {} of String => Int32, version))
        end
        scores << result
      end
    rescue error : Invalid
      diagnostics << Diagnostic.new(path, "FORMAT", 1, error.message.to_s)
    rescue error : File::Error | IO::Error
      diagnostics << Diagnostic.new(path, "SETUP", 1, error.message.to_s)
    rescue error : TypeCastError | JSON::ParseException | KeyError | ArgumentError
      diagnostics << Diagnostic.new(path, "CONTRACT", 1, error.message.to_s)
    end

    def run(arguments : Array(String)) : Int32
      json = false
      fix = true
      workers = Math.min(8, System.cpu_count)
      paths_from = nil.as(String?)
      config = nil.as(String?)
      owner = nil.as(String?)
      profile = nil.as(String?)
      stdin = false
      format_stdin = false
      migrate = false
      metadata = false
      encode = false
      reader = false
      demote = false
      model_stdin = false
      expand = false
      contract = false
      tally = nil.as(String?)
      graded = false
      informational = false
      parser = OptionParser.new do |options|
        options.on("--migrate-stdin", "Migrate front matter only, preserving body bytes") { migrate = true }
        options.on("--frontmatter-only", "Migrate metadata to TOML, preserving body bytes") { self.frontmatter_only = true }
        options.on("--metadata-stdin", "Return parsed metadata and body as JSON") { metadata = true }
        options.on("--toml-stdin", "Serialize a JSON metadata object as TOML front matter") { encode = true }
        options.banner = "Usage: markdown [--check|--fix] [--scope OWNER] [--profile PROFILE] [PATH...]"
        options.on("--reader-stdin", "Adapt legacy text for display without writing sources") { reader = true }
        options.on("--demote", "Shift every heading in a derived reader fragment") { demote = true }
        options.on("--model-stdin", "Emit derived model text and its source map as JSON") { model_stdin = true }
        options.on("--expand-stdin", "Write notes, asides, pages, new thoughts and epigraphs as HTML") { expand = true }
        options.on("--contract", "Validate renderer input without layout rules") { contract = true; stdin = true }
        options.on("--tally-index PATH", "Persist prose scores and vectors in SQLite") { |value| tally = value; graded = true }
        options.on("--scores", "Measure prose against HOUSE_PROSE_DATA") { graded = true }
        options.on("--jobs N", "Parallel lint workers") { |value| workers = value.to_i }
        options.on("--workers N", "Alias for --jobs") { |value| workers = value.to_i }
        options.on("--paths-from PATH", "Read newline-delimited paths; - is stdin") { |value| paths_from = value }
        options.on("--json", "Print structured results") { json = true }
        options.on("--fix", "Correct owned/adopted sources (default)") { fix = true }
        options.on("--check", "Report all findings without writing") { fix = false }
        options.on("--no-fix", "Alias for --check") { fix = false }
        options.on("--check-format", "Alias for --check") { fix = false }
        options.on("--config PATH", "Ownership manifest") { |value| config = value }
        options.on("--scope OWNER", "owned, adopted, vendor, immutable, fixture") { |value| owner = value }
        options.on("--profile PROFILE", "Language profile from the canonical registry") { |value| profile = value }
        options.on("--literature", "Use literature profile") { profile = "literature" }
        options.on("--pulp", "Use document profile (strict)") { profile = "document" }
        options.on("--stdin", "Check stdin; path supplies diagnostic name") { stdin = true }
        options.on("--format-stdin", "Format stdin to stdout without writing files") { format_stdin = true }
        options.on("--version", "Print executable and ruleset identity") { puts VERSION; informational = true }
        options.on("--rules", "Print the canonical registry") { puts Rules::SOURCE; informational = true }
        options.on("-h", "--help", "Show usage") { puts options; informational = true }
      end
      paths = arguments.dup
      parser.parse(paths)
      return 0 if informational
      raise ArgumentError.new("Worker count must be positive") unless workers > 0
      if list = paths_from
        paths.concat((list == "-" ? STDIN.gets_to_end : File.read(list)).lines.reject(&.empty?))
      end
      raise ArgumentError.new("Unknown ownership #{owner}") if owner && !Policy::OWNERS.includes?(owner)
      raise ArgumentError.new("Unknown profile #{profile}") if profile && !Policy::PROFILES.includes?(profile)
      if migrate
        print Format.migrate(Source.new(STDIN.gets_to_end, scan: false))
        return 0
      end
      if metadata
        source = Source.new(STDIN.gets_to_end, scan: false)
        puts({metadata: source.metadata, body: source.body}.to_json)
        return 0
      end
      if encode
        data = JSON.parse(STDIN.gets_to_end)
        values = {} of String => YAML::Any
        YAML.parse(data.to_json).as_h.each { |key, value| values[key.as_s] = value }
        print "+++\n#{Toml.dump(values)}+++\n"
        return 0
      end
      if expand
        print Marks.expand(Source.new(STDIN.gets_to_end))
        return 0
      end
      if reader
        print Reader.run(STDIN.gets_to_end, demote)
        return 0
      end
      if model_stdin
        text, proof = Model.new(STDIN.gets_to_end).run
        puts({text: text, map: proof}.to_json)
        return 0
      end
      @scorer = Scores.new if graded
      @index = tally.try { |path| Index.new(path) }
      selected_profile = profile.as(String?) || "document"
      if stdin || format_stdin
        source = Source.new(STDIN.gets_to_end, paths.first? || "stdin.md")
        if format_stdin
          print Format.run(source, selected_profile)
          return 0
        end
        diagnostics.concat(Check.run(source, selected_profile, !contract))
        report(1, json == true)
      else
        policy = Policy.new(config: config)
        selected = policy.paths(paths)
        raise ArgumentError.new("No Markdown files selected") if selected.empty?
        jobs = selected.map do |path|
          scope = policy.scope(path)
          {path, Scope.new(owner.as(String?) || scope.ownership, profile.as(String?) || scope.profile)}
        end
        if @scorer || workers == 1 || jobs.size == 1
          jobs.each { |path, scope| file(path, scope, fix) }
        else
          count = Math.min(workers, jobs.size)
          Fiber::ExecutionContext.default.resize(maximum: count)
          queue = Channel(Tuple(String, Scope)).new(count * 2)
          results = Channel(CLI).new(count * 2)
          count.times do
            spawn do
              while job = queue.receive?
                worker = CLI.new
                worker.frontmatter_only = frontmatter_only
                worker.file(job[0], job[1], fix)
                results.send(worker)
              end
            end
          end
          spawn do
            jobs.each { |job| queue.send(job) }
            queue.close
          end
          jobs.size.times do
            worker = results.receive
            diagnostics.concat(worker.diagnostics)
            corrected.concat(worker.corrected)
            skipped.concat(worker.skipped)
          end
          diagnostics.sort_by! { |row| {row.path, row.line, row.code} }
          corrected.sort!
          skipped.sort!
        end
        if scorer = @scorer
          @index.try(&.rows("SELECT path, lang, result, vector FROM tallies WHERE version=#{Index.quote(scorer.version)}") do |row|
            unless scorer.vectors.has_key?(row[0])
              scorer.vectors[row[0]] = JSON.parse(row[3]).as_h.transform_values(&.as_i)
              scorer.languages[row[0]] = row[1]
            end
          end)
        end
        report(selected.size, json == true)
      end
      diagnostics.any?(&.code.in?("SETUP", "SCOPE")) ? 2 : diagnostics.empty? ? 0 : 1
    rescue error : ArgumentError | OptionParser::Exception | Invalid | JSON::ParseException | File::Error | TypeCastError | KeyError
      diagnostics << Diagnostic.new("", "SETUP", 1, error.message.to_s)
      report(0, json == true || arguments.includes?("--json"))
      2
    end

    def report(files : Int32, json : Bool) : Nil
      if json
        JSON.build(STDOUT) do |writer|
          writer.object do
            writer.field("files", files)
            writer.field("corrected", corrected)
            writer.field("diagnostics", diagnostics)
            writer.field("skipped", skipped)
            if scorer = @scorer
              duplicates = scorer.duplicates
              scores.each { |row| row.as_h["nearest"] = scorer.nearest[row["path"].as_s]? || JSON::Any.new(nil) }
              writer.field("scores", scores)
              writer.field("duplicates", duplicates)
            end
          end
        end
        puts
      else
        corrected.each { |path| puts "Corrected #{path}" }
        scores.each { |row| puts row.to_json }
        diagnostics.each { |row| STDERR.puts "#{row.path}:#{row.line}:#{row.column} #{row.code} #{row.message}" }
      end
    end
  end
end
