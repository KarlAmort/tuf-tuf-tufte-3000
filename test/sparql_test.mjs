import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document = { documentElement: { lang: "en" } };

const source = fs.readFileSync(new URL("../render.js", import.meta.url), "utf8");
const { SPARQL_ENDPOINT, sparqlLanguages, sparqlMarkdown } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

assert.equal(SPARQL_ENDPOINT, "https://qlever.dev/api/wikidata");
assert.deepEqual(sparqlLanguages(["de-DE", "fr"], "en-GB"), ["de-de", "de", "fr", "en-gb", "en", "mul"]);

const classes = (...names) => ({ contains: name => names.includes(name) });
const text = value => ({ nodeType: 3, textContent: value });
const heading = (value, ...names) => ({ textContent: value, classList: classes(...names) });
const value = (sourceValue, link = null, language = null) => ({
   childNodes: [text(sourceValue)],
   querySelector: selector => selector === "a[href]" ? link : selector === "small" && language ? { textContent: `@${language}` } : null,
});
const headers = [heading("work"), heading("published", "num")];
const cells = [
   value("Douglas Adams (Q42)", { href: "http://www.wikidata.org/entity/Q42", textContent: "Douglas Adams (Q42)", querySelector: selector => selector === ".wb-itemlink-label" ? { textContent: "Douglas Adams" } : null }),
   value("2024-01-01"),
];
const table = {
   tHead: { rows: [{ cells: headers }] },
   tBodies: [{ rows: [{ cells }] }],
};
const wrap = {
   classList: classes("table-wrap", "sortable"),
   matches: () => false,
   querySelector: selector => selector === "table" ? table : null,
};
const markdown = sparqlMarkdown(wrap);

assert.match(markdown, /^\| work/);
assert.match(markdown, /published \|\n\|-+/);
assert.match(markdown, /2024-01-01 \|/);
assert.match(markdown, /\{\.sortable\}/);
assert.match(markdown, /\[Douglas Adams\]\[result-1\]/);
assert.match(markdown, /\[result-1\]: http:\/\/www\.wikidata\.org\/entity\/Q42/);
assert.equal(markdown.split("\n")[0].length, markdown.split("\n")[1].length);

console.log("sparql: 9 assertions.");
