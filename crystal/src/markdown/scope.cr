require "./rules"

module HouseMarkdown
  record Scope, ownership : String = "unclassified", profile : String = "document" do
    def writable? : Bool
      Rules::DATA["ownership"]["writable"].as_a.any? { |value| value.as_s == ownership }
    end
  end

  class Policy
    OWNERS   = Rules::DATA["ownership"].as_h.values.compact_map(&.as_a?).flatten.map(&.as_s).uniq!
    PROFILES = Rules::DATA["profiles"].as_a.map(&.as_s)
    getter root : String
    @entries = [] of Tuple(Regex, Scope)

    def initialize(directory : String = Dir.current, config : String? = nil)
      @root = File.expand_path(directory)
      unless config
        loop do
          candidate = File.join(@root, ".markdown.json")
          if File.file?(candidate)
            config = candidate
            break
          end
          parent = File.dirname(@root)
          break if parent == @root
          @root = parent
        end
      end
      if config
        @root = File.dirname(File.expand_path(config))
        data = JSON.parse(File.read(config))
        raise ArgumentError.new("Scope manifest version must be 1") unless data["version"].as_i == 1
        data["scopes"].as_a.each do |entry|
          owner = entry["ownership"].as_s
          profile = entry["profile"]?.try(&.as_s) || "document"
          raise ArgumentError.new("Unknown ownership #{owner}") unless OWNERS.includes?(owner)
          raise ArgumentError.new("Unknown profile #{profile}") unless PROFILES.includes?(profile)
          entry["paths"].as_a.each do |path|
            @entries << {Policy.glob(path.as_s), Scope.new(owner, profile)}
          end
        end
      else
        @root = File.expand_path(directory)
      end
    end

    def self.glob(pattern : String) : Regex
      source = Regex.escape(pattern).gsub("\\*\\*/", "(?:.*/)?").gsub("\\*\\*", ".*").gsub("\\*", "[^/]*").gsub("\\?", "[^/]")
      Regex.new("\\A#{source}\\z")
    end

    def scope(path : String) : Scope
      real = File.realpath(path)
      prefix = File.realpath(root).rstrip('/') + "/"
      return Scope.new unless real.starts_with?(prefix)
      relative = real.lchop(prefix)
      found = Scope.new
      @entries.each { |pattern, scope| found = scope if relative.matches?(pattern) }
      found
    end

    def paths(arguments : Array(String)) : Array(String)
      selected = [] of String
      roots = arguments.empty? ? [root] : arguments
      roots.each do |name|
        path = File.expand_path(name)
        raise ArgumentError.new("Markdown input does not exist: #{path}") unless File.exists?(path)
        case
        when File.directory?(path)
          walk(path, selected, arguments.empty?)
        else
          selected << path
        end
      end
      selected.uniq { |path| File.realpath(path) }.sort!
    end

    private def walk(directory : String, selected : Array(String), implicit : Bool) : Nil
      Dir.each_child(directory) do |name|
        next if name.in?(".git", "node_modules", ".venv", "__pycache__")
        path = File.join(directory, name)
        next if File.symlink?(path)
        case
        when File.directory?(path)
          # A trailing file sentinel lets ** scope exclusions prune trees.
          relative = Path[path].relative_to(root).to_s + "/_scope.md"
          excluded = false
          @entries.each { |pattern, scope| excluded = (scope.ownership == "excluded" || (implicit && scope.ownership.in?("adopted", "vendor", "immutable", "fixture"))) if relative.matches?(pattern) }
          walk(path, selected, implicit) unless excluded
        when File.extname(path).in?(".md", ".markdown") && scope(path).ownership != "excluded"
          owner = scope(path).ownership
          selected << path unless implicit && owner.in?("adopted", "vendor", "immutable", "fixture")
        end
      end
    end
  end
end
