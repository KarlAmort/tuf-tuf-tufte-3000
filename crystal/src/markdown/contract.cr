require "uri"
require "./source"
require "./identity"
require "./identifiers"

module HouseMarkdown
  class Contract
    @pipelines = {} of String => JSON::Any
    @sections = Set(String).new

    def demand(condition : Bool, message : String) : Nil
      raise Invalid.new(message) unless condition
    end

    def object(data : JSON::Any, label : String) : Hash(String, JSON::Any)
      data.as_h? || raise Invalid.new("#{label} must be an object")
    end

    def array(data : JSON::Any, key : String, label : String) : Array(JSON::Any)
      data[key]?.try(&.as_a?) || raise Invalid.new("#{label}.#{key} must be an array")
    end

    def string(data : JSON::Any, key : String) : String
      data[key]?.try(&.as_s?) || ""
    end

    def visible(data : JSON::Any, keys : Array(String), label : String) : Nil
      keys.each { |key| demand(!string(data, key).strip.empty?, "#{label}.#{key} must be visible text") }
    end

    def keys(data : JSON::Any, allowed : Array(String), label : String, ordered : Bool = false) : Nil
      actual = object(data, label).keys
      unknown = actual - allowed
      demand(unknown.empty?, "Unknown #{label} keys: #{unknown.join(", ")}")
      demand(actual == allowed.select { |key| actual.includes?(key) }, "#{label} keys are out of canonical order") if ordered
    end

    def number(value : JSON::Any) : Float64?
      value.as_f? || value.as_i64?.try(&.to_f64)
    end

    def boolean(data : JSON::Any, key : String, required : Bool = false) : Nil
      value = data[key]?
      demand(value.try(&.raw).is_a?(Bool), "#{key} must be true or false") if required || (value && !value.raw.nil?)
    end

    def relative(path : String) : Bool
      !path.starts_with?('/') && !path.includes?('\\') && !path.split('/').includes?("..") && URI.parse(path).scheme.nil?
    end

    def metadata(source : Source, profile : String) : Nil
      meta = source.metadata
      if profile.in?("literature", "identified")
        %w[media_type title].each { |key| demand(meta.has_key?(key), "Literature declares #{key} in its front matter") }
        title = meta["title"]?.try(&.as_s?)
        person = meta["author"]?.try(&.as_s?)
        issues = Identity.problems(title, person)
        issues << "book author is missing; identification is required" if meta["media_type"]?.try(&.as_s?) == "book" && !meta.has_key?("author")
        if identity = (Identity.page(source.body, meta["title"]?.try(&.as_s?) || "") || Identity.page(source.body, File.basename(source.path, File.extname(source.path))) || Identity.swap(File.basename(source.path, File.extname(source.path)), meta["title"]?.try(&.as_s?), meta["author"]?.try(&.as_s?)))
          issues << "title and author disagree with the corroborated title page" unless title == identity[0] && person == identity[1]
        end
        case
        when authors = meta["author"]?.try(&.as_a?)
          names = authors.compact_map(&.as_s?)
          issues << "authors must be meaningful canonical names" unless names.size == authors.size && names.all? { |name| !Identity.placeholder?(name) && Identity.author(name) == name }
          issues << "authors must not contain duplicates" unless names.uniq { |name| Identity.key(name) }.size == names.size
        when meta.has_key?("author") && person.nil?
          issues << "author must be text or a list of names"
        end
        if rating = meta["rating"]?
          issues << "rating must be an integer from 1 to 9" unless rating.as_i64?.try(&.in?(1..9))
        end
        issues.concat(Identifiers.problems(meta)) if profile == "identified"
        demand(issues.empty?, issues.join("; "))
        return
      end
      return if source.skill? || profile.in?("skill", "platform")
      pipeline = source.pipeline?
      allowed = Rules.words(pipeline ? "pipeline_meta_keys" : "document_meta_keys")
      demand((meta.keys - allowed).empty?, "unknown front matter #{(meta.keys - allowed).join(", ")}")
      if pipeline
        missing = Rules.words("pipeline_required") - meta.keys
        demand(missing.empty?, "Missing pipeline front matter: #{missing.join(", ")}")
        headings = source.body.lines.select(&.starts_with?("# ")).map(&.lchop("# "))
        demand(headings == [meta["title"].to_s], "pipeline title and its sole body H1 must be identical")
      end
      presentation(meta)
      meta.each do |key, value|
        case
        when key == "markdown"
          raw = value.raw
          demand((raw.is_a?(Int64) || raw.is_a?(Float64)) && raw.to_s.to_f64? == Rules::VERSION.to_f64, "Markdown must declare source version #{Rules::VERSION}")
        when key == "nav"
          map = value.as_h?
          demand(value.raw.is_a?(String) || value.raw.is_a?(Int64) || (!map.nil? && map.all? { |k, v| k.raw.is_a?(String) && v.raw.is_a?(String) }), "nav must be local paths or a text-to-path mapping")
        when !pipeline && (Rules.words("library_meta_keys").includes?(key) || (key == "title" && value.raw.nil?))
          demand(scalar?(value) || value.as_a?.try(&.all? { |item| scalar?(item) }) == true, "#{key} must be a scalar or list of scalars")
        when pipeline && (Rules.words("pipeline_records") + Rules.words("pipeline_objects") + Rules.words("pipeline_lists")).includes?(key)
          item = JSON.parse(value.to_json)
          if text = value.as_s?
            item = JSON.parse(text) if text.starts_with?('{') || text.starts_with?('[')
          end
          valid = case
                  when Rules.words("pipeline_records").includes?(key)
                    !!item.as_h? || item.as_a?.try(&.all? { |v| !!v.as_h? }) == true
                  when Rules.words("pipeline_objects").includes?(key)
                    !!item.as_h?
                  else
                    !!item.as_s? || item.as_a?.try(&.all? { |v| !!v.as_s? }) == true
                  end
          demand(valid, "#{key} has an invalid pipeline metadata shape")
          metadata_value(item, key)
        else
          demand(value.raw.is_a?(String) || value.raw.is_a?(Int64), "#{key} must be a string or integer")
        end
      end
    end

    def scalar?(value : YAML::Any) : Bool
      !value.raw.is_a?(Array) && !value.raw.is_a?(Hash)
    end

    def metadata_value(value : JSON::Any, label : String) : Nil
      case raw = value.raw
      when String
        demand(!raw.empty?, "#{label} must not be empty")
      when Int64
      when Array
        demand(!raw.empty?, "#{label} must not be empty")
        raw.each { |item| metadata_value(item, label) }
      when Hash
        demand(!raw.empty?, "#{label} must not be empty")
        raw.each { |key, item| demand(!key.empty?, "#{label} keys must be nonempty"); metadata_value(item, label) }
      else
        raise Invalid.new("#{label} contains an unsupported metadata value")
      end
    end

    def control(kind : String, data : JSON::Any, body : String) : Nil
      keys(data, Rules.schema("control_keys")[kind].as_a.map(&.as_s), kind, true)
      demand(data.to_json == body, "#{kind} payload must be canonical one-line JSON")
      case
      when kind == "button"
        demand(string(data, "action").matches?(/\A[a-z]+\z/), "Button action must be one lower-case verb")
        demand(string(data, "item").matches?(/\A[\p{L}\p{N} -]*\z/), "Button item must contain words only")
        demand(Rules.words("button_actions").includes?(string(data, "action")), "Button action is absent from shortcuts/choices.json")
        uri = data["uri"]?.try(&.as_s?) || "#"
        scheme = URI.parse(uri).scheme
        demand(!uri.starts_with?("//") && (scheme.nil? || %w[http https mailto].includes?(scheme)), "Button URI must be local, HTTP(S), or mailto")
      when kind == "disclosure"
        visible(data, ["summary"], kind)
        boolean(data, "open")
      else
        demand(string(data, "name").matches?(/\A[a-z][a-z0-9_-]*\z/i), "Control name must start with a letter")
        visible(data, ["label"], kind)
        boolean(data, "required")
        if kind == "textfield"
          type = data["type"]?.try(&.as_s?) || "text"
          demand(%w[text email password url tel number date time].includes?(type), "Invalid textfield type")
        end
        if kind.in?("select", "choice")
          rows = array(data, "options", kind)
          demand(!rows.empty?, "#{kind}.options must be nonempty")
          rows.each do |row|
            demand(object(row, "option").keys == %w[value label], "Option needs value and label, in that order")
            %w[value label].each { |key| demand(!row[key].to_s.empty?, "Option #{key} must not be empty") }
          end
          demand(%w[checkbox radio].includes?(string(data, "type")), "choice.type must be checkbox or radio") if kind == "choice"
        end
      end
    end

    def embed(data : JSON::Any, body : String) : Nil
      keys(data, %w[kind uri local original representations], "embed", true)
      demand(data.to_json == body, "embed payload must be canonical one-line JSON")
      demand(Rules.words("embed_kinds").includes?(string(data, "kind")), "Invalid embed.kind")
      if uri = data["uri"]?
        demand(uri.as_s?.try(&.matches?(/\A[a-z][a-z0-9+.-]*:/i)) == true, "embed.uri must be an absolute URI") unless uri.raw.nil?
      end
      if local = data["local"]?
        demand(local.as_s?.try { |path| relative(path) } == true, "embed.local must be a safe relative path") unless local.raw.nil?
      end
      original = data["original"]? || raise Invalid.new("embed.original must be an object")
      keys(original, %w[element id classes attributes alt label caption text], "embed.original", true)
      if representations = data["representations"]?
        readings = representations.as_a? || raise Invalid.new("embed.representations must be an array")
        readings.each do |reading|
          keys(reading, Rules.words("embed_reading_keys"), "embed representation", true)
          demand(Rules.words("embed_text_kinds").includes?(string(reading, "kind")), "Invalid embed representation kind")
          demand(!string(reading, "source").empty? && (string(reading, "text").empty? != string(reading, "error").empty?), "embed representation needs source and exactly one of text or error")
        end
      end
    end

    def chart(kind : String, data : JSON::Any) : Nil
      demand(Rules.words("chart_types").includes?(kind), "Unknown chart type #{kind}")
      object(data, "chart")
      case kind
      when "line"
        array(data, "series", kind).each do |row|
          demand(!!row["name"]?, "Line series needs a name")
          color(row)
          array(row, "points", "line").each { |point| demand(point.as_a?.try(&.size) == 2, "Line point must be [x,y]") }
        end
      when "dotdash"
        array(data, "points", kind).each { |point| demand(point.as_a?.try(&.size) == 2, "Dotdash point must be [x,y]") }
      when "slope"
        demand(array(data, "columns", kind).size == 2, "Slope needs two columns")
        array(data, "rows", kind).each { |row| demand(!!row["name"]? && array(row, "values", "slope row").size == 2, "Slope row needs name and two values") }
      when "sparkline"
        array(data, "values", kind)
      when "bar", "pie"
        items = (data["items"]? || data["slices"]?).try(&.as_a?) || raise Invalid.new("#{kind}.items must be an array")
        items.each { |row| demand(!!row.as_h? && !!row["name"]? && !!row["value"]?, "#{kind} item needs name and value") }
      when "sankey"
        nodes = array(data, "nodes", kind)
        array(data, "links", kind).each do |link|
          row = link.as_a? || raise Invalid.new("Sankey link must be an array")
          demand(row.size >= 3, "Sankey link needs from, to, value")
          row.first(2).each { |id| demand(id.as_i64?.try { |i| i >= 0 && i < nodes.size } == true, "Sankey link names a missing node") }
          color(row[3]) if row.size > 3
        end
      end
    end

    def color(data : JSON::Any) : Nil
      if value = data["color"]?
        demand(Rules.words("color_tokens").includes?(value.as_s? || ""), "Color is not a house token")
      end
    end

    def automaton(data : JSON::Any) : Nil
      states = array(data, "states", "automaton")
      edges = array(data, "edges", "automaton")
      ids = states.map { |state| state["id"] }
      demand(ids.includes?(data["start"]), "Automaton start names a missing state")
      demand((array(data, "accepting", "automaton") - ids).empty?, "Automaton accepting names missing states")
      (states + edges).each do |item|
        demand(!!item["of"]? && Rules.words("automaton_roles").includes?(string(item, "role")), "Automaton entries need of and role")
      end
      edges.each { |edge| demand(ids.includes?(edge["from"]) && ids.includes?(edge["to"]), "Automaton edge names a missing state") }
    end
  end
end
