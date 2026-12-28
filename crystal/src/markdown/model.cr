require "./source"

module HouseMarkdown
  # A deliberately separate derived-text profile. Every retained Unicode
  # character has a source coordinate; ordinary document fixes never delete
  # links or machine data under these rules.
  class Model
    getter removed = [] of NamedTuple(rule: String, start: Int32, end: Int32)
    @keep : Array(Bool)
    @body : Int32 = 0

    def initialize(@source : String)
      @keep = Array(Bool).new(@source.size, true)
    end

    def drop(start : Int32, finish : Int32, rule : String) : Nil
      finish = Math.min(finish, @keep.size)
      return unless finish > start && @keep[start...finish].present?
      (start...finish).each { |index| @keep[index] = false }
      removed << {rule: rule, start: start, end: finish}
    end

    def visible?(match : Regex::MatchData) : Bool
      match.begin >= @body && @keep[match.begin]
    end

    def run : Tuple(String, JSON::Any)
      rules = Rules::DATA["model"]
      if front = Source::FRONT.match(@source)
        @body = front.end
        entries = front[0].scan(/^([A-Za-z_][\w-]*)(?::| =)/m)
        admitted = 0
        entries.each_with_index do |entry, index|
          finish = entries[index + 1]?.try(&.begin) || front[0].rindex!("\n" + front[0][0, 3]) + 1
          unless rules["frontmatter"].as_a.any? { |key| key.as_s == entry[1] }
            drop(entry.begin, finish, "metadata-field")
            next
          end
          admitted += 1
          @source[entry.begin...finish].scan(/^[ \t]+(?:- )?(?:qid|id|uri|url|sameAs|wikidata|type):[^\n]*(?:\n|$)/m) do |nested|
            drop(entry.begin + nested.begin, entry.begin + nested.end, "metadata-identity")
          end
        end
        drop(0, front.end, "metadata-empty") if admitted == 0
      end
      @source.scan(/^ {0,3}(`{3,}|~{3,})([^\n]*)\n.*?^ {0,3}\1[ \t]*(?:\n|$)/m) do |match|
        language = match[2].strip.split.first? || ""
        drop(match.begin, match.end, "structured-fence") if rules["structured_fences"].as_a.any? { |value| value.as_s == language.downcase }
      end
      patterns = {
        /\[p\. \d+(?: = \w+)?\]/ => "page-marker",
        /<!--.*?-->/m                                                                                                                                                 => "html-comment",
        /<(?:script|style)\b[^>]*>.*?<\/(?:script|style)\s*>/im                                                                                                       => "html-machine-data",
        /<(?<tag>div|table|span|section)\b[^>]*(?:class\s*=\s*["'][^"']*(?:infobox|vcard|hcard|h-card|metadata|mw-)|itemscope|itemtype\s*=)[^>]*>.*?<\/\k<tag>\s*>/im => "html-microformat",
        /^\{\|.*?^\|\}[^\n]*(?:\n|$)/m                                                                                                                                => "mediawiki-table",
        /^\s*\[\[?:?(?:Kategorie|Category|Datei|File|Image|Bild):[^\n]*(?:\n|$)/im                                                                                    => "mediawiki-category",
        /^\s*(?:Kategorie|Category):[^\n]*(?:\n|$)/im                                                                                                                 => "mediawiki-category",
        /^\s*__[^\n]+__\s*$/m                                                                                                                                         => "mediawiki-directive",
      }
      patterns.each do |pattern, rule|
        @source.scan(pattern) { |match| drop(match.begin, match.end, rule) if match.begin >= @body }
      end
      stack = [] of Int32
      @source[@body..].scan(/\{\{|\}\}/) do |token|
        start = @body + token.begin
        case
        when token[0] == "{{"
          stack << start
        when !stack.empty?
          left = stack.pop
          if stack.empty?
            right = start + 2
            while left > @body && @source[left - 1] == '`'
              left -= 1
            end
            while right < @source.size && @source[right] == '`'
              right += 1
            end
            drop(left, right, "mediawiki-template")
          end
        end
      end
      drop(stack.first, @source.size, "mediawiki-unclosed-template") unless stack.empty?
      @source.scan(/\[\[([^\]\n]+)\]\]/) do |match|
        next unless visible?(match)
        if match[1].matches?(/\A:?(?:Kategorie|Category|Datei|File|Image|Bild):/i)
          drop(match.begin, match.end, "mediawiki-category")
        else
          visible = (match[1].rindex('|') || -1) + 1
          drop(match.begin, match.begin(1) + visible, "link-destination")
          drop(match.end(1), match.end, "link-destination")
        end
      end
      @source.scan(/(!?)\[((?:\\.|[^\]\\\n])*)\]\(/) do |match|
        next unless visible?(match)
        finish, depth = match.end, 1
        while finish < @source.size && depth > 0
          if @source[finish] == '\\'
            finish += 2
            next
          end
          depth += 1 if @source[finish] == '('
          depth -= 1 if @source[finish] == ')'
          finish += 1
        end
        next unless depth == 0
        if match[1] == "!"
          drop(match.begin, finish, "image-embed")
        else
          drop(match.begin, match.begin(2), "link-destination")
          drop(match.end(2), finish, "link-destination")
        end
      end
      @source.scan(/\[(?:https?:\/\/|\/\/)[^\s\]]+[ \t]+([^\]\n]+)\]/) do |match|
        next unless visible?(match)
        drop(match.begin, match.begin(1), "link-destination")
        drop(match.end(1), match.end, "link-destination")
      end
      definitions = Set(String).new
      @source.scan(/^ {0,3}\[([^\]^][^\]]*)\]:[^\n]*(?:\n|$)/m) do |match|
        definitions << match[1].downcase
        drop(match.begin, match.end, "link-definition")
      end
      @source.scan(/\[([^\]\n]+)\]\[([^\]\n]*)\]/) do |match|
        next if match[1].starts_with?('^') || !definitions.includes?((match[2].empty? ? match[1] : match[2]).downcase)
        drop(match.begin, match.begin(1), "link-destination")
        drop(match.end(1), match.end, "link-destination")
      end
      @source.scan(/\[([^\]\n]+)\]/) do |match|
        if definitions.includes?(match[1].downcase)
          drop(match.begin, match.begin(1), "link-destination")
          drop(match.end(1), match.end, "link-destination")
        end
      end
      if rules["bare_urls"].as_s == "remove"
        @source.scan(/https?:\/\/[^\s<>]+/) { |match| drop(match.begin, match.end, "bare-url") if visible?(match) }
      end
      @source.scan(/<\/?[A-Za-z][^>\n]*>/) { |match| drop(match.begin, match.end, "html-markup") if match.begin >= @body }
      positions = (0...@source.size).select { |index| @keep[index] }
      text = String.build { |io| positions.each { |index| io << @source[index] } }
      text.scan(/\n(?:[ \t]*\n){2,}/) do |match|
        (match.begin + 2...match.end).each { |index| @keep[positions[index]] = false }
      end
      positions.reject! { |index| !@keep[index] }
      text = String.build { |io| positions.each { |index| io << @source[index] } }
      spans = [] of Hash(String, Int32)
      positions.each_with_index do |old, fresh|
        if !spans.empty? && old == spans.last["source_end"] && fresh == spans.last["end"]
          spans.last["source_end"] += 1
          spans.last["end"] += 1
        else
          spans << {"source_start" => old, "source_end" => old + 1, "start" => fresh, "end" => fresh + 1}
        end
      end
      proof = {schema: "house.model-markdown-map.v1", source_sha256: Digest::SHA256.hexdigest(@source), markdown_sha256: Digest::SHA256.hexdigest(text), rules_sha256: Rules::DIGEST, spans: spans, removed: removed}
      {text, JSON.parse(proof.to_json)}
    end
  end
end
