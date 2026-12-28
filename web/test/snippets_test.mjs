import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const directory = mkdtempSync(join(tmpdir(), "tuf-snippets-"));
const bundle = join(directory, "snippets.mjs");
execFileSync(join(root, "node_modules/.bin/esbuild"), [join(root, "../obsidian/snippets.js"), "--bundle", "--format=esm", "--loader:.md=text", `--outfile=${bundle}`], { stdio: "pipe", env: { ...process.env, NODE_PATH: join(root, "node_modules") } });
const { SNIPPETS, film, letters, post, search } = await import(bundle);
rmSync(directory, { recursive: true });

const know = known => ({ selection: "", row: "", before: "", doc: "", name: "note", today: "2026-12-28", clipboard: "", files: { folder: "", list: [] }, ...known });
const build = (id, known = {}) => SNIPPETS.find(item => item.id === id).build(know(known));
/* what is in the note once every field keeps its suggestion */
const settle = text => text.replace(/(?<!\\)\$\{(?:\d+:)?([^{}]*)\}/g, "$1").replace(/\\([{}])/g, "$1");
const text = (id, known) => settle(build(id, known).text);

assert.equal(text("note", { selection: "one\ntwo" }), "(#>one two)");
assert.equal(build("note").text, "(#>${})");
assert.equal(text("new thought", { row: "The army crossed, and more" }), "THE ARMY CROSSED, and more");
assert.equal(text("epigraph", { clipboard: "“Show the data.” — Tufte, *VDQI*" }).split("\n").at(-1), "   — Tufte, *VDQI*");
assert.equal(text("section", { row: "Zoë 🪩" }), "Zoë 🪩\n------");
assert.match(text("front matter", { doc: "Das ist der Text und nicht das Wort", name: "Ein \"Titel\"" }), /title = "Ein \\"Titel\\""\nlang = "de"/);
assert.equal(build("front matter", { doc: "+++\n+++" }), null);
assert.equal(text("page", { before: "[p. 12 = ii]" }), "[p. 13]");
assert.equal(text("table", { clipboard: "place\tmen\nKowno\t422\nWilna\t40" }), "| place | men |\n|-------|----:|\n| Kowno | 422 |\n| Wilna |  40 |");
assert.equal(text("table").split("\n").every((line, _, all) => line.length === all[0].length), true);

const before = "Losses\n------\n\n| place     |     men |        left |\n|-----------|--------:|------------:|\n| **west**  |         |             |\n| Kowno     | 422 000 | 10 (approx) |\n| Wilna and | 400 000 |           8 |\n|           |         |             |\n| **all**   | **822** |      **18** |\n";
const data = id => JSON.parse(text(id, { before }).split("\n")[1]);
assert.deepEqual(data("chart bar").items[0], { name: "Kowno", value: 422000 });
assert.equal(data("chart bar").items.length, 2);
assert.deepEqual(data("chart slope").rows[0].values, [422000, 10]);
assert.match(text("chart line", { before }), /caption="Losses"/);

assert.equal(text("figure", { before: "![[a b.png]]\n" }), '![a b](a%20b.png "a b")');
assert.equal(text("figure", { clipboard: "https://youtu.be/lytxafTXg6c" }), 'youtube:lytxafTXg6c');
assert.equal(text("figure", { clipboard: "https://x.com/jack/status/20" }), '   — https://twitter.com/jack/status/20');

/* every fence is closed, carries no placeholder mark, and its JSON is JSON */
for (const { id } of SNIPPETS.filter(item => !["figure", "code"].includes(item.id))) {
   const source = text(id);
   assert.doesNotMatch(source, /🦫|🪩|\$\{/, id);
   const [, kind, body] = source.match(/^```(\S+).*\n([\s\S]*)\n```$/) || [];
   if (kind && !["mermaid", "datatree", "promptmap", "sparql"].includes(kind)) assert.doesNotThrow(() => JSON.parse(body), id);
}

/* the Crystal runner accepts whatever the menu writes: each element alone in a note, all in one pass */
const front = '+++\nmarkdown = 3000.0\ntitle = "Note"\nlang = "en"\n+++\n\n';
const lone = { sortable: "| a   | b   |\n|-----|-----|\n| one | two |\n\n", wide: "| a   | b   |\n|-----|-----|\n| one | two |\n\n" };
const words = { note: "A claim.", side: "A claim.", page: "A claim. " };
const notes = mkdtempSync(join(tmpdir(), "tuf-notes-"));
for (const { id } of SNIPPETS.filter(item => !["title", "code"].includes(item.id))) {
   const known = { before, selection: ["note", "side", "math"].includes(id) ? "a" : "", clipboard: id === "figure" ? "https://example.org/x.png" : "" };
   const body = text(id, known);
   writeFileSync(join(notes, `${id.replaceAll(" ", "-")}.md`), id === "front matter" ? `${body}A sentence.\n` : `${front}${lone[id] ?? words[id] ?? ""}${body.trimEnd()}${id === "new thought" ? " follow." : ""}\n`);
}
const checked = spawnSync(join(root, "markdown"), ["--check", "--scope", "owned", notes], { encoding: "utf8" });
rmSync(notes, { recursive: true });
assert.equal(checked.status, 0, checked.stdout + checked.stderr);

assert.equal(search("side")[0].id, "side");
assert.equal(search("note")[0].id, "note");
assert.equal(search("zzz").length, 0);
console.log("snippets ok");

const said = post({ author_name: "jack", html: '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">just *setting* up &amp; more<br><br>- see <a href="https://t.co/a">https://t.co/a</a> <a href="https://twitter.com/x">@x_y</a></p>&mdash; jack (@jack) <a href="https://x.com/jack/status/20?ref_src=1">March 21, 2006</a></blockquote>\n' }, "https://twitter.com/jack/status/20");
assert.equal(said.words, "   just \\*setting\\* up & more\n   \\- see <https://t.co/a> @x\\_y");
assert.equal(said.name, "   — jack, 21 March 2006, https://twitter.com/jack/status/20");
assert.equal(post({}, ""), null);

const grey = values => values.flatMap(value => [value, value, value, 255]);
assert.equal(letters(grey([0, 128, 255, 255, 0, 255]), 3), "@=\n @");
assert.equal(film({ uri: "youtube:abc", text: 'A "film"', author: "NASA" }, "@="), '```youtube:abc caption="A ”film”, NASA"\n@=\n```');
assert.match(film({ uri: "tiktok:1", text: "word ".repeat(40), author: "nasa", date: "1 May 2026" }, "@"), /^```tiktok:1 caption="nasa, 1 May 2026"\n@\n\nword [\w ]{1,70}\nword/);
