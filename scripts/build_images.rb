#!/usr/bin/env ruby
# frozen_string_literal: true

# Builds responsive derivatives for every image in assets/images.

require "digest"
require "fileutils"
require "json"
require "open3"
require "pathname"

ROOT = Pathname.new(__dir__).join("..").expand_path
SOURCE_DIR = ROOT.join("assets/images")
OUTPUT_DIR = ROOT.join("assets/generated/images")
SITE_MANIFEST_PATH = ROOT.join("_data/site_images.json")
WIDTHS = [400, 800, 1200, 1800, 2400].freeze
GENERATABLE_EXTENSIONS = %w[.avif .jpeg .jpg .png .webp].freeze
PASSTHROUGH_EXTENSIONS = %w[.gif .svg].freeze
SUPPORTED_EXTENSIONS = (GENERATABLE_EXTENSIONS + PASSTHROUGH_EXTENSIONS).freeze
SETTINGS_VERSION = "site-images-v3:webp-q78:jpeg-q82:png-c9:strip"

def fail_with(message)
  warn "Image build failed: #{message}"
  exit 1
end

def run!(*command)
  output, error, status = Open3.capture3(*command)
  fail_with("#{command.first} failed:\n#{error.empty? ? output : error}") unless status.success?
  output.strip
end

def image_dimension(path, field)
  Integer(run!("vipsheader", "-f", field, path.to_s))
rescue ArgumentError
  fail_with("could not read #{field} from #{path.relative_path_from(ROOT)}")
end

def optional_image_dimension(path, field)
  output, = Open3.capture3("vipsheader", "-f", field, path.to_s)
  Integer(output)
rescue ArgumentError
  nil
end

def slug_for(path)
  slug = path.basename(path.extname).to_s.downcase
             .gsub(/[^a-z0-9]+/, "-")
             .gsub(/\A-+|-+\z/, "")
  slug.empty? ? "image" : slug
end

def public_path(path)
  "/#{path.relative_path_from(ROOT)}"
end

def output_options(extension)
  case extension
  when ".jpg", ".jpeg"
    "Q=82,strip,optimize-coding"
  when ".png"
    "compression=9,strip"
  when ".webp"
    "Q=78,strip,effort=4"
  else
    fail_with("no output settings configured for #{extension}")
  end
end

def generate_variant(source, output, width, options)
  return false if output.file?

  FileUtils.mkdir_p(output.dirname)
  temporary_output = output.dirname.join(".#{output.basename}.tmp#{output.extname}")
  begin
    run!(
      "vipsthumbnail",
      source.to_s,
      "--size", "#{width}x",
      "--output", "#{temporary_output}[#{options}]"
    )
    FileUtils.mv(temporary_output, output)
  ensure
    FileUtils.rm_f(temporary_output)
  end
  true
end

def copy_passthrough(source, output)
  return false if output.file?

  FileUtils.mkdir_p(output.dirname)
  temporary_output = output.dirname.join(".#{output.basename}.tmp#{output.extname}")
  begin
    FileUtils.cp(source, temporary_output)
    FileUtils.mv(temporary_output, output)
  ensure
    FileUtils.rm_f(temporary_output)
  end
  true
end

fail_with("vipsthumbnail is not installed; install libvips-tools first") unless system(
  "vipsthumbnail", "--version", out: File::NULL, err: File::NULL
)
fail_with("source directory does not exist: #{SOURCE_DIR}") unless SOURCE_DIR.directory?

def source_files_in(directory)
  Dir.glob(directory.join("**/*")).map { |path| Pathname.new(path) }.select do |path|
    path.file? && SUPPORTED_EXTENSIONS.include?(path.extname.downcase)
  end.sort_by { |path| path.relative_path_from(directory).to_s.downcase }
end

def build_manifest(source_files)
  expected_outputs = []
  generated_count = 0
  manifest = source_files.to_h do |source|
    extension = source.extname.downcase
    source_width = image_dimension(source, "width")
    source_height = image_dimension(source, "height")
    orientation = optional_image_dimension(source, "orientation")
    source_width, source_height = source_height, source_width if orientation && orientation.between?(5, 8)
    name = source.basename(source.extname).to_s.tr("-_", " ")

    source_path = public_path(source)
    entry = {
      "name" => name,
      "width" => source_width,
      "height" => source_height
    }
    fingerprint = Digest::SHA256.hexdigest(
      "#{Digest::SHA256.file(source).hexdigest}:#{SETTINGS_VERSION}"
    )[0, 10]
    slug = slug_for(source)

    unless GENERATABLE_EXTENSIONS.include?(extension)
      passthrough = OUTPUT_DIR.join("#{slug}-#{fingerprint}#{extension}")
      generated_count += 1 if copy_passthrough(source, passthrough)
      expected_outputs << passthrough
      entry["fallback"] = public_path(passthrough)
      entry["full"] = public_path(passthrough)
      next [source_path, entry]
    end

    variant_widths = WIDTHS.select { |width| width <= source_width }
    variant_widths << source_width if variant_widths.empty?
    fallback_extension = if %w[.jpg .jpeg].include?(extension)
                           ".jpg"
                         elsif [1, 3].include?(image_dimension(source, "bands"))
                           ".jpg"
                         else
                           ".png"
                         end
    fallback_variants = []
    webp_variants = []

    variant_widths.each do |width|
      fallback = OUTPUT_DIR.join("#{slug}-#{fingerprint}-#{width}#{fallback_extension}")
      generated_count += 1 if generate_variant(source, fallback, width, output_options(fallback_extension))
      expected_outputs << fallback
      fallback_variants << { "width" => width, "path" => public_path(fallback) }

      webp = OUTPUT_DIR.join("#{slug}-#{fingerprint}-#{width}.webp")
      generated_count += 1 if generate_variant(source, webp, width, output_options(".webp"))
      expected_outputs << webp
      webp_variants << { "width" => width, "path" => public_path(webp) }
    end

    preferred_fallback = fallback_variants.min_by { |variant| (variant["width"] - 800).abs }
    entry["fallback"] = preferred_fallback["path"]
    entry["fallback_sources"] = fallback_variants
    entry["webp_sources"] = webp_variants
    entry["full"] = fallback_variants.last["path"]
    [source_path, entry]
  end

  [manifest, expected_outputs, generated_count]
end

def write_manifest(path, manifest)
  FileUtils.mkdir_p(path.dirname)
  temporary_manifest = path.sub_ext(".json.tmp")
  File.write(temporary_manifest, "#{JSON.pretty_generate(manifest)}\n")
  FileUtils.mv(temporary_manifest, path)
end

site_manifest, expected_outputs, generated_count = build_manifest(source_files_in(SOURCE_DIR))
expected_outputs.uniq!

FileUtils.mkdir_p(OUTPUT_DIR)
expected_paths = expected_outputs.map(&:expand_path)
Dir.glob(OUTPUT_DIR.join("**/*")).map { |path| Pathname.new(path) }.select(&:file?).each do |path|
  next if expected_paths.include?(path.expand_path)

  FileUtils.rm(path)
  puts "Removed stale derivative #{path.relative_path_from(ROOT)}"
end

write_manifest(SITE_MANIFEST_PATH, site_manifest)

puts "Images ready: #{site_manifest.length} source images."
puts "Derivatives: #{expected_outputs.length} total (#{generated_count} written)."
puts "Updated #{SITE_MANIFEST_PATH.relative_path_from(ROOT)}."
