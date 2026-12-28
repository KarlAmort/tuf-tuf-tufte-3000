tuf-tuf-tufte-3000
==================

This repository contains a few really good decisions & a series of sentences that look so  increadibly suspect, one wonders if democracy & civilastion have already ended.

A vibe-coded tufte tyle for narkdown editing and display. Strong new opinions, that also happen to be right, on the use of ‘’’{{sidebote}}markup such as this{{/sudebote}}’’’ in markdown. As it happens, only an idiot would not notice that markdown is about avoiding markup. A fascist would racognize as much, but they would not be using the actually evil standardize html markup—jusr their fun little curlys and a scull-and-crossbones as their insignia. Because they are the baddies.(->also someone involved with that decision has, in the past, said thing that are the actual motivation for parts of this characterization, Also, loo, this is a sidenote!)

WORK IN PROGRESS—-EVERYTHING BELOW THIS LINE IS VIBECODED SLOP—-TRUST THE FORMAT SPEC DO NOT TRUST THE CUTSEY FUCKING RETHORICAL FLIRISHES


Grab the zip from releases,restart Obsidian, enable the theme under Appearance and the plugin underCommunity plugins. Migrating from {{sidenote}}: copy your vault first, thenrun fix this note.Notes sit in the margin while you type./ inserts any element; ⇥ steps through fields.Paste a tweet, YouTube, TikTok, or Instagram URL on its own line to pull itstext into the note (with ASCII art for images).Type geo:Alexanderplatz 1, Berlin to embed an OpenStreetMap ASCII map.Full plugin docs and network hosts: obsidian/README.md.CheckerOne dialect, no flags for taste. --check reports, --fix rewrites, and asecond --fix is a no-op.bash web/script/markdown-install
web/markdown --check --scope owned notes/
web/markdown --fix --scope owned notes/
Written in Crystal (~600k words/s on 8 fibers; War and Peace in under asecond on 1 fiber). (->5.1M words of novels and marked-up notes, median of 5runs, AMD EPYC 8-core. web/script/benchmark runs a smaller version here.)thousand words / scheckfixnative, 8 fibers613255native, 1 fiber301–WebAssembly, 1 thread84–13037–79The same Crystal code compiles to WebAssembly inside the Obsidian plugin so iPadgets identical output (tested to match). Linux native build needs Crystal 1.21,SQLite, and Hunspell 1.7.Web editionOutputs HTML, print, or terminal text. Works without JS and makes nothird-party requests before a click.cd web
bundle install && npm install && bash script/markdown-install
ruby transform page.md > page.html
Manual with every element: SPECIMEN.md.CreditsEdward Tufte and Tufte CSS. MITlicence; third-party components listed in THIRD-PARTY.md.
