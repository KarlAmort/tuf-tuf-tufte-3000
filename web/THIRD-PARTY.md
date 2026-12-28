+++
markdown = 3000.0
+++

Third-party work
================

Everything else in this repository is under the [MIT licence](../LICENSE).

| what                       | whose         | licence                                         | where                        |
|----------------------------|---------------|-------------------------------------------------|------------------------------|
| EB Garamond                | The EB        | [OFL 1.1](fonts/OFL.txt)                        | `fonts/`                     |
|                            | Garamond      |                                                 |                              |
|                            | Project       |                                                 |                              |
|                            | Authors       |                                                 |                              |
| ETbb                       | Dmitry        | [MIT](editions/etbb/LICENSE)                    | `editions/etbb/`             |
|                            | Krasny,       |                                                 |                              |
|                            | Bonnie        |                                                 |                              |
|                            | Scranton,     |                                                 |                              |
|                            | Edward Tufte, |                                                 |                              |
|                            | David J.      |                                                 |                              |
|                            | Perry, Daniel |                                                 |                              |
|                            | Benjamin      |                                                 |                              |
|                            | Miller,       |                                                 |                              |
|                            | Michael       |                                                 |                              |
|                            | Sharpe        |                                                 |                              |
| text of the Tufte CSS page | Dave Liepmann | [MIT](licenses/tufte-css.txt)                   | `../obsidian/tufte.md`       |
| xterm.js, addon-fit        | The xterm.js  | [MIT](licenses/xterm.txt)                       | `../obsidian/xterm.css`,     |
|                            | authors,      |                                                 | `../obsidian/plugin/`        |
|                            | SourceLair,   |                                                 |                              |
|                            | Christopher   |                                                 |                              |
|                            | Jeffrey       |                                                 |                              |
| vector-tile                | Mapbox        | [BSD-3-Clause](licenses/vector-tile.txt)        | `../obsidian/plugin/main.js` |
| pbf                        | Mapbox        | [BSD-3-Clause](licenses/pbf.txt)                | `../obsidian/plugin/main.js` |
| point-geometry             | Mapbox        | [ISC](licenses/point-geometry.txt)              | `../obsidian/plugin/main.js` |
| PCRE2                      | University of | [BSD-3-Clause](licenses/pcre2.txt)              | WebAssembly                  |
|                            | Cambridge,    |                                                 |                              |
|                            | Philip Hazel  |                                                 |                              |
| LibYAML                    | Kirill        | [MIT](licenses/libyaml.txt)                     | WebAssembly                  |
|                            | Simonov, Ingy |                                                 |                              |
|                            | döt Net       |                                                 |                              |
| musl, in wasi-libc         | Rich Felker   | [MIT](licenses/musl.txt)                        | WebAssembly                  |
|                            | and others    |                                                 |                              |
| cloudlibc, in wasi-libc    | Nuxi          | [BSD-2-Clause](licenses/cloudlibc.txt)          | WebAssembly                  |
| dlmalloc, in wasi-libc     | Doug Lea      | CC0                                             | WebAssembly                  |
| Crystal standard library   | Manas         | Apache 2.0, runtime exception                   | WebAssembly                  |
|                            | Technology    |                                                 |                              |
|                            | Solutions     |                                                 |                              |
| LLVM compiler-rt           | LLVM          | Apache 2.0, LLVM exceptions                     | WebAssembly                  |
|                            | contributors  |                                                 |                              |
| maps in letters            | OpenStreetMap | [ODbL](https://www.openstreetmap.org/copyright) | the Markdown specimens       |
|                            | contributors  |                                                 |                              |

*WebAssembly* is the checker in `../obsidian/checker.data.js`, built by `script/markdown-wasm`, and with it `../obsidian/plugin/main.js`.
