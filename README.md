# Minimal Jekyll Blog

A lightweight personal blog template built with Jekyll. Write in Markdown, customize a few settings, and publish a fast static site, without using bloated JavaScript frameworks.

[Live demo](https://www.david-ott.de/blog-template/) · [Template repository](https://github.com/David0tt/blog-template)

## Features

- Responsive, minimalist design with light, dark, and switchable themes
- Markdown posts with syntax highlighting, tags, search, pagination, and RSS
- Project, gallery, CV, About, and "Things I Like" pages
- Optional responsive image generation for smaller, faster webpages
- GitHub Pages-friendly static output

## Quick start

Install the prerequisites (ruby and bundler) 

```bash
# Ubuntu
sudo apt-get install ruby-full
echo 'export GEM_HOME="$HOME/gems"' >> ~/.bashrc
echo 'export PATH="$HOME/gems/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
gem install bundler
# Arch
sudo pacman -S ruby
echo 'fish_add_path "$HOME/.local/share/gem/ruby/3.4.0/bin"' >> ~/.config/fish/config.fish
echo 'set -x GEM_HOME "$HOME/gems"' >> ~/.config/fish/config.fish
source ~/.config/fish/config.fish
gem install bundler
```

With Ruby and Bundler installed, run:

```sh
git clone https://github.com/David0tt/blog-template.git
cd blog-template
bundle install
bundle exec jekyll serve
```

Open <http://localhost:4000/blog-template/> with the bundled `baseurl`, or <http://localhost:4000/> if you set `baseurl` to `""`.

## Write a post

Create a Markdown file in `_posts` named `YYYY-MM-DD-title.md`. Copy `_posts/2026-08-23-welcome.md` as a starting point. The post layout is applied automatically.

## Configure the site

Edit `_data/navigation.yml` to add, remove, or reorder navigation links.


- Edit `_config.yml` for general site settings, design settings, and your social links. Social links appear in the same order as their entries in `social_links`.
- Edit `_data/navigation.yml` to add, remove, or reorder navigation links.
- Replace the example content in `about.md`, `cv.md`, and `things-i-like.md`.
- Add gallery images to `assets/images/gallery_images`.
- Jekyll pages and posts are searchable by default. Set `search: false` in front matter to omit a direct result.
- To list a blog post on `/projects/`, add `project: true` to its front matter. The project card links to the full post and uses the opening paragraph as its preview. The post still appears in the normal blog feed.

  ```yaml
  project: true
  order: 1 # Optional: lower numbers appear first; unordered posts follow.
  image: /assets/images/my-project.png
  image_alt: A short description of the image.
  links:
    - label: Code
      url: https://github.com/owner/repository
      icon: github
    - label: Paper
      url: https://arxiv.org/abs/your-paper-id
      icon: arxiv
  ```

  Start the post with a short introduction, followed by a blank line. The image and links are optional. When set, the image appears on the card and at the top of the post, and the links appear on the card and at the bottom of the post. To remove an example from `/projects/`, remove its `project: true` field or delete the example post.

The bundled header images pair well with these settings:

| Header image | Highlight | Darkening |
| --- | --- | ---: |
| `default-site-header1.JPG` | `#FF8D3E` | `0` |
| `default-site-header2.JPG` | `#89B215` | `30` |
| `default-site-header3.JPG` | `#14A7FF` | `30` |
| `default-site-header4.JPG` | `#14A7FF` | `30` |


## Optimize images (optional)

Source images work as-is from `assets/images`. However, it is highly recommended to use compressed, multi-resolution images for a much smaller data footprint and faster loading times. To generate compressed, responsive variants, install [libvips](https://www.libvips.org/):

```sh
# Ubuntu:
sudo apt-get update
sudo apt-get install libvips-tools
# Arch:
sudo pacman -S libvips
```

Then run: 

```sh
ruby scripts/build_images.rb
```

Commit `assets/images`, `assets/generated/images`, and `_data/site_images.json` together. Do not edit generated images or the manifest manually; rerun the script after adding, replacing, or removing a source image.

Supported formats are JPEG, PNG, WebP, AVIF, GIF, and SVG. If generated variants are absent, the site falls back to the original files.

## Publish on GitHub Pages

Push the repository to GitHub, set `url` and (if needed) `baseurl` in `_config.yml`, then enable **Settings -> Pages -> Deploy from a branch** and select the branch and `/(root)` folder.

GitHub Pages does not run the optional image optimization script, so commit its generated output before publishing.

## License

- **Template code (`main`):** Copyright © 2026 David Ott. Released under the
  [MIT License](LICENSE).
- **Images bundled with the template:** The gallery images and default site
  header images are copyright © 2026 David Ott and licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). If you reuse them,
  credit David Ott and indicate any changes you made.
- **Personal blog (`david_otts_blog`):** My posts, photos, and other original
  material added specifically for my blog are not covered by the template
  licenses. All rights reserved unless otherwise noted. The template code
  and bundled images keep their respective licenses wherever they appear.

Bootstrap Icons are distributed under their own
[MIT license](assets/licenses/bootstrap-icons-LICENSE.txt).
