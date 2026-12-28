tuf-tuf-tufte-3000
==================

A vibe-coded tufte tyle for narkdown editing and display. Strong new opinions, that also happen to be right, on the use of ‘’’{{sidebote}}markup such as this{{/sudebote}}’’’ in markdown. As it happens, only an idiot would not notice that markdown is about avoiding markup. A fascist would racognize as much, but they would not be using the actually evil standardize html markup—jusr their fun little curlys and a scull-and-crossbones as their insignia. Because they are the baddies.(->also someone involved with that decision has, in the past, said thing that are the actual motivation for parts of this characterization, Also, loo, this is a sidenote!)


WORK IN PROGRESS—-EVERYTHING BELOW THIS LINE IS VIBECODED SLOP—-TRUST THE FORMAT SPEC DO NOT TRUST THE CUTSEY FUCKING RETHORICAL FLIRISHES
—————————————————————————————————————————————————————————————————————————————————————————————————————————————————————————————————————————-

```text
   Above all else show the data.
   — Edward Tufte, *The Visual Display of Quantitative Information*

IN JUNE 1812 the army crossed the Niemen with 422,000 men. (#>Minard's
own figure.) It reached Moscow with 100,000, and 10,000 came back. The
drawing gives six measures on one sheet. (->Size, two of place, direction,
date and temperature.)
```

![The same words as a note in Obsidian, typed on the left and drawn on the right](web/assets/obsidian.png)

There are five marks. The rest is Markdown:

| you type                              | it is                                                 |
|---------------------------------------|-------------------------------------------------------|
| `(->an aside)`                        | a parenthesis that has stepped into the margin        |
| `(#>a note)`                          | the same with a number, because `#` is a number       |
| `TWO WORDS` that open a paragraph     | a new thought, in small capitals                      |
| three spaces before the line          | an epigraph; `— Name, *Work*` closes it               |
| `[p. 12]`                             | where page 12 of the scan begins                      |

Why not the way everybody does it
---------------------------------

This is a sidenote in Hugo:

```text
the army crossed the Niemen{{< sidenote >}}Minard's own figure.{{< /sidenote >}}
```

And this is an epigraph:

```text
{{< epigraph author="Edward Tufte" cite="The Visual Display of Quantitative Information" >}}
Above all else show the data.
{{< /epigraph >}}
```

Hugo made it non-markdownly -- we Allieds are fixing it. That is 33 characters of command for a note of 20; `(#>…)` takes 4. Tufte has a name for ink that carries no data, and a rule for it: erase it.

So we did, and there is no compatibility mode. It is Tafte, but Needed.

What Tufte is about
-------------------

Not the cream paper and not the Bembo. Those are the souvenir shop. The books argue something, and each mark here follows from it:

- **The qualification stands beside the claim.** A footnote sends the reader away, and most do not come back. An author already has a sign for “this belongs here, but quieter”: the parenthesis. An arrow puts it in the margin; without a renderer it is still a parenthesis, and still in the right place.
- **Number only what is referred to.** An aside that needs no number gets none. A number is ink, too.
- **Words, numbers and pictures are one stream.** A chart is a few lines of JSON under its caption, and its table is always there to be read. Ask for a pie and you get sorted bars.
- **The smallest effective difference.** Hairlines, not boxes. Weight, slant and space before colour.
- **Same data, same place, whoever looks.** The source is laid out like the page. Three spaces are the indent of the epigraph in both, and a table lines up in both. Films, posts and maps are kept in the note as text, so git has them when the platform does not.
- **Measure it.** The gutter between text and margin is 10.9 mm and the margin 50.5 mm, as in *The Visual Display*, p. 97. A note sits on the baseline of the line it belongs to. `web/script/measure` checks both.

Why each decision fell as it did, with the page numbers in Tufte, is in [`DESIGN.md`](web/DESIGN.md). [`CONTRACT.md`](web/CONTRACT.md) is the exact syntax.

Obsidian
--------

A theme and a plugin, for the desktop, iPad and iPhone.

```console
unzip tuf-tuf-tufte-3000-*-obsidian.zip -d /path/to/vault/.obsidian
```

The zip is in the [releases](https://github.com/KarlAmort/tuf-tuf-tufte-3000/releases). Restart Obsidian, choose the theme under *Appearance*, turn the plugin on under *Community plugins*. Coming from `{{sidenote}}`? Copy your vault, then run *fix this note*: it rewrites the old marks.

Then write. Notes stand in the margin while you type them, `/` offers every element, and `⇥` goes through its fields. Paste the address of a tweet, a YouTube film, a TikTok or an Instagram picture on a line of its own, and its words go into the note, with the picture in ASCII. Type `geo:Alexanderplatz 1, Berlin` and you get the map, in letters:

```text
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

The rest is in [`obsidian/README.md`](obsidian/README.md), including every host the plugin talks to.

The checker
-----------

One dialect, no options, and a program that insists on it. `--check` reports, `--fix` corrects, and a second `--fix` changes nothing.

```console
bash web/script/markdown-install
web/markdown --check --scope owned notes/
web/markdown --fix --scope owned notes/
```

It is written in Crystal and reads about **600,000 words per second**: *War and Peace* in under a second, on a single fiber.

| thousand words per second | check | fix |
|---------------------------|------:|----:|
| native, 8 fibers          |   613 | 255 |
| native, 1 fiber           |   301 |   – |
| WebAssembly, 1 thread     | 84–130 | 37–79 |

Fibers, not threads and not processes: Crystal spreads them over the cores. Forty work too (`--jobs 40`), and are slower than eight. We measured. (->5.1 million words of novels and marked-up notes, median of five runs, AMD EPYC with 8 cores. WebAssembly ran on part of them, its range is from marked-up notes to plain prose. `web/script/benchmark` runs a small version on this repository.)

And because browsers have eaten the world, the same Crystal program is compiled to WebAssembly and sits inside the Obsidian plugin. It says and writes exactly what the native one does, which a test insists on. It is not as fast; it takes a few milliseconds for a note once it has started, and it runs on an iPad, where nothing native may.

`web/script/markdown-install` builds the native program on Linux and needs Crystal 1.21, SQLite and Hunspell 1.7. Everybody else has the one in the plugin.

The web edition
---------------

The same Markdown becomes a web page, a printed page or terminal text. The page is complete without JavaScript and asks nothing of third parties before a click.

```console
cd web
bundle install && npm install && bash script/markdown-install
ruby transform page.md > page.html
```

[`SPECIMEN.md`](web/SPECIMEN.md) is its manual, with every chart, diagram, table and form at work. This part is, admittedly, a bit too much.

Thanks
------

To Edward Tufte for the books; to [Tufte CSS](https://github.com/edwardtufte/tufte-css) and [hugo-tufte](https://github.com/loikein/hugo-tufte), who went first. Code is under the MIT licence; what is not ours is listed in [`THIRD-PARTY.md`](web/THIRD-PARTY.md).
