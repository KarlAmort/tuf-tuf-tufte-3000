require "compress/zlib"
require "./scores"

@[Link("sqlite3")]
lib MarkdownSQLite
  fun open = sqlite3_open(filename : UInt8*, db : Void**) : Int32
  fun close = sqlite3_close(db : Void*) : Int32
  fun exec = sqlite3_exec(db : Void*, sql : UInt8*, callback : Void*, context : Void*, error : UInt8**) : Int32
  fun prepare = sqlite3_prepare_v2(db : Void*, sql : UInt8*, size : Int32, statement : Void**, tail : UInt8**) : Int32
  fun step = sqlite3_step(statement : Void*) : Int32
  fun finalize = sqlite3_finalize(statement : Void*) : Int32
  fun column_text = sqlite3_column_text(statement : Void*, column : Int32) : UInt8*
  fun column_blob = sqlite3_column_blob(statement : Void*, column : Int32) : UInt8*
  fun column_bytes = sqlite3_column_bytes(statement : Void*, column : Int32) : Int32
  fun errmsg = sqlite3_errmsg(db : Void*) : UInt8*
end

module HouseMarkdown
  class Index
    @db = Pointer(Void).null

    def initialize(path : String)
      Dir.mkdir_p(File.dirname(File.expand_path(path)))
      result = MarkdownSQLite.open(path, pointerof(@db))
      raise Invalid.new("Cannot open tally index #{path}") unless result == 0
      execute("PRAGMA busy_timeout=5000")
      execute("CREATE TABLE IF NOT EXISTS tallies (path TEXT PRIMARY KEY, sha256 TEXT NOT NULL, lang TEXT, version TEXT NOT NULL, tokens INTEGER, result TEXT NOT NULL, vector BLOB)")
    end

    def finalize
      MarkdownSQLite.close(@db) unless @db.null?
    end

    def self.quote(value : String) : String
      "'#{value.gsub("'", "''")}'"
    end

    def execute(sql : String) : Nil
      status = MarkdownSQLite.exec(@db, sql, Pointer(Void).null, Pointer(Void).null, Pointer(Pointer(UInt8)).null)
      raise Invalid.new(String.new(MarkdownSQLite.errmsg(@db))) unless status == 0
    end

    def rows(sql : String, & : Tuple(String, String, String, String) ->) : Nil
      statement = Pointer(Void).null
      status = MarkdownSQLite.prepare(@db, sql, -1, pointerof(statement), Pointer(Pointer(UInt8)).null)
      raise Invalid.new(String.new(MarkdownSQLite.errmsg(@db))) unless status == 0
      begin
        while (status = MarkdownSQLite.step(statement)) == 100
          texts = (0..2).map do |index|
            pointer = MarkdownSQLite.column_text(statement, index)
            pointer.null? ? "" : String.new(pointer)
          end
          size = MarkdownSQLite.column_bytes(statement, 3)
          blob = MarkdownSQLite.column_blob(statement, 3)
          vector = size == 0 ? "{}" : Compress::Zlib::Reader.open(IO::Memory.new(Bytes.new(blob, size)), &.gets_to_end)
          yield({texts[0], texts[1], texts[2], vector})
        end
        raise Invalid.new(String.new(MarkdownSQLite.errmsg(@db))) unless status == 101
      ensure
        MarkdownSQLite.finalize(statement)
      end
    end

    def cached(path : String, digest : String, version : String) : Tuple(JSON::Any, Hash(String, Int32))?
      found = nil.as(Tuple(JSON::Any, Hash(String, Int32))?)
      rows("SELECT path, lang, result, vector FROM tallies WHERE path=#{Index.quote(path)} AND sha256=#{Index.quote(digest)} AND version=#{Index.quote(version)}") do |row|
        found = {JSON.parse(row[2]), JSON.parse(row[3]).as_h.transform_values(&.as_i)}
      end
      found
    end

    def store(result : JSON::Any, vector : Hash(String, Int32), version : String) : Nil
      compressed = IO::Memory.new
      Compress::Zlib::Writer.open(compressed) { |io| io << vector.to_json }
      values = [result["path"].as_s, result["sha256"].as_s, result["lang"].as_s? || "", version, result["tokens"].to_s, result.to_json].map { |value| Index.quote(value) }
      execute("INSERT OR REPLACE INTO tallies VALUES (#{values.join(',')},X'#{compressed.to_slice.hexstring}')")
    end
  end
end
