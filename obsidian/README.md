+++
markdown = 3000.0
+++

tuf-tuf-tufte-3000
==================

The theme and plugin are the Obsidian edition of [tuf-tuf-tufte-3000](../README.md). The theme sets the page in one monospaced face, the plugin adds the house elements of [CONTRACT.md](../web/CONTRACT.md) to reading view and live preview, and `/` writes them.

Install
-------

Take `tuf-tuf-tufte-3000-VERSION-obsidian.zip` from the [releases](https://github.com/KarlAmort/tuf-tuf-tufte-3000/releases). It needs neither Ruby nor a build. It holds two folders, `plugins` and `themes`; both belong into the hidden folder `.obsidian` of your vault.

```console
unzip tuf-tuf-tufte-3000-*-obsidian.zip -d /path/to/vault/.obsidian
```

Without a terminal, let Obsidian open the hidden folders: the folder icon in *Settings → Community plugins* opens `plugins`, the one in *Settings → Appearance → Themes* opens `themes`. Put the folder `tuf-tuf-tufte-3000` of the same name into each.

Then restart Obsidian, choose the theme in *Appearance*, and turn the plugin on in *Community plugins*. An iPad shows no hidden folders; install on a computer and let the vault sync, plugins and themes included. For an update, unzip again. Your settings are in `data.json`, which the zip does not contain.

From a checkout it takes Ruby, and nothing else:

```console
git clone https://github.com/KarlAmort/tuf-tuf-tufte-3000
ruby tuf-tuf-tufte-3000/obsidian/install /path/to/vault
```

The installer also selects the theme, enables the plugin and the core plugins *Templates* and *Slash commands*, sets the template folder to `templates`, and writes `templates/tuf-tuf-tufte-3000.md`. It keeps the plugin's settings. Running it again after `git pull` updates everything.

`specimen.md` is a note with every common element in it; copy it into a vault to look at one.

This breaks your old notes
--------------------------

The double curly brackets are gone, and so are the HTML tags that replaced them for a day. Nothing reads either any more: not the plugin, not `transform`, not the checker, which reports each one as an error. There is no compatibility mode, no alias and no warning period. This break with backward compatibility is Tafte, but Needed.

| before                              | now            | what it is            |
|-------------------------------------|----------------|-----------------------|
| `{{sidenote}}text{{/sidenote}}`     | `(#>text)`     | a note with a number  |
| `{{marginnote}}text{{/marginnote}}` | `(->text)`     | an aside, without one |
| `{{newthought}}text{{/newthought}}` | `TWO WORDS`    | the opening words of  |
|                                     |                | a passage             |
| `{{pagebreak page=12 folio=ii}}`    | `[p. 12 = ii]` | scan page, and its    |
|                                     |                | printed number        |
| `> words` and `> — Name`            | indented by    | an epigraph           |
|                                     | three          |                       |

Markdown is about not writing HTML, and not about writing double curly brackets either. A mark should be what a hand does on a keyboard anyway, and read well where nothing draws it.

The command *fix this note* converts the open note. From a checkout, `notes` converts a folder or a remote vault. Both leave code alone and format the note as well. A second run changes nothing. Make a copy of the vault first.

```console
obsidian/notes --fix /path/to/vault
obsidian/notes --fix icloud:Obsidian/vault
```

The marks
---------

```text
   Above all else show the data.
   — Edward Tufte, *Visual Display*

IN JUNE 1812 the army crossed the Niemen (->by the way, a river).
It had 422,000 men (#>Minard's own figure) and [p. 12] few came back.
```

- `(->an aside)` is a parenthesis with an arrow into the margin. It has no number.
- `(#>a note)` has one, because `#` is a number. The numbers are counted, never typed.
- Both end at their own `)`; parentheses inside are counted. Without one they end with the line. The space before them is not drawn.
- They do not nest and have no place in a table. Emphasis, links and code work inside them.
- Two or more words in CAPITALS at the start of a paragraph are a new thought, if small letters follow. A lone NASA is not one.
- `[p. 12]` is where page 12 of the scan starts, `[p. 12 = ii]` if another number is printed on it.
- A paragraph indented by three spaces is an epigraph. Its last line may be `— Name, *Work*`. Each line is a line, so verse works. Four spaces would be code, and inside a list the indent belongs to the list.
- `![words](file "caption")` alone on its line is a figure, without a caption a plate.
- An indent is three spaces, never a tab. The plugin sets Obsidian to that each time it loads; it is not a setting.

Films, posts and places
-----------------------

Type or paste an address on a line of its own. On ⏎, or at once when pasted, the plugin writes what is there into the note, once, so that git keeps it. What moves is only drawn over it and never saved.

| typed                                        | written into the note | drawn in Obsidian |
|----------------------------------------------|-----------------------|-------------------|
| `--https://twitter.com/NAME/ID`              | the words, the        | the post          |
|                                              | author, the date, the |                   |
|                                              | address               |                   |
| `youtube:ID` or its address                  | title, channel, the   | the film          |
|                                              | picture in ASCII      |                   |
| `tiktok:ID` or its address                   | words, author, date,  | the film          |
|                                              | the picture in ASCII  |                   |
| `instagram:ID` or its address                | words, author, the    | the picture,      |
|                                              | picture in ASCII      | without Instagram |
|                                              |                       | around it         |
| `geo:ADDRESS` or a link to openstreetmap.org | the coordinates and a | the map in        |
|                                              | map in letters        | letters           |

```geo:52.52151,13.41238?z=16 caption="Alexanderplatz 1, Berlin"
    ###   #\\\\\ # # /#  ##   ####///// ###    ##      #  ######
### # #  #   ##\\-------     #  -//// " Keibelstraße ##  #####   #   # /
  ####  #     #  #-/---- Memhardstraße \      ###   ##  #  ##  ##  ##//
## # # ##  #### ##  ####     /////  \\\"\\\  "  ####  ## ##      ###////
       ### #   ##  ########//////      \\\\\\  "   #### ##        //////
::::::::    ## #  # ##### /////   ###  #  \\\\\\ "    ###    ### /////
     #::::::     ## # # ////  #  #########  \\ Alexanderstraße  /////  #
#  Rochstraße :   ##  //// #### ###########    \\\\\\     ####/////   #
     #####    ::::  /////########### ##### Bernhard-Weiß-Straße //   ##
"   ##### Karl-Liebknecht-Straße ###    ##########  \\\\\\  // //  ##
  "   #######  ////::::#    ########      #######      \\\\// // "  ####
 "  "  #### ///// ## : Brunnen der Völkerfreundschaft    \/\//\ "  "
"    #### /////###  ## ::::##                     ####  // //\\\\\\\
  ###   ///// ### #  #   ::::##   ##             ##### // /     ----\\-"
###  /////   " Panoramastraße :#    @            #### / // #        ----
#  ///// "  "##"   ###       ::::#                ##// // ## #    "    -
/////   "  "### #   ####    #  ::::     #          // /    ##    ###   "
/// "  "  "  ###  ##  #  ######  ::::   ######### ////\   #####      #
/  ######"  "##### #      #####    ::::   ####  // //\\\  #### "     "
  "  "  "~ ~  #######  "   #      Dircksenstraße ///  \\\           "  #
 "  "  "  " ~   "  ## "         ####   ::: ///////   Jacobystraße  "  #
"  "  "  "  "  "  "  "      ##      ###  :::////#####   #\\\   "##   #
  "  "  "  "  "  "        ###### #####/////:::  ########## \\\"  "
 "  "  "  "  "  "      ##########  //////// #:::  ######### \\\ ##
"  "  "  "  "       ########### Grunerstraße ##::  ##########\\\  " #"
\ "  "  "         #############////    ###   ###::  ##########\\\"  "
\\| "  " Rathausstraße #####////  "  "   #### ###::  ##########\\\ ###
" \\\        ###   ######/////      "  " ####   ##::  ## © OpenStreetMap
```

- The embed is drawn when its block comes into view, and again only when its address changes. Typing beside it does not reload it.
- Without a network, or when a post is gone, the words and the letters stay in its place.
- If nothing is found, the line stays as typed, and a notice says so.
- *Fetch films and posts* does the same for every such line of a note.
- The source is called twitter, never x.
- Links to Instagram and Facebook get our referral code when they are drawn: `meta-comment=get-fuckd-zuch` is added to the address, and Meta receives it when you click. It says nothing about you, only something about them. The note keeps the plain address. There is no setting for it.

The source is the rendering
---------------------------

A note should look the same typed and rendered. There is one face, so a column stays a column, and each mark of the source has one drawn counterpart in the same place and of the same extent.

| typed                    | drawn                                          |
|--------------------------|------------------------------------------------|
| `====` under a headline  | a double rule, as long as the headline         |
| `----` under a headline  | a single rule, as long as the headline         |
| `>`                      | a hairline in the first column                 |
| three spaces             | the same words, larger                         |
| `— Name, *Work*`         | the same line, its dash kept                   |
| `-`                      | the dash                                       |
| `---`                    | a rule three columns wide                      |
| header row of a table    | the hairline under it; the pipes become space  |
| fence with `caption="…"` | a hairline above and below, the caption on top |
| `NEW THOUGHT`            | bold, because the mono has no small caps       |
| `(#>note)`               | a number, and the note beside its line         |
| `(->aside)`              | the note beside its line, slanted              |
| `+++` front matter       | kicker, title and abstract                     |

Weight, slant, ink and rules may differ between the views. Face, size and column may not.

Live preview draws an element until the cursor enters it, then shows its marks; a note stays in the margin and follows what is typed. Click a note to edit it, or walk in with `←` and `→`; `⇥` leaves it and types the `)` if it is missing. In a table `⇥` goes from cell to cell. Below 42 rem of width there is no margin, and a note follows the line that refers to it.

Writing with `/`
----------------

Type `/` at the start of a line, after a space or after a punctuation mark. The menu shows each element as it is typed; a few letters narrow it, `↩` inserts, `⇥` goes to the next field, and from the last one out of the element. Every element is also a command, so it can have a hotkey or a place in the iPad toolbar; `next field` is there for keyboards without `⇥`.

| element          | filled in from                                            |
|------------------|-----------------------------------------------------------|
| `note`, `side`   | the selection                                             |
| `new thought`    | the selection, or the opening words of the line, in       |
|                  | capitals                                                  |
| `epigraph`       | the selection or clipboard, split at `— Name`             |
| `figure`         | a picture pasted on this line or the one above, an        |
|                  | address in the clipboard, or a list of the vault’s media, |
|                  | newest first                                              |
| `title`,         | the words on the line; the underline gets their length    |
| `section`        |                                                           |
| `front matter`   | title from the note, language from its words, today’s     |
|                  | date                                                      |
| `table`          | copied spreadsheet cells or CSV, aligned                  |
| `chart …`        | the nearest table above; caption from the nearest         |
|                  | headline                                                  |
| `datatree`       | the files beside the note, with their sizes               |
| `page`           | the last page number plus one                             |
| control elements | label and name from the selection                         |
| all others       | the example in `template.md`, its 🦫 words 🪩 as fields   |

iPadOS asks before `epigraph`, `figure`, `table` and `code` read the clipboard; refusing leaves the fields empty. Where nothing here matches, Obsidian’s own slash menu answers.

Checking a vault
----------------

```console
obsidian/notes /path/to/vault
obsidian/notes --fix icloud:Obsidian/vault
```

`notes` runs the native Crystal checker over every note of a folder or an `rclone` remote, and lists what `CONTRACT.md` does not allow. With `--fix` it corrects them. On a remote it uploads only the corrected notes, skips one that was edited meanwhile, and leaves the originals in `~/.local/state/obsidian-notes`. It needs a checkout, the checker built by `web/script/markdown-install`, and `rclone` for a remote. Inside Obsidian *check this note* and *fix this note* do the same for the open note, on the iPad too: there the checker is WebAssembly.

Control
-------

Berlin blue is the initial control mark; gold, green, violet, and red are in the `🦫 vault control 🪩` view, settings, command palette, ribbon, and `obsidian://tuf-tuf-tufte-3000?color=blue`.

Terminal vibes
--------------

`🦫 open terminal vibes 🪩` opens a shell in a leaf. It needs a gateway: a server of your own that speaks the protocol below. None is included, and none is preset. Without an address and a token the command says so and opens nothing.

Both are in the settings of the plugin. The address must be `wss://`, or `ws://` to `localhost`. The token has 32 to 256 letters, digits, `-` or `_`. Whoever has it has your shell, and it is stored as plain text in `data.json` in the vault: where the vault is synced or committed, the token goes too.

The installer takes both from `~/.config/tuf-tuf-tufte-3000/terminal-endpoint` and `terminal-token`, one line each, if they exist. `TERMINAL_ENDPOINT` is another address, `TERMINAL_TOKEN_FILE` another file for the token.

Each leaf has its own session, named by a random identifier in the workspace state. Changing tabs does not replace it. A lost connection is tried again after a quarter of a second, then after twice as long each time, up to ten seconds; the gateway should then give the same shell back.

The leaf offers the WebSocket subprotocols `terminal.v1` and `terminal.auth.TOKEN`. Terminal bytes are binary, state is text:

| direction      | frame  | payload                                            |
|----------------|--------|----------------------------------------------------|
| leaf → gateway | text   | `open` plus session, columns, rows, pixel width,   |
|                |        | and pixel height; or `resize` plus dimensions      |
| leaf → gateway | binary | terminal input bytes                               |
| gateway → leaf | binary | terminal output bytes                              |
| gateway → leaf | text   | `ready` plus session, `title`, `directory`,        |
|                |        | `exit`, or `error`, as JSON                        |

The gateway checks the token, starts the shell and keeps it. The plugin only draws, without Node or Electron, so the terminal works on every platform Obsidian has.

Figures
-------

Charts, automata, pipelines, prompt maps, data trees, maps, embeds, SPARQL queries, the eleven controls, Mermaid and math are drawn in both views from the payloads of `CONTRACT.md` §3. `{.wide}`, `{.margin}` and `{.sortable}` act in reading view. Tables there also follow §1a: wrapped cells rejoin their row, `↳` is detail, a lone bold cell heads a group, an all-bold last row is the total.

Invalid structured input stays visible as a marked error instead of vanishing.

Font
----

The theme is drawn for `discofont-3000`, which is Berkeley Mono under a house name. That font is sold by U.S. Graphics and is neither in the zip nor in this repository. An installed copy is used; without one the page is set in the monospaced face of your system, and columns stay columns.

If you own the font, [discofont-3000/README.md](../web/discofont-3000/README.md) says where it goes. The installer then embeds it in `theme.css`, because Obsidian loads a theme as text and never finds a font file beside it. `TUF_FONT` names another variable woff2. Do not pass such a `theme.css` on.

Boundaries
----------

The plugin sends no telemetry and has no server of its own. It talks to these hosts, and only then:

| when                               | host                                    |
|------------------------------------|-----------------------------------------|
| you type or paste the address of a | `publish.twitter.com`                   |
| post on its own line, or *fetch    |                                         |
| films and posts*                   |                                         |
| the same, YouTube                  | `www.youtube.com`, `i.ytimg.com`        |
| the same, Instagram                | `www.instagram.com` and the picture     |
|                                    | host it names                           |
| the same, TikTok                   | `www.tiktok.com`, for short links       |
|                                    | `vm.tiktok.com` or `vt.tiktok.com`, and |
|                                    | the picture host it names               |
| the same, a place                  | `nominatim.openstreetmap.org`, which    |
|                                    | gets the words you typed, and           |
|                                    | `tiles.openfreemap.org`                 |
| a post comes into view             | `platform.twitter.com`                  |
| a film comes into view             | `www.tiktok.com`, or YouTube through    |
|                                    | Obsidian's own player                   |
| an Instagram picture is drawn      | `www.instagram.com` and its picture     |
|                                    | host                                    |
| a picture, film or sound of the    | the host in its address                 |
| web comes into view                |                                         |
| you submit a `sparql` figure       | `qlever.dev`                            |
| you open a terminal                | your gateway                            |

A frame from Twitter, TikTok or YouTube is their page and loads what it likes. A map in a note is letters and loads nothing. Nominatim is asked once for each place, at most once a second, by a program that gives its name as `tuf-tuf-tufte-3000` and nothing about you. Map data is © OpenStreetMap contributors, and the caption says so; the tiles are from OpenFreeMap in the schema of OpenMapTiles.

The plugin stores its mark, the template path, and the address and token of the terminal. It writes into a note only what you type, insert, fetch or have fixed. An `embed` without a local file stays a link, and a `map` fence stays an empty frame with its numbers.

Compatibility
-------------

Obsidian 1.13.0 and later, desktop and mobile, in both colour schemes.

Tested in Obsidian 1.16.2.

Development
-----------

- `obsidian/obsidian.css` bridges the design variables and reading view.
- `obsidian/plugin.js` owns lifecycle, control state, settings, commands, and protocol.
- `obsidian/markdown.js` owns source-to-reading-view semantics.
- `obsidian/marks.js` knows the marks and the addresses.
- `obsidian/post.js` fetches films, posts and places; `obsidian/toner.js` draws a map in letters.
- `obsidian/checker.js` runs the house checker in WebAssembly.
- `obsidian/indent.js` holds the three-space indent.
- `obsidian/live.js` draws the same elements in live preview.
- `obsidian/snippets.js` writes every element; `obsidian/slash.js` is its menu.
- `obsidian/socket.js` checks the terminal address and owns the binary WebSocket protocol.
- `obsidian/terminal.js` owns Terminal Vibes leaves and xterm rendering.
- `obsidian/control.js` owns the live control view and settings surface.
- `obsidian/plugin/main.js` is the esbuild artefact Obsidian loads; in `web/`, `npm ci` and `rake build` make it anew after a change.
- `obsidian/plugin/manifest.json` is the manifest of the plugin, `obsidian/manifest.json` that of the theme.
- `obsidian/template.md` is ordinary vault Markdown.
- `obsidian/install` is the idempotent vault builder.
- `obsidian/release` makes the zip; `rake release` builds first and puts it into `web/pkg/`.
- `web/test/obsidian_test.rb` installs a vault twice and looks into the zip; `web/test/snippets_test.mjs` builds every snippet, `web/test/toner_test.mjs` a map from one tile, `web/test/checker_test.mjs` compares the checker in WebAssembly with the native one.
- `web/script/markdown-wasm` rebuilds `obsidian/checker.data.js` after a change under `crystal/`.
- `web/script/measure` measures the specimen in millimetres in a running Chromium; the numbers are in the appendix of `DESIGN.md`.
- `tufte.md` is the page of Tufte CSS in the marks of this one.

Issues and pull requests belong at [github.com/KarlAmort/tuf-tuf-tufte-3000](https://github.com/KarlAmort/tuf-tuf-tufte-3000).

License
-------

MIT, see [LICENSE](../LICENSE). The work of others is listed in [THIRD-PARTY.md](../web/THIRD-PARTY.md).
