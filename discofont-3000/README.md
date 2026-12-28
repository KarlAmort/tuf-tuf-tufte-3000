+++
markdown = 3000.0
+++

discofont-3000
==============

The house mono is the author's build of **TX-02 Berkeley Mono** by U.S. Graphics. It is licensed to him alone and not in this repository. Buy your own at [usgraphics.com](https://usgraphics.com) and put the files here under these names; without them you get the mono of your system.

[![The demo page: weights, widths, slant and the configurator](demo.png)](demo.html)

Files
-----

| file                 | what                        | used by                 |
|----------------------|-----------------------------|-------------------------|
| `web/variable.woff2` | the variable font for the   | `discofont-3000.css`,   |
|                      | web                         | `obsidian/install`      |
| `mac/variable.ttf`   | the same as TrueType:       | your computer,          |
|                      | weight, width and slant     | `font-profile`          |

Git ignores `web/`, `mac/` and `ios/`. A font installed under the family name `discofont-3000` is found before the file in `web/`.

For an iPhone or iPad, `font-profile` makes a profile of 12 static faces; open it in Safari, allow the download, then Settings → Profile Downloaded → Install:

```sh
TUF_FONT_SOURCE=mac/variable.ttf uv run ./font-profile ios
```

It is signed with a throwaway certificate so that it downloads as a file; iPadOS therefore calls it unverified.

Demo and configurator
---------------------

```sh
python3 -m http.server 8000   # then open http://localhost:8000/demo.html
```

It has sliders for weight, width, slant, size, line height and tracking, switches for the stylistic sets, editable sample text and the matching CSS to copy.

Web use
-------

```html
<link rel="stylesheet" href="/discofont-3000/discofont-3000.css">
<p class="mono-3000 is-condensed zero-2">1 0 0 7</p>
```

Classes: `is-thin` `is-light` `is-book` `is-retina` `is-bold` `is-black` `is-oblique` `is-semicondensed` `is-condensed` `is-ultracondensed` `is-label`, and `zero-1` `zero-2` `zero-3` `seven-alt` `r-alt` `bar-alt`. A later stylistic class replaces an earlier one; to combine them write `font-variant-alternates: styleset(zero-2, r-alt)`.

CSS font features, against Safari 27.3
--------------------------------------

| used                                                                        | for       |
|-----------------------------------------------------------------------------|-----------|
| `font-weight`, `font-stretch` (`font-width`), `font-style: oblique <angle>` | the three |
|                                                                             | variable  |
|                                                                             | axes      |
| `font-variant-alternates: styleset()`, `@font-feature-values`               | the six   |
|                                                                             | stylistic |
|                                                                             | sets, by  |
|                                                                             | name      |
| `font-synthesis: none`                                                      | no faked  |
|                                                                             | bold or   |
|                                                                             | slant     |
| `font-kerning: none`, `font-variant-ligatures: none`                        | strict    |
|                                                                             | columns,  |
|                                                                             | fallbacks |
|                                                                             | included  |
| `font-variant-numeric`                                                      | tabular,  |
|                                                                             | slashed   |
|                                                                             | figures   |
|                                                                             | in        |
|                                                                             | fallbacks |
| `font-display: block`                                                       | the wrong |
|                                                                             | face does |
|                                                                             | not flash |
|                                                                             | while the |
|                                                                             | right one |
|                                                                             | loads     |
| `text-box`                                                                  | labels    |
|                                                                             | and       |
|                                                                             | buttons   |
|                                                                             | boxed     |
|                                                                             | from cap  |
|                                                                             | height to |
|                                                                             | baseline  |

| not used                                           | because                 |
|----------------------------------------------------|-------------------------|
| `font-optical-sizing`                              | no `opsz` axis          |
| `font-palette`                                     | no colour glyphs        |
| `font-variant-caps`, `font-variant-position`       | no small caps,          |
|                                                    | superiors or inferiors; |
|                                                    | they would be           |
|                                                    | synthesised             |
| `font-variation-settings`, `font-feature-settings` | the properties above do |
|                                                    | the same and survive    |
|                                                    | inheritance             |
| `font-size-adjust`                                 | the fallback keeps its  |
|                                                    | own size                |
| `font-variant-emoji`                               | only in Safari          |
|                                                    | Technology Preview      |
