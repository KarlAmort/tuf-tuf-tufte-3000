require "./format"

module HouseMarkdown
  module Reader
    # Adapt legacy conversions for display; never write this lossy derived
    # view over a library source. Source correction uses Format instead.
    def self.run(text : String, demote : Bool = false) : String
      text = text.gsub(/\r\n?/, "\n")
      prefix = "---\nmarkdown: #{Rules::VERSION}\n---\n\n"
      source = Source.new(prefix + text)
      lines = source.lines.dup
      lines.each_with_index do |line, index|
        next if source.held[index]
        literals = [] of String
        line = line.gsub(/(`+).*?\1/) do |value|
          literals << value
          "\u0001#{literals.size - 1}\u0002"
        end
        line = line.gsub(/<!--.*?-->/, "").gsub(/!\[[^\]]*\]\([^)]*\)/, "")
        line = line.gsub(/\[\]\{[^}]*\}/, "").gsub(/\{[#.:][^}]*\}/, "")
        line = line.gsub(/<br\s*\/?>/i, "  ").gsub(/<\/?[a-zA-Z][^>]*>/, "")
        line = line.gsub("{{", "{ {").gsub("}}", "} }")
        line = "" if line.matches?(/\A\#{1,6}[ \t]*\n?\z/)
        line = line.gsub(/\x01(\d+)\x02/) { literals[$1.to_i] }
        lines[index] = line.rstrip + (line.ends_with?('\n') ? "\n" : "")
      end
      text = lines.join
      if fence = source.opened
        text += "\n#{fence}\n"
      end
      # Document formatting canonicalizes Setext before the literature shift.
      formatted = Format.run(Source.new(text), "document")
      parsed = Source.new(formatted)
      shift = demote || parsed.lines.each_with_index.any? { |line, i| !parsed.held[i] && line.starts_with?("# ") }
      output = [] of String
      parsed.lines.each_with_index do |line, index|
        next if index < parsed.prefix
        if !parsed.held[index] && (match = line.match(/\A(\#{1,6})[ \t]+(.*?)[ \t#]*\n?\z/))
          level = Math.min(6, match[1].size + (shift ? 1 : 0))
          level = 2 if level == 1
          output << "\n" unless output.empty? || output.last.strip.empty?
          output << "#{"#" * level} #{match[2].strip}\n" << "\n"
        else
          output << line
        end
      end
      output.join.gsub(/\n{3,}/, "\n\n").strip
    end
  end
end
