require "./marks"
require "./table"
require "./identity"

module HouseMarkdown
  module Format
    # H1 and H2 are underlined, as long as the headline; text that would read as a list, quote or table keeps `#`.
    UNDERLINE = /\A(?:={3,}|-{3,})[ \t]*\n?\z/
    NOT_SETEXT = /\A(?:[-+*>|#`~<]|\d+[.)] )/

    def self.underline(level : Int32, title : String) : String
      (level == 1 ? "=" : "-") * Math.max(3, title.size)
    end

    # German quotation marks point inwards: »so« and ›so‹. Code, tags and link targets are left alone.
    def self.german_quotes(line : String) : String
      Source.outside(line) do |part|
        part.split(/(<[^>]*>|\]\([^)]*\))/).map do |piece|
          next piece if piece.starts_with?('<') || piece.starts_with?("](")
          swiss = piece.index('«').try { |open| (close = piece.index('»')).nil? || open < close }
          piece = piece.gsub(/«([^«»]*)»/, "»\\1«") if swiss
          piece.gsub(/„([^„“”"]*)[“”"]/, "»\\1«")
            .gsub(/“([^“”]*)”/, "»\\1«")
            .gsub(/(?<![\p{L}\p{N}])"(?=\S)([^"]*?)(?<=\S)"(?![\p{L}\p{N}])/, "»\\1«")
            .gsub(/‚([^‚‘]*)‘/, "›\\1‹")
        end.join
      end
    end

    def self.german?(meta) : Bool
      !!(meta["lang"]? || meta["language"]?).try(&.as_s?).try(&.starts_with?("de"))
    end

    def self.stamp(source : Source) : String
      meta = source.metadata.dup
      if version = meta["markdown"]?
        return migrate(source) unless version.raw.to_s.to_f64? == Rules::VERSION.to_f64
      end
      ordered = {"markdown" => YAML::Any.new(Rules::VERSION.to_f64)}
      meta.each { |key, value| ordered[key] = value unless key == "markdown" }
      "+++\n#{Toml.dump(ordered)}+++\n" + (source.prefix == 0 ? "\n" : "") + source.body
    end

    # Metadata migration is independent of body formatting and identity repair.
    def self.migrate(source : Source) : String
      return source.text if source.prefix == 0
      "+++\n#{Toml.dump(source.metadata)}+++\n#{source.body}"
    end

    # Joining lines can bring quotes and markers together that only the next pass sees: passes until nothing changes
    def self.run(source : Source, profile : String = "document") : String
      text = pass(source, profile)
      3.times do
        again = pass(Source.new(text, source.path), profile)
        break if again == text
        text = again
      end
      text
    end

    # An exported book carries its source's own envelope below ours. It is data: nothing in it is prose.
    def self.envelope(source : Source) : Source
      first = (source.prefix...source.lines.size).find { |index| !source.lines[index].strip.empty? }
      return source unless source.prefix > 0 && first && source.lines[first].strip == "---" && source.lines[first + 1]?.try(&.matches?(/\A\w+:/))
      last = (first + 1...source.lines.size).find { |index| source.lines[index].strip == "---" }
      (first..last).each { |index| source.held[index] = true } if last && (first + 1...last).all? { |index| source.lines[index].matches?(/\A(?:[\w-]+:|\s|#)/) }
      source
    end

    private def self.pass(source : Source, profile : String) : String
      source = Marks.convert(source)
      # Source-pointer packages retain their coordinate space; adopted books
      # use the literature profile rather than a captured pipeline envelope.
      return migrate(source) if source.pipeline?
      external = profile.in?("platform", "skill") || source.skill?
      text = external ? source.text : profile.in?("literature", "identified") ? migrate(source) : stamp(source)
      if profile.in?("literature", "identified") && source.prefix > 0
        meta = source.metadata.dup
        changed = false
        if person = meta["author"]?.try(&.as_s?)
          normalized = Identity.author(person)
          if normalized != person
            meta["author"] = YAML::Any.new(normalized)
            changed = true
          end
        end
        if authors = meta["author"]?.try(&.as_a?)
          if authors.all? { |value| !!value.as_s? }
            names = authors.map { |value| Identity.author(value.as_s) }.uniq! { |name| Identity.key(name) }
            normalized = YAML::Any.new(names.map { |name| YAML::Any.new(name) })
            if normalized != meta["author"]
              meta["author"] = normalized
              changed = true
            end
          end
        end
        if identity = (Identity.page(source.body, meta["title"]?.try(&.as_s?) || "") || Identity.page(source.body, File.basename(source.path, File.extname(source.path))) || Identity.swap(File.basename(source.path, File.extname(source.path)), meta["title"]?.try(&.as_s?), meta["author"]?.try(&.as_s?)))
          if meta["title"]?.try(&.as_s?) != identity[0] || meta["author"]?.try(&.as_s?) != identity[1]
            meta["title"] = YAML::Any.new(identity[0])
            meta["author"] = YAML::Any.new(identity[1])
            changed = true
          end
        end
        text = "+++\n" + Toml.dump(meta) + "+++\n" + source.body if changed
      end
      document = envelope(Source.new(text, source.path))
      lines, held = document.lines, document.held
      epigraphs = Marks.epigraphs(document)
      output = [] of String
      index = 0
      # A body that opens with its own title, underlined, keeps it as the H1
      head = document.body.lstrip.lines
      titled = head.size > 1 && head[0].strip == document.metadata["title"]?.try(&.as_s?) && head[1].starts_with?('=')
      demote = !titled && profile.in?("literature", "identified") && lines.each_with_index.any? { |line, i| !held[i] && (line.starts_with?("# ") || (i > 0 && !lines[i - 1].strip.empty? && line.matches?(/\A={3,}[ \t]*\n?\z/))) }
      indent = Rules::INDENT
      while index < lines.size
        line = lines[index]
        case
        when held[index]
          opening = document.fences.find { |entry| entry[2] == index + 1 }
          output << (opening && opening[0].in?("", "literal:") ? line.rstrip + "text\n" : line)
        when line.strip.empty?
          output << "\n" unless output.empty? || output.last.strip.empty?
        when epigraph = epigraphs.find(&.begin.==(index))
          epigraph.each { |place| output << (lines[place].strip.empty? ? "\n" : "   #{Source.prose(lines[place].strip)}\n") }
          index = epigraph.end
        when line.lstrip.starts_with?('|')
          ending = index + 1
          while ending < lines.size && !held[ending] && lines[ending].lstrip.starts_with?('|')
            ending += 1
          end
          output << Table.format(lines[index...ending])
          index = ending - 1
        when index + 1 < lines.size && !held[index + 1] && !line.strip.empty? && lines[index + 1].matches?(UNDERLINE)
          level = (lines[index + 1].starts_with?('=') ? 1 : 2) + (demote ? 1 : 0)
          heading(output, level, line.strip, external)
          index += 1
        when !external && (atx = line.match(/\A(\#{1,6}) +(.*?)[ \t]*\n?\z/)) && atx[1].size + (demote ? 1 : 0) <= 2 && !atx[2].matches?(NOT_SETEXT) && !atx[2].empty?
          heading(output, atx[1].size + (demote ? 1 : 0), Source.prose(atx[2]), external)
        else
          changed = Source.prose(line)
          changed = "#" + changed if demote && changed.matches?(/\A\#{1,5} /)
          changed = changed.gsub(/\A[ \t]+/, &.gsub("\t", " " * indent)).sub(/\A( *)[+*] /, "\\1- ")
          if (match = changed.match(/\A( +)(?:- |\d+[.)] )/)) && match[1].size % indent != 0
            changed = " " * (Math.max(1, (match[1].size / indent).round.to_i) * indent) + changed.lstrip
          end
          changed = changed.sub(/[ \t]+\n\z/, "\n") unless changed.ends_with?("  \n")
          if !output.empty? && index > 0 && !held[index - 1] && Source.prose?(output.last) && Source.prose?(changed) && !(output.last.ends_with?("  \n") || output.last.ends_with?("\\\n"))
            output[-1] = output.last.rstrip + " " + changed.lstrip
          else
            output << changed
          end
        end
        index += 1
      end
      result = output.join.rstrip('\n') + "\n"
      german?(document.metadata) && !external ? quoted(result, source.path) : result
    end

    private def self.heading(output : Array(String), level : Int32, title : String, external : Bool) : Nil
      output << "\n" unless output.empty? || output.last.strip.empty?
      if external || level > 2 || title.matches?(NOT_SETEXT)
        output << "#{"#" * level} #{title}\n"
      else
        output << "#{title}\n" << "#{underline(level, title)}\n"
      end
    end

    private def self.quoted(text : String, path : String) : String
      whole = envelope(Source.new(text, path))
      body = whole.body
      held = whole.held[whole.prefix..]
      text[0, text.size - body.size] + body.lines(chomp: false).map_with_index { |line, i| held[i] ? line : german_quotes(line) }.join
    end
  end
end
