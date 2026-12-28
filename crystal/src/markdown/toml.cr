require "json"
require "yaml"

module HouseMarkdown
  # The contract's TOML spelling: one assignment per line, basic strings,
  # numbers, booleans, arrays and inline tables. No implicit date coercion.
  module Toml
    def self.key(value : String) : String
      value.matches?(/\A[A-Za-z0-9_-]+\z/) ? value : value.to_json
    end

    def self.value(value : YAML::Any) : String
      case raw = value.raw
      when String, Bool, Int64
        raw.to_json
      when Float64
        raise Invalid.new("TOML metadata requires finite numbers") unless raw.finite?
        raw.to_json
      when Array
        "[#{raw.map { |item| self.value(item) }.join(", ")}]"
      when Hash
        "{#{raw.map { |k, v| "#{key(k.as_s)} = #{self.value(v)}" }.join(", ")}}"
      else
        raise Invalid.new("TOML has no null or object value; resolve metadata explicitly before migration")
      end
    end

    def self.dump(meta : Hash(String, YAML::Any)) : String
      meta.map { |k, v| "#{key(k)} = #{value(v)}\n" }.join
    end

    def self.parse(text : String) : Hash(String, YAML::Any)
      Parser.new(text).parse
    end

    class Parser
      @offset = 0

      def initialize(@text : String)
      end

      def error(message : String) : NoReturn
        raise Invalid.new("Invalid contract TOML at character #{@offset + 1}: #{message}")
      end

      def space : Nil
        while char = @text[@offset]?
          break unless char.in?(' ', '\t', '\r')
          @offset += 1
        end
      end

      def take(char : Char) : Bool
        space
        return false unless @text[@offset]? == char
        @offset += 1
        true
      end

      def expect(char : Char) : Nil
        error("expected #{char}") unless take(char)
      end

      def string : String
        start = @offset
        quote = @text[@offset]
        @offset += 1
        while char = @text[@offset]?
          error("strings must fit one source line; escape line breaks") if char == '\n' || char == '\r'
          error("unescaped control character") if char.ord < 32 && char != '\t' || char.ord == 127
          @offset += 1
          if char == quote
            token = @text[start...@offset]
            return token[1...-1] if quote == '\''
            return JSON.parse(token).as_s
          end
          if char == '\\' && quote == '"'
            error("unsupported TOML escape") if @text[@offset]? == '/'
            @offset += 1
          end
        end
        error("unclosed string")
      rescue JSON::ParseException
        error("invalid basic string")
      end

      def key : String
        space
        return string if @text[@offset]?.in?('"', '\'')
        start = @offset
        while char = @text[@offset]?
          break unless char.ascii_alphanumeric? || char.in?('_', '-')
          @offset += 1
        end
        error("expected a key") if @offset == start
        @text[start...@offset]
      end

      def value : YAML::Any
        space
        case @text[@offset]?
        when '"', '\''
          YAML::Any.new(string)
        when '['
          @offset += 1
          items = [] of YAML::Any
          unless take(']')
            loop do
              items << value
              break if take(']')
              expect(',')
              break if take(']')
            end
          end
          YAML::Any.new(items)
        when '{'
          @offset += 1
          items = {} of YAML::Any => YAML::Any
          unless take('}')
            loop do
              name = YAML::Any.new(key)
              error("duplicate key #{name}") if items.has_key?(name)
              expect('=')
              items[name] = value
              break if take('}')
              expect(',')
            end
          end
          YAML::Any.new(items)
        else
          start = @offset
          while char = @text[@offset]?
            break if char.whitespace? || char.in?(',', ']', '}', '#')
            @offset += 1
          end
          token = @text[start...@offset]
          case token
          when "true"  then YAML::Any.new(true)
          when "false" then YAML::Any.new(false)
          else
            error("expected a string, number, boolean, array or inline table") unless token.matches?(/\A[+-]?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?\z/)
            if token.includes?('.') || token.includes?('e') || token.includes?('E')
              number = token.to_f64?
              error("number is out of range") unless number && number.finite?
              YAML::Any.new(number)
            else
              number = token.to_i64?
              error("integer is out of range") unless number
              YAML::Any.new(number)
            end
          end
        end
      end

      def parse : Hash(String, YAML::Any)
        meta = {} of String => YAML::Any
        while @offset < @text.size
          space
          if @text[@offset]?.in?('\n', '#')
            while @offset < @text.size && @text[@offset] != '\n'
              @offset += 1
            end
            @offset += 1
            next
          end
          break if @offset >= @text.size
          name = key
          error("duplicate key #{name}") if meta.has_key?(name)
          expect('=')
          meta[name] = value
          space
          if @text[@offset]? == '#'
            while @offset < @text.size && @text[@offset] != '\n'
              @offset += 1
            end
          end
          error("expected end of assignment") unless @offset == @text.size || @text[@offset]? == '\n'
          @offset += 1
        end
        meta
      end
    end
  end
end
