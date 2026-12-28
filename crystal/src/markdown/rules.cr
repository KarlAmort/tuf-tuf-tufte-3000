require "json"
require "digest/sha256"

module HouseMarkdown
  module Rules
    INDENT  = 3 # spaces, everywhere; not a setting
    SOURCE  = {{ read_file("#{__DIR__}/rules.json") }}
    DATA    = JSON.parse(SOURCE)
    VERSION = DATA["version"].as_s
    DIGEST  = Digest::SHA256.hexdigest(SOURCE)
    SCORER  = Digest::SHA256.hexdigest({{ read_file("#{__DIR__}/scores.cr") + read_file("#{__DIR__}/source.cr") }})

    def self.schema(name : String) : JSON::Any
      DATA["schema"][name]
    end

    def self.words(name : String) : Array(String)
      schema(name).as_a.map(&.as_s)
    end

    def self.score(name : String) : JSON::Any
      DATA["scores"][name]
    end
  end

  record Diagnostic, path : String, code : String, line : Int32, message : String, column : Int32 = 1 do
    include JSON::Serializable
  end

  class Invalid < Exception
  end
end
