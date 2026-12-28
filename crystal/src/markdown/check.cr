require "./marks"
require "./format"
require "./graphs"
require "./presentation"

module HouseMarkdown
  class Check
    def self.run(source : Source, profile : String = "document", layout : Bool = true) : Array(Diagnostic)
      findings = [] of Diagnostic
      add = ->(code : String, line : Int32, message : String) { findings << Diagnostic.new(source.path, code, line, message) }
      contract = Contract.new
      begin
        contract.metadata(source, profile)
      rescue error : Invalid | JSON::ParseException | TypeCastError | KeyError
        add.call(profile.in?("literature", "identified") ? "TUF051" : "CONTRACT", 1, error.message.to_s)
      end
      add.call("TUF020", source.lines.size, "Code fence is unclosed") if source.opened
      if layout && !profile.in?("literature", "identified", "platform", "skill") && !source.skill? && !source.pipeline?
        add.call("TUF050", 1, "Front matter declares markdown = #{Rules::VERSION} first") unless source.lines[1]? == "markdown = #{Rules::VERSION}\n"
      end
      if layout && source.text.starts_with?("---\n") && !source.skill? && !profile.in?("skill", "platform")
        add.call("TUF052", 1, "Use TOML front matter between +++ delimiters; run --fix")
      end
      page = 0
      epigraphs = Marks.epigraphs(source)
      source.lines.each_with_index do |line, index|
        next if source.held[index]
        number = index + 1
        if profile.in?("literature", "identified") && Source.prose?(line)
          if line.scan(/\S+/).size > 2000
            add.call("TUF053", number, "Possible flattened conversion: paragraph exceeds 2000 words; verify paragraph boundaries against the source")
          end
          headers = Hash(String, Set(String)).new { |hash, key| hash[key] = Set(String).new }
          line.scan(/\b(\d{1,4})[ \t]+([A-Z][a-zA-Z’'-]+[ \t]+(?:&[ \t]+)?[A-Z][a-zA-Z’'-]+)/) do |match|
            headers[match[2]] << match[1]
          end
          if headers.any? { |_, pages| pages.size >= 8 }
            add.call("TUF054", number, "Possible inline running titles and page numbers; verify page furniture against the source")
          end
          if line.includes?("Repeatbookreader")
            add.call("TUF055", number, "Reading application interface text remains in the conversion")
          end
        end
        if layout
          add.call("TUF001", number, "Tab indentation is forbidden") if line.matches?(/\A[ \t]*\t/)
          add.call("TUF002", number, "Use the canonical - bullet") if line.matches?(/\A *[+*] /)
          if line.starts_with?("# ") && source.metadata.has_key?("title") && !source.pipeline? && !source.skill? && !profile.in?("skill", "platform")
            add.call("TUF009", number, "Front-matter title owns the document H1")
          end
          indent = Rules::INDENT
          if (match = line.match(/\A( +)(?:[-+*] |\d+[.)] )/)) && match[1].size % indent != 0
            add.call("TUF049", number, "Nested lists use #{indent}-space indentation")
          end
          atx_only = source.pipeline? || source.skill? || profile.in?("skill", "platform")
          if index > 0 && !source.lines[index - 1].strip.empty? && line.matches?(Format::UNDERLINE)
            title = source.lines[index - 1].strip
            if atx_only
              add.call("TUF011", number, "Use ATX headings")
            elsif line.strip.size != Math.max(3, title.size)
              add.call("TUF011", number, "Underline a headline at its own length")
            end
          end
          if !atx_only && (atx = line.match(/\A\#{1,2} +(.*?)[ \t]*\n?\z/)) && !atx[1].empty? && !atx[1].matches?(Format::NOT_SETEXT)
            add.call("TUF061", number, "Underline H1 and H2")
          end
          if !atx_only && Format.german?(source.metadata) && index >= source.prefix && Format.german_quotes(line) != line
            add.call("TUF062", number, "German quotation marks are »so« and ›so‹")
          end
          unless source.pipeline?
            visible = Source.outside(line) { |text| text }
            if line.matches?(/^ *\#{1,6} /)
              words = line.scan(/\p{L}+/).map(&.[0])
              add.call("TUF040", number, "Heading casing belongs in prose") if words.size >= 3 && words.all? { |word| word == word.upcase && word != word.downcase }
            end
            add.call("TUF003", number, "Use asterisks for emphasis") if Source.outside(line) { |text| text.gsub(/(?<![\w\\])_{1,2}(.+?)_{1,2}(?!\w)/, "") } != visible
            add.call("TUF037", number, "Write real Unicode characters") if Source.outside(line) { |text| text.gsub(Source::ENTITY) { |e| HTML.unescape(e) } } != visible
            add.call("TUF038", number, "Remove needless Markdown escapes") if Source.outside(line) { |text| text.gsub(/\\([.,!?;:'"()§%€@°∞±–—…])/, "\\1") } != visible
            if index + 1 < source.lines.size && !source.held[index + 1] && epigraphs.none?(&.includes?(index)) && Source.prose?(line) && Source.prose?(source.lines[index + 1]) && !(line.ends_with?("  \n") || line.ends_with?("\\\n"))
              add.call("TUF041", number, "A paragraph occupies one source line")
            end
          end
        end
        # Inspect prose with inline code excluded; HTML is retained so comments
        # are checked while comment-looking literal spans remain untouched.
        prose = line.gsub(/(`+).*?\1/, "")
        add.call("TUF010", number, "Markdown comment at line #{number} — make the datum visible or store machine state outside Markdown") if prose.includes?("<!--")
        add.call("TUF006", number, "Markdown images require nonempty alternative text") if prose.matches?(/!\[\s*\]\s*[\[(]/)
        if heading = prose.match(/^\#{1,6} (.+)$/)
          contract.section(heading[1])
        elsif index > 0 && line.matches?(Format::UNDERLINE) && !source.held[index - 1] && !source.lines[index - 1].strip.empty?
          contract.section(source.lines[index - 1].strip)
        end
        begin
          page = contract.inline(prose, page)
        rescue error : Invalid
          add.call("CONTRACT", number, error.message.to_s)
        end
      end
      source.fences.each do |info, body, line|
        add.call("TUF020", line, "Code fences require a language") if layout && info.empty?
        begin
          contract.fence(info, body)
        rescue error : Invalid | JSON::ParseException | TypeCastError | KeyError | IndexError | ArgumentError
          add.call("CONTRACT", line, error.message || "Malformed extension")
        end
      end
      if layout && !source.pipeline?
        begin
          candidate = Format.run(source, profile)
          add.call("FORMAT", 1, "Source requires canonical formatting") if candidate != source.text && findings.none?(&.code.starts_with?("TUF0"))
        rescue error : Invalid
          add.call("TUF052", 1, error.message.to_s)
        end
      end
      findings.uniq
    end
  end

  class Contract
    def section(text : String) : Nil
      @sections << text.downcase.gsub(/[^\p{L}\p{N}_ -]/, "").gsub(/\s+/, "-")
    end

    def inline(prose : String, page : Int32) : Int32
      demand(!prose.matches?(Marks::LEFT), "Write (->an aside), (#>a note), [p. 12 = ii] and CAPITALS for a new thought; --fix rewrites the old tags")
      Marks.scan(prose).each do |mark|
        case mark.kind
        when "page"
          demand(mark.page > page, "Pages must be strictly increasing")
          page = mark.page
        when "note", "side"
          content = prose[mark.open...mark.close]
          demand(!prose.lstrip.starts_with?('|'), "A note has no place in a table; put it behind the sentence that introduces the table")
          demand(!content.strip.empty?, "A note needs words")
          demand(!Marks.plain(content).matches?(/\((?:->|#>)/), "A note cannot hold another one")
        end
      end
      page
    end

    def fence(info : String, body : String) : Nil
      kind = info.split.first? || ""
      case
      when Rules.schema("control_keys").as_h.has_key?(kind)
        control(kind, JSON.parse(body), body)
      when kind == "embed"
        embed(JSON.parse(body), body)
      when kind.starts_with?("chart:") || %w[automaton pipeline promptmap datatree map simulation].includes?(kind)
        caption = info[/\bcaption="([^"]+)"/, 1]?
        demand(!caption.nil? && !caption.to_s.strip.empty?, "#{kind} needs a caption")
        case
        when kind == "datatree"
          demand(!body.strip.empty?, "Datatree body is empty")
        when kind == "promptmap"
          promptmap(body)
        else
          data = JSON.parse(body)
          object(data, kind)
          case kind
          when "automaton"  then automaton(data)
          when "pipeline"   then pipeline(data)
          when "map"        then map(data)
          when "simulation" then simulation(data)
          else                   chart(kind.lchop("chart:"), data)
          end
        end
      end
    end
  end
end
