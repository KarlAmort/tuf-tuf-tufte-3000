require "exception/lib_unwind"
require "./markdown/check"
require "./markdown/scope"
require "./markdown/model"

# The checker without files, for obsidian/checker.js; built by script/markdown-wasm.
# Crystal cannot raise on wasm32: LLVM's Emscripten lowering routes every guarded call
# through JavaScript, which throws and catches there (crystal/wasm.c, obsidian/checker.js).
lib LibHost
  fun tuf_throw(exception : Void*) : NoReturn
  fun tuf_answer(text : UInt8*, size : Int32) : Void
  fun __wasm_call_ctors : Void
end

@[Raises]
fun __crystal_raise(exception : Void*) : NoReturn
  LibHost.tuf_throw(exception)
end

fun __crystal_get_exception(exception : Void*) : UInt64
  exception.as(LibUnwind::Exception*).value.exception_object.address.to_u64
end

def raise(exception : Exception) : NoReturn
  unwind = Pointer(LibUnwind::Exception).malloc
  unwind.value.exception_object = exception.as(Void*)
  unwind.value.exception_type_id = exception.crystal_type_id
  __crystal_raise(unwind.as(Void*))
end

# Only the version, and the proof of the model profile, are hashed: neither leaves this module
class Digest::SHA256
  def self.hexdigest(data : String) : String
    ""
  end
end

module HouseMarkdown
  module Wasm
    def self.check(text : String, path : String, profile : String) : Array(Diagnostic)
      raise ArgumentError.new("Unknown profile #{profile}") unless Policy::PROFILES.includes?(profile)
      Check.run(Source.new(text, path), profile)
    rescue error : ArgumentError | Invalid | JSON::ParseException | TypeCastError | KeyError
      [Diagnostic.new("", "SETUP", 1, error.message.to_s)]
    end

    # CLI#file with --fix, on a string
    def self.fix(text : String, path : String, profile : String) : Tuple(String, Array(Diagnostic))
      return {text, check(text, path, profile)} unless Policy::PROFILES.includes?(profile)
      if profile == "model"
        candidate, _ = Model.new(text).run
        raise Invalid.new("Model formatter did not converge") unless Model.new(candidate).run[0] == candidate
        return {candidate, [] of Diagnostic}
      end
      source = Source.new(text, path)
      candidate = Format.run(source, profile)
      parsed = Source.new(candidate, path)
      raise Invalid.new("Formatter did not converge") unless Format.run(parsed, profile) == candidate
      findings = Check.run(parsed, profile)
      return {text, findings} if candidate == text
      return {candidate, findings} if findings.none? { |row| row.code.in?("CONTRACT", "TUF010", "TUF020", "ENCODING") }
      tagged = Marks.convert(source)
      {tagged.text, Check.run(tagged, profile)}
    rescue error : Invalid
      {text, [Diagnostic.new(path, "FORMAT", 1, error.message.to_s)]}
    rescue error : TypeCastError | JSON::ParseException | KeyError | ArgumentError
      {text, [Diagnostic.new(path, "CONTRACT", 1, error.message.to_s)]}
    end

    def self.run(request : String) : String
      correct, text, path, profile = Tuple(Bool, String, String, String).from_json(request)
      return check(text, path, profile).to_json unless correct
      text, diagnostics = fix(text, path, profile)
      {text: text, diagnostics: diagnostics}.to_json
    end
  end
end

fun tuf_start : Void
  LibHost.__wasm_call_ctors
  name = "markdown".to_unsafe
  GC.init
  Crystal.init_runtime
  Crystal.main_user_code(1, pointerof(name))
end

fun tuf_run(request : UInt8*, size : Int32) : Void
  answer = HouseMarkdown::Wasm.run(String.new(request, size))
  LibHost.tuf_answer(answer.to_unsafe, answer.bytesize)
end
