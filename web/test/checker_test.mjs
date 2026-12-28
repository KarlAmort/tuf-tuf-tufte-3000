/* The WebAssembly checker must say and write what the native binary does. If this fails after a change
   in crystal/, rebuild both: script/markdown-wasm and script/markdown-install */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const native = join(process.env.XDG_DATA_HOME || join(homedir(), ".local/share"), "house-markdown/markdown");
const directory = mkdtempSync(join(tmpdir(), "tuf-checker-"));
const bundle = join(directory, "checker.mjs");
execFileSync(join(root, "node_modules/.bin/esbuild"), [join(root, "../obsidian/checker.js"), "--bundle", "--format=esm", "--platform=browser", "--target=es2022", `--outfile=${bundle}`], { stdio: "pipe", env: { ...process.env, NODE_PATH: join(root, "node_modules") } });
const { check, fix } = await import(bundle);

const front = "+++\nmarkdown = 3000.0\n+++\n\n";
const german = "+++\nmarkdown = 3000.0\nlang = \"de\"\n+++\n\n";
const inputs = {
   empty: "",
   newline: "\n",
   plain: "Just a sentence",
   curly: `${front}{{newthought}}The army{{/newthought}} crossed{{sidenote}}at *Kowno*{{/sidenote}}, and {{pagebreak page=12 folio=xii}} more\n`,
   blocked: `${front}{{sidenote}}a{{/sidenote}}  b   c\n\n<!-- hidden -->\n\n* one\n`,
   unpaired: `${front}A <note>note without its end\n`,
   json: `${front}\`\`\`embed\n{"kind": \n\`\`\`\n\n\`\`\`chart:bar caption="Men"\n{"items": 3}\n\`\`\`\n\n\`\`\`pipeline caption="x"\n[]\n\`\`\`\n`,
   cast: `${front}\`\`\`embed\n{"kind": 3, "original": {"url": []}}\n\`\`\`\n\n\`\`\`simulation caption="x"\n{"a": null}\n\`\`\`\n`,
   tabs: `${front}\tindented\n\n- one\n\t- two\n  * three\n`,
   fence: `${front}{{pagebreak page=3}}\n\n\`\`\`ruby\nputs 1\n`,
   bare: `${front}\`\`\`\ncode\n\`\`\`\n`,
   unclosed: "+++\nmarkdown = 3000.0\n\ntext\n",
   toml: "+++\nmarkdown = = 1\n+++\n\ntext\n",
   yaml: "---\ntitle: [a\n---\n\ntext\n",
   alias: "---\na: &x 1\nb: *x\n---\n",
   dated: "---\ndate: 2026-12-28\n---\ntext\n",
   twice: "---\na: 1\na: 2\n---\ntext\n",
   migrated: "---\ntitle: \"Zoë 🪩\"\ntags: [a, b]\n---\n\n# Zoë 🪩\n\ntext\n",
   quotes: `${german}Er sagte „so“ und ‚anders‘, "gerade" und «schweizerisch», \`"code"\`, <a href="x">„y“</a>\n`,
   prose: `${front}# THE GREAT WAR\n\n__bold__ and _soft_ &amp; caf&eacute;\\!\nnext line\n\n![](x.png)\n`,
   widths: `${front}| Größe | 日本語 | 🪩 |\n|---|---|---|\n| e\u0301 | 漢字 | 👩‍👩‍👧 |\n| ⚔️ | ﬀ | 1 000 |\n| \u200b | ↳ | — |\n`,
   crlf: `${front}one\r\ntwo\r\n`
};
for (const folder of ["", "../obsidian"]) for (const name of readdirSync(join(root, folder)).filter(name => name.endsWith(".md"))) inputs[`${folder}-${name}`] = readFileSync(join(root, folder, name), "utf8");
inputs.long = inputs["-DESIGN.md"].repeat(3);

const run = (args, input) => {
   const { stdout, stderr, error } = spawnSync(native, ["--json", ...args], { cwd: directory, input, encoding: "utf8", maxBuffer: 1 << 28 });
   assert.ok(stdout, `${native}: ${error ?? stderr}`);
   return JSON.parse(stdout).diagnostics;
};
const compare = async (name, text, profile) => {
   const path = join(directory, `${name.replace(/\W/g, "-")}.md`), label = `${name}, ${profile ?? "document"}`;
   const known = profile ? [profile] : [], option = profile ? ["--profile", profile] : [];
   assert.deepEqual(await check(text, path, ...known), run(["--stdin", "--check", ...option, path], text), `check: ${label}`);
   writeFileSync(path, text);
   const diagnostics = run(["--fix", "--scope", "owned", ...option, path]);
   assert.deepEqual(await fix(text, path, ...known), { text: readFileSync(path, "utf8"), diagnostics }, `fix: ${label}`);
};
try {
   const { profiles } = JSON.parse(readFileSync(join(root, "../crystal/src/markdown/rules.json"), "utf8"));
   for (const [name, text] of Object.entries(inputs)) for (const profile of text.length < 1000 ? [undefined, ...profiles] : [undefined, "literature"]) await compare(name, text, profile);
   assert.equal((await check("", "x.md", "nonsense"))[0].code, "SETUP");
   assert.equal((await Promise.all([check(inputs.tabs, "a.md"), check("", "b.md")]))[1][0].path, "b.md");
} finally { rmSync(directory, { recursive: true }); }
