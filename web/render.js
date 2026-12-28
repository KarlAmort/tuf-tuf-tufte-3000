/* Shared, host-neutral SVG renderers. The web enhancement and the Obsidian
   plugin bundle import this one implementation. */

const SVG = "http://www.w3.org/2000/svg";
const el = (name, attrs = {}, text) => {
   const node = document.createElementNS(SVG, name);
   for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
   if (text !== undefined) node.textContent = text;
   return node;
};
const extent = (values) => [Math.min(...values), Math.max(...values)];
const scale =
   ([d0, d1], [r0, r1]) =>
   (v) =>
      r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
/* The embed of a film or a post. Saved words stay until Twitter says it has drawn the post, and for good if it is gone. */
export const embedded = (address, words) => {
   const frame = document.createElement("iframe");
   const url = new URL(address);
   const [, provider] = url.hostname.match(/(twitter|tiktok|youtube)/) ?? [];
   const dark = document.body.classList.contains("theme-dark") || !document.body.classList.contains("theme-light") && matchMedia("(prefers-color-scheme: dark)").matches;
   if (provider === "twitter") url.searchParams.set("theme", dark ? "dark" : "light");
   frame.src = url.href;
   frame.title = provider ?? "embedded media";
   frame.className = `player player-${provider ?? "other"}`;
   frame.allow = "encrypted-media; fullscreen; picture-in-picture; web-share";
   frame.allowFullscreen = true;
   frame.referrerPolicy = "strict-origin-when-cross-origin"; // YouTube plays for nobody it cannot name
   if (words) frame.style.blockSize = "0";
   let seen = false;
   const listen = ({ source, data }) => {
      if (seen && !frame.isConnected) return void removeEventListener("message", listen);
      if (source !== frame.contentWindow) return;
      seen = true;
      const { method, params } = data?.["twttr.embed"] ?? {};
      const height = method === "twttr.private.resize" ? params?.[0]?.height : 0;
      if (height > 0) {
         frame.style.blockSize = `${height}px`;
         if (words) words.hidden = true;
      }
      if (method === "twttr.private.no_results") frame.remove();
   };
   if (provider === "twitter") addEventListener("message", listen);
   return frame;
};

export const locale = document.documentElement.lang || "en";
export const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
const fmtTick = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, useGrouping: false });

const tableSelector = ":is(.sortable, table.sortable) table, table.sortable";
const tableText = (cell) => {
   const copy = cell?.cloneNode(true);
   if (!copy) return "";
   for (const detail of copy.querySelectorAll("small")) detail.remove();
   return copy.textContent
      .replace(/[\u00a0\u202f]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
};
const tableAbsent = (value) => value === "" || value === "—";
const tableNumber = (value) => {
   const source = value.replace(/[\s\u00a0\u202f]/g, "");
   return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(source) ? Number(source) : null;
};
const tableTime = (value) => {
   let match = value.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
   if (match && (match[2] || match[4])) {
      const [, year, month = "00", day = "00", hour = "00", minute = "00", second = "00"] = match;
      return Number(`${year}${month}${day}${hour}${minute}${second}`);
   }
   match = value.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
   return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] || 0) : null;
};
const tableKind = (values) => {
   const present = values.filter((value) => !tableAbsent(value));
   if (present.length && present.every((value) => tableTime(value) !== null)) return "time";
   if (present.length && present.every((value) => tableNumber(value) !== null)) return "number";
   return "text";
};
const tableCompare = (type, collator, left, right) => {
   if (tableAbsent(left) || tableAbsent(right)) {
      if (tableAbsent(left) === tableAbsent(right)) return 0;
      return tableAbsent(left) ? 1 : -1;
   }
   if (type === "time") return tableTime(left) - tableTime(right);
   if (type === "number") return tableNumber(left) - tableNumber(right);
   return collator.compare(left, right);
};
const tableRows = (body) => {
   const partitions = [[]];
   for (const row of body.rows) {
      if (row.classList.contains("group")) partitions.push([row]);
      else partitions.at(-1).push(row);
   }
   return partitions;
};
const tableSort = (partition, column, direction, collator) => {
   const heading = partition.filter((row) => row.classList.contains("group"));
   const data = partition.filter((row) => !row.classList.contains("group"));
   const families = [];
   for (const row of data) {
      const subordinate = tableText(row.cells[0]).startsWith("↳") || row.dataset.detailFor !== undefined;
      if (subordinate && families.length) families.at(-1).push(row);
      else families.push([row]);
   }
   const values = families.map((rows) => rows.map((row) => tableText(row.cells[column])).find((value) => !tableAbsent(value)) || "");
   const type = tableKind(values);
   const ordered = families
      .map((rows, index) => ({ index, rows, value: values[index] }))
      .sort((left, right) => {
         const compared = tableCompare(type, collator, left.value, right.value);
         if (compared === 0) return left.index - right.index;
         if (tableAbsent(left.value) || tableAbsent(right.value)) return compared;
         return direction * compared;
      });
   return [...heading, ...ordered.flatMap((item) => item.rows)];
};
const tableEnhance = (table) => {
   if (table.dataset.sorted !== undefined || !table.tHead?.rows[0] || !table.tBodies[0]) return;
   table.dataset.sorted = "";
   const body = table.tBodies[0];
   const language = table.closest("[lang]")?.lang || table.ownerDocument.documentElement.lang || "en";
   const collator = new Intl.Collator(language, { numeric: true });
   [...table.tHead.rows[0].cells].forEach((header, column) => {
      const label = header.textContent.trim();
      const button = table.ownerDocument.createElement("button");
      button.type = "button";
      button.className = "table-sort";
      button.setAttribute("aria-label", language.startsWith("de") ? `Nach ${label} sortieren` : `sort by ${label}`);
      button.textContent = label;
      header.replaceChildren(button);
      button.addEventListener("click", () => {
         const ascending = header.getAttribute("aria-sort") !== "ascending";
         for (const other of table.querySelectorAll("th[aria-sort]")) other.removeAttribute("aria-sort");
         header.setAttribute("aria-sort", ascending ? "ascending" : "descending");
         const direction = ascending ? 1 : -1;
         body.append(...tableRows(body).flatMap((partition) => tableSort(partition, column, direction, collator)));
      });
   });
};

export const sortables = (root) => {
   const tables = [...root.querySelectorAll(tableSelector)];
   if (root.matches?.(tableSelector)) tables.unshift(root);
   for (const table of tables) tableEnhance(table);
};

const tableGroupRows = (heading) => {
   const rows = [];
   let row = heading.nextElementSibling;
   while (row && !row.classList.contains("group")) {
      rows.push(row);
      row = row.nextElementSibling;
   }
   return rows;
};
const tableGroupEnhance = (heading) => {
   if (heading.dataset.tableGroupEnhanced !== undefined) return;
   const button = heading.querySelector("[data-table-group-toggle]");
   if (!button) return;
   heading.dataset.tableGroupEnhanced = "";
   button.disabled = false;
   const paint = (expanded) => {
      button.setAttribute("aria-expanded", String(expanded));
      for (const row of tableGroupRows(heading)) row.hidden = !expanded;
   };
   button.addEventListener("click", () => paint(button.getAttribute("aria-expanded") !== "true"));
   paint(heading.dataset.tableGroup !== "collapsed");
};

export const tableGroups = (root) => {
   const groups = [...root.querySelectorAll("[data-table-group]")];
   if (root.matches?.("[data-table-group]")) groups.unshift(root);
   for (const group of groups) tableGroupEnhance(group);
};

/* SPARQL is an operated code figure. The query remains visible source; an
   explicit submit is the only operation which contacts QLever. Result terms
   retain their SPARQL JSON kind, datatype, lexical value, and language in the
   DOM while the visible table uses the house's ordinary table grammar. */
export const SPARQL_ENDPOINT = "https://qlever.dev/api/wikidata";
const XSD = "http://www.w3.org/2001/XMLSchema#";
const numericDatatypes = new Set([
   "byte", "decimal", "double", "float", "int", "integer", "long", "negativeInteger",
   "nonNegativeInteger", "nonPositiveInteger", "positiveInteger", "short", "unsignedByte",
   "unsignedInt", "unsignedLong", "unsignedShort",
].map(name => `${XSD}${name}`));
const temporalDatatypes = new Set(["date", "dateTime", "gDay", "gMonth", "gMonthDay", "gYear", "gYearMonth", "time"].map(name => `${XSD}${name}`));
const controllers = new WeakMap();
let sparqlIndex = 0;

const languageParts = language => {
   const normalized = String(language).trim().toLocaleLowerCase();
   if (!normalized.match(/^[a-z]{2,3}(?:-[a-z0-9]+)*$/)) return [];
   const base = normalized.split("-")[0];
   return normalized === base ? [base] : [normalized, base];
};

export const sparqlLanguages = (browser = globalThis.navigator?.languages ?? [], documentLanguage = globalThis.document?.documentElement?.lang) => {
   const ordered = [...browser, documentLanguage, "mul", "en"].flatMap(languageParts);
   return [...new Set(ordered)];
};

const wikidataTerm = value => {
   const match = String(value).match(/^https?:\/\/www\.wikidata\.org\/(?:entity|prop\/direct)\/(Q\d+|P\d+|L\d+(?:-[FS]\d+)?)$/);
   if (!match) return null;
   return { id: match[1], entity: `http://www.wikidata.org/entity/${match[1]}` };
};

const qlever = async (query, signal) => {
   const url = new URL(SPARQL_ENDPOINT);
   url.search = new URLSearchParams({ query });
   const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/sparql-results+json" },
      signal,
   });
   const source = await response.text();
   let payload;
   try {
      payload = JSON.parse(source);
   } catch {
      throw new Error(`HTTP ${response.status}; response is not SPARQL JSON`);
   }
   if (!response.ok) {
      const message = payload.exception ?? payload.message ?? payload.error ?? `HTTP ${response.status}`;
      throw new Error(String(message));
   }
   return payload;
};

const labelRank = (binding, languages) => {
   const language = binding?.["xml:lang"]?.toLocaleLowerCase();
   const rank = languages.indexOf(language);
   return rank < 0 ? languages.length : rank;
};

const companionLabels = (payload, languages) => {
   const labels = new Map();
   for (const row of payload.results?.bindings ?? []) {
      for (const [variable, binding] of Object.entries(row)) {
         if (binding.type !== "uri") continue;
         const names = [`${variable}Label`, `${variable}_label`, `${variable}Name`, `${variable}_name`];
         const candidates = names.map(name => row[name]).filter(candidate => candidate?.type === "literal");
         if (!candidates.length) continue;
         candidates.sort((left, right) => labelRank(left, languages) - labelRank(right, languages));
         labels.set(binding.value, candidates[0]);
      }
   }
   return labels;
};

const labelQueries = (entities, languages) => {
   const prefix = "PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n";
   const filter = languages.map(language => JSON.stringify(language)).join(", ");
   const chunks = [];
   let current = [];
   for (const entity of entities) {
      const candidate = [...current, entity];
      const values = candidate.map(value => `<${value}>`).join(" ");
      const query = `${prefix}SELECT ?entity ?label WHERE { VALUES ?entity { ${values} } ?entity rdfs:label ?label . FILTER(LANG(?label) IN (${filter})) }`;
      if (current.length && new URLSearchParams({ query }).toString().length > 6000) {
         chunks.push(current);
         current = [entity];
      } else current = candidate;
   }
   if (current.length) chunks.push(current);
   return chunks.map(chunk => {
      const values = chunk.map(value => `<${value}>`).join(" ");
      return `${prefix}SELECT ?entity ?label WHERE { VALUES ?entity { ${values} } ?entity rdfs:label ?label . FILTER(LANG(?label) IN (${filter})) }`;
   });
};

const wikidataLabels = async (payload, languages, signal) => {
   const bySource = new Map();
   for (const row of payload.results?.bindings ?? []) {
      for (const binding of Object.values(row)) {
         if (binding.type !== "uri") continue;
         const term = wikidataTerm(binding.value);
         if (term) bySource.set(binding.value, term.entity);
      }
   }
   const labels = companionLabels(payload, languages);
   const wanted = [...new Set([...bySource].filter(([source]) => !labels.has(source)).map(([, entity]) => entity))];
   if (!wanted.length) return labels;

   const candidates = new Map();
   for (const query of labelQueries(wanted, languages)) {
      const response = await qlever(query, signal);
      for (const row of response.results?.bindings ?? []) {
         if (!row.entity?.value || !row.label) continue;
         const list = candidates.get(row.entity.value) ?? [];
         list.push(row.label);
         candidates.set(row.entity.value, list);
      }
   }
   for (const [source, entity] of bySource) {
      if (labels.has(source)) continue;
      const options = candidates.get(entity) ?? [];
      options.sort((left, right) => labelRank(left, languages) - labelRank(right, languages) || left.value.localeCompare(right.value));
      if (options[0]) labels.set(source, options[0]);
   }
   return labels;
};

const bindingCategory = binding => {
   if (!binding) return "absent";
   if (numericDatatypes.has(binding.datatype)) return "number";
   if (temporalDatatypes.has(binding.datatype)) return "time";
   if (binding.datatype === `${XSD}boolean`) return "boolean";
   return binding.type;
};

const formattedNumber = lexical => {
   const match = String(lexical).match(/^([+-]?)(\d+)(\.\d+)?([eE][+-]?\d+)?$/);
   if (!match) return lexical;
   const [, sign, integer, fraction = "", exponent = ""] = match;
   const grouped = integer.length < 5 ? integer : integer.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
   return `${sign}${grouped}${fraction}${exponent}`;
};

const compactIri = value => {
   try {
      const uri = new URL(value);
      return `${uri.host}${decodeURIComponent(uri.pathname)}${uri.search}${uri.hash}`.replace(/\/$/, "");
   } catch {
      return value;
   }
};

const linkedIri = value => {
   try {
      const uri = new URL(value);
      return ["http:", "https:"].includes(uri.protocol) ? uri.href : null;
   } catch {
      return null;
   }
};

const termCell = (cell, binding, label) => {
   if (!binding) {
      cell.textContent = "—";
      return;
   }
   cell.dataset.bindingType = binding.type;
   cell.dataset.value = binding.value;
   if (binding.datatype) cell.dataset.datatype = binding.datatype;
   if (binding["xml:lang"]) cell.lang = binding["xml:lang"];
   const category = bindingCategory(binding);
   if (category === "number" || category === "boolean") {
      const data = document.createElement("data");
      data.value = binding.value;
      data.textContent = category === "number" ? formattedNumber(binding.value) : binding.value;
      cell.append(data);
      return;
   }
   if (category === "time") {
      const time = document.createElement("time");
      time.dateTime = binding.value;
      time.textContent = binding.value;
      cell.append(time);
      return;
   }
   if (binding.type === "uri") {
      const href = linkedIri(binding.value);
      if (!href) {
         const code = document.createElement("code");
         code.textContent = binding.value;
         cell.append(code);
         return;
      }
      const link = document.createElement("a");
      link.href = href;
      const term = wikidataTerm(binding.value);
      if (term) {
         const item = document.createElement("span");
         const name = document.createElement("span");
         const id = document.createElement("span");
         item.className = "wb-itemlink";
         name.className = `wb-itemlink-label${label ? "" : " wb-empty"}`;
         name.textContent = label?.value ?? "label unavailable";
         if (label?.["xml:lang"]) name.lang = label["xml:lang"];
         id.className = "wb-itemlink-id";
         id.textContent = `(${term.id})`;
         item.append(name, " ", id);
         link.append(item);
      } else link.textContent = compactIri(binding.value);
      cell.append(link);
      return;
   }
   if (binding.type === "bnode") {
      const code = document.createElement("code");
      code.textContent = `_:${binding.value}`;
      cell.append(code);
      return;
   }
   const text = document.createElement("span");
   text.textContent = binding.value;
   cell.append(text);
   if (binding["xml:lang"]) {
      const language = document.createElement("small");
      language.textContent = `@${binding["xml:lang"]}`;
      cell.append(language);
   }
};

const resultParts = payload => {
   if (typeof payload.boolean === "boolean") {
      return { headers: ["result"], rows: [{ result: { type: "literal", datatype: `${XSD}boolean`, value: String(payload.boolean) } }] };
   }
   const headers = payload.head?.vars;
   const rows = payload.results?.bindings;
   if (!Array.isArray(headers) || !Array.isArray(rows)) throw new Error("response has no SELECT or ASK result");
   return { headers, rows };
};

const resultTable = (payload, labels, label) => {
   const { headers, rows } = resultParts(payload);
   const wrap = document.createElement("div");
   const table = document.createElement("table");
   wrap.className = "table-wrap sortable";
   table.className = "figure-data";
   table.setAttribute("aria-label", `${label} data`);
   const heading = table.createTHead().insertRow();
   const columnCategories = headers.map(name => {
      const present = rows.map(row => row[name]).filter(Boolean).map(bindingCategory);
      return present.length && present.every(category => category === "number" || category === "time") ? "num" : "";
   });
   headers.forEach((name, index) => {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = name;
      if (columnCategories[index]) cell.className = columnCategories[index];
      heading.append(cell);
   });
   const body = table.createTBody();
   for (const row of rows) {
      const line = body.insertRow();
      headers.forEach((name, index) => {
         const cell = line.insertCell();
         cell.dataset.label = name;
         if (columnCategories[index]) cell.className = columnCategories[index];
         termCell(cell, row[name], labels.get(row[name]?.value));
      });
   }
   wrap.append(table);
   return { wrap, rows: rows.length };
};

const markdownEscape = value => String(value).replace(/\r?\n/g, " ").replace(/([\\`*_[\]<>|])/g, "\\$1");
const markdownCell = (cell, references) => {
   const link = cell.querySelector("a[href]");
   if (link) {
      const uri = link.href;
      const label = link.querySelector?.(".wb-itemlink-label")?.textContent ?? link.textContent;
      let reference = references.get(uri);
      if (!reference) {
         reference = `result-${references.size + 1}`;
         references.set(uri, reference);
      }
      return `[${markdownEscape(label.trim())}][${reference}]`;
   }
   const language = cell.querySelector("small")?.textContent.trim();
   const source = [...cell.childNodes].filter(node => !(node.nodeType === 1 && node.matches("small"))).map(node => node.textContent).join("").trim();
   return `${markdownEscape(source || "—")}${language ? ` ·${markdownEscape(language.replace(/^@/, ""))}` : ""}`;
};
const graphemeSegmenter = globalThis.Intl?.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const wideGrapheme = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u1100-\u115f\u2329\u232a\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]|\u20e3/u;
const sourceWidth = value => {
   const source = String(value);
   const graphemes = graphemeSegmenter ? [...graphemeSegmenter.segment(source)].map(part => part.segment) : [...source];
   return graphemes.reduce((width, grapheme) => width + (/^[\p{Mark}\p{Format}]+$/u.test(grapheme) ? 0 : wideGrapheme.test(grapheme) ? 2 : 1), 0);
};

export const sparqlMarkdown = wrap => {
   const table = wrap.matches?.("table") ? wrap : wrap.querySelector("table");
   if (!table?.tHead?.rows[0]) return "";
   const references = new Map();
   const headers = [...table.tHead.rows[0].cells].map(cell => markdownEscape(cell.textContent.trim()));
   const rows = [...table.tBodies].flatMap(body => [...body.rows].map(row => [...row.cells].map(cell => markdownCell(cell, references))));
   const numeric = [...table.tHead.rows[0].cells].map(cell => cell.classList.contains("num"));
   const widths = headers.map((header, column) => Math.max(3, sourceWidth(header), ...rows.map(row => sourceWidth(row[column] ?? "—"))));
   const pad = (value, column) => numeric[column] ? `${" ".repeat(widths[column] - sourceWidth(value))}${value}` : `${value}${" ".repeat(widths[column] - sourceWidth(value))}`;
   const line = cells => `| ${cells.map(pad).join(" | ")} |`;
   const rule = widths.map((width, column) => numeric[column] ? `${"-".repeat(Math.max(3, width + 1))}:` : "-".repeat(width + 2));
   const source = [line(headers), `|${rule.join("|")}|`, ...rows.map(line)];
   const hints = ["wide", "margin", "sortable"].filter(name => wrap.classList.contains(name));
   if (hints.length) source.push("", `{${hints.map(name => `.${name}`).join(" ")}}`);
   if (references.size) {
      source.push("");
      for (const [uri, name] of references) source.push(`[${name}]: ${uri}`);
   }
   return `${source.join("\n")}\n`;
};

const queryMarkup = (figure, source, label, id) => {
   const form = document.createElement("form");
   const sourceLabel = document.createElement("label");
   const query = document.createElement("textarea");
   const menu = document.createElement("menu");
   const runItem = document.createElement("li");
   const copyItem = document.createElement("li");
   const run = document.createElement("button");
   const copy = document.createElement("button");
   const status = document.createElement("output");
   const results = document.createElement("div");
   const details = document.createElement("details");
   const summary = document.createElement("summary");
   const markdownLabel = document.createElement("label");
   const markdown = document.createElement("textarea");
   form.method = "get";
   form.action = SPARQL_ENDPOINT;
   form.dataset.sparqlForm = "";
   sourceLabel.htmlFor = id;
   sourceLabel.textContent = "SPARQL query";
   query.id = id;
   query.name = "query";
   query.value = source;
   query.required = true;
   query.spellcheck = false;
   query.autocomplete = "off";
   run.type = "submit";
   run.textContent = "run query";
   copy.type = "button";
   copy.dataset.sparqlCopy = "";
   copy.textContent = "copy markdown";
   copy.disabled = true;
   status.dataset.sparqlStatus = "";
   status.setAttribute("for", id);
   status.setAttribute("aria-live", "polite");
   status.value = "query: ready.";
   runItem.append(run);
   copyItem.append(copy);
   menu.append(runItem, copyItem);
   form.append(sourceLabel, query, menu, status);
   results.dataset.sparqlResults = "";
   details.dataset.sparqlMarkdown = "";
   details.hidden = true;
   summary.textContent = "edit table";
   markdownLabel.htmlFor = `${id}-markdown`;
   markdownLabel.textContent = "Markdown table";
   markdown.id = `${id}-markdown`;
   markdown.dataset.sparqlSource = "";
   markdown.spellcheck = false;
   details.append(summary, markdownLabel, markdown);
   figure.append(form, results, details);
   if (label) {
      const caption = document.createElement("figcaption");
      caption.textContent = label;
      figure.append(caption);
   }
};

export const sparqlView = (source, label = "") => {
   const figure = document.createElement("figure");
   figure.className = "sparql";
   figure.dataset.sparql = "";
   queryMarkup(figure, source, label, `sparql-query-${++sparqlIndex}`);
   return figure;
};

const seededResult = figure => {
   const direct = figure.nextElementSibling;
   const host = figure.parentElement;
   const seed = direct ?? (host?.children.length === 1 ? host.nextElementSibling : null);
   return seed?.matches(".table-wrap") ? seed : null;
};

const installSparql = figure => {
   if (figure.dataset.sparqlEnhanced !== undefined) {
      const seed = seededResult(figure);
      if (seed && !figure.contains(seed)) figure.tufSparqlPublish?.(seed, seed.querySelectorAll("tbody tr").length);
      return;
   }
   figure.dataset.sparqlEnhanced = "";
   const form = figure.querySelector("[data-sparql-form]");
   const query = form?.elements.query;
   const run = form?.querySelector('button[type="submit"]');
   const copy = figure.querySelector("[data-sparql-copy]");
   const status = figure.querySelector("[data-sparql-status]");
   const results = figure.querySelector("[data-sparql-results]");
   const details = figure.querySelector("[data-sparql-markdown]");
   const markdown = figure.querySelector("[data-sparql-source]");
   if (!form || !query || !run || !copy || !status || !results || !details || !markdown) return;

   const publish = (wrap, count) => {
      results.replaceChildren(wrap);
      markdown.value = sparqlMarkdown(wrap);
      details.hidden = false;
      copy.disabled = false;
      status.value = `query: ${count} ${count === 1 ? "row" : "rows"}.`;
      sortables(wrap);
   };
   figure.tufSparqlPublish = publish;
   const seed = seededResult(figure);
   if (seed) publish(seed, seed.querySelectorAll("tbody tr").length);

   markdown.addEventListener("input", () => { copy.textContent = "copy markdown"; });
   copy.addEventListener("click", async () => {
      try {
         await navigator.clipboard.writeText(markdown.value);
         copy.textContent = "copied markdown";
         status.value = "copy: complete.";
      } catch (error) {
         status.value = "copy: failed.";
         console.error(`[client.error][sparql] copy failed: ${error.message}`);
      }
   });
   form.addEventListener("submit", async event => {
      event.preventDefault();
      controllers.get(figure)?.abort();
      const controller = new AbortController();
      controllers.set(figure, controller);
      run.disabled = true;
      results.setAttribute("aria-busy", "true");
      status.value = "query: running.";
      try {
         const payload = await qlever(query.value, controller.signal);
         let labels = companionLabels(payload, sparqlLanguages());
         try {
            labels = await wikidataLabels(payload, sparqlLanguages(), controller.signal);
         } catch (error) {
            if (error.name === "AbortError") throw error;
            console.error(`[client.error][sparql] label query failed: ${error.message}`);
         }
         if (controllers.get(figure) !== controller) return;
         const label = figure.querySelector("figcaption")?.textContent || "SPARQL query";
         const rendered = resultTable(payload, labels, label);
         publish(rendered.wrap, rendered.rows);
         const elapsed = payload.meta?.["query-time-ms"];
         status.value = `query: ${rendered.rows} ${rendered.rows === 1 ? "row" : "rows"}${Number.isFinite(elapsed) ? ` in ${elapsed} ms` : ""}.`;
      } catch (error) {
         if (error.name !== "AbortError") {
            status.value = "query: failed.";
            console.error(`[client.error][sparql] query failed: ${error.message}`);
         }
      } finally {
         if (controllers.get(figure) === controller) {
            run.disabled = false;
            results.removeAttribute("aria-busy");
         }
      }
   });
};

export const sparqls = (root = document) => {
   const figures = [...root.querySelectorAll("[data-sparql]")];
   if (root.matches?.("[data-sparql]")) figures.unshift(root);
   for (const figure of figures) installSparql(figure);
};

export const renderers = {
   sparkline(host, { values, unit = "" }) {
      const w = 200,
         h = 40,
         pad = 3;
      const x = scale([0, values.length - 1], [pad, w - 34]);
      const y = scale(extent(values), [h - pad, pad]);
      const svg = el("svg", {
         viewBox: `0 0 ${w} ${h}`,
         role: "img",
         "aria-label": `sparkline, latest ${fmt.format(values.at(-1))}${unit}`,
      });
      svg.append(
         el("path", {
            class: "series",
            stroke: "currentColor",
            fill: "none",
            d: values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(""),
         }),
         el("circle", { class: "dot", cx: x(values.length - 1), cy: y(values.at(-1)), r: 2, fill: "currentColor" }),
         el(
            "text",
            { x: x(values.length - 1) + 5, y: y(values.at(-1)) + 3, fill: "currentColor" },
            fmt.format(values.at(-1)) + unit,
         ),
      );
      host.replaceChildren(svg);
      host.dataset.rendered = "";
   },

   line(host, { series, x: xLabel = "", y: yLabel = "", annotate = [] }) {
      const w = 640,
         h = 300,
         m = { t: 22, r: 76, b: 44, i: 46 };
      const xs = series.flatMap((s) => s.points.map((p) => p[0]));
      const ys = series.flatMap((s) => s.points.map((p) => p[1]));
      const x = scale(extent(xs), [m.i, w - m.r]);
      const y = scale(extent(ys), [h - m.b, m.t]);
      const svg = el("svg", {
         viewBox: `0 0 ${w} ${h}`,
         role: "img",
         "aria-label": `line chart of ${series.map((s) => s.name).join(", ")}`,
      });
      // range-frame: each axis spans only its data range
      svg.append(
         el("line", { class: "axis", x1: x(extent(xs)[0]), x2: x(extent(xs)[1]), y1: h - m.b + 6, y2: h - m.b + 6 }),
         el("line", { class: "axis", y1: y(extent(ys)[0]), y2: y(extent(ys)[1]), x1: m.i - 6, x2: m.i - 6 }),
      );
      for (const v of extent(xs))
         svg.append(
            el("text", { class: "tick", x: x(v), y: h - m.b + 18, "text-anchor": "middle" }, fmtTick.format(v)),
         );
      for (const v of extent(ys))
         svg.append(el("text", { class: "tick", x: m.i - 10, y: y(v) + 3, "text-anchor": "end" }, fmt.format(v)));
      if (xLabel)
         svg.append(
            el("text", { class: "tick", x: (m.i + w - m.r) / 2, y: h - m.b + 30, "text-anchor": "middle" }, xLabel),
         );
      if (yLabel) svg.append(el("text", { class: "tick", x: m.i - 6, y: m.t - 10, "text-anchor": "start" }, yLabel));
      series.forEach((s) => {
         const color = s.color ? `var(--${s.color})` : "currentColor";
         svg.append(
            el("path", {
               class: "series",
               stroke: color,
               d: s.points.map((p, j) => `${j ? "L" : "M"}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(""),
            }),
         );
         const last = s.points.at(-1);
         svg.append(el("text", { class: "label", x: x(last[0]) + 6, y: y(last[1]) + 3, fill: color }, s.name));
      });
      for (const a of annotate) {
         svg.append(
            el("line", { class: "grid-rule", x1: x(a.x), x2: x(a.x), y1: m.t, y2: h - m.b, "stroke-dasharray": "3 4" }),
            el("text", { class: "tick", x: x(a.x) + 5, y: m.t + 8 }, a.label),
         );
      }
      host.replaceChildren(svg);
      host.dataset.rendered = "";
   },

   dotdash(host, { points, x: xLabel = "", y: yLabel = "" }) {
      const w = 460,
         h = 320,
         m = { t: 20, r: 18, b: 44, i: 42 };
      const xs = points.map((p) => p[0]),
         ys = points.map((p) => p[1]);
      const x = scale(extent(xs), [m.i, w - m.r]);
      const y = scale(extent(ys), [h - m.b, m.t]);
      const svg = el("svg", {
         viewBox: `0 0 ${w} ${h}`,
         role: "img",
         "aria-label": `scatterplot of ${points.length} observations`,
      });
      // the dash: every observation projected onto both axes as a tick
      for (const p of points) {
         svg.append(
            el("line", { class: "axis", x1: x(p[0]), x2: x(p[0]), y1: h - m.b + 4, y2: h - m.b + 9 }),
            el("line", { class: "axis", y1: y(p[1]), y2: y(p[1]), x1: m.i - 9, x2: m.i - 4 }),
            el("circle", { class: "dot", cx: x(p[0]), cy: y(p[1]), r: 2, fill: "currentColor" }),
         );
      }
      for (const v of extent(xs))
         svg.append(
            el("text", { class: "tick", x: x(v), y: h - m.b + 20, "text-anchor": "middle" }, fmtTick.format(v)),
         );
      for (const v of extent(ys))
         svg.append(el("text", { class: "tick", x: m.i - 12, y: y(v) + 3, "text-anchor": "end" }, fmt.format(v)));
      if (xLabel)
         svg.append(
            el("text", { class: "tick", x: (m.i + w - m.r) / 2, y: h - m.b + 32, "text-anchor": "middle" }, xLabel),
         );
      if (yLabel) svg.append(el("text", { class: "tick", x: m.i - 6, y: m.t - 8 }, yLabel));
      host.replaceChildren(svg);
      host.dataset.rendered = "";
   },

   bar(host, { items, unit = "" }) {
      const sorted = [...items].sort((a, b) => b.value - a.value);
      const longest = Math.max(...sorted.map((i) => (fmt.format(i.value) + unit).length));
      const w = 460,
         rowH = 24,
         m = { t: 6, label: 128, r: Math.min(200, Math.max(56, 8 + longest * 7)) };
      const h = m.t + sorted.length * rowH + 6;
      const x = scale([0, Math.max(...sorted.map((i) => i.value))], [0, w - m.label - m.r]);
      const svg = el("svg", {
         viewBox: `0 0 ${w} ${h}`,
         role: "img",
         "aria-label": `bar chart of ${sorted.length} items`,
      });
      sorted.forEach((item, i) => {
         const y = m.t + i * rowH;
         svg.append(
            el("rect", {
               x: m.label,
               y: y + 5,
               width: Math.max(1, x(item.value)),
               height: rowH - 11,
               fill: "currentColor",
               opacity: 0.55,
            }),
            el("text", { class: "label", x: m.label - 6, y: y + rowH / 2 + 3, "text-anchor": "end" }, item.name),
            el(
               "text",
               { class: "tick", x: m.label + x(item.value) + 5, y: y + rowH / 2 + 3 },
               fmt.format(item.value) + unit,
            ),
         );
      });
      host.replaceChildren(svg);
      host.dataset.rendered = "";
   },

   /* pie is not a type: sorted bars show the same data honestly (VDQI p. 178) */
   pie(host, data) {
      renderers.bar(host, data.items ? data : { ...data, items: data.slices });
   },

   sankey(host, { nodes: rawNodes, links, unit = "" }) {
      const nodes = rawNodes.map((n) => (typeof n === "string" ? { name: n } : n));
      const w = 640,
         h = 300,
         m = { x: 8, y: 14 },
         nodeW = 8,
         gap = 14;
      // layer = longest path from any source
      const layer = nodes.map(() => 0);
      for (let pass = 0; pass < nodes.length; pass++) {
         for (const [a, b] of links) layer[b] = Math.max(layer[b], layer[a] + 1);
      }
      const depth = Math.max(...layer);
      const outSum = (i) => links.filter((l) => l[0] === i).reduce((s, l) => s + l[2], 0);
      const inSum = (i) => links.filter((l) => l[1] === i).reduce((s, l) => s + l[2], 0);
      const size = nodes.map((_, i) => Math.max(outSum(i), inSum(i)));
      const cols = Array.from({ length: depth + 1 }, (_, c) => nodes.map((_, i) => i).filter((i) => layer[i] === c));
      const totalMax = Math.max(...cols.map((col) => col.reduce((s, i) => s + size[i], 0)));
      const yScale = (h - 2 * m.y - gap * (Math.max(...cols.map((c) => c.length)) - 1)) / totalMax;
      const xOf = (c) => m.x + c * ((w - 2 * m.x - nodeW) / depth);
      const pos = {};
      cols.forEach((col, c) => {
         let y = m.y;
         for (const i of col) {
            pos[i] = { x: xOf(c), y, hgt: size[i] * yScale };
            y += size[i] * yScale + gap;
         }
      });
      const svg = el("svg", {
         viewBox: `0 0 ${w} ${h}`,
         role: "img",
         "aria-label": `flow diagram, ${nodes.length} stages`,
      });
      const outUsed = nodes.map(() => 0),
         inUsed = nodes.map(() => 0);
      for (const [a, b, v, extra = {}] of links) {
         const t = v * yScale;
         const y0 = pos[a].y + outUsed[a] + t / 2,
            y1 = pos[b].y + inUsed[b] + t / 2;
         outUsed[a] += t;
         inUsed[b] += t;
         const x0 = pos[a].x + nodeW,
            x1 = pos[b].x,
            mid = (x0 + x1) / 2;
         const attrs = {
            d: `M${x0} ${y0} C${mid} ${y0} ${mid} ${y1} ${x1} ${y1}`,
            fill: "none",
            stroke: extra.color ? `var(--${extra.color})` : "currentColor",
            "stroke-opacity": extra.color ? 0.4 : 0.22,
            "stroke-width": Math.max(1, t),
         };
         if (extra.dash) attrs["stroke-dasharray"] = "7 4";
         svg.append(el("path", attrs));
      }
      nodes.forEach(({ name, lang }, i) => {
         const { x, y, hgt } = pos[i];
         const end = layer[i] === depth;
         svg.append(
            el("rect", { x, y, width: nodeW, height: Math.max(2, hgt), fill: "currentColor", opacity: 0.8 }),
            el(
               "text",
               {
                  class: "label",
                  x: end ? x - 5 : x + nodeW + 5,
                  y: y + hgt / 2 + 3,
                  "text-anchor": end ? "end" : "start",
               },
               `${name}${lang ? ` ·${lang}` : ""} ${fmt.format(size[i])}${unit}`,
            ),
         );
      });
      host.replaceChildren(svg);
      host.dataset.rendered = "";
   },

   slope(host, { columns, rows, unit = "" }) {
      const w = 420,
         rowGap = 4;
      const h = Math.max(220, rows.length * 26);
      const m = { t: 24, b: 8, label: 118 };
      const values = rows.flatMap((r) => r.values);
      const y = scale(extent(values), [h - m.b, m.t]);
      const x0 = m.label,
         x1 = w - m.label;
      const svg = el("svg", {
         viewBox: `0 0 ${w} ${h}`,
         role: "img",
         "aria-label": `slopegraph, ${columns[0]} versus ${columns[1]}`,
      });
      svg.append(
         el("text", { class: "tick", x: x0, y: 12, "text-anchor": "end" }, columns[0]),
         el("text", { class: "tick", x: x1, y: 12, "text-anchor": "start" }, columns[1]),
      );
      const placed = { left: [], right: [] };
      const clear = (side, ideal) => {
         let yy = ideal;
         while (placed[side].some((o) => Math.abs(o - yy) < 13)) yy += 13;
         placed[side].push(yy);
         return yy;
      };
      for (const r of [...rows].sort((p, q) => q.values[0] - p.values[0])) {
         const [a, b] = r.values;
         const color = b < a ? "var(--red)" : "currentColor";
         svg.append(
            el("line", { stroke: color, "stroke-width": 1.2, x1: x0 + rowGap, x2: x1 - rowGap, y1: y(a), y2: y(b) }),
            el(
               "text",
               { class: "label", x: x0 - 4, y: clear("left", y(a) + 3), "text-anchor": "end", fill: color },
               `${r.name}  ${fmt.format(a)}${unit}`,
            ),
            el(
               "text",
               { class: "label", x: x1 + 4, y: clear("right", y(b) + 3), fill: color },
               `${fmt.format(b)}${unit}`,
            ),
         );
      }
      host.replaceChildren(svg);
      host.dataset.rendered = "";
   },
};

export const drawChart = (host) => {
   const data = JSON.parse(host.querySelector('script[type="application/json"]').textContent);
   const drawing = host.querySelector(".chart, .sparkline") ?? host;
   renderers[host.dataset.chart]?.(drawing, data);
   drawing.removeAttribute("role");
   drawing.removeAttribute("aria-label");
};
/* A page that swaps live sections in gets charts that arrived after load, and a
   module that only ever ran its scan once left them as empty <div class="chart">.
   So the scan is a function, it skips what it has already drawn, and a document
   dispatching the system's own mark re-runs it:
      document.dispatchEvent(new CustomEvent("🪩", { detail: { root: section } })) */
export const drawCharts = (root = document) => {
   for (const host of root.querySelectorAll("[data-chart]")) {
      if ("drawn" in host.dataset) continue;
      host.dataset.drawn = "";
      drawChart(host);
   }
};
export const drawAutomaton = (host) => {
   const data = JSON.parse(host.querySelector('script[type="application/json"]').textContent);
   const drawing = host.querySelector(".automaton");
   const states = data.states;
   const rank = new Map(states.map((state) => [state.id, state.id === data.start ? 0 : Infinity]));
   for (let pass = 0; pass < states.length; pass++) {
      for (const edge of data.edges) {
         if (Number.isFinite(rank.get(edge.from)))
            rank.set(edge.to, Math.min(rank.get(edge.to), rank.get(edge.from) + 1));
      }
   }
   let last = Math.max(0, ...[...rank.values()].filter(Number.isFinite));
   for (const state of states) if (!Number.isFinite(rank.get(state.id))) rank.set(state.id, ++last);
   const columns = Array.from({ length: Math.max(...rank.values()) + 1 }, () => []);
   for (const state of states) columns[rank.get(state.id)].push(state);
   const w = 760;
   const h = Math.max(180, Math.max(...columns.map((column) => column.length)) * 86 + 48);
   const x = (column) => 74 + column * ((w - 148) / Math.max(1, columns.length - 1));
   const positions = new Map();
   columns.forEach((column, columnIndex) =>
      column.forEach((state, rowIndex) => {
         positions.set(state.id, { x: x(columnIndex), y: ((rowIndex + 1) * h) / (column.length + 1) });
      }),
   );
   const svg = el("svg", {
      viewBox: `0 0 ${w} ${h}`,
      role: "img",
      "aria-label": drawing.getAttribute("aria-label") || "state machine",
   });
   for (const edge of data.edges) {
      const from = positions.get(edge.from);
      const to = positions.get(edge.to);
      const loop = edge.from === edge.to;
      const path = loop
         ? `M${from.x + 34} ${from.y} C${from.x + 66} ${from.y - 48} ${from.x - 66} ${from.y - 48} ${from.x - 34} ${from.y}`
         : `M${from.x + 34} ${from.y} C${(from.x + to.x) / 2} ${from.y} ${(from.x + to.x) / 2} ${to.y} ${to.x - 34} ${to.y}`;
      const labelX = loop ? from.x : (from.x + to.x) / 2;
      const labelY = loop ? from.y - 38 : (from.y + to.y) / 2 - 5;
      svg.append(
         el("path", { class: `automaton-edge role-${edge.role}`, d: path }),
         el("text", { class: "automaton-label", x: labelX, y: labelY, "text-anchor": "middle" }, edge.on || "ε"),
      );
   }
   for (const state of states) {
      const { x: sx, y: sy } = positions.get(state.id);
      const group = el("g", { class: `automaton-state role-${state.role}` });
      group.append(
         el("rect", { x: sx - 34, y: sy - 18, width: 68, height: 36, rx: 18 }),
         el("text", { x: sx, y: sy + 4, "text-anchor": "middle" }, state.label || state.id),
      );
      if (data.accepting.includes(state.id))
         group.append(el("rect", { class: "accepting", x: sx - 29, y: sy - 13, width: 58, height: 26, rx: 13 }));
      svg.append(group);
   }
   drawing.replaceChildren(svg);
   drawing.removeAttribute("role");
   drawing.removeAttribute("aria-label");
   host.dataset.rendered = "";
};

export const drawAutomata = (root = document) => {
   for (const host of root.querySelectorAll("[data-automaton]")) {
      if ("drawn" in host.dataset) continue;
      host.dataset.drawn = "";
      drawAutomaton(host);
   }
};

let pipelineNumber = 0;

export const drawPipeline = (host) => {
   const data = JSON.parse(host.querySelector('script[type="application/json"]').textContent);
   const drawing = host.querySelector(".pipeline");
   const children = new Map(data.nodes.map((node) => [node.id, []]));
   for (const node of data.nodes) if (node.parent) children.get(node.parent).push(node);
   const roots = data.nodes.filter((node) => !node.parent);
   const columnWidth = 208;
   const gap = 18;
   const leafHeight = 48;
   const measure = (node) =>
      children.get(node.id).length === 0
         ? leafHeight
         : 40 +
           children.get(node.id).reduce((sum, child) => sum + measure(child), 0) +
           Math.max(0, children.get(node.id).length - 1) * 8 +
           12;
   const width = Math.max(720, roots.length * columnWidth + Math.max(0, roots.length - 1) * gap + 40);
   const height = Math.max(180, ...roots.map(measure)) + 64;
   const positions = new Map();
   const edgeSpecs = data.edge_specs;
   const maximumMagnitude = Math.max(1, ...edgeSpecs.map((edge) => edge.observation.magnitude));
   const svg = el("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": drawing.getAttribute("aria-label") || "pipeline",
   });
   const defs = el("defs");
   const markerId = `pipeline-arrow-${++pipelineNumber}`;
   const marker = el("marker", {
      id: markerId,
      viewBox: "0 0 10 10",
      refX: 9,
      refY: 5,
      markerWidth: 5,
      markerHeight: 5,
      orient: "auto-start-reverse",
   });
   marker.append(el("path", { d: "M 0 0 L 10 5 L 0 10 z" }));
   defs.append(marker);
   svg.append(defs);
   const place = (node, x, y, nodeWidth) => {
      const nodeHeight = measure(node);
      positions.set(node.id, { x, y, width: nodeWidth, height: nodeHeight });
      let childY = y + 36;
      for (const child of children.get(node.id)) {
         place(child, x + 10, childY, nodeWidth - 20);
         childY += measure(child) + 8;
      }
   };
   roots.forEach((root, index) => place(root, 20 + index * (columnWidth + gap), 38, columnWidth));
   svg.append(el("text", { class: "pipeline-cut", x: 20, y: 18 }, data.cuts[data.cut]));
   for (const edge of edgeSpecs) {
      const from = positions.get(edge.from);
      const to = positions.get(edge.to);
      const horizontal = to.x > from.x + from.width;
      const x1 = horizontal ? from.x + from.width : from.x + from.width / 2;
      const y1 = horizontal ? from.y + from.height / 2 : from.y + from.height;
      const x2 = horizontal ? to.x : to.x + to.width / 2;
      const y2 = horizontal ? to.y + to.height / 2 : to.y;
      const path = horizontal
         ? `M${x1} ${y1} C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`
         : `M${x1} ${y1} L${x2} ${y2}`;
      const widthForMagnitude = 0.8 + 3.2 * (Math.log1p(edge.observation.magnitude) / Math.log1p(maximumMagnitude));
      const edgeClass = `pipeline-edge kind-${edge.source.kind} state-${edge.observation.status} compatibility-${edge.compatibility}`;
      const edgePath = el("path", {
         id: `edge-${edge.id}`,
         class: edgeClass,
         d: path,
         "marker-end": `url(#${markerId})`,
         "stroke-width": widthForMagnitude.toFixed(2),
      });
      edgePath.append(
         el(
            "title",
            {},
            `${edge.data}: ${edge.observation.extent}; ${edge.observation.range}; ${edge.observation.sample}`,
         ),
      );
      svg.append(edgePath);
   }
   const polygon = ({ x, y, width: nodeWidth, height: nodeHeight }) =>
      `${x + 7},${y} ${x + nodeWidth},${y} ${x + nodeWidth},${y + nodeHeight - 7} ${x + nodeWidth - 7},${y + nodeHeight} ${x},${y + nodeHeight} ${x},${y + 7}`;
   for (const node of data.nodes) {
      const box = positions.get(node.id);
      const compound = children.get(node.id).length > 0;
      const link = el("a", { href: node.section });
      const group = el("g", {
         class: `pipeline-node${compound ? " compound" : " leaf"}${data.focus === node.id ? " current" : ""}`,
      });
      group.append(
         el("polygon", { points: polygon(box) }),
         el("text", { x: box.x + 9, y: box.y + 19 }, node.label),
         el("text", { class: "pipeline-status", x: box.x + 9, y: compound ? box.y + 34 : box.y + 38 }, node.status),
      );
      link.append(group);
      svg.append(link);
   }
   drawing.replaceChildren(svg);
   drawing.removeAttribute("role");
   drawing.removeAttribute("aria-label");
   host.dataset.rendered = "";
};

export const drawPipelines = (root = document) => {
   for (const host of root.querySelectorAll("[data-pipeline]")) {
      if ("drawn" in host.dataset) continue;
      host.dataset.drawn = "";
      drawPipeline(host);
   }
};

/* where the first or the last line of a text stands: below its box by nothing but the descent of its face */
let pen;
const baseline = (text, last) => {
   const range = document.createRange();
   range.selectNodeContents(text);
   const rect = [...range.getClientRects()].at(last ? -1 : 0);
   if (!rect) return null;
   const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(text.parentElement);
   pen ??= document.createElement("canvas").getContext("2d");
   pen.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
   return rect.bottom - pen.measureText("x").fontBoundingBoxDescent;
};
const texts = (element, stop) => {
   const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
   const found = [];
   for (let node = walker.nextNode(); node && !(stop && stop.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING); node = walker.nextNode()) if (node.data.trim()) found.push(node);
   return found;
};

// Keep notes in flow; only the reference-line offset needs a measurement: a note stands on the baseline of its sign's line.
export const sidenotes = (root) => {
   let frame;
   const observed = new Set();
   const observer = new ResizeObserver(() => schedule());
   const update = () => {
      frame = undefined;
      for (const element of observed) {
         if (!element.isConnected) {
            observer.unobserve(element);
            observed.delete(element);
         }
      }
      const placements = [...root.querySelectorAll('a[role="doc-noteref"][aria-describedby]')].flatMap((marker) => {
         const note = root.getElementById?.(marker.getAttribute("aria-describedby")) ?? root.querySelector(`#${CSS.escape(marker.getAttribute("aria-describedby"))}`);
         const block = marker.closest("p, li, blockquote");
         if (!note?.matches("aside.note") || !block) return [];
         for (const element of [block, note]) {
            if (!observed.has(element)) {
               observer.observe(element);
               observed.add(element);
            }
         }
         const style = getComputedStyle(note);
         const base = note.getBoundingClientRect().top - parseFloat(style.marginBlockStart);
         const before = texts(block, marker).at(-1);
         const own = texts(note)[0];
         const [stands, sits] = [before && baseline(before, true), own && baseline(own)];
         const line = stands === null || sits === null || stands === undefined || sits === undefined ? marker.getBoundingClientRect().top : stands - (sits - note.getBoundingClientRect().top);
         const offset = style.gridColumnStart === "main" ? 0 : Math.max(0, line - base);
         return [[note, offset]];
      });
      for (const [note, offset] of placements) note.style.setProperty("--note-offset", `${offset}px`);
   };
   const schedule = () => {
      frame ??= requestAnimationFrame(update);
   };
   const mutations = new MutationObserver(schedule);
   mutations.observe(root, { childList: true, characterData: true, subtree: true });
   document.fonts.ready.then(schedule);
   document.fonts.addEventListener("loadingdone", schedule);
   addEventListener("resize", schedule);
   addEventListener("beforeprint", update);
   schedule();
   return () => {
      observer.disconnect();
      mutations.disconnect();
      document.fonts.removeEventListener("loadingdone", schedule);
      removeEventListener("resize", schedule);
      removeEventListener("beforeprint", update);
      cancelAnimationFrame(frame);
   };
};
