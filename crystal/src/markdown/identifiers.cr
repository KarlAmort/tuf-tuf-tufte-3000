require "uri"

module HouseMarkdown
  # Bibliographic admission is stricter than formatting a recoverable source.
  module Identifiers
    def self.values(meta, key : String) : Array(String)
      value = meta[key]?
      return [] of String unless value
      return [value.as_s] if value.as_s?
      value.as_a?.try(&.compact_map(&.as_s?)) || [] of String
    end

    def self.isbn?(raw : String) : Bool
      value = raw.upcase.gsub(/[ -]/, "")
      case
      when value.matches?(/\A(?:978|979)\d{10}\z/)
        value.chars.map_with_index { |char, i| char.to_i * (i.even? ? 1 : 3) }.sum % 10 == 0
      when value.matches?(/\A\d{9}[\dX]\z/)
        value.chars.map_with_index { |char, i| (char == 'X' ? 10 : char.to_i) * (10 - i) }.sum % 11 == 0
      else
        false
      end
    end

    def self.issn?(raw : String) : Bool
      value = raw.upcase.delete('-')
      value.matches?(/\A\d{7}[\dX]\z/) && value.chars.map_with_index { |char, i| (char == 'X' ? 10 : char.to_i) * (8 - i) }.sum % 11 == 0
    end

    def self.uri?(raw : String) : Bool
      uri = URI.parse(raw)
      uri.scheme.in?("http", "https") && !uri.host.to_s.empty? && uri.user.nil? && uri.password.nil? && uri.fragment.nil? && !raw.matches?(/\s/)
    rescue URI::Error
      false
    end

    def self.person?(raw : String) : Bool
      return true if raw.matches?(/\A(?:OL[1-9]\d*A|Q[1-9]\d*|viaf:[1-9]\d*)\z/)
      value = raw.sub(/\A(?:https:\/\/orcid\.org\/|orcid:)/, "").delete('-')
      return false unless value.matches?(/\A\d{15}[\dX]\z/)
      total = value[0, 15].chars.reduce(0) { |sum, char| (sum + char.to_i) * 2 }
      digit = (12 - total % 11) % 11
      value[-1] == (digit == 10 ? 'X' : ('0'.ord + digit).chr)
    end

    def self.problems(meta : Hash(String, YAML::Any)) : Array(String)
      issues = [] of String
      kind = meta["media_type"]?.try(&.as_s?)
      case kind
      when "book"
        numbers = values(meta, "isbn")
        issues << "book requires a checksum-valid ISBN" unless !numbers.empty? && numbers.all? { |value| isbn?(value) }
      when "publication", "article", "journal", "paper"
        valid = values(meta, "issn").any? { |value| issn?(value) } ||
                values(meta, "doi").any?(&.matches?(/\A(?:https:\/\/doi\.org\/)?10\.\d{4,9}\/\S+\z/i)) ||
                values(meta, "pmid").any?(&.matches?(/\A[1-9]\d*\z/)) ||
                values(meta, "arxiv").any?(&.matches?(/\A(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v[1-9]\d*)?\z/))
        issues << "publication requires ISSN, DOI, PMID or arXiv identifier" unless valid
      when "website", "web_article"
        issues << "web source requires a canonical HTTP(S) URI" unless values(meta, "canonical_uri").any? { |value| uri?(value) }
      else
        issues << "identified literature requires an explicit book, publication, article, journal, paper, website or web_article media_type"
      end
      names = values(meta, "author").flat_map(&.split(';')).map(&.strip).reject(&.empty?)
      ids = meta["author_ids"]?.try(&.as_h?)
      names.each do |name|
        value = ids.try(&.[YAML::Any.new(name)]?)
        candidates = value.try(&.as_s?).try { |id| [id] } || value.try(&.as_a?).try(&.compact_map(&.as_s?)) || [] of String
        issues << "author #{name} requires a unique OpenLibrary, Wikidata, ORCID or VIAF ID in author_ids" unless !candidates.empty? && candidates.all? { |id| person?(id) }
      end
      if ids
        issues << "author_ids must identify only credited authors" unless ids.keys.all? { |name| names.includes?(name.as_s? || "") }
      end
      issues
    end
  end
end
