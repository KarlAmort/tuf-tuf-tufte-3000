require "yaml"
require "yaml/nodes"
require "html"
require "set"
require "./rules"
require "./toml"

module HouseMarkdown
  class Source
    FRONT       = /\A(?:---\n(.*?)^---|\+\+\+\n(.*?)^\+\+\+)(?:\n|\z)/m
    FENCE       = /^ {0,3}(`{3,}|~{3,})(.*)$/
    LIST        = /\A *(?:[-+*] |\d+[.)] )/
    PROSE_BREAK = /\A {4}|\A\s*(?:[-+*] |\d+[.)] |> |\#{1,6} |:\s|\[\^|\[[^\]]+\]:|\||```|~~~|<|={3,}\s*$|-{3,}\s*$)/
    ENTITY      = /&(?:\#(?:x[0-9a-fA-F]+|[0-9]+)|[A-Za-z][A-Za-z0-9]+);/
    getter text : String, path : String, lines : Array(String), held : Array(Bool)
    getter metadata : Hash(String, YAML::Any), prefix : Int32, body : String
    getter opened : String?
    getter fences = [] of Tuple(String, String, Int32)

    def initialize(@text : String, @path : String = "stdin.md", scan : Bool = true)
      raise Invalid.new("Source is not valid UTF-8") unless text.valid_encoding?
      @metadata = {} of String => YAML::Any
      @prefix = 0
      @body = text
      if text.starts_with?("+++\n")
        match = FRONT.match(text) || raise Invalid.new("Unclosed front matter")
        @metadata = Toml.parse(match[2])
        @body = text[match.end..]
        @prefix = text[0...match.end].count('\n')
      elsif text.starts_with?("---\n")
        match = FRONT.match(text) || raise Invalid.new("Unclosed front matter")
        parsed = begin
          Source.mapping(YAML::Nodes.parse(match[1]))
          value = YAML.parse(match[1])
          Source.plain(value)
          value
        rescue error : YAML::ParseException
          raise Invalid.new("Invalid front matter: #{error.message}")
        end
        case
        when map = parsed.as_h?
          map.each { |key, item| @metadata[key.as_s] = item }
        when !parsed.raw.nil?
          raise Invalid.new("Front matter must be a mapping")
        end
        @body = text[match.end..]
        @prefix = text[0...match.end].count('\n')
      end
      @lines = scan ? text.lines(chomp: false) : [] of String
      @held = Array(Bool).new(lines.size, false)
      @opened = nil
      opening = 0
      info = ""
      prior = ""
      lines.each_with_index do |line, index|
        case
        when index < prefix
          held[index] = true
        when fence = @opened
          held[index] = true
          if closes?(line, fence)
            @fences << {fence == "```" ? info : "literal:" + info, lines[opening + 1...index].join.rstrip, opening + 1}
            @opened = nil
          end
        when line.starts_with?("    ") && !(line.matches?(/\A +(?:[-+*] |\d+[.)] )/) && prior.matches?(LIST))
          held[index] = true
        when match = FENCE.match(line.chomp)
          @opened = match[1]
          opening = index
          info = match[2].strip
          held[index] = true
        end
        prior = line unless line.strip.empty?
      end
      # Multiline code spans are literal too. Only a paired span protects
      # lines; an unmatched backtick remains ordinary Markdown text.
      pending = nil.as(Tuple(Int32, String)?)
      lines.each_with_index do |line, index|
        if held[index] || line.strip.empty?
          pending = nil
          next
        end
        runs = line.scan(/(?<!\\)`+/)
        cursor = 0
        while cursor < runs.size
          run = runs[cursor][0]
          case
          when opened = pending
            if run == opened[1]
              (opened[0]..index).each { |position| held[position] = true }
              pending = nil
            end
          when closing = (cursor + 1...runs.size).find { |position| runs[position][0] == run }
            cursor = closing
          else
            pending = {index, run}
          end
          cursor += 1
        end
      end
    end

    def self.mapping(node : YAML::Nodes::Node) : Nil
      raise Invalid.new("Front matter aliases are forbidden") if node.is_a?(YAML::Nodes::Alias)
      raise Invalid.new("Front matter object tags are forbidden") if node.tag
      case node
      when YAML::Nodes::Mapping
        names = Set(String).new
        node.each do |key, value|
          name = key.as?(YAML::Nodes::Scalar).try(&.value) || raise Invalid.new("Front matter keys must be text")
          raise Invalid.new("Duplicate front matter key #{name}") unless names.add?(name)
          mapping(key)
          mapping(value)
        end
      when YAML::Nodes::Document, YAML::Nodes::Sequence
        node.nodes.each { |child| mapping(child) }
      end
    end

    def self.plain(value : YAML::Any) : Nil
      case raw = value.raw
      when Array
        raw.each { |entry| plain(entry) }
      when Hash
        raw.each { |key, entry| plain(key); plain(entry) }
      when Nil, Bool, Int64, Float64, String
      else
        raise Invalid.new("Front matter uses a non-plain YAML value; quote dates and identifiers")
      end
    end

    def pipeline? : Bool
      metadata.has_key?("source_type")
    end

    def skill? : Bool
      File.basename(path) == "SKILL.md" || Path[path].parts.includes?("skills")
    end

    def self.prose?(line : String) : Bool
      !line.strip.empty? && !line.matches?(PROSE_BREAK)
    end

    def closes?(line : String, fence : String) : Bool
      value = line.strip
      value.size >= fence.size && value.each_char.all? { |char| char == fence[0] }
    end

    # Literal slices are copied byte-for-byte; only prose between them is transformed.
    def self.outside(line : String, & : String -> String) : String
      return line if line.matches?(/\A {0,3}\[[^\]]+\]:/)
      token = /`+|\]\s*[\[(]|<[^>\n]*>|[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s<>]+/
      cursor = 0
      String.build do |io|
        while opening = token.match(line, cursor)
          ending = opening.end
          case
          when opening[0].starts_with?('`')
            closing = Regex.new("(?<!`)#{Regex.escape(opening[0])}(?!`)").match(line, ending)
            break unless closing
            ending = closing.end
          when opening[0].starts_with?(']')
            left = opening[0][-1]
            right = left == '(' ? ')' : ']'
            depth = 1
            while ending < line.size && depth > 0
              char = line[ending]
              if char == '\\'
                ending += 2
                next
              end
              depth += 1 if char == left
              depth -= 1 if char == right
              ending += 1
            end
            ending = Math.min(ending, line.size)
          end
          io << yield(line[cursor...opening.begin])
          io << line[opening.begin...ending]
          cursor = ending
        end
        io << yield(line[cursor..])
      end
    end

    def self.prose(line : String) : String
      outside(line) do |part|
        part.gsub(/\\([.,!?;:'"()§%€@°∞±–—…])/, "\\1")
          .gsub(/(?<![\w\\])__(.+?)__(?!\w)/, "**\\1**")
          .gsub(/(?<![\w\\])_(.+?)_(?!\w)/, "*\\1*")
          .gsub(/(?<=\S) {2,}(?=\S)/, " ")
          .gsub(ENTITY) do |entity|
            decoded = HTML.unescape(entity)
            case
            when decoded.matches?(/[\r\n\t]/)
              entity
            when decoded.size == 1 && "<>`*_{}[]#|".includes?(decoded)
              "\\" + decoded
            else
              decoded
            end
          end
      end
    end
  end
end
