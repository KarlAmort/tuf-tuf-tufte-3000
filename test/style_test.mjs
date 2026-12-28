import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../styles.js", import.meta.url), "utf8");
const testable = source.replace(/const MANIFEST = .*?;\n/, 'const MANIFEST = new URL("https://example.test/styles/manifest.json");\n');
const { loadStyles, requestedStyle, validStyle } = await import(`data:text/javascript;base64,${Buffer.from(testable).toString("base64")}`);
const records = [{ id: "house" }, { id: "measured" }];
const storage = { getItem: () => "house" };

assert.equal(validStyle({ id: "measured", label: "Measured", css: "style.css", schemes: ["auto", "light", "dark"] }), true);
assert.equal(validStyle({ id: "Measured", label: "Measured", css: "style.css", schemes: ["auto", "light", "dark"] }), false);
assert.equal(requestedStyle(records, { search: "?style=measured" }, storage), "measured");
assert.equal(requestedStyle(records, { search: "?style=missing" }, storage), "house");
const payloads = new Map([
   ["https://example.test/styles/manifest.json", ["house/style.json", "measured/style.json"]],
   ["https://example.test/styles/house/style.json", { id: "house", label: "House", css: "style.css", schemes: ["auto", "light", "dark"] }],
   ["https://example.test/styles/measured/style.json", { id: "measured", label: "Measured", css: "style.css", schemes: ["auto", "light", "dark"] }],
]);
const loaded = await loadStyles(async (url) => ({ ok: true, json: async () => payloads.get(url.href) }));
assert.deepEqual(loaded.map(({ id }) => id), ["house", "measured"]);
assert.equal(loaded[1].cssUrl.href, "https://example.test/styles/measured/style.css");
assert.match(source, /tuf-tuf-tufte-style/);
assert.match(source, /URLSearchParams\(location\.search\)\.get\("style"\)/);
assert.match(source, /querySelectorAll\("\[data-style-select\]"\)/);
assert.match(source, /document\.documentElement\.dataset\.style/);
assert.match(source, /tufte:style/);

const manifest = JSON.parse(fs.readFileSync(new URL("../styles/manifest.json", import.meta.url), "utf8"));
assert.deepEqual(manifest, ["house/style.json"]);
console.log("style: 12 assertions.");
