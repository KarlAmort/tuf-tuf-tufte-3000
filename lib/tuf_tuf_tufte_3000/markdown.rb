# frozen_string_literal: true

require "monitor"

module TufTufTufte3000
   # Reads and writes the canonical Markdown metadata envelope.
   module Markdown
      class Error < StandardError; end

      TRANSFORM = File.join(ROOT, "transform").freeze
      LOCK = Monitor.new

      module_function

      def fragment(source)
         transformer.fragment(source.to_s)
      rescue ::TufTufTufte::Error => e
         raise Error, e.message
      end

      def page(source)
         transformer.page(source.to_s)
      rescue ::TufTufTufte::Error => e
         raise Error, e.message
      end

      # Refusals as { code:, line:, message: }; an empty list means the source renders.
      def check(source)
         transformer.check(source.to_s).map { |row| { code: row["code"], line: row["line"], message: row["message"] } }
      rescue ::TufTufTufte::Error => e
         raise Error, e.message
      end

      def front_matter(source)
         transformer.front_matter(source.to_s)
      rescue ::TufTufTufte::Error => e
         raise Error, e.message
      end

      def metadata(source)
         transformer.metadata(source.to_s)
      end

      def envelope(meta)
         transformer.envelope(meta)
      end

      def transformer
         return ::TufTufTufte if defined?(::TufTufTufte)

         LOCK.synchronize do
            load TRANSFORM unless defined?(::TufTufTufte)
         end
         ::TufTufTufte
      end
      private_class_method :transformer
   end
end
