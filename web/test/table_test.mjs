import assert from "node:assert/strict";
import fs from "node:fs";

class Classes {
   constructor(...names) { this.names = new Set(names); }
   contains(name) { return this.names.has(name); }
}

class Cell {
   constructor(value, detail = "") {
      this.value = value;
      this.detail = detail;
      this.textContent = [value, detail].filter(Boolean).join(" ");
      this.attributes = new Map();
   }

   cloneNode() {
      const copy = { textContent: this.textContent };
      copy.querySelectorAll = () => this.detail ? [{ remove: () => { copy.textContent = this.value; } }] : [];
      return copy;
   }

   getAttribute(name) { return this.attributes.get(name) ?? null; }
   setAttribute(name, value) { this.attributes.set(name, value); }
   removeAttribute(name) { this.attributes.delete(name); }
}

class Button extends EventTarget {
   constructor() {
      super();
      this.tagName = "BUTTON";
      this.attributes = new Map();
   }

   setAttribute(name, value) { this.attributes.set(name, value); }
   getAttribute(name) { return this.attributes.get(name) ?? null; }
   click() { this.dispatchEvent(new Event("click")); }
}

class Header extends Cell {
   replaceChildren(button) {
      this.button = button;
      this.textContent = button.textContent;
   }
}

class Row {
   constructor(id, values, group = false) {
      this.dataset = id ? { id } : {};
      this.cells = values;
      this.classList = new Classes(...(group ? ["group"] : []));
   }
}

class Body {
   constructor(rows) { this.rows = rows; }
   append(...rows) { this.rows.splice(0, this.rows.length, ...rows); }
}

const headers = [new Header("term"), new Header("count"), new Header("observed")];
const anatomy = new Row("anatomy", [new Cell("anatomy")], true);
const behavior = new Row("behavior", [new Cell("behavior")], true);
const body = new Body([
   anatomy,
   new Row("same-z", [new Cell("same", "alpha"), new Cell("12 847", "pass 2"), new Cell("2025-02-03 14:07")]),
   new Row("missing", [new Cell("missing"), new Cell("—"), new Cell("—")]),
   new Row("early", [new Cell("alpha"), new Cell("2"), new Cell("2024-12-31")]),
   new Row("same-a", [new Cell("same", "zulu"), new Cell("12 847"), new Cell("2025-02-01")]),
   behavior,
   new Row("late", [new Cell("zeta"), new Cell("90"), new Cell("14:07")]),
   new Row("soon", [new Cell("beta"), new Cell("10"), new Cell("09:30")])
]);
const total = new Row("total", [new Cell("total"), new Cell("25 796"), new Cell("—")]);
const document = {
   documentElement: { lang: "en" },
   createElement(name) {
      assert.equal(name, "button");
      return new Button();
   }
};
globalThis.document = document;
const source = fs.readFileSync(new URL("../render.js", import.meta.url), "utf8");
const { sortables, tableGroups } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const table = {
   dataset: {},
   ownerDocument: document,
   tHead: { rows: [{ cells: headers }] },
   tBodies: [body],
   closest: () => null,
   querySelectorAll: selector => {
      assert.equal(selector, "th[aria-sort]");
      return headers.filter(header => header.getAttribute("aria-sort"));
   }
};
const root = { querySelectorAll: () => [table] };
const ids = () => body.rows.map(row => row.dataset.id);

assert.deepEqual(ids(), ["anatomy", "same-z", "missing", "early", "same-a", "behavior", "late", "soon"], "the no-JavaScript row order is intact");
assert.ok(headers.every(header => !header.button), "the no-JavaScript headings are intact");

sortables(root);
assert.ok(headers.every(header => header.button.tagName === "BUTTON" && header.button.type === "button"), "native buttons provide click, Enter, and Space activation");
assert.equal(headers[1].button.getAttribute("aria-label"), "sort by count");

headers[1].button.click();
assert.equal(headers[1].getAttribute("aria-sort"), "ascending");
assert.deepEqual(ids(), ["anatomy", "early", "same-z", "same-a", "missing", "behavior", "soon", "late"]);
assert.equal(total.dataset.id, "total", "the footer total remains outside the sorted body");

headers[1].button.click();
assert.equal(headers[1].getAttribute("aria-sort"), "descending");
assert.deepEqual(ids(), ["anatomy", "same-z", "same-a", "early", "missing", "behavior", "late", "soon"]);

headers[2].button.click();
assert.equal(headers[1].getAttribute("aria-sort"), null);
assert.equal(headers[2].getAttribute("aria-sort"), "ascending");
assert.deepEqual(ids(), ["anatomy", "early", "same-a", "same-z", "missing", "behavior", "soon", "late"]);

headers[0].button.click();
assert.deepEqual(ids(), ["anatomy", "early", "missing", "same-a", "same-z", "behavior", "soon", "late"], "details travel with equal stable parent terms");

sortables(root);
assert.ok(headers.every(header => header.button.tagName === "BUTTON"), "enhancement is idempotent");

const toggle = new Button();
toggle.setAttribute("aria-expanded", "false");
const group = { dataset: { tableGroup: "collapsed" }, classList: new Classes("group"), querySelector: () => toggle };
const first = { classList: new Classes(), hidden: false };
const second = { classList: new Classes(), hidden: false };
const next = { classList: new Classes("group") };
group.nextElementSibling = first;
first.nextElementSibling = second;
second.nextElementSibling = next;
const groupRoot = { querySelectorAll: selector => selector === "[data-table-group]" ? [group] : [], matches: () => false };

tableGroups(groupRoot);
assert.equal(first.hidden, true, "collapsed rows start hidden");
assert.equal(second.hidden, true, "every row through the next group is governed");
toggle.click();
assert.equal(toggle.getAttribute("aria-expanded"), "true");
assert.equal(first.hidden, false, "one click opens the group in place");
tableGroups(groupRoot);
toggle.click();
assert.equal(first.hidden, true, "enhancement is idempotent");

// Sorting an organisation must retain its historical names and open evidence.
const parentA = new Row("parent-a", [new Cell("A"), new Cell("")]);
const childA = new Row("child-a", [new Cell("↳ Historic A"), new Cell("40")]);
const detailA = new Row("detail-a", [new Cell("Evidence")]);
detailA.dataset.detailFor = "a";
const parentB = new Row("parent-b", [new Cell("B"), new Cell("")]);
const childB = new Row("child-b", [new Cell("↳ Historic B"), new Cell("10")]);
body.rows = [anatomy, parentA, childA, detailA, parentB, childB];
headers[1].removeAttribute("aria-sort");
headers[1].button.click();
assert.deepEqual(ids(), ["anatomy", "parent-b", "child-b", "parent-a", "child-a", "detail-a"]);
headers[1].button.click();
assert.deepEqual(ids(), ["anatomy", "parent-a", "child-a", "detail-a", "parent-b", "child-b"]);
table.dataset = {};
table.closest = () => ({lang: "de"});
sortables(root);
assert.equal(headers[1].button.getAttribute("aria-label"), "Nach count sortieren");
