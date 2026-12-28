module HouseMarkdown
  # Shared by literature validation and ingestion. Identity corrections require
  # evidence; a name-shaped string alone cannot distinguish a person from a title.
  module Identity
    def self.placeholder?(value : String) : Bool
      value.strip.matches?(/\A(?:null|nil|none|undefined|unknown|untitled|n\/a|~)?\z/i)
    end

    def self.filename?(value : String) : Bool
      value.matches?(/(?:\A|[._ -])[0-9a-f]{32,64}(?:\.\w+)?\z/i)
    end

    def self.key(value : String) : String
      value.downcase.gsub(/[^\p{L}\p{N}]/, "")
    end

    def self.author(value : String) : String
      value.split(';').map do |name|
        name = name.gsub(/\s+/, " ").strip
        parts = name.split(',').map(&.strip)
        if parts.size == 2 && parts.all?(&.matches?(/\A[\p{L}\p{M} .’'\-]+\z/)) && !parts[1].matches?(/\A(?:Jr\.?|Sr\.?|Inc\.?|Ltd\.?|LLC|Corp\.?|[IVX]+)\z/i)
          name = "#{parts[1]} #{parts[0]}"
        end
        name
      end.reject(&.empty?).uniq! { |name| key(name) }.join("; ")
    end

    # Recover readable identity from a compact download name. Both fields must
    # match separate filename components, so prose is never guessed into names.
    def self.page(body : String, hint : String) : Tuple(String, String)?
      return unless filename?(hint)
      components = hint.split('.').map { |part| key(part) }
      lines = body.lines.first(16).map(&.strip.strip("#*_ ")).reject(&.empty?).first(4)
      lines.each do |person|
        next unless person.split.size.in?(2..6) && person.matches?(/\A[\p{L}\p{M} .’'\-]+\z/)
        next unless components.includes?(key(person))
        lines.each do |title|
          next if title == person || !components.includes?(key(title))
          # Download names conventionally put the work before its author.
          return {title, person} if components.index!(key(title)) < components.index!(key(person))
        end
      end
      nil
    end

    def self.swap(hint : String, title : String?, person : String?) : Tuple(String, String)?
      return unless title && person
      if match = hint.match(/\A(.+?)\s+-\s+(.+)\z/)
        name = author(match[1])
        return {match[2], name} if key(title) == key(name) && key(person) == key(match[2])
      end
      nil
    end

    def self.problems(title : String?, person : String?) : Array(String)
      issues = [] of String
      issues << "title must be meaningful text, not a placeholder or filename" if title.nil? || placeholder?(title) || filename?(title)
      if person
        issues << "author must be meaningful text" if placeholder?(person)
        issues << "author must use canonical given-name surname order without duplicate names" if author(person) != person
        issues << "author casing requires identity verification" if person.matches?(/\b\p{Lu}{2}\p{Ll}+/)
        issues << "title and author must not be identical" if title && key(title) == key(person)
      end
      issues
    end
  end
end
