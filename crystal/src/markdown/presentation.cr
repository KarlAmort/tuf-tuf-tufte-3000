require "./contract"

module HouseMarkdown
  class Contract
    def local(path : String, label : String) : Nil
      uri = URI.parse(path)
      demand(uri.scheme.nil? && uri.host.nil? && !path.starts_with?("//") && !path.includes?('\\'), "#{label} must be local")
    end

    def presentation(meta : Hash(String, YAML::Any)) : Nil
      if value = meta["lang"]?
        if text = value.as_s?
          value = YAML.parse(JSON.parse(text).to_json) if text.starts_with?('[')
        end
        languages = value.as_a? || [value]
        demand(!languages.empty? && languages.all? { |entry| entry.as_s?.try(&.matches?(/\A[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*\z/)) == true }, "Invalid language list")
      end
      if value = meta["base"]?
        base = value.to_s
        local(base, "base")
        demand(base.starts_with?('/') && URI.parse(base).path == base && !base.split('/').includes?(".."), "base must be an absolute local path")
      end
      local(value.to_s, "root") if value = meta["root"]?
      if value = meta["assets"]?
        value.to_s.split.each do |path|
          local(path, "asset")
          demand(%w[.css .js].includes?(File.extname(path)), "Asset is neither .css nor .js")
        end
      end
      if value = meta["nav"]?
        if entries = value.as_h?
          entries.each do |key, path|
            demand(key.as_s?.try(&.strip.empty?) == false, "Navigation label must be nonempty text")
            local(path.to_s, "nav")
          end
        else
          value.to_s.split.each { |path| local(path, "nav") }
        end
      end
      demand(Rules.words("editions").includes?(value.to_s), "Unknown edition #{value}") if value = meta["edition"]?
      demand(value.to_s.matches?(/\A[1-9]\z/), "Columns must be 1–9") if value = meta["columns"]?
    end
  end
end
