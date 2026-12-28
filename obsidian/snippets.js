import { medium } from "./marks.js";
import template from "./template.md";

// The house elements, each written exactly as CONTRACT.md spells it. A snippet is text in which ${words} are
// fields; everything else the note, the selection or the clipboard already knows is filled in before insertion.
// Nothing here touches Obsidian, so test/snippets_test.mjs can run it as it is.

const CHARTS = ["line", "dotdash", "slope", "sparkline", "bar", "sankey", "pie"];
const CONTROLS = ["button", "textfield", "search", "textarea", "select", "choice", "range", "meter", "progress", "disclosure", "output"];
const KINDS = { png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", avif: "image", heic: "image", svg: "image", mp4: "video", mov: "video", webm: "video", m4v: "video", mp3: "audio", m4a: "audio", wav: "audio", ogg: "audio", flac: "audio" };

export const literal = text => String(text).replace(/([#$])\{/g, "$1\\{");
const field = text => `\${${String(text).replace(/[{}]/g, "")}}`;
const line = text => text.trim().replace(/\s+/g, " ");
const width = text => [...text].reduce((sum, glyph) => sum + (/\p{M}|\u200d|\ufe0f/u.test(glyph) ? 0 : /\p{Extended_Pictographic}|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uff00-\uff60]/u.test(glyph) ? 2 : 1), 0);

/* — what the note already says — */
export const heading = before => {
   const lines = before.split("\n");
   for (let index = lines.length - 1; index >= 0; index -= 1) {
      const atx = lines[index].match(/^#{1,6} (.+)/);
      if (atx) return atx[1].trim();
      if (index && /^(=+|-+)$/.test(lines[index]) && lines[index - 1].trim() && lines[index - 1] !== "+++") return lines[index - 1].trim();
   }
   return "";
};

const cells = row => row.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(cell => cell.trim());
const number = text => {
   const plain = text.replace(/\*\*/g, "").replace(/ ?\([^)]*\)$/, "").replace(/[\s\u202f]/g, "").replace(/[%€$]$/, "");
   return /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(plain) ? Number(plain.replaceAll(",", "")) : null;
};

export const lastTable = before => {
   const lines = before.trimEnd().split("\n");
   let end = lines.length - 1;
   while (end >= 0 && !/^\s*\|.*\|\s*$/.test(lines[end])) end -= 1;
   let start = end;
   while (start > 0 && /^\s*\|.*\|\s*$/.test(lines[start - 1])) start -= 1;
   if (end - start < 2 || !/^[\s|:-]+$/.test(lines[start + 1])) return null;
   const rows = [];
   for (const row of lines.slice(start + 2, end + 1).map(cells)) {
      if (!row[0] && rows.length) rows.at(-1).forEach((cell, index) => { rows.at(-1)[index] = `${cell} ${row[index] ?? ""}`.trim(); });
      else if (row.slice(1).some(Boolean) && !row.every(cell => /^\*\*.*\*\*$/.test(cell))) rows.push(row);
   }
   return rows.length ? { head: cells(lines[start]), rows } : null;
};

const columns = data => {
   const kinds = data.head.map((_, index) => data.rows.every(row => number(row[index] ?? "") !== null));
   return { numeric: kinds.flatMap((yes, index) => yes ? [index] : []), text: kinds.flatMap((yes, index) => yes ? [] : [index]) };
};
const plain = text => text.replace(/\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/g, "$1").replace(/[*`]/g, "");

export const payload = (type, data) => {
   if (!data) return null;
   const { numeric, text } = columns(data);
   const value = (row, index) => number(row[index]);
   const name = row => plain(row[text[0] ?? 0]);
   const at = data.head;
   if (type === "line") {
      const x = !text.length && numeric.length > 1 ? numeric[0] : null;
      const series = numeric.filter(index => index !== x);
      return series.length ? { x: at[x ?? text[0]], y: series.length === 1 ? at[series[0]] : "value", series: series.map(index => ({ name: at[index], points: data.rows.map((row, place) => [x === null ? place + 1 : value(row, x), value(row, index)]) })) } : null;
   }
   if (type === "dotdash") return numeric.length > 1 ? { x: at[numeric[0]], y: at[numeric[1]], points: data.rows.map(row => [value(row, numeric[0]), value(row, numeric[1])]) } : null;
   if (type === "slope") return numeric.length > 1 ? { columns: [at[numeric[0]], at[numeric[1]]], rows: data.rows.map(row => ({ name: name(row), values: [value(row, numeric[0]), value(row, numeric[1])] })) } : null;
   if (type === "sparkline") return numeric.length ? { values: data.rows.map(row => value(row, numeric.at(-1))) } : null;
   if (type === "bar" || type === "pie") return numeric.length ? { items: data.rows.map(row => ({ name: name(row), value: value(row, numeric.find(index => index !== (text[0] ?? 0))) })) } : null;
   if (type === "sankey" && text.length > 1 && numeric.length) {
      const nodes = [...new Set(data.rows.flatMap(row => [plain(row[text[0]]), plain(row[text[1]])]))];
      return { nodes, links: data.rows.map(row => [nodes.indexOf(plain(row[text[0]])), nodes.indexOf(plain(row[text[1]])), value(row, numeric[0])]) };
   }
   return null;
};

/* — the example of every fenced element is the one in template.md; its 🦫 words 🪩 are the fields — */
export const example = kind => {
   const lines = template.split("\n");
   const start = lines.findIndex(row => row === `\`\`\`${kind}` || row.startsWith(`\`\`\`${kind} `));
   return lines.slice(start, lines.indexOf("```", start) + 1).join("\n");
};
const fields = text => literal(text).replace(/🦫 ?(.*?) ?🪩/g, (_, words) => field(words));
const captioned = (source, caption) => source.replace(/caption="[^"]*"/, () => `caption="${field(caption.replaceAll('"', "”"))}"`);

export const table = source => {
   const rows = source.trim().split("\n").map(row => row.includes("\t") ? row.split("\t") : row.includes("|") ? cells(row) : row.split(/;|,(?! )/)).filter(row => !row.every(cell => /^:?-+:?$/.test(cell.trim())));
   const size = rows[0]?.length ?? 0;
   if (size < 2 || rows.length < 2 || rows.some(row => row.length !== size)) return null;
   const text = rows.map((row, index) => row.map(cell => line(cell.replace(/^"|"$/g, "")).replace(/(?<!\\)\|/g, "\\|") || (index ? "—" : " ")));
   const right = text[0].map((_, index) => text.slice(1).every(row => row[index] === "—" || number(row[index]) !== null));
   const wide = text[0].map((_, index) => Math.max(3, ...text.map(row => width(row[index]))));
   const row = values => `| ${values.map((cell, index) => { const pad = " ".repeat(wide[index] - width(cell)); return right[index] ? pad + cell : cell + pad; }).join(" | ")} |`;
   return [row(text[0]), `|${wide.map((size, index) => right[index] ? `${"-".repeat(size + 1)}:` : "-".repeat(size + 2)).join("|")}|`, ...text.slice(1).map(row)].join("\n");
};

const tree = (folder, files) => {
   const size = Math.max(4, ...[files.reduce((sum, file) => sum + file.size, 0)].map(total => String(total).length + 1));
   const count = bytes => `${bytes}B`.padStart(size);
   return [`# root=/${folder} size=%${size}B`, `${count(files.reduce((sum, file) => sum + file.size, 0))} ${folder.split("/").at(-1) || "."}`, ...files.map(file => `${count(file.size)}    ${file.name}`)].join("\n");
};

const german = text => (text.match(/\b(?:der|die|und|nicht|ist|das|ein|eine)\b/gi) || []).length > (text.match(/\b(?:the|and|not|is|of|a|to)\b/gi) || []).length;
const slug = text => line(text).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+|_+$/g, "") || "name";
const extension = path => path.split(/[?#]/)[0].split(".").at(-1).toLowerCase();

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " ", mdash: "—" };
const decode = text => text.replace(/&(#39|\w+);/g, (whole, name) => ENTITIES[name] ?? whole);
const escape = text => decode(text).replace(/[\\`*_[\]<#$]/g, "\\$&");

/* the words of a post and the line with its author, as Twitter's oEmbed answers */
export const post = ({ html = "", author_name: author }, uri) => {
   const [, body] = html.match(/<p[^>]*>([\s\S]*?)<\/p>/) ?? [];
   if (!body || !author) return null;
   const words = body.split(/(<a [^>]*>.*?<\/a>)/).map(part => {
      const [, address, label] = part.match(/^<a href="([^"]+)"[^>]*>(.*)<\/a>$/) ?? [];
      if (!address) return part.split(/<br\s*\/?>/).map(text => escape(text.replace(/<[^>]*>/g, ""))).join("\n");
      return /^[@#$]/.test(label) ? escape(label) : label === address ? `<${decode(address)}>` : `[${escape(label)}](${decode(address)})`;
   }).join("").split("\n").filter(text => text.trim()).map(text => `   ${text.trim().replace(/^(?=[-+>|]|~~~|— )/, "\\").replace(/^(\d+)(?=[.)])/, "$1\\")}`);
   const [, month, day, year] = html.match(/>(\w+) (\d+), (\d{4})<\/a><\/blockquote>/) ?? [];
   return { words: words.join("\n"), name: `   — ${escape(author)}, ${year ? `${day} ${month} ${year}, ` : ""}${uri}` };
};

const DENSITY = " .:-=+*#%@";

/* a picture in letters: one pixel is one cell, the darkest fiftieth is full and the lightest empty */
export const letters = (pixels, width) => {
   const light = Array.from({ length: pixels.length / 4 }, (_, at) => 0.2126 * pixels[4 * at] + 0.7152 * pixels[4 * at + 1] + 0.0722 * pixels[4 * at + 2]);
   const sorted = [...light].sort((a, b) => a - b);
   const [dark, bright] = [sorted[Math.floor(sorted.length * 0.02)], sorted[Math.floor(sorted.length * 0.98)]];
   const cells = light.map(value => DENSITY[Math.round((1 - Math.min(1, Math.max(0, (value - dark) / (bright - dark || 1)))) * (DENSITY.length - 1))]).join("");
   return cells.match(new RegExp(`.{${width}}`, "g")).map(row => row.trimEnd()).join("\n");
};

/* the fence of a film: its picture, and below it what it says if that is too long for a caption */
export const film = ({ uri, text = "", author, date }, picture) => {
   const said = text.replace(/\s+/g, " ").trim();
   const short = said.length <= 100;
   const caption = [short && said, author, date].filter(Boolean).join(", ").replace(/"/g, "”");
   const wrapped = said.replace(/(.{1,72})(?:\s+|$)/g, "$1\n").trimEnd();
   return `\`\`\`${uri}${caption ? ` caption="${caption}"` : ""}\n${[picture, !short && wrapped].filter(Boolean).join("\n\n").replace(/^```/gm, "~~~") || uri}\n\`\`\``;
};

/* a picture, sound, film or post: what it shows for those who cannot see it, and the caption */
const embed = ({ local, uri }) => {
   const found = medium(uri ?? "");
   // the editor writes the words or the picture as soon as the address is there
   if (found) return found.scheme === "twitter" ? `   — ${found.uri}` : found.uri;
   const name = decodeURIComponent((local ?? uri).split(/[?#]/)[0].split("/").at(-1)).replace(/\.\w+$/, "").replace(/["\\[\]]/g, "");
   const known = KINDS[extension(local ?? uri)] ? name : "";
   return `![${field(known || "what it shows")}](${literal(local ? encodeURI(local).replace(/[()]/g, sign => sign === "(" ? "%28" : "%29") : uri)} "${field(known || "caption")}")`;
};

/* what was pasted as ![[picture.png|words]] or ![words](picture.png), or a bare address */
export const media = text => {
   const wiki = text.match(/!\[\[([^\]|#]+)[^\]]*\]\]/);
   const inline = text.match(/!\[[^\]]*\]\(<?([^)>\s]+)>?[^)]*\)/);
   const address = wiki ? wiki[1] : inline ? decodeURI(inline[1]) : text.trim().match(/^(?:https?:\/\/|youtube:|instagram:|tiktok:)\S+$/)?.[0];
   return address ? /^(?:https?|youtube|instagram|tiktok):/.test(address) ? { uri: address } : { local: address } : null;
};

const aside = sign => ({ selection, before }) => ({ text: `${/\S$/.test(before.slice(0, before.length - selection.length)) ? " " : ""}(${sign}>${selection ? literal(line(selection)) : "${}"})` });

const newthought = ({ selection, row }) => {
   if (selection) return { text: literal(line(selection).toUpperCase()) };
   if (row.trim() && !/^[\s>#|{`-]/.test(row)) {
      const opening = row.match(/^(?:\S+\s+){1,3}?\S*[,;:.!?](?=\s)/)?.[0].slice(0, -1) || row.split(/\s+/).slice(0, 3).join(" ");
      return { text: `${literal(opening.toUpperCase())}${literal(row.slice(opening.length))}`, row: true };
   }
   return { text: "${OPENING WORDS} ${}" };
};

const epigraph = ({ selection, clipboard }) => {
   const source = (selection || (/^https?:\S+$/.test(clipboard.trim()) || clipboard.length > 1200 ? "" : clipboard)).trim();
   const [, body, by] = source.match(/^([\s\S]*?)(?:\s*\n\s*|\s+)[—–]\s*([^\n—–]+)$/) || [null, source, ""];
   const words = body.split("\n").map(row => row.replace(/^\s*>\s?/, "").trim()).join("\n").replace(/^["“„»]|["”“«]$/g, "").trim();
   const quote = words ? words.split(/\n{2,}/).map(part => `   ${literal(line(part))}`).join("\n\n") : "   ${quotation}";
   return { text: `${quote}\n   — ${by ? literal(line(by)) : "${Name}, *${Work}*"}`, block: true };
};

const front = ({ doc, name, today }) => {
   if (/^(\+\+\+|---)\n/.test(doc)) return null;
   const title = doc.match(/^# (.+)$/m)?.[1] || doc.match(/^(.+)\n=+$/m)?.[1] || name;
   return { text: `+++\nmarkdown = 3000.0\ntitle = ${literal(JSON.stringify(title))}\nlang = "${german(doc) ? "de" : "en"}"\nkicker = "\${${today}}"\nabstract = "\${what the reader learns}"\n+++\n\n`, top: true };
};

const title = mark => ({ selection, row }) => {
   const words = line(selection || row.replace(/^#+ /, ""));
   return words ? { text: `${literal(words)}\n${mark.repeat(width(words))}`, block: true, row: !selection } : { text: `\${Title}\n${mark.repeat(5)}`, block: true };
};

const page = ({ before }) => {
   const last = [...before.matchAll(/\[p\. (\d+)/g)].at(-1);
   return { text: `[p. \${1:${last ? Number(last[1]) + 1 : 1}}]` };
};

const chart = type => ({ before, selection }) => {
   const data = payload(type, lastTable(selection || before));
   const caption = heading(before);
   if (!data) return { text: caption ? captioned(fields(example(`chart:${type}`)), caption) : fields(example(`chart:${type}`)), block: true };
   return { text: `\`\`\`chart:${type} caption="${field((caption || "what to notice").replaceAll('"', "”"))}"\n${literal(JSON.stringify(data))}\n\`\`\``, block: true };
};

const control = kind => ({ selection }) => {
   const source = example(kind).split("\n");
   if (!selection) return { text: literal(source.join("\n")), block: true };
   const data = JSON.parse(source[1]);
   const words = line(selection);
   if ("name" in data) data.name = slug(words);
   if (kind === "button") delete data.item;
   data["label" in data ? "label" : "summary"] = words;
   return { text: literal([source[0], JSON.stringify(data), source[2]].join("\n")), block: true };
};

const fence = kind => () => ({ text: fields(example(kind)), block: true });

const code = ({ selection, clipboard, before }) => {
   const source = selection || (/\n/.test(clipboard) && /[{}();=]/.test(clipboard) && clipboard.length < 4000 ? clipboard.trimEnd() : "");
   return { text: `\`\`\`\${language} caption="${field((heading(before) || "what to notice").replaceAll('"', "”"))}"\n${source ? literal(source) : "${}"}\n\`\`\``, block: true };
};

const figure = ({ selection, row, before, clipboard, pick }) => {
   const above = before.trimEnd().split("\n").at(-1).trim();
   if (!selection && !row.trim() && /^!\[.*[\])]$/.test(above) && media(above)) return { text: embed(media(above)), block: true, above: true };
   const written = media(selection) || media(row);
   const found = written || media(clipboard);
   if (found) return { text: embed(found), block: true, row: Boolean(written) && !selection };
   return pick ? pick().then(path => path && { text: embed({ local: path }), block: true }) : null;
};

const entry = (id, words, show, build, wants = "") => ({ id, words, show, build, wants });

export const SNIPPETS = [
   entry("note", "footnote fußnote anmerkung numbered source reference", "claim (#>source)", aside("#")),
   entry("side", "sidenote aside margin marginnote rand unnumbered", "claim (->by the way)", aside("-")),
   entry("new thought", "newthought opening section small caps", "NEW THOUGHTS open here", newthought),
   entry("epigraph", "quote quotation zitat motto blockquote", "   words\n   — Name, *Work*", epigraph, "clipboard"),
   entry("figure", "image picture bild photo video audio embed media youtube instagram tiktok twitter tweet film", "![words](file \"caption\")", figure, "clipboard"),
   entry("title", "h1 heading document überschrift", "Title\n=====", title("=")),
   entry("section", "h2 heading überschrift", "Section\n-------", title("-")),
   entry("front matter", "toml metadata properties header", "+++\ntitle = \"…\"", front),
   entry("map", "karte place ort address adresse openstreetmap geo", "geo:Alexanderplatz 1, Berlin", ({ selection }) => ({ text: `geo:${literal(selection.trim()) || field("address")}`, block: true })),
   entry("table", "tabelle csv spreadsheet data", "| a |  1 |\n|---|---:|", ({ selection, clipboard }) => ({ text: literal(table(selection) || table(clipboard) || "") || "| ${measure} | ${value} |\n|---------|------:|\n| ${first}   |     0 |\n| ${second}  |     0 |", block: true }), "clipboard"),
   ...CHARTS.map(type => entry(`chart ${type}`, `graph plot diagramm ${type === "pie" ? "bar" : ""}`, { line: "╭─╯ y over x", dotdash: "· : ·  x against y", slope: "a ╱ b  before, after", sparkline: "▂▃▅▂▇", bar: "▇▇▇▇ 4\n▇▇ 2", sankey: "a ═╦═ b\n   ╚═ c", pie: "▇▇▇ drawn as bars" }[type], chart(type))),
   entry("code", "source listing fence snippet", "```ruby\n…", code, "clipboard"),
   entry("mermaid", "diagram flowchart structure", "a → b → c", fence("mermaid")),
   entry("datatree", "files folder sizes directory", "12B data\n 4B    a.md", ({ files }) => ({ text: files?.list.length ? `\`\`\`datatree caption="${field(files.folder || "vault")}"\n${literal(tree(files.folder, files.list))}\n\`\`\`` : fields(example("datatree")), block: true })),
   entry("automaton", "state machine transitions", "(a) ─on→ (b)", fence("automaton")),
   entry("pipeline", "process flow data operations", "in ▸ op ▸ out", fence("pipeline")),
   entry("promptmap", "prompt requirements provenance", "1 → node, edge", () => ({
      // the spans count the 🦫 and its space, which are gone once the words are a field;
      // "self" is the one target every note has
      text: fields(example("promptmap").replace(/"span":\[(\d+),(\d+)\]/g, (_, from, to) => `"span":[${from - 2},${to - 2}]`)
         .replace(/"was_bleibt":"[^"]*"/g, '"was_bleibt":"self"')), block: true
   })),
   entry("sparql", "wikidata query qlever", "SELECT ?item", ({ selection }) => ({ text: fields(example("sparql")).replace("wd:Q42", /^Q\d+$/.test(selection.trim()) ? `wd:${selection.trim()}` : "wd:${Q42}"), block: true })),
   entry("math", "formula equation latex", "$$ a / b $$", ({ selection }) => ({ text: `$$${selection ? literal(line(selection)) : "${}"}$$`, block: true })),
   entry("page", "pagebreak seite scan folio", "[p. 12 = ii]", page),
   entry("wide", "hint full width breit", "{.wide}", () => ({ text: "{.wide}", block: true })),
   entry("sortable", "hint table sort", "{.sortable}", () => ({ text: "{.sortable}", block: true })),
   ...CONTROLS.map(kind => entry(kind, "control form input", "[ native control ]", control(kind)))
];

export const search = query => {
   const wanted = query.toLowerCase();
   const rank = item => item.id.startsWith(wanted) ? 0 : item.id.split(" ").some(word => word.startsWith(wanted)) ? 1 : item.words.split(" ").some(word => word.startsWith(wanted)) ? 2 : 3;
   return SNIPPETS.map(item => [rank(item), item]).filter(([score]) => score < 3).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
};
