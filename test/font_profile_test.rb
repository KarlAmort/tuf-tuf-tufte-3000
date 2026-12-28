# frozen_string_literal: true

require "minitest/autorun"
require "open3"
require "openssl"
require "pathname"
require "rexml/document"
require "tmpdir"

class FontProfileTest < Minitest::Test
   ROOT = Pathname.new(__dir__).join("..").realpath
   SOURCE = Pathname.new(ENV.fetch("TUF_FONT_SOURCE", ROOT.join("discofont-3000/mac/variable.ttf").to_s)).freeze
   FACES = {
      "thin" => [100, 0],
      "light" => [300, 0],
      "retina" => [375, 0],
      "book" => [450, 0],
      "bold" => [700, 0],
      "black" => [900, 0],
      "thin-oblique" => [100, -16],
      "light-oblique" => [300, -16],
      "retina-oblique" => [375, -16],
      "book-oblique" => [450, -16],
      "bold-oblique" => [700, -16],
      "black-oblique" => [900, -16]
   }.freeze

   def style(face)
      face.split("-").map(&:capitalize).join(" ")
   end

   def tables(font)
      count = font.byteslice(4, 2).unpack1("n")
      Array.new(count) { |index| font.byteslice(12 + (index * 16), 4) }
   end

   def values(dict)
      elements = dict.elements.to_a
      elements.each_index.select { elements[_1].name == "key" }.to_h { |index| [elements[index].text, elements[index + 1]] }
   end

   def metadata(font, directory, face)
      path = Pathname.new(directory).join("#{face}.ttf")
      path.binwrite(font)
      xml, errors, result = Open3.capture3("fonttools", "ttx", "-q", "-t", "name", "-t", "OS/2", "-t", "head", "-t", "post", "-o", "-", path.to_s)
      assert result.success?, errors
      REXML::Document.new(xml)
   end

   def test_profile_contains_the_complete_static_truetype_family
      skip "the licensed font is not here: #{SOURCE}" unless SOURCE.file?

      Dir.mktmpdir("font-profile-test-") do |directory|
         stdout, stderr, status = Open3.capture3({ "TUF_FONT_SOURCE" => SOURCE.to_s }, RbConfig.ruby, ROOT.join("discofont-3000/font-profile").to_s, directory)
         assert status.success?, "#{stdout}\n#{stderr}"

         output = Pathname.new(directory).join("discofont-3000.mobileconfig")
         assert_equal 0o644, output.stat.mode & 0o777
         signed = OpenSSL::PKCS7.new(output.binread)
         assert signed.verify([], OpenSSL::X509::Store.new, nil, OpenSSL::PKCS7::NOVERIFY)
         document = REXML::Document.new(signed.data)
         root = values(REXML::XPath.first(document, "/plist/dict"))
         assert_equal "discofont-3000", root.fetch("PayloadDisplayName").text
         assert_equal "Configuration", root.fetch("PayloadType").text
         assert_equal "1", root.fetch("TargetDeviceType").text

         payloads = REXML::XPath.match(document, "/plist/dict/array/dict")
         assert_equal FACES.length, payloads.length
         identifiers = []
         postscripts = []
         payloads.zip(FACES).each do |payload, (face, (weight, slant))|
            fields = values(payload)
            label = style(face)
            assert_equal "com.apple.font", fields.fetch("PayloadType").text
            assert_equal "discofont-3000 #{label}.ttf", fields.fetch("Name").text
            identifiers << fields.fetch("PayloadIdentifier").text

            font = fields.fetch("Font").text.unpack1("m")
            assert_equal "\x00\x01\x00\x00".b, font.byteslice(0, 4)
            assert_includes tables(font), "glyf"
            assert_empty tables(font) & %w[fvar gvar HVAR MVAR avar]
            data = metadata(font, directory, face)
            refute_includes data.to_s, "🪩"

            names = REXML::XPath.match(data, "//namerecord").to_h { [_1.attributes.fetch("nameID").value.to_i, _1.text.to_s.strip] }
            assert_equal "discofont-3000", names.fetch(16)
            assert_equal label, names.fetch(17)
            assert_equal "discofont-3000 #{label}", names.fetch(4)
            postscripts << names.fetch(6)

            os2 = REXML::XPath.first(data, "//OS_2")
            assert_equal weight.to_s, REXML::XPath.first(os2, "usWeightClass").attributes.fetch("value").value
            selection = REXML::XPath.first(os2, "fsSelection").attributes.fetch("value").value.delete(" ").to_i(2)
            assert_equal slant.negative?, (selection & 0x0001).positive?
            assert_equal slant.negative?, (selection & 0x0200).positive?
            assert_equal weight >= 700, (selection & 0x0020).positive?
            assert_equal(weight == 450 && !slant.negative?, (selection & 0x0040).positive?)
            assert (selection & 0x0080).positive?
            assert (selection & 0x0100).positive?

            mac = REXML::XPath.first(data, "//head/macStyle").attributes.fetch("value").value.delete(" ").to_i(2)
            assert_equal weight >= 700, (mac & 0x0001).positive?
            assert_equal slant.negative?, (mac & 0x0002).positive?
            assert_equal slant.to_f.to_s, REXML::XPath.first(data, "//post/italicAngle").attributes.fetch("value").value
         end
         assert_equal identifiers, identifiers.uniq
         assert_equal postscripts, postscripts.uniq
      end
   end
end
