# frozen_string_literal: true

require "nokogiri"
require "unicode/display_width"
require_relative "markdown"

module TufTufTufte3000
   class Terminal
      class Style
         def call(_role, text) = text.to_s
      end

      def self.width(text)
         Unicode::DisplayWidth.of(text.to_s, ambiguous: 1)
      end

      def self.wrap(text, width, indent: "", continuation: indent)
         width = [width.to_i, 8].max
         lines = []
         text.to_s.split("\n", -1).each do |source|
            words = source.strip.split(/\s+/)
            if words.empty?
               lines << ""
               next
            end

            line = indent.dup
            words.each do |word|
               join = line == indent || line == continuation ? word : " #{word}"
               if width(line + join) <= width || line == indent || line == continuation
                  line << join
               else
                  lines << line.rstrip
                  line = continuation + word
               end
            end
            lines << line.rstrip
         end
         lines
      end

      def initialize(width:, style: Style.new)
         @width = [width.to_i, 20].max
         @style = style
      end

      def markdown(source)
         html(Markdown.fragment(source))
      end

      def html(source)
         fragment = Nokogiri::HTML5.fragment(source.to_s)
         fragment.css("script,style,template,svg").remove
         tidy(blocks(fragment).join("\n"))
      end

      private

      def blocks(node, depth = 0)
         node.children.flat_map do |child|
            next [] if child.text? && child.text.strip.empty?
            next self.class.wrap(child.text, @width) if child.text?

            case child.name
            when "h1", "h2", "h3", "h4", "h5", "h6"
               [@style.call(:heading, inline(child).strip), ""]
            when "p"
               self.class.wrap(inline(child), @width) + [""]
            when "ul", "ol"
               list(child, depth) + [""]
            when "table"
               table(child) + [""]
            when "pre"
               child.text.lines.map { |line| "   #{line.rstrip}" } + [""]
            when "blockquote"
               self.class.wrap(inline(child), @width - 2, indent: "│ ") + [""]
            when "hr"
               ["─" * [@width, 60].min, ""]
            when "figure"
               blocks(child, depth)
            when "figcaption", "caption"
               self.class.wrap(inline(child), @width).map { |line| @style.call(:mute, line) } + [""]
            when "details"
               summary = child.element_children.find { |item| item.name == "summary" }
               body = child.children.reject { |item| item == summary }
               [@style.call(:accent, inline(summary).strip)] + body.flat_map { |item| item.element? ? blocks(item, depth) : self.class.wrap(item.text, @width) } + [""]
            when "dl"
               child.children.select(&:element?).flat_map do |item|
                  prefix = item.name == "dt" ? "" : "   "
                  self.class.wrap(inline(item), @width, indent: prefix)
               end + [""]
            else
               blocks(child, depth)
            end
         end
      end

      def inline(node)
         return "" unless node

         node.children.map do |child|
            if child.text?
               child.text.gsub(/\s+/, " ")
            else
               case child.name
               when "br" then "\n"
               when "code", "kbd" then "`#{child.text.strip}`"
               when "a"
                  label = inline(child).strip
                  href = child["href"].to_s
                  href.empty? || href == label ? label : "#{label} <#{href}>"
               when "img"
                  alt = child["alt"].to_s
                  source = child["src"].to_s
                  "[#{alt}]#{source.empty? ? "" : " <#{source}>"}"
               when "meter", "progress"
                  value = child["value"].to_f
                  maximum = [child["max"].to_f, 1].max
                  filled = ((value / maximum) * 12).round.clamp(0, 12)
                  "#{"█" * filled}#{"░" * (12 - filled)} #{value.to_i}/#{maximum.to_i}"
               else
                  inline(child)
               end
            end
         end.join.gsub(/ +/, " ").strip
      end

      def list(node, depth)
         ordered = node.name == "ol"
         node.element_children.select { |item| item.name == "li" }.each_with_index.flat_map do |item, index|
            prefix = ordered ? "#{index + 1}. " : "- "
            indent = ("   " * depth) + prefix
            self.class.wrap(inline(item), @width, indent: indent, continuation: " " * self.class.width(indent))
         end
      end

      def table(node)
         rows = node.css("tr").map { |row| row.element_children.select { |cell| %w[th td].include?(cell.name) }.map { |cell| inline(cell).strip } }
         return [] if rows.empty?

         columns = rows.map(&:length).max
         rows.each { |row| row.fill("—", row.length...columns) }
         gap = 2
         available = [@width - (gap * (columns - 1)), columns * 4].max
         natural = columns.times.map { |column| rows.map { |row| self.class.width(row[column]) }.max.clamp(4, 36) }
         widths = fit(natural, available)
         numeric = columns.times.map { |column| rows.drop(1).map { |row| row[column] }.reject { |value| value == "—" }.all? { |value| value.match?(/\A[+−-]?[\d\s.,:%\/–]+\z/) } }
         rows.each_with_index.flat_map do |row, row_index|
            wrapped = row.each_with_index.map { |cell, column| self.class.wrap(cell, widths[column]) }
            lines = wrapped.map(&:length).max.times.map do |line_index|
               wrapped.each_with_index.map do |cell_lines, column|
                  value = cell_lines[line_index].to_s
                  padding = [widths[column] - self.class.width(value), 0].max
                  numeric[column] ? (" " * padding) + value : value + (" " * padding)
               end.join(" " * gap).rstrip
            end
            lines << widths.map { |width| "─" * width }.join(" " * gap) if row_index.zero?
            lines
         end
      end

      def fit(widths, available)
         result = widths.dup
         while result.sum > available
            index = result.each_index.max_by { |candidate| result[candidate] }
            break if result[index] <= 4

            result[index] -= 1
         end
         result
      end

      def tidy(text)
         text.lines.map(&:rstrip).join("\n").gsub(/\n{3,}/, "\n\n").strip
      end
   end
end
