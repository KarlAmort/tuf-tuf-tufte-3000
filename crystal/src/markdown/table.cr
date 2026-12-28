require "./source"

lib LibC
  fun setlocale(category : Int32, locale : UInt8*) : UInt8*
  fun wcwidth(char : UInt32) : Int32
end

module HouseMarkdown
  module Table
    LOCALE = LibC.setlocale({% if flag?(:darwin) %} 2 {% else %} 0 {% end %}, {% if flag?(:darwin) %} "en_US.UTF-8" {% else %} "C.UTF-8" {% end %})
    TOKENS = /(?:`[^`]*`|\[[^\]]*\]\([^)]*\)|\[[^\]]*\]\[[^\]]*\]|[^\s`])+/

    def self.width(text : String) : Int32
      raise Invalid.new("A UTF-8 locale is required for display width") if LOCALE.null?
      text.graphemes.sum do |grapheme|
        chars = grapheme.to_s.chars
        sizes = chars.map { |char| Math.max(0, LibC.wcwidth(char.ord.to_u32)) }
        chars.includes?('\u200D') || chars.includes?('\uFE0F') ? Math.max(2, sizes.max? || 0) : sizes.sum
      end
    end

    def self.cells(line : String) : Array(String)
      line.strip.lchop('|').rchop('|').split(/(?<!\\)\|/).map(&.strip)
    end

    def self.numeric?(text : String) : Bool
      value = text.strip.gsub(/\A[`*]+|[`*]+\z/, "")
      value = value[/\A\[([^\]]+)\]/, 1]? || value
      value.matches?(/\A(?:\p{Sc}\s*)?\(?[+\-−]?\d+(?:[., ' ]\d+)*(?:[–-]\d*)?(?:\s*(?:\p{Sc}|%|‰|\p{L}{1,8}))?(?:\s+\([^)]*\))?\)?\z/) ||
        value.matches?(/\A(?:\d{4}-\d{2}(?:-\d{2})?(?:[ T]\d{2}:\d{2}(?::\d{2})?)?|\d{2}:\d{2}(?::\d{2})?)\z/)
    end

    def self.wrap(cell : String, maximum : Int32) : Array(String)
      lines = [] of String
      cell.scan(TOKENS).each do |match|
        token = match[0]
        if !lines.empty? && width(lines.last) + 1 + width(token) <= maximum
          lines[-1] += " " + token
        else
          lines << token
        end
      end
      lines.empty? ? [""] : lines
    end

    def self.format(block : Array(String)) : String
      parsed = block.map { |line| cells(line) }
      return block.join unless parsed.size >= 2 && parsed[1].all?(&.matches?(/\A:?-+:?\z/))
      columns = parsed.first.size
      return block.join if columns == 0 || parsed.any? { |row| row.size > columns }
      parsed.each { |row| row.concat(Array(String).new(columns - row.size, "")) }
      rows = [] of Tuple(Bool, Array(String))
      parsed.skip(2).each do |row|
        previous = rows.reverse.find { |entry| !entry[0] }
        if row.first.empty? && row.skip(1).any? { |cell| !cell.empty? } && previous
          row.each_with_index do |cell, column|
            previous[1][column] = [previous[1][column], cell].reject(&.empty?).join(' ') unless cell.empty?
          end
        else
          group = row.skip(1).all?(&.empty?) && (row.first.starts_with?("↳") || row.first.matches?(/\A\*\*.+\*\*\z/))
          rows << {group, row}
        end
      end
      data = rows.reject(&.[0]).map(&.[1])
      values = Array.new(columns) { |column| [parsed[0][column]] + data.map(&.[column]) }
      right = Array.new(columns) do |column|
        content = data.map(&.[column]).reject { |cell| cell.empty? || cell == "—" }
        !content.empty? && content.all? { |cell| numeric?(cell) }
      end
      natural = values.map { |column| Math.max(3, column.max_of { |cell| width(cell) }) }
      minimum = values.map_with_index do |column, index|
        Math.max(3, Math.max(width(parsed[0][index]), column.flat_map { |cell| cell.scan(TOKENS).map { |token| width(token[0]) } }.max? || 0))
      end
      minimum[0] = natural[0]
      limit = Rules::DATA["layout"]["table_width"].as_i
      widths = (natural.sum + 3 * columns + 1 <= limit ? natural : minimum).dup
      spare = Math.max(0, limit - 3 * columns - 1 - widths.sum)
      while spare > 0
        column = (0...columns).select { |index| widths[index] < natural[index] }.max_by? { |index| {natural[index] - widths[index], index} }
        break unless column
        widths[column] += 1
        spare -= 1
      end
      render = ->(row : Array(String)) do
        "| " + row.map_with_index do |cell, index|
          padding = " " * Math.max(0, widths[index] - width(cell))
          right[index] ? padding + cell : cell + padding
        end.join(" | ") + " |"
      end
      output = [render.call(parsed.first), "|" + widths.map_with_index { |size, index| right[index] ? "-" * (size + 1) + ":" : "-" * (size + 2) }.join('|') + "|"]
      rows.each do |group, row|
        fragments = row.map_with_index { |cell, position| position == 0 || group ? [cell] : wrap(cell, widths[position]) }
        fragments.max_of(&.size).times do |part|
          output << render.call(fragments.map { |pieces| pieces[part]? || "" })
        end
      end
      output.join('\n') + "\n"
    end
  end
end
