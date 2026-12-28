require "./source"

@[Link(ldflags: "-l:libhunspell-1.7.so.0")]
lib Hunspell
  fun create = Hunspell_create(aff : UInt8*, dic : UInt8*) : Void*
  fun destroy = Hunspell_destroy(handle : Void*)
  fun spell = Hunspell_spell(handle : Void*, word : UInt8*) : Int32
end

module HouseMarkdown
  class Language
    getter ids = {} of String => Int32
    getter profile : JSON::Any
    getter tokens : Float64
    getter version : String
    @counts : Array(Int64)
    @keys : Array(UInt64)
    @pairs : Array(Int64)
    @function : Set(String)
    @shortcut : Set(String)
    @dictionary : Pointer(Void) = Pointer(Void).null
    @spelling = {} of String => Bool

    def initialize(@folder : String)
      %w[meta.json vocabulary.txt unigram-counts.npy bigram-keys.npy bigram-counts.npy hunspell.aff hunspell.dic].each do |name|
        raise Invalid.new("Incomplete prose language tables: #{File.join(@folder, name)}") unless File.file?(File.join(@folder, name))
      end
      digest = Digest::SHA256.new
      %w[meta.json vocabulary.txt unigram-counts.npy bigram-keys.npy bigram-counts.npy hunspell.aff hunspell.dic shortcut.txt].each do |name|
        path = File.join(@folder, name)
        digest.update(name)
        if File.file?(path)
          File.open(path) do |io|
            buffer = Bytes.new(65536)
            while (count = io.read(buffer)) > 0
              digest.update(buffer[0, count])
            end
          end
        end
      end
      @version = digest.final.hexstring
      meta = JSON.parse(File.read(File.join(@folder, "meta.json")))
      raise Invalid.new("Invalid prose tables in #{@folder}") unless meta["schema"].as_s == "house.prose-data.v1"
      @profile = meta["profile"]
      @tokens = profile["tokens"].as_i64?.try(&.to_f64) || profile["tokens"].as_f
      words = File.read_lines(File.join(@folder, "vocabulary.txt")).reject(&.empty?)
      words.each_with_index { |word, index| ids[word] = index }
      @function = words.first(Rules.score("function_words").as_i).to_set
      @counts = self.class.npy(File.join(@folder, "unigram-counts.npy"), Int64)
      @keys = self.class.npy(File.join(@folder, "bigram-keys.npy"), UInt64)
      @pairs = self.class.npy(File.join(@folder, "bigram-counts.npy"), Int64)
      raise Invalid.new("Inconsistent prose tables") unless @counts.size == words.size && @keys.size == @pairs.size && @keys.each_cons_pair.all? { |a, b| a <= b } && tokens > 0
      shortcut = File.join(@folder, "shortcut.txt")
      @shortcut = File.file?(shortcut) ? File.read_lines(shortcut).to_set : Set(String).new
    end

    def self.npy(path : String, type : T.class) : Array(T) forall T
      File.open(path) do |io|
        raise Invalid.new("Invalid NPY table #{path}") unless io.read_string(6) == "\x93NUMPY"
        major = io.read_byte
        io.read_byte
        size = major == 1 ? io.read_bytes(UInt16, IO::ByteFormat::LittleEndian).to_i : io.read_bytes(UInt32, IO::ByteFormat::LittleEndian).to_i
        header = io.read_string(size)
        dtype = T == UInt64 ? "u8" : "i8"
        raise Invalid.new("Unsupported NPY layout #{path}") unless header.matches?(Regex.new("'descr':\\s*'[<=]#{dtype}'")) && header.matches?(/'fortran_order':\s*False/) && header.matches?(/'shape':\s*\((\d+),\)/)
        count = header[/'shape':\s*\((\d+),\)/, 1].to_i
        raise Invalid.new("Truncated NPY table #{path}") unless io.size - io.pos == count.to_i64 * 8
        Array(T).new(count) { io.read_bytes(T, IO::ByteFormat::LittleEndian) }
      end
    end

    def finalize
      Hunspell.destroy(@dictionary) unless @dictionary.null?
    end

    def spelled(word : String) : Bool
      @spelling[word] ||= begin
        lower = word.downcase
        if @shortcut.includes?(lower)
          true
        else
          if @dictionary.null?
            aff, dic = File.join(@folder, "hunspell.aff"), File.join(@folder, "hunspell.dic")
            raise Invalid.new("Missing Hunspell prose tables in #{@folder}") unless File.file?(aff) && File.file?(dic)
            @dictionary = Hunspell.create(aff, dic)
            raise Invalid.new("Cannot open Hunspell prose tables") if @dictionary.null?
          end
          Hunspell.spell(@dictionary, word) != 0 || Hunspell.spell(@dictionary, lower) != 0
        end
      end
    end

    def function_share(words : Array(String)) : Float64
      words.empty? ? 0.0 : words.count { |word| @function.includes?(word) } / words.size
    end

    def odds(first : String, second : String) : Float64
      a, b = ids[first]?, ids[second]?
      joint = 0_i64
      if a && b
        key = (a.to_u64 << 32) | b.to_u64
        index = @keys.bsearch_index { |value| value >= key }
        joint = @pairs[index] if index && @keys[index] == key
      end
      probability = b ? @counts[b] / tokens : 1.0 / tokens
      count = a ? @counts[a].to_f64 : 0.0
      smoothing = Rules.score("smoothing").as_f
      cap = Rules.score("odds_cap").as_f
      Math.log((joint / probability + smoothing) / (count + smoothing)).clamp(-cap, cap)
    end
  end

  class Scores
    TOKEN = /\p{L}+(?:['’]\p{L}+)*/
    getter models = {} of String => Language
    getter vectors = {} of String => Hash(String, Int32)
    getter languages = {} of String => String
    getter nearest = {} of String => JSON::Any

    def version : String
      Digest::SHA256.hexdigest(Rules::DIGEST + Rules::SCORER + models.map { |key, value| key + value.version }.join)
    end

    def self.band(tally : Hash(String, Int32)) : Hash(String, Int32)
      total = tally.values.sum
      bounds = Rules.score("band").as_a.map(&.as_f)
      result = {} of String => Int32
      cumulative = 0
      tally.to_a.sort_by { |term, count| {-count, term} }.each do |term, count|
        result[term] = count if cumulative >= bounds[0] * total && cumulative < bounds[1] * total
        cumulative += count
      end
      result
    end

    def duplicates : Array(JSON::Any)
      result = [] of JSON::Any
      seen = Set(Tuple(String, String)).new
      languages.values.uniq!.each do |language|
        selected = vectors.keys.select { |path| languages[path]? == language && vectors[path].size >= Rules.score("minimum_band").as_i }.sort!
        next if selected.size < 2
        postings = Hash(String, Array(Tuple(String, Float64))).new { |hash, key| hash[key] = [] of Tuple(String, Float64) }
        normalized = {} of String => Hash(String, Float64)
        selected.each do |path|
          norm = Math.sqrt(vectors[path].values.sum { |count| count.to_f64 ** 2 })
          normalized[path] = vectors[path].transform_values { |count| count / norm }
          normalized[path].each { |term, value| postings[term] << {path, value} }
        end
        selected.each do |path|
          similarities = Hash(String, Float64).new(0.0)
          normalized[path].each do |term, value|
            postings[term].each { |other, weight| similarities[other] += value * weight unless other == path }
          end
          nearest = similarities.keys.sort!.max_by? { |other| similarities[other] } || selected.find! { |other| other != path }
          distance = Math.max(0.0, 1 - similarities[nearest])
          @nearest[path] = JSON.parse({path: nearest, distance: distance.round(4)}.to_json)
          pair = path < nearest ? {path, nearest} : {nearest, path}
          if distance <= Rules.score("duplicate").as_f && seen.add?(pair)
            result << JSON.parse({paths: pair.to_a, distance: distance.round(4)}.to_json)
          end
        end
      end
      result.sort_by { |entry| {entry["distance"].as_f, entry["paths"].to_json} }
    end

    def initialize(root : String = ENV["HOUSE_PROSE_DATA"]? || File.join(Path.home.to_s, ".cache/house-lint/prose"))
      if Dir.exists?(root)
        Dir.children(root).sort.each do |code|
          folder = File.join(root, code)
          models[code] = Language.new(folder) if File.file?(File.join(folder, "meta.json"))
        end
      end
      raise Invalid.new("No prose language tables under #{root}; set HOUSE_PROSE_DATA") if models.empty?
    end

    def self.clean(raw : String) : Tuple(String, String)?
      text = raw.rstrip
      stripped = text.strip
      return if stripped.empty? || stripped.matches?(/\A(?::{3,}|(?:[-*_]\s*){3,}$|\[[^\]^]*\]:\s*\S)/) || (stripped.includes?('|') && stripped.matches?(/\A[-:| ]+\z/))
      kind = case stripped
             when /^\#{1,6}\s/           then "heading"
             when /^(?:[-+*]|\d+[.)])\s/ then "list"
             when /^\|/                  then "table"
             when /^>/                   then "quote"
             else                             "prose"
             end
      text = text.sub(/^\s{0,3}\#{1,6}\s+/, "").sub(/^\s*\[\^[^\]]+\]:\s*/, "")
      text = text.gsub(/^\s*(?:>\s*)+/, "").sub(/^\s*(?:[-+*]|\d+[.)])\s+/, "")
      text = text.sub(/\s*\{[^{}\n]*\}\s*$/, "").gsub(/`[^`]*`/, " ").gsub(/!\[[^\]]*\]\([^)]*\)/, " ")
      text = text.gsub(/\[([^\]]*)\]\([^)]*\)/, "\\1").gsub(/\[([^\]]*)\]\[[^\]]*\]/, "\\1").gsub(/\[\^[^\]]+\]/, "")
      text = text.gsub(/\[([^\]]*)\]\{[^}]*\}/, "\\1").gsub(/<[^>\n]+>/, " ").gsub(/(?:https?:\/\/|www\.)\S+/, " ")
      text = text.gsub(/\{\{\/?[a-z]+\}\}/, " ").tr("|", " ").delete('\\').gsub(/(?<!\w)[*_]{1,3}(?=\S)|(?<=\S)[*_]{1,3}(?!\w)/, "")
      {text, kind}
    end

    def self.likelihood(mean : Float64) : Int32
      (100 * Math.max(0.0, 1 - Math.exp(-mean / Rules.score("odds_scale").as_f))).round.to_i
    end

    def self.variation(observed : Hash(String, Float64), reference : Hash(String, Float64)) : Float64
      (observed.keys | reference.keys).sum { |key| (observed.fetch(key, 0.0) - reference.fetch(key, 0.0)).abs } / 2
    end

    def measure(source : Source) : JSON::Any
      blocks = [] of Array(Tuple(String, String))
      current = [] of Tuple(String, String)
      source.lines.each_with_index do |line, index|
        entry = source.held[index] ? nil : Scores.clean(line)
        case
        when entry
          current << entry
        when !current.empty?
          blocks << current
          current = [] of Tuple(String, String)
        end
      end
      blocks << current unless current.empty?
      words = [] of String
      pairs = [] of Tuple(String, String)
      fragments = 0
      prose_blocks = 0
      blocks.each do |block|
        text = block.map(&.[0]).join('\n')
        if block.first[1] == "prose"
          prose_blocks += 1
          fragments += 1 unless text.rstrip.matches?(/[.!?…:;"”’)»\]*_]\z/)
        end
        prior = nil.as(Regex::MatchData?)
        text.scan(TOKEN) do |match|
          words << match[0]
          if previous = prior
            pairs << {previous[0].downcase, match[0].downcase} if text[previous.end...match.begin].matches?(/\A\s+\z/)
          end
          prior = match
        end
      end
      result = JSON.parse({path: source.path, sha256: Digest::SHA256.hexdigest(source.text), tokens: words.size, lang: nil, spelling: nil, form: nil, ngram_total: nil, ngram_local: nil}.to_json).as_h
      if words.size < Rules.score("minimum_tokens").as_i
        result["note"] = JSON::Any.new("too little prose")
        return JSON::Any.new(result)
      end
      lower = words.map(&.downcase)
      declared = source.metadata["lang"]?.try { |v| v.as_s? || v.as_a?.try(&.first?.try(&.as_s?)) }.try(&.split('-').first.downcase)
      detected = models.keys.max_by { |code| models[code].function_share(lower) }
      detected = nil if models[detected].function_share(lower) < Rules.score("detection_share").as_f
      code = models.has_key?(declared) ? declared : detected
      result["lang_declared"] = JSON::Any.new(declared)
      result["lang_detected"] = JSON::Any.new(detected)
      unless code
        result["note"] = JSON::Any.new("no tables for #{declared || "the detected language"}")
        return JSON::Any.new(result)
      end
      result["lang"] = JSON::Any.new(code)
      languages[source.path] = code
      tally = Hash(String, Int32).new(0)
      lower.each { |token| tally[token] += 1 if token.size > 1 }
      vectors[source.path] = Scores.band(tally)
      result["band_terms"] = JSON::Any.new(vectors[source.path].size.to_i64)
      model = models[code]
      checkable = words.select { |word| word.size > 1 && word != word.upcase }
      result["spelling"] = JSON::Any.new((100.0 * checkable.count { |word| model.spelled(word) } / checkable.size).round.to_i64) unless checkable.empty?
      letters = Hash(String, Float64).new(0.0)
      lengths = Hash(String, Float64).new(0.0)
      lower.each do |word|
        word.each_char { |char| letters[char.to_s] += 1 }
        lengths[Math.min(24, word.size).to_s] += 1.0 / lower.size
      end
      total = letters.values.sum
      letters.transform_values! { |value| value / total }
      reference_letters = model.profile["letters"].as_h.transform_values(&.as_f)
      reference_lengths = {} of String => Float64
      model.profile["lengths"].as_a.each_with_index { |value, i| reference_lengths[(i + 1).to_s] = value.as_f }
      function_reference = model.profile["function_share"].as_f
      values = {"letters" => -Scores.variation(letters, reference_letters), "lengths" => -Scores.variation(lengths, reference_lengths), "function" => -(model.function_share(lower) - function_reference).abs / function_reference, "known" => lower.count { |word| model.ids.has_key?(word) } / lower.size, "integrity" => prose_blocks == 0 ? 0.0 : -fragments / prose_blocks}
      components = {} of String => Int32
      values.each do |key, value|
        bounds = Rules.score("bounds")[key].as_a.map(&.as_f)
        components[key] = (100 * ((value - bounds[0]) / (bounds[1] - bounds[0])).clamp(0.0, 1.0)).round.to_i
      end
      form = components.sum { |key, value| value * Rules.score("weights")[key].as_f }.round.to_i64
      result["form"] = JSON::Any.new(form)
      result["form_detail"] = JSON.parse(components.to_json)
      odds = pairs.map { |a, b| model.odds(a, b) }
      unless odds.empty?
        result["ngram_total"] = JSON::Any.new(Scores.likelihood(odds.sum / odds.size).to_i64)
        window, stride = Rules.score("window").as_i, Rules.score("stride").as_i
        means = odds.size <= window ? [odds.sum / odds.size] : (0..odds.size - window).step(stride).map { |start| odds[start, window].sum / window }.to_a
        means.sort!
        position = (means.size - 1) * Rules.score("local_percentile").as_f
        low = position.floor.to_i
        percentile = means[low] + (means[Math.min(low + 1, means.size - 1)] - means[low]) * (position - low)
        result["ngram_local"] = JSON::Any.new(Scores.likelihood(percentile).to_i64)
      end
      JSON::Any.new(result)
    end
  end
end
