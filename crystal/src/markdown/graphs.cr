require "./contract"

module HouseMarkdown
  class Contract
    def unique_strings(rows : Array(JSON::Any), key : String, label : String) : Array(String)
      ids = rows.map { |row| string(row, key) }
      demand(ids.none?(&.empty?) && ids.uniq == ids, "#{label} #{key}s must be unique nonempty strings")
      ids
    end

    def shape(value : JSON::Any, label : String) : Nil
      visible(value, %w[name kind dimensions extent range sample], label)
      demand(Rules.words("pipeline_kinds").includes?(string(value, "kind")), "Unknown pipeline shape kind")
    end

    def pipeline(data : JSON::Any) : Nil
      case
      when reference = data["ref"]?
        keys(data, %w[ref focus cut], "pipeline reference")
        original = @pipelines[reference.as_s]? || raise Invalid.new("pipeline.ref names no earlier pipeline")
        merged = original.as_h.dup
        merged["focus"] = data["focus"]? || JSON::Any.new(nil)
        merged["cut"] = data["cut"]? || original["cut"]
        data = JSON::Any.new(merged)
      when id = data["id"]?
        demand(!@pipelines.has_key?(id.as_s), "Duplicate pipeline id")
        @pipelines[id.as_s] = data
      end
      nodes = array(data, "nodes", "pipeline")
      edges = array(data, "edges", "pipeline")
      ids = unique_strings(nodes, "id", "pipeline node")
      nodes.each do |node|
        visible(node, Rules.words("pipeline_node_text"), "pipeline node")
        demand(string(node, "section").matches?(/\A#[a-z0-9][a-z0-9-]*\z/), "Pipeline section must be a local heading link")
        parent = node["parent"]?.try(&.as_s?)
        demand(ids.includes?(parent), "Pipeline parent names a missing node") if parent
        children = nodes.select { |candidate| candidate["parent"]?.try(&.as_s?) == string(node, "id") }
        if children.empty?
          visible(node, %w[operation spec], "pipeline leaf")
          %w[input output].each { |key| shape(node[key], "pipeline leaf #{key}") }
        else
          demand((node.as_h.keys & Rules.words("pipeline_leaf_keys")).empty?, "Pipeline compound nodes derive their leaf fields")
        end
        seen = Set{string(node, "id")}
        while parent
          demand(!seen.includes?(parent), "Pipeline parent cycle")
          seen << parent
          parent = nodes.find { |candidate| string(candidate, "id") == parent }.try(&.["parent"]?).try(&.as_s?)
        end
      end
      demand(ids.includes?(string(data, "focus")), "pipeline.focus must name one node")
      cuts = object(data["cuts"], "pipeline.cuts")
      demand(cuts.all? { |key, value| !key.empty? && value.as_s?.try(&.empty?) == false }, "pipeline.cuts must name its views")
      cut = string(data, "cut")
      demand(cuts.has_key?(cut), "pipeline.cut must name a view")
      unique_strings(edges, "id", "pipeline edge")
      edges.each do |edge|
        visible(edge, %w[id from to data], "pipeline edge")
        demand(ids.includes?(string(edge, "from")) && ids.includes?(string(edge, "to")), "Pipeline edge names a missing node")
        observations = object(edge["observations"], "observations")
        observation = observations[cut]? || observations["invariant"]? || raise Invalid.new("Pipeline edge has no observation for cut #{cut}")
        visible(observation, Rules.words("pipeline_observation_text"), "observation")
        demand(number(observation["magnitude"]).try { |value| value >= 0 } == true, "Observation magnitude must be nonnegative")
        demand(Rules.words("pipeline_statuses").includes?(string(observation, "status")), "Invalid observation status")
      end
    end

    def promptmap(body : String) : Nil
      entries = body.lines.reject(&.strip.empty?).map { |line| JSON.parse(line) }
      demand(!entries.empty?, "promptmap is empty")
      ids = entries.map(&.["id"].as_i64)
      demand(ids.all? { |id| id > 0 } && ids.uniq == ids, "Prompt IDs must be unique positive integers")
      node_ids = @pipelines.values.flat_map { |value| array(value, "nodes", "pipeline").map { |node| string(node, "id") } }
      edge_ids = @pipelines.values.flat_map { |value| array(value, "edges", "pipeline").map { |edge| string(edge, "id") } }
      entries.each do |entry|
        visible(entry, ["text"], "prompt")
        pieces = array(entry, "pieces", "prompt")
        demand(!pieces.empty?, "Prompt needs pieces")
        pieces.each do |piece|
          visible(piece, %w[was_bleibt why], "prompt piece")
          span = array(piece, "span", "prompt piece")
          demand(span.size == 2 && span.all? { |value| !!value.as_i64? }, "Prompt span must contain two integers")
          start, stop = span.map(&.as_i64)
          demand(start >= 0 && start < stop && stop <= string(entry, "text").size, "Prompt span is out of bounds")
          target = string(piece, "was_bleibt")
          valid = case target
                  when "self"                    then true
                  when /\Aprompt:(\d+)\z/        then ids.includes?($1.to_i64) && $1.to_i64 > entry["id"].as_i64
                  when /\Anode:(.+)\z/           then node_ids.includes?($1)
                  when /\Aedge:(.+)\z/           then edge_ids.includes?($1)
                  when /\A#[a-z0-9][a-z0-9-]*\z/ then @sections.includes?(target.lchop('#'))
                  else                                false
                  end
          demand(valid, "Prompt piece names an invalid or missing target")
        end
      end
    end

    def simulation(data : JSON::Any) : Nil
      keys(data, %w[query presets], "simulation")
      demand(!string(data, "query").empty?, "simulation.query must be an endpoint path") if data["query"]?
      presets = array(data, "presets", "simulation")
      demand(!presets.empty?, "Simulation needs presets")
      unique_strings(presets, "name", "simulation preset")
      presets.each do |preset|
        keys(preset, %w[name label shape nodes warmup retain prefetch queries replay invaders], "simulation preset")
        visible(preset, %w[label warmup], "simulation preset")
        demand(Rules.words("simulation_shapes").includes?(string(preset, "shape")), "Invalid simulation shape")
        nodes = array(preset, "nodes", "simulation")
        demand(nodes.size >= 2, "Simulation needs at least two nodes")
        unique_strings(nodes, "id", "simulation node")
        nodes.each do |node|
          keys(node, %w[id label scheme wikidata], "simulation node")
          visible(node, ["label"], "simulation node")
          scheme = string(node, "scheme")
          valid = node["wikidata"]?.try(&.as_bool?) == true ? scheme == "Q" : scheme.graphemes.size == 1 && scheme.matches?(/\A\p{Emoji_Presentation}/)
          demand(valid, "Simulation scheme must be one emoji or Q for Wikidata")
        end
        retain = array(preset, "retain", "simulation").map(&.as_s)
        demand((retain - Rules.words("simulation_parts")).empty? && retain.uniq == retain, "Invalid simulation retain parts")
        boolean(preset, "prefetch", true)
        boolean(preset, "invaders")
        demand(!!preset["queries"]? || !!preset["replay"]?, "Simulation needs queries or replay")
        if queries = preset["queries"]?
          if path = queries.as_s?
            demand(relative(path), "simulation.queries must be a safe relative path")
          else
            rows = queries.as_a
            demand(!rows.empty?, "Simulation queries must be nonempty")
            rows.each do |row|
              demand(object(row, "simulation query").keys.sort! == %w[code sparql], "Simulation queries need code and sparql")
              visible(row, %w[code sparql], "simulation query")
            end
          end
        end
        if replay = preset["replay"]?
          demand(relative(replay.as_s), "simulation.replay must be a safe relative path")
        end
      end
    end

    def map(data : JSON::Any) : Nil
      center = array(data, "center", "map")
      demand(center.size == 2 && center.all? { |v| !!number(v) }, "map.center must be [longitude,latitude]")
      demand(!!number(data["zoom"]), "map.zoom must be numeric")
      demand(%w[paper drawn].includes?(string(data, "style")), "map.style must be paper or drawn")
      if tracks = data["tracks"]?
        demand(tracks.as_s? == "index" || !!tracks.as_a?, "map.tracks must be index or an array")
      end
      if profile = data["profile"]?
        demand(profile.as_a.all? { |v| %w[e v].includes?(v.as_s) }, "map.profile may contain only e and v")
      end
    end
  end
end
