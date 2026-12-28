require "./source"

module HouseMarkdown
  # What the house writes beyond Markdown, as a keyboard would have it: (->an aside), (#>a numbered note),
  # [p. 12 = ii] where a scanned page starts, CAPITAL WORDS that open a paragraph, and an epigraph indented by three.
  module Marks
    # *from*..*to* is the whole mark with the space before it, *open*..*close* its words.
    record Mark, kind : String, from : Int32, open : Int32, close : Int32, to : Int32, page = 0, folio = ""

    LITERAL     = /(`+).*?\1|\]\((?:[^()]|\([^()]*\))*\)|<[a-z\/][^<>]*>|\$\$.*?\$\$/i
    PAGE        = /\[p\. ([1-9]\d*)(?: = (\w+))?\](?![\[(:])/
    WORD        = /(?:\p{Lu}[\p{Lu}\p{M}\d’'-]*|\d+)/
    CAPITALS    = /\A((?:\[p\. \d+(?: = \w+)?\]\s*)?)(#{WORD}(?: #{WORD})+)(?![\p{L}\p{N}])(?=.*\p{Ll})/
    INDENTED    = /\A {3}(?!(?:[-+*>|]|\d+[.)]|\#{1,6}|```|~~~) ?)\S/
    ATTRIBUTION = /\A {3}— \S/

    # A film is named by its source and its id: youtube:YslQ2625TR4, instagram:fA9uwTtkSN, tiktok:7665075736742530317.
    # A fence of that name holds its picture in letters, and geo:52.52,13.405?z=12 a map. A post is a quotation whose source is its address:
    # --https://twitter.com/NAME/ID until an editor has written its words above it.
    ITEM    = /(?:youtube:[\w-]+(?:\?t=\d+)?|instagram:[\w-]+|tiktok:\d+|geo:-?[\d.]+,-?[\d.]+(?:\?z=\d+)?)/
    FILM    = /https?:\/\/(?:(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)(?<youtube>[\w-]+)(?<rest>(?:[?&][^\s<>()"]*)?)|(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/(?<instagram>[\w-]+)\/?(?:\?[^\s<>()"]*)?|(?:www\.|m\.)?tiktok\.com\/@[\w.]*\/(?:video|photo)\/(?<tiktok>\d+)(?:\?[^\s<>()"]*)?|(?:www\.)?openstreetmap\.org\/#map=(?<zoom>\d+)\/(?<lat>-?[\d.]+)\/(?<lon>-?[\d.]+)[^\s<>()"]*)(?=[\s>)]|\z)/i
    POST    = /https?:\/\/(?:www\.|mobile\.|m\.)?(?:twitter|x)\.com\/(?<name>\w+)\/(?:status\/)?(?<post>\d+)(?:\?[^\s<>()"]*)?(?=[\s>)]|\z)/i
    PICTURE = /https?:\/\/[^\s<>]+\.(?:png|jpe?g|gif|webp|avif|svg|mp4|mov|webm|m4v|mp3|m4a|wav|ogg|flac)(?:\?[^\s<>]*)?/i
    ALONE   = /\A(?: {3}— )?<?(#{ITEM}|#{POST}|#{PICTURE})>?\s*\z/
    SHOWN   = /https?:\/\/(?:[^\s<>()"]*(?:youtu|instagram|tiktok|openstreetmap|twitter)|(?:www\.|mobile\.|m\.)?x\.com)/i

    # Where an address is to be shown, alone on its line, below a quotation or as ![words](address), it has one spelling.
    def self.named(line : String) : String
      return line unless line.matches?(SHOWN)
      line.sub(/\A(?: {0,3}(?:--|—) ?)?<?(#{FILM})>?(?=\s*\z)/) { |text| film($~) || text }
        .gsub(/(!\[[^\]]*\]\()<?(#{FILM})>?/) { |text| film($~).try { |name| $~[1] + name } || text }
        .sub(/\A(?: {0,3}(?:--|—) ?)?<?(#{POST})>?(?=\s*\z)/) { "   — #{post($~)}" }
        .sub(/\A( {3}— .*?)<?(#{POST})>?(?=\s*\z)/) { $~[1] + post($~) }
        .gsub(/(!\[[^\]]*\]\()<?(#{POST})>?/) { $~[1] + post($~) }
    end

    private def self.post(match : Regex::MatchData) : String
      "https://twitter.com/#{match["name"]}/status/#{match["post"]}"
    end

    private def self.film(match : Regex::MatchData) : String?
      %w[instagram tiktok].each { |name| match[name]?.try { |id| return "#{name}:#{id}" } }
      return "geo:#{match["lat"]},#{match["lon"]}?z=#{match["zoom"]}" if match["zoom"]?
      rest = match["rest"]?.to_s
      return nil if rest.matches?(/[?&]list=/)
      time = rest.match(/[?&](?:t|start)=(\d+)s?(?:&|\z)/)
      "youtube:#{match["youtube"]}#{"?t=#{time[1]}" if time}"
    end

    # The same line with everything that is not prose blanked, so places stay places.
    def self.plain(line : String) : String
      line.chomp.gsub(LITERAL) { |text| text.starts_with?("](") ? "](#{" " * (text.size - 3)})" : " " * text.size }
    end

    def self.scan(line : String) : Array(Mark)
      text = plain(line)
      found = [] of Mark
      if (match = CAPITALS.match(text)) && thought?(match[2])
        found << Mark.new("new-thought", match.begin(2), match.begin(2), match.end(2), match.end(2))
      end
      text.scan(PAGE) { |hit| found << Mark.new("page", hit.begin, hit.begin, hit.end, hit.end, hit[1].to_i? || 0, hit[2]? || "") }
      return found unless text.includes?("(->") || text.includes?("(#>")
      chars = text.chars
      at = 0
      while at < chars.size
        unless chars[at] == '(' && chars[at + 1]?.try(&.in?('-', '#')) && chars[at + 2]? == '>'
          at += 1
          next
        end
        depth, close = 1, at + 3
        while close < chars.size
          depth += 1 if chars[close] == '('
          depth -= 1 if chars[close] == ')'
          break if depth == 0
          close += 1
        end
        from = at
        while from > 0 && chars[from - 1] == ' '
          from -= 1
        end
        found << Mark.new(chars[at + 1] == '#' ? "note" : "side", from, at + 3, close, Math.min(chars.size, close + 1))
        at = close + 1
      end
      found.reject { |mark| mark.kind == "page" && found.any? { |other| other.kind.in?("note", "side") && other.from < mark.from < other.to } }.sort_by!(&.from)
    end

    def self.thought?(words : String) : Bool
      written = words.split.reject(&.matches?(/\A\d+\z/))
      written.size > 1 && written.any? { |word| word.count(&.letter?) > 1 }
    end

    # Runs of lines indented by exactly three spaces, outside of lists. Blank lines may part them; a name ends them.
    def self.epigraphs(source : Source) : Array(Range(Int32, Int32))
      found = [] of Range(Int32, Int32)
      list = false
      index = source.prefix
      while index < source.lines.size
        line = source.lines[index]
        blank = index == source.prefix || source.lines[index - 1].strip.empty?
        list = line.matches?(Source::LIST) if !source.held[index] && !line.strip.empty? && !line.starts_with?(' ')
        unless !list && blank && !source.held[index] && line.matches?(INDENTED)
          index += 1
          next
        end
        first = last = index
        until source.lines[last].matches?(ATTRIBUTION)
          following = last + 1
          while source.lines[following]?.try(&.strip.empty?)
            following += 1
          end
          break unless source.lines[following]?.try(&.matches?(INDENTED)) && !source.held[following]
          last = following
        end
        found << (first..last)
        index = last + 1
      end
      found
    end

    def self.headline?(source : Source, index : Int32) : Bool
      source.lines[index + 1]?.try(&.matches?(/\A(?:={3,}|-{3,})[ \t]*\n?\z/)) == true
    end

    # HTML in place of the marks, for a renderer that knows only that.
    def self.expand(source : Source) : String
      quotes = epigraphs(source)
      lines = source.lines.map_with_index do |line, index|
        next line if source.held[index]
        alone = (index == 0 || source.lines[index - 1].strip.empty?) && source.lines[index + 1]?.try(&.strip.empty?) != false
        quote = quotes.find(&.includes?(index))
        line = named(line)
        next "![](<#{$1}>)\n" if alone && (quote.nil? || quote.size == 1) && line =~ ALONE
        line = tagged(line, !headline?(source, index)) unless line.lstrip.starts_with?('|')
        next line unless quote
        words = line.strip
        next ">\n" if words.empty?
        name = words.starts_with?("— ") && index == quote.end
        words = words.sub(/https:\/\/(twitter\.com\/\w+\/status\/\d+)\z/) { "[#{$1}](#{$0})" } if name
        following = index < quote.end && !source.lines[index + 1].strip.empty? && !source.lines[index + 1].matches?(ATTRIBUTION)
        "#{">\n" if name && index > quote.begin}> #{words}#{"  " if following}\n#{"{:.epigraph}\n" if index == quote.end && !name}"
      end
      lines.join
    end

    def self.tagged(line : String, opening = true) : String
      chars = line.chars
      cursor = 0
      String.build do |io|
        scan(line).each do |mark|
          next if mark.kind == "new-thought" && !opening
          io << chars[cursor...mark.from].join
          words = chars[mark.open...mark.close].join.strip
          case mark.kind
          when "page" then io << %(<page n="#{mark.page}">#{mark.folio}</page>)
          else             io << "<#{mark.kind}>#{words}</#{mark.kind}>"
          end
          cursor = mark.to
        end
        io << chars[cursor..].join
      end
    end

    # — the spellings before this one —

    OLD   = {"sidenote" => "note", "marginnote" => "side", "newthought" => "new-thought", "note" => "note", "side" => "side", "new-thought" => "new-thought"}
    PAGES = /\{\{pagebreak page=(\d+)(?: folio=(\w+))?\}\}|<page n="(\d+)">(\w*)<\/page>/
    PAIRS = /(`+).*?\1|( *)(?:\{\{(sidenote|marginnote|newthought)\}\}(.*?)\{\{\/\3\}\}|<(note|side|new-thought)>(.*?)<\/\5>)/
    LEFT  = /\{\{\/?(?:sidenote|marginnote|newthought)\}\}|\{\{pagebreak |<\/?(?:note|side|new-thought|page|sidenote|marginnote|newthought|pagebreak)(?=[\s>])/

    def self.convert(source : Source) : Source
      return source unless source.text.matches?(LEFT) || source.text.includes?("\n> — ") || source.text.matches?(SHOWN)
      # A fence that never closes is damage, not code: a page after it is still a page
      damaged = source.opened ? source.lines.rindex(&.matches?(Source::FENCE)) || source.lines.size : source.lines.size
      lines = source.lines.map_with_index { |line, index| source.held[index] && index <= damaged ? line : renamed(named(line)) }
      quotes(source, lines)
      text = lines.join
      text == source.text ? source : Source.new(text, source.path)
    end

    def self.renamed(line : String) : String
      return line unless line.matches?(LEFT)
      line.gsub(/(`+).*?\1|#{PAGES}/) { |match| (page = $~[2]? || $~[4]?) ? "[p. #{page}#{($~[3]? || $~[5]?).try { |folio| " = #{folio}" unless folio.empty? }}]" : match }
        .gsub(PAIRS) do |match|
          next match unless name = $~[3]? || $~[5]?
          space, words = $~[2], ($~[4]? || $~[6]?).to_s
          kind = OLD[name]
          next space + words.gsub(/`[^`]*`|\]\([^)]*\)|[^`\]]+|\]/) { |part| part.starts_with?('`') || part.starts_with?("](") ? part : part.upcase } if kind == "new-thought"
          depth = 0
          level = plain(words).each_char.all? { |char| depth += char == '(' ? 1 : char == ')' ? -1 : 0; depth >= 0 }
          next match unless level && depth == 0
          "#{$~.begin == 0 ? "" : " "}(#{kind == "note" ? '#' : '-'}>#{words.strip})"
        end
    end

    # > a quotation with its author becomes an epigraph, if there is nothing but sentences in it
    def self.quotes(source : Source, lines : Array(String)) : Nil
      lines.each_with_index do |line, index|
        next if source.held[index] || !line.starts_with?("> — ") || lines[index + 1]?.try(&.starts_with?('>'))
        first = index
        while first > 0 && lines[first - 1].starts_with?('>')
          first -= 1
        end
        body = lines[first...index].map(&.lchop('>').strip)
        next if body.any?(&.matches?(/\A(?:[-+*>|]|\d+[.)]|\#{1,6}|```)(?: |\z)/)) || body.all?(&.empty?) || first > 0 && !lines[first - 1].strip.empty?
        while body.last.empty?
          body.pop
        end
        (first..index).each { |place| lines[place] = "" }
        lines[first] = body.map { |words| words.empty? ? "\n" : "   #{words}\n" }.join + "   #{line.lchop("> ")}"
      end
    end
  end
end
