import { MarkdownPreviewRenderer, MarkdownRenderer, TFile, arrayBufferToBase64, requestUrl } from "obsidian";

import { drawAutomaton, drawPipeline, embedded, renderers, sortables, sparqls, sparqlView } from "../web/render.js";
import choices from "../web/shortcuts/choices.json";
import { FILM, INDENTED, LIST, PLACE, WAITING, count, marks, medium, source as postOf } from "./marks.js";
import { DISCO, MARK } from "./mark.js";

const TYPES = ["line", "dotdash", "slope", "sparkline", "bar", "sankey", "pie"];
const KINDS = ["artifacts", "bytes", "categories", "documents", "matrix", "ranked", "records", "scalar", "scores", "series", "terms", "text", "tree"];
const VIEWS = {
   artifacts: "datatree, table",
   bytes: "bar, table",
   categories: "bar, table",
   documents: "table, datatree",
   matrix: "matrix table, direct labels",
   ranked: "dot plot, sorted bar, table",
   records: "table, datatree",
   scalar: "prose, big number, table",
   scores: "dot plot, interval table, sorted bar",
   series: "line, sparkline, table",
   terms: "table, direct labels",
   text: "prose, table",
   tree: "pipeline, datatree"
};
const TEXT = 4;
const CONTROL_KEYS = {
   button: ["action", "item", "uri", "label"], textfield: ["name", "label", "type", "value", "required"],
   search: ["name", "label", "value", "required"], textarea: ["name", "label", "value", "required"],
   select: ["name", "label", "value", "options", "required"], choice: ["name", "label", "type", "value", "options", "required"],
   range: ["name", "label", "min", "max", "step", "value"], meter: ["name", "label", "min", "max", "low", "high", "optimum", "value"],
   progress: ["name", "label", "max", "value"], disclosure: ["summary", "body", "open"], output: ["name", "label", "value"]
};
const CONTROL_KINDS = Object.keys(CONTROL_KEYS);

/* getSectionInfo hands over the whole note; an element is only the lines it was made from */
const section = (context, element) => {
   const info = context.getSectionInfo(element);
   if (!info) return null;
   const lines = info.text.split("\n");
   return { lines, start: info.lineStart, end: info.lineEnd, own: lines.slice(info.lineStart, info.lineEnd + 1) };
};

const caption = (context, element, kind) => section(context, element)?.own[0]?.match(/caption="([^"]+)"/)?.[1] || kind;

const table = (headers, rows, label) => {
   const wrap = document.createElement("div");
   wrap.className = "table-wrap";
   const result = document.createElement("table");
   result.className = "figure-data";
   result.setAttribute("aria-label", `${label} data`);
   const head = result.createTHead().insertRow();
   for (const name of headers) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = name;
      head.append(cell);
   }
   const body = result.createTBody();
   for (const row of rows) {
      const line = body.insertRow();
      for (const value of row) line.insertCell().textContent = value ?? "—";
   }
   wrap.append(result);
   return wrap;
};

const rows = (type, data) => {
   switch (type) {
   case "line":
      return [["series", data.x || "x", data.y || "y"], data.series.flatMap(series => series.points.map(point => [series.name, ...point]))];
   case "dotdash":
      return [[data.x || "x", data.y || "y"], data.points];
   case "slope":
      return [["series", ...data.columns], data.rows.map(row => [row.name, ...row.values])];
   case "sparkline":
      return [["observation", "value"], data.values.map((value, index) => [index + 1, value])];
   case "bar":
   case "pie": {
      const items = data.items || data.slices;
      return [["item", "value"], [...items].sort((a, b) => b.value - a.value).map(item => [item.name, item.value])];
   }
   case "sankey": {
      const names = data.nodes.map(node => typeof node === "string" ? node : node.name);
      return [["from", "to", "value"], data.links.map(link => [names[link[0]], names[link[1]], link[2]])];
   }
   default:
      throw new Error(`unknown chart ${type}`);
   }
};

const chart = (source, element, context, type) => {
   const data = JSON.parse(source);
   const label = caption(context, element, `chart:${type}`);
   const figure = element.createEl("figure", { cls: "chart", attr: { "data-chart": type } });
   const drawing = figure.createDiv({ cls: "chart", attr: { role: "img", "aria-label": label } });
   figure.createEl("figcaption", { text: label });
   const [headers, values] = rows(type, data);
   figure.append(table(headers, values, label));
   renderers[type](drawing, data);
};

const automaton = (source, element, context) => {
   const data = JSON.parse(source);
   const label = caption(context, element, "automaton");
   const figure = element.createEl("figure", { cls: "automaton", attr: { "data-automaton": "" } });
   const payload = figure.createEl("script", { attr: { type: "application/json" } });
   payload.textContent = JSON.stringify(data);
   figure.createDiv({ cls: "automaton", attr: { role: "img", "aria-label": label } });
   figure.createEl("figcaption", { text: label });
   figure.append(table(["from", "to", "on", "of", "role", "note"], data.edges.map(edge => [edge.from, edge.to, edge.on, edge.of, edge.role, edge.note]), label));
   drawAutomaton(figure);
};

const datatree = (source, element, context) => {
   const label = caption(context, element, "datatree");
   const figure = element.createEl("figure", { cls: "datatree" });
   figure.createEl("pre").createEl("code", { cls: "language-datatree", text: source });
   figure.createEl("figcaption", { text: label });
};

const sparql = (source, element, context) => {
   const label = section(context, element)?.own[0]?.match(/caption="([^"]+)"/)?.[1] || "";
   const figure = sparqlView(source, label);
   element.append(figure);
   sparqls(figure);
};

const map = (source, element, context) => {
   const data = JSON.parse(source);
   need(Array.isArray(data.center) && data.center.length === 2 && data.center.every(Number.isFinite), "map center must be [longitude, latitude]");
   need(Number.isFinite(data.zoom), "map zoom must be numeric");
   need(["paper", "drawn"].includes(data.style), "map style must be paper or drawn");
   const tracks = data.tracks ?? [];
   const profile = data.profile ?? [];
   need(tracks === "index" || Array.isArray(tracks), "map tracks must be index or an array");
   need(Array.isArray(profile) && profile.every(item => ["e", "v"].includes(item)), "map profile may contain only e and v");
   const label = caption(context, element, "map");
   const figure = element.createEl("figure", { cls: "map", attr: { "data-map": "" } });
   figure.createEl("script", { attr: { type: "application/json" }, text: JSON.stringify(data) });
   figure.createDiv({ cls: "map-frame", attr: { role: "img", "aria-label": label } });
   figure.createEl("figcaption", { text: label });
   figure.append(table(["property", "value"], [
      ["longitude", data.center?.[0]],
      ["latitude", data.center?.[1]],
      ["zoom", data.zoom],
      ["style", data.style],
      ["tracks", Array.isArray(tracks) ? tracks.join(", ") : tracks],
      ["profile", profile.join(", ")]
   ], label));
};

const catalog = async (plugin, path) => {
   if (plugin.catalogued.has(path)) return plugin.pipelines.get(path) || new Map();
   const registry = plugin.pipelines.get(path) || new Map();
   const file = plugin.app.vault.getAbstractFileByPath(path);
   if (file instanceof TFile) {
      const source = await plugin.app.vault.cachedRead(file);
      for (const match of source.matchAll(/^```pipeline(?:\s+caption="[^"]+")?\n([\s\S]*?)\n```$/gm)) {
         const data = JSON.parse(match[1]);
         if (data.id) registry.set(data.id, data);
      }
   }
   plugin.pipelines.set(path, registry);
   plugin.catalogued.add(path);
   return registry;
};

const need = (condition, message) => {
   if (!condition) throw new Error(message);
};

const shape = value => `${value.name}: ${value.kind}; ${value.dimensions}; extent ${value.extent}; range ${value.range}; e.g. ${value.sample}`;

const validShape = (value, edge) => {
   need(value && ["name", "kind", "dimensions", "extent", "range", "sample"].every(key => typeof value[key] === "string" && value[key]), `pipeline leaf ${edge} is incomplete`);
   need(KINDS.includes(value.kind), `unknown pipeline shape kind ${value.kind}`);
};

const normalize = (raw, registry) => {
   let data = raw;
   if (raw.ref) {
      need(Object.keys(raw).every(key => ["ref", "focus", "cut"].includes(key)), "pipeline reference may contain only ref, focus, and cut");
      const source = registry.get(raw.ref);
      need(source, `missing pipeline ${raw.ref}`);
      data = { ...source, focus: raw.focus, cut: raw.cut || source.cut };
   } else if (raw.id) registry.set(raw.id, raw);
   need(Array.isArray(data.nodes) && Array.isArray(data.edges), "pipeline needs nodes and edges");
   const nodes = data.nodes;
   const ids = nodes.map(node => node.id);
   need(ids.every(id => typeof id === "string" && id) && new Set(ids).size === ids.length, "pipeline node IDs must be unique strings");
   const by = new Map(nodes.map(node => [node.id, node]));
   for (const node of nodes) {
      need(node && ["label", "why", "status", "section"].every(key => typeof node[key] === "string" && node[key]), `pipeline node ${node?.id || "?"} is incomplete`);
      need(/^#[a-z0-9][a-z0-9-]*$/.test(node.section), `pipeline node ${node.id} section must be a local heading link`);
      need(!node.parent || by.has(node.parent), `pipeline node ${node.id} parent is missing`);
   }
   const children = new Map(nodes.map(node => [node.id, nodes.filter(candidate => candidate.parent === node.id)]));
   const leaves = node => children.get(node.id).length ? children.get(node.id).flatMap(leaves) : [node];
   for (const node of nodes) {
      const seen = new Set([node.id]);
      let parent = node.parent;
      while (parent) {
         need(!seen.has(parent), "pipeline parent cycle");
         seen.add(parent);
         parent = by.get(parent).parent;
      }
      if (children.get(node.id).length) {
         need(!["input", "operation", "spec", "output"].some(key => key in node), `pipeline compound node ${node.id} must derive its shape`);
      } else {
         need(typeof node.operation === "string" && node.operation && typeof node.spec === "string" && node.spec, `pipeline leaf ${node.id} needs operation and spec`);
         validShape(node.input, "input");
         validShape(node.output, "output");
      }
   }
   need(data.cuts && Object.values(data.cuts).every(value => typeof value === "string" && value), "pipeline cuts must name their views");
   const cut = data.cut;
   need(data.cuts?.[cut], `missing pipeline cut ${cut}`);
   need(by.has(data.focus), `missing pipeline focus ${data.focus}`);
   const edges = data.edges.map(edge => {
      need(edge && typeof edge.id === "string" && edge.id && by.has(edge.from) && by.has(edge.to) && typeof edge.data === "string" && edge.data && edge.observations, "pipeline edge is incomplete");
      const observation = edge.observations?.[cut] || edge.observations?.invariant;
      const source = leaves(by.get(edge.from)).at(-1)?.output;
      const target = leaves(by.get(edge.to))[0]?.input;
      need(observation && Number.isFinite(observation.magnitude) && observation.magnitude >= 0 && ["unit", "extent", "range", "sample", "status"].every(key => typeof observation[key] === "string" && observation[key]), `incomplete pipeline edge ${edge.id}`);
      need(["observed", "incomplete", "empty", "planned", "live"].includes(observation.status), `unknown pipeline edge status ${observation.status}`);
      return { ...edge, source, target, observation, cut, compatibility: source.kind === target.kind ? "direct" : "refined" };
   });
   need(new Set(edges.map(edge => edge.id)).size === edges.length, "pipeline edge IDs must be unique");
   return { ...data, edge_specs: edges };
};

const pipeline = async (plugin, source, element, context) => {
   const registry = await catalog(plugin, context.sourcePath);
   const data = normalize(JSON.parse(source), registry);
   const label = caption(context, element, "pipeline");
   const figure = element.createEl("figure", { cls: "pipeline", attr: { "data-pipeline": "" } });
   const payload = figure.createEl("script", { attr: { type: "application/json" } });
   payload.textContent = JSON.stringify(data);
   figure.createDiv({ cls: "pipeline", attr: { role: "img", "aria-label": label } });
   figure.createEl("figcaption", { text: label });
   const children = new Map(data.nodes.map(node => [node.id, data.nodes.filter(candidate => candidate.parent === node.id)]));
   const leaves = node => children.get(node.id).length ? children.get(node.id).flatMap(leaves) : [node];
   const by = new Map(data.nodes.map(node => [node.id, node]));
   const path = node => {
      const ancestors = [];
      for (let cursor = node; cursor; cursor = by.get(cursor.parent)) ancestors.unshift(cursor.label);
      return ancestors.join(" → ");
   };
   figure.append(table(["now", "path", "why", "input", "operation", "spec", "output", "display", "status"], data.nodes.map(node => {
      const members = leaves(node);
      const output = members.at(-1).output;
      return [node.id === data.focus ? "→" : "", path(node), node.why, shape(members[0].input), children.get(node.id).length ? `${members.length} leaf operations` : node.operation, children.get(node.id).length ? "derived: first input → last output" : node.spec, shape(output), VIEWS[output.kind], node.status];
   }), label));
   const edges = table(["from", "to", "data", "source", "target", "cut", "observed", "compatibility", "encoding"], data.edge_specs.map(edge => {
      const observed = `${edge.observation.magnitude} ${edge.observation.unit}; extent ${edge.observation.extent}; range ${edge.observation.range}; e.g. ${edge.observation.sample}`;
      const encoding = `${edge.source.kind} hue; log magnitude width; ${edge.observation.status} pattern; directed`;
      return [edge.from, edge.to, edge.data, shape(edge.source), shape(edge.target), data.cuts[data.cut], observed, edge.compatibility, encoding];
   }), `${label} edges`);
   [...edges.querySelectorAll("tbody tr")].forEach((row, index) => { row.id = `edge-${data.edge_specs[index].id}`; });
   figure.append(edges);
   drawPipeline(figure);
};

const target = (piece, entry, ids, registry) => {
   if (piece.was_bleibt === "self") return `#prompt-${entry.id}`;
   if (piece.was_bleibt.startsWith("prompt:")) {
      const id = Number(piece.was_bleibt.slice(7));
      need(ids.includes(id) && id > entry.id, `prompt ${entry.id} supersession must name a later prompt`);
      return `#prompt-${id}`;
   }
   if (piece.was_bleibt.startsWith("edge:")) {
      const id = piece.was_bleibt.slice(5);
      need([...registry.values()].some(pipeline => pipeline.edges?.some(edge => edge.id === id)), `prompt map edge ${id} is missing`);
      return `#edge-${id}`;
   }
   if (piece.was_bleibt.startsWith("node:")) {
      const id = piece.was_bleibt.slice(5);
      for (const pipeline of registry.values()) {
         const node = pipeline.nodes?.find(candidate => candidate.id === id);
         if (node) return node.section;
      }
      throw new Error(`prompt map node ${id} is missing`);
   }
   if (/^#[a-z0-9][a-z0-9-]*$/.test(piece.was_bleibt)) return piece.was_bleibt;
   throw new Error(`prompt map target ${piece.was_bleibt} is invalid`);
};

const promptmap = async (plugin, source, element, context) => {
   const registry = await catalog(plugin, context.sourcePath);
   const entries = source.split("\n").filter(line => line.trim()).map(line => JSON.parse(line));
   need(entries.length, "prompt map is empty");
   const ids = entries.map(entry => entry.id);
   need(ids.every(id => Number.isInteger(id) && id > 0) && new Set(ids).size === ids.length, "prompt map IDs must be unique positive integers");
   const label = caption(context, element, "promptmap");
   const figure = element.createEl("figure", { cls: "promptmap" });
   const pieces = entries.reduce((sum, entry) => sum + entry.pieces.length, 0);
   figure.createEl("figcaption", { text: `${label} — ${entries.length} prompts, ${pieces} pieces` });
   const list = figure.createEl("ol");
   for (const entry of entries) {
      need(typeof entry.text === "string" && entry.text && Array.isArray(entry.pieces) && entry.pieces.length, `prompt ${entry.id} needs text and pieces`);
      const item = list.createEl("li", { attr: { id: `prompt-${entry.id}` } });
      const details = item.createEl("details");
      details.createEl("summary", { text: `${entry.id} → ${entry.pieces.length}` });
      details.createEl("blockquote").createEl("p", { text: entry.text });
      const children = details.createEl("ol", { cls: "prompt-pieces" });
      for (const [index, piece] of entry.pieces.entries()) {
         const text = [...entry.text];
         need(Array.isArray(piece.span) && piece.span.length === 2 && piece.span.every(Number.isInteger) && piece.span[0] >= 0 && piece.span[0] < piece.span[1] && piece.span[1] <= text.length && typeof piece.was_bleibt === "string" && piece.was_bleibt && typeof piece.why === "string" && piece.why, `prompt ${entry.id} span ${index + 1} is incomplete`);
         const child = children.createEl("li", { attr: { id: `prompt-${entry.id}-piece-${index + 1}`, "data-was-bleibt": piece.was_bleibt } });
         const claim = child.createEl("p");
         claim.createEl("q", { text: text.slice(piece.span[0], piece.span[1]).join("") });
         claim.appendText(" → ");
         claim.createEl("a", { text: piece.was_bleibt === "self" ? "self" : piece.was_bleibt, href: target(piece, entry, ids, registry) });
         child.createEl("p", { text: piece.why });
      }
   }
};

const embed = (plugin, source, element, context) => {
   const data = JSON.parse(source);
   const original = data.original || {};
   const label = original.caption || original.label || original.alt || data.uri || `embedded ${data.kind}`;
   const figure = element.createEl("figure", { cls: `embed embed-${data.kind}` });
   const file = data.local ? plugin.app.metadataCache.getFirstLinkpathDest(data.local, context.sourcePath) : null;
   const resource = file ? plugin.app.vault.getResourcePath(file) : null;
   let media;
   if (resource && data.kind === "image") media = figure.createEl("img", { attr: { src: resource, alt: original.alt || "", loading: "lazy" } });
   if (resource && data.kind === "video") media = figure.createEl("video", { attr: { src: resource, controls: "", "aria-label": label } });
   if (resource && data.kind === "audio") media = figure.createEl("audio", { attr: { src: resource, controls: "", "aria-label": label } });
   if (!media) figure.createEl("a", { text: data.uri || data.local || label, href: data.uri || resource || "#" });
   const figcaption = figure.createEl("figcaption", { text: label });
   if (data.uri) {
      figcaption.appendText(" — ");
      figcaption.createEl("a", { text: "source", href: data.uri });
   }
   for (const reading of data.representations || []) {
      const section = figure.createEl("section", { cls: "embed-representation", attr: { "data-kind": reading.kind, "data-source": reading.source } });
      if (reading.lang) section.lang = reading.lang;
      section.createEl("pre", { text: reading.text || `Unavailable: ${reading.error}` });
   }
   const facts = figure.createEl("dl", { cls: "embed-original" });
   for (const key of ["id", "classes", "attributes", "element"]) {
      if (!(key in original)) continue;
      facts.createEl("dt", { text: key });
      facts.createEl("dd").createEl("code", { text: typeof original[key] === "string" ? original[key] : JSON.stringify(original[key]) });
   }
};

const controlData = (kind, source) => {
   const data = JSON.parse(source);
   need(data && !Array.isArray(data) && typeof data === "object", `${kind} must be an object`);
   need(source === JSON.stringify(data), `${kind} payload must be canonical one-line JSON`);
   const keys = Object.keys(data);
   need(keys.every(key => CONTROL_KEYS[kind].includes(key)), `unknown ${kind} key`);
   need(keys.join("\0") === CONTROL_KEYS[kind].filter(key => key in data).join("\0"), `${kind} keys are out of canonical order`);
   return data;
};

const controlId = name => {
   need(/^[a-z][a-z0-9_-]*$/i.test(String(name)), "control name must start with a letter and contain only letters, digits, _ or -");
   return `control-${name}`;
};

const label = (data, kind) => {
   const value = String(data.label ?? "").trim();
   need(value, `${kind}.label must be visible text`);
   return value;
};

const required = (element, data) => {
   need(data.required === undefined || typeof data.required === "boolean", "required must be true or false");
   if (data.required) element.required = true;
};

const options = (select, data, kind) => {
   need(Array.isArray(data.options) && data.options.length, `${kind}.options must be a non-empty array`);
   for (const option of data.options) {
      need(option && Object.keys(option).join("\0") === "value\0label" && String(option.value) && String(option.label), `${kind} option needs value and label`);
      select.createEl("option", { text: String(option.label), attr: { value: String(option.value) } }).selected = String(option.value) === String(data.value ?? "");
   }
};

const ariaShortcut = shortcut => shortcut.replaceAll("⌘", "Meta+").replaceAll("⌥", "Alt+").replaceAll("⌃", "Control+").replaceAll("⇧", "Shift+").replace(/\+$/, "");

const control = (source, element, kind) => {
   const data = controlData(kind, source);
   if (kind === "button") {
      need(/^[a-z]+$/.test(String(data.action)), "button.action must be one lower-case verb");
      need(data.item === undefined || /^[\p{L}\p{N} -]+$/u.test(String(data.item)), "button.item must contain words only");
      const shortcut = choices[data.action];
      need(shortcut, `button action ${data.action} is absent from shortcuts/choices.json`);
      const uri = String(data.uri ?? "#");
      need(!uri.startsWith("//") && /^(?:#|\/|(?![a-z][a-z0-9+.-]*:)|https?:|mailto:)/i.test(uri), "button URI must be local, HTTP(S), or mailto");
      const anchor = element.createEl("a", { cls: "control-button", href: uri, attr: { "data-action": data.action, "data-shortcut": shortcut, "aria-keyshortcuts": ariaShortcut(shortcut) } });
      if (data.item !== undefined) anchor.dataset.item = String(data.item);
      anchor.createSpan({ text: String(data.label ?? "").trim() || [data.action, data.item].filter(Boolean).join(" ") });
      anchor.createEl("kbd", { text: shortcut });
      return;
   }
   if (kind === "disclosure") {
      const summary = String(data.summary ?? "").trim();
      need(summary, "disclosure.summary must be visible text");
      const details = element.createEl("details");
      need(data.open === undefined || typeof data.open === "boolean", "open must be true or false");
      details.open = data.open === true;
      details.createEl("summary", { text: summary });
      details.createEl("p", { text: String(data.body ?? "") });
      return;
   }
   const name = String(data.name ?? "");
   const id = controlId(name);
   const visible = label(data, kind);
   if (kind === "choice") {
      need(["checkbox", "radio"].includes(data.type), "choice.type must be checkbox or radio");
      const fieldset = element.createEl("fieldset", { cls: "choices" });
      fieldset.createEl("legend", { text: visible });
      need(Array.isArray(data.options) && data.options.length, "choice.options must be a non-empty array");
      data.options.forEach((option, index) => {
         need(option && Object.keys(option).join("\0") === "value\0label", "choice option needs value and label");
         const optionId = `${id}-${index + 1}`;
         const row = fieldset.createEl("label", { cls: "choice", attr: { for: optionId } });
         const input = row.createEl("input", { type: data.type, value: String(option.value), attr: { id: optionId, name } });
         input.checked = String(option.value) === String(data.value ?? "");
         required(input, data);
         row.appendText(String(option.label));
      });
      return;
   }
   const makeLabel = () => element.createEl("label", { text: visible, attr: { for: id } });
   if (["textfield", "search"].includes(kind)) {
      const type = kind === "search" ? "search" : String(data.type ?? "text");
      need(kind === "search" || ["text", "email", "password", "url", "tel", "number", "date", "time"].includes(type), "invalid textfield.type");
      const host = kind === "search" ? element.createEl("search") : element;
      host.createEl("label", { text: visible, attr: { for: id } });
      const input = host.createEl("input", { type, value: String(data.value ?? ""), attr: { id, name } });
      if (kind === "search") input.setAttribute("aria-keyshortcuts", "/");
      required(input, data);
      return;
   }
   if (kind === "textarea") {
      makeLabel();
      const input = element.createEl("textarea", { text: String(data.value ?? ""), attr: { id, name } });
      required(input, data);
      return;
   }
   if (kind === "select") {
      makeLabel();
      const select = element.createEl("select", { attr: { id, name } });
      options(select, data, kind);
      required(select, data);
      return;
   }
   if (kind === "range") {
      const row = makeLabel();
      row.appendText(" ");
      const output = row.createEl("output", { text: String(data.value ?? ""), attr: { for: id } });
      const input = element.createEl("input", { type: "range", attr: { id, name } });
      for (const key of ["min", "max", "step", "value"]) if (data[key] !== undefined) input.setAttribute(key, String(data[key]));
      input.addEventListener("input", () => { output.value = input.value; });
      return;
   }
   makeLabel();
   if (["meter", "progress"].includes(kind)) {
      const gauge = element.createEl(kind, { text: String(data.value ?? ""), attr: { id } });
      for (const key of CONTROL_KEYS[kind].slice(2)) if (data[key] !== undefined) gauge.setAttribute(key, String(data[key]));
   } else element.createEl("output", { text: String(data.value ?? ""), attr: { id, name } });
};

/* An epigraph is a paragraph indented by three spaces; Markdown drops the indent, so the source is asked. */
const epigraphs = (root, context) => {
   const found = section(context, root);
   const paragraph = root.querySelector(":scope > p");
   if (!found || !paragraph || !INDENTED.test(found.own[0]) || found.own.length === 1 && medium(found.own[0].match(WAITING)?.[1] ?? "")) return;
   let above = found.start - 1;
   while (above >= 0 && (!found.lines[above].trim() || found.lines[above].startsWith(" "))) above -= 1;
   if (above >= 0 && LIST.test(found.lines[above])) return;
   const quote = document.createElement("blockquote");
   quote.className = "epigraph";
   paragraph.before(quote);
   quote.append(paragraph);
   if (!/^ {3}— \S/.test(found.own.at(-1))) return;
   const footer = quote.createEl("footer");
   const lines = [...paragraph.childNodes].findLastIndex(node => node.nodeName === "BR" || node.nodeType === Node.TEXT_NODE && /\n\s*— /.test(node.data));
   const last = paragraph.childNodes[lines];
   footer.append(...[...paragraph.childNodes].slice(lines + 1));
   if (last?.nodeName === "BR") last.remove();
   else if (last) {
      const [words, name] = last.data.split(/\n\s*(?=— [^\n]*$)/);
      last.data = words;
      footer.prepend(name);
   }
   footer.normalize();
   for (const work of footer.querySelectorAll("em")) {
      const cite = document.createElement("cite");
      cite.append(...work.childNodes);
      work.replaceWith(cite);
   }
   if (!paragraph.textContent.trim()) paragraph.remove();
   const posted = postOf(found.own.at(-1));
   if (posted) paragraph.after(embedded(FRAMES.twitter(posted.id), paragraph));
};

const figures = (plugin, root, context) => {
   const label = section(context, root)?.own[0]?.match(/^```[\w+-]+\s+caption="([^"]+)"/)?.[1];
   if (label) {
      for (const pre of root.querySelectorAll("pre:not(.mermaid)")) {
         if (pre.closest("figure")) continue;
         const figure = document.createElement("figure");
         figure.className = "code";
         pre.before(figure);
         figure.append(pre);
         figure.createEl("figcaption", { text: label });
      }
   }
   const [place, uri, latitude, longitude, zoom = "15", name] = section(context, root)?.own[0]?.match(PLACE) ?? [];
   if (place) {
      const figure = createEl("figure", { cls: "place" });
      figure.createEl("pre", { cls: "letters", text: section(context, root).own.slice(1, -1).join("\n"), attr: { role: "img", "aria-label": `Map: ${name ?? uri}` } });
      figure.createEl("figcaption", { text: `${name ?? uri} — ` }).createEl("a", { text: "© OpenStreetMap contributors", href: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=${zoom}/${latitude}/${longitude}` });
      return void root.replaceChildren(figure);
   }
   // without a network the letters are the picture
   const [, film, title] = section(context, root)?.own[0]?.match(FILM) ?? [];
   if (film && navigator.onLine) {
      const figure = play(plugin, `![](${film}${title ? ` "${title}"` : ""})`, context.sourcePath);
      if (film.startsWith("instagram:")) figure.prepend(createEl("pre", { cls: "letters", text: section(context, root).own.slice(1, -1).join("\n") }));
      return void root.replaceChildren(figure);
   }
   media(plugin, root, context);
};

/* A film or a post by its source and id, a picture or a sound by its address: alone on a line, or as ![words](address "caption") */
const PLAY = { video: /^https?:.*\.(?:mp4|mov|webm|m4v)(?:\?|$)/i, audio: /^https?:.*\.(?:mp3|m4a|wav|ogg|flac)(?:\?|$)/i, img: /^https?:.*\.(?:png|jpe?g|gif|webp|avif|svg)(?:\?|$)/i };
const FRAMES = {
   twitter: id => `https://platform.twitter.com/embed/Tweet.html?dnt=true&id=${id}`,
   tiktok: id => `https://www.tiktok.com/player/v1/${id}`
};
const IMAGE = /^!\[([^\]]*)\]\(<?([^\s<>]+?)>?(?:\s+"(.*)")?\)$/;

/* Instagram frames its pictures in an interface of its own; only the picture is wanted, and Obsidian shows it as data */
const picture = async id => {
   const { thumbnail_url: url } = (await requestUrl(`https://www.instagram.com/api/v1/oembed/?url=${encodeURIComponent(`https://www.instagram.com/p/${id}/`)}`)).json;
   return `data:image/jpeg;base64,${arrayBufferToBase64((await requestUrl(url)).arrayBuffer)}`;
};

/* our referral code for the houses of Zuckerberg; the note keeps the plain address */
const referred = address => {
   if (!/^https?:\/\/(?:[\w-]+\.)*(?:instagram|facebook)\.com(?=[\/?#]|$)/i.test(address)) return address;
   const url = new URL(address);
   const parts = url.search.slice(1).split("&").filter(part => part && !part.startsWith("meta-comment="));
   url.search = [...parts, "meta-comment=get-fuckd-zuch"].join("&");
   return url.href;
};

/* the element for a whole line, or nothing if the line shows nothing we know better than Obsidian */
export const play = (plugin, line, path, owner = plugin) => {
   const source = (line.match(WAITING)?.[1] ?? line).trim();
   const [, words, address, title] = source.match(IMAGE) ?? [];
   const target = address ?? source.match(/^<?((?:https?|youtube|instagram|tiktok):[^\s<>]+)>?$/)?.[1];
   if (!target) return null;
   const found = medium(target);
   const kind = Object.keys(PLAY).find(name => PLAY[name].test(target));
   if (!found && !kind) return null;
   const { scheme, id, time, uri } = found ?? {};
   const figure = document.createElement("figure");
   figure.className = kind === "img" ? title ? "" : "plate" : "embed";
   if (scheme === "instagram") picture(id).then(src => { figure.querySelector("pre")?.remove(); figure.prepend(createEl("img", { attr: { src, alt: words || title || "" } })); }, () => {});
   else if (scheme in FRAMES) figure.append(embedded(FRAMES[scheme](id)));
   // this one Obsidian plays itself, from its own spelling
   else if (scheme) MarkdownRenderer.render(plugin.app, `![](https://www.youtube.com/watch?v=${id}${time ? `&t=${time}` : ""})`, figure, path, owner);
   else figure.createEl(kind, { attr: { src: target, ...kind === "img" ? { alt: words ?? "", loading: "lazy" } : { controls: "", preload: "none", "aria-label": words || title || target } } });
   if (scheme === "instagram") figure.createEl("figcaption", { text: title ? `${title} — ` : "" }).createEl("a", { text: "Instagram", href: `https://www.instagram.com/p/${id}/` });
   else if (title) figure.createEl("figcaption", { text: title });
   else if (scheme === "twitter") figure.createEl("figcaption", { text: "— " }).createEl("a", { text: uri.slice(8), href: uri });
   return figure;
};

const media = (plugin, root, context) => {
   const paragraph = root.querySelector(":scope > p");
   const found = section(context, root);
   if (!paragraph || found?.own.length !== 1) return;
   const source = found.own[0];
   const played = play(plugin, source, context.sourcePath);
   if (played) return void paragraph.replaceWith(played);
   const title = source.trim().match(IMAGE)?.[3] ?? source.trim().match(/^!\[\[[^\]|]+\|(?!\d+(?:x\d+)?\])([^\]]+)\]\]$/)?.[1];
   if (!/^!\[/.test(source.trim()) || !paragraph.querySelector("img, .internal-embed")) return;
   const figure = document.createElement("figure");
   if (!title) figure.className = "plate";
   paragraph.replaceWith(figure);
   figure.append(...paragraph.childNodes);
   if (title) figure.createEl("figcaption", { text: title });
};

const HINT = /^\{((?:\.(?:wide|margin|sortable)\s*)+)\}$/;

/* A hint is its own section in Obsidian, so the figure looks ahead for it and the hint itself disappears. */
const hints = (root, context) => {
   if (HINT.test(root.textContent.trim())) root.classList.add("tuf-hint");
   const found = section(context, root);
   if (!found) return;
   const next = found.lines.slice(found.end + 1).find(line => line.trim())?.trim().match(HINT);
   if (next && /^(?:```|\|)/.test(found.own[0])) root.classList.add(...[...next[1].matchAll(/\.(\w+)/g)].map(item => item[1]));
};

/* +++ TOML +++ is a paragraph to Obsidian. The title, kicker and abstract are printed, the rest configures. */
const front = (root, context) => {
   const found = section(context, root);
   if (!found || found.lines[0] !== "+++") return;
   const close = found.lines.indexOf("+++", 1);
   if (close < 0 || found.start > close) return;
   if (found.start) return void root.replaceChildren();
   const values = Object.fromEntries(found.lines.slice(1, close).flatMap(line => {
      const [, key, text] = line.match(/^(\w+) = (".*")$/) || [];
      try { return key ? [[key, JSON.parse(text)]] : []; } catch { return []; }
   }));
   const body = found.lines.slice(close + 1).filter(line => line.trim());
   const titled = body[0] === values.title && /^=+$/.test(body[1] ?? "") || body[0] === `# ${values.title}`;
   const header = document.createElement("header");
   header.className = "tuf-header";
   if (values.kicker) header.createEl("p", { cls: "kicker", text: values.kicker });
   if (values.title && !titled) header.createEl("h1", { text: values.title });
   if (values.abstract) header.createEl("p", { cls: "abstract", text: values.abstract });
   root.replaceChildren(header);
};

/* Row kinds of CONTRACT.md §1a: wrapped cells rejoin their row, ↳ is detail, **bold** alone a group, all bold the total. */
const tables = root => {
   for (const element of root.querySelectorAll("table:not(.figure-data)")) {
      const body = element.tBodies[0];
      if (!body) continue;
      let parent = null;
      for (const row of [...body.rows]) {
         const [head, ...rest] = row.cells;
         const text = head.textContent.trim();
         const filled = rest.some(cell => cell.textContent.trim());
         const bold = cell => cell.children.length === 1 && cell.firstElementChild.matches("strong") && cell.textContent.trim() === cell.firstElementChild.textContent.trim();
         if (parent && !text && filled) {
            rest.forEach((cell, index) => { if (cell.textContent.trim()) parent.cells[index + 1].append(" ", ...cell.childNodes); });
            row.remove();
         } else if (parent && text.startsWith("↳") && !filled) {
            parent.cells[0].createEl("small").append(...head.childNodes);
            row.remove();
         } else if (rest.length && !filled && bold(head)) {
            const group = document.createElement("th");
            group.scope = "rowgroup";
            group.colSpan = row.cells.length;
            group.append(...head.firstElementChild.childNodes);
            row.className = "group";
            row.replaceChildren(group);
         } else {
            parent = row;
            if (row === body.rows[body.rows.length - 1] && body.rows.length > 1 && [...row.cells].every(bold)) element.createTFoot().append(row);
         }
      }
      for (const cell of element.querySelectorAll("td")) {
         if (cell.style.textAlign !== "right" && cell.align !== "right") continue;
         cell.classList.add("num");
         const last = cell.lastChild;
         const match = last?.nodeType === Node.TEXT_NODE && last.textContent.match(/^(.*\S) \(([^()]+)\)$/);
         if (match) {
            last.textContent = `${match[1]} `;
            cell.createEl("small", { text: match[2] });
         }
      }
   }
};

/* The text of a block as one string, with a place in the document for each character of it. Code keeps only its length. */
const reading = block => {
   const pieces = [];
   let text = "";
   const visit = node => {
      if (node.nodeType === Node.TEXT_NODE) {
         pieces.push({ node, at: text.length });
         text += node.data;
      } else if (node.nodeName === "BR") text += "\n";
      else if (node.nodeType === Node.ELEMENT_NODE && !node.matches("ul, ol, p, table, pre, blockquote, .math, .note, .sidenote, .sn, .pagebreak")) {
         if (node.matches("code")) text += "\u00a0".repeat(node.textContent.length);
         else node.childNodes.forEach(visit);
      }
   };
   block.childNodes.forEach(visit);
   const place = (offset, end) => {
      const piece = pieces.findLast(({ at }) => end ? at < offset : at <= offset) ?? pieces[0];
      return [piece.node, Math.min(piece.node.data.length, offset - piece.at)];
   };
   return { text, range: (from, to) => {
      const range = document.createRange();
      range.setStart(...place(from, false));
      range.setEnd(...place(to, true));
      return range;
   } };
};

const inline = (root, context) => {
   const found = section(context, root);
   let index = found ? count(found.lines.slice(0, found.start).join("\n")) : 0;
   for (const block of root.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, footer")) {
      if (block.closest("figure, table, header")) continue;
      const { text } = reading(block);
      let from = 0;
      const all = text.split("\n").flatMap((line, row) => {
         const lead = line.length - line.trimStart().length;
         const here = marks(line.trimStart()).filter(({ kind }) => kind !== "new-thought" || !row && block.matches("p") && !block.closest("li, blockquote")).map(mark => ({ ...mark, from: from + lead }));
         from += line.length + 1;
         return here;
      });
      for (const mark of all) if (mark.kind === "note") mark.number = index += 1;
      // from the last to the first, so the places of the others stay true
      for (const { kind, body, page, number, from: base, start, open, close, end } of all.reverse()) {
         const { range } = reading(block);
         if (kind === "pagebreak") {
            const whole = range(base + start, base + end);
            whole.deleteContents();
            whole.insertNode(createSpan({ cls: kind, text: body || page, attr: { id: `page-${page}`, role: "doc-pagebreak" } }));
            continue;
         }
         const result = createSpan({ cls: kind });
         if (close > open) result.append(range(base + open, base + close).extractContents());
         // what is left of the mark: the space before it, its opening and its ")"
         const rest = reading(block).range(base + start, base + open + end - close);
         rest.deleteContents();
         rest.collapse(true);
         rest.insertNode(result);
         if (kind !== "new-thought") result.role = kind === "note" ? "doc-footnote" : "note";
         if (kind === "note") {
            result.dataset.note = String(number);
            result.before(createSpan({ cls: "sn", text: String(number), attr: { "aria-label": `note ${number}` } }));
         }
      }
   }
};

const shortcutMatches = (shortcut, event) => {
   const written = String(shortcut);
   const modifiers = { metaKey: written.includes("⌘"), altKey: written.includes("⌥"), ctrlKey: written.includes("⌃"), shiftKey: written.includes("⇧") };
   if (Object.entries(modifiers).some(([name, expected]) => event[name] !== expected)) return false;
   const key = written.replace(/[⌘⌥⌃⇧+\s]/g, "");
   const aliases = { "⌫": "Backspace", "⎋": "Escape", "↩": "Enter", "←": "ArrowLeft", "→": "ArrowRight", "↑": "ArrowUp", "↓": "ArrowDown" };
   return event.key.toLocaleLowerCase() === (aliases[key] ?? key).toLocaleLowerCase();
};

const activePreview = plugin => plugin.app.workspace.activeLeaf?.view?.containerEl?.querySelector(".markdown-preview-view") || document.querySelector(".workspace-leaf.mod-active .markdown-preview-view");

const help = view => {
   if (!view || view.querySelector(":scope > .tuf-help")) return;
   const button = view.createEl("button", { cls: "tuf-help help-link", text: "?", type: "button", attr: { "aria-label": "show keyboard shortcuts", "aria-keyshortcuts": "?", "aria-expanded": "false" } });
   const panel = view.createDiv({ cls: "tuf-shortcuts shortcut-overlay", attr: { role: "dialog", "aria-label": "keyboard shortcuts", hidden: "" } });
   const render = () => {
      panel.replaceChildren();
      const list = panel.createEl("dl", { cls: "shortcut-list" });
      const rows = [["?", "show keyboard shortcuts"], ["/", "in the editor: insert a house element"], ["⇥", "in the editor: next field"]];
      const search = view.querySelector('input[type="search"], [role="searchbox"]');
      if (search) rows.push(["/", search.labels?.[0]?.textContent.trim() || "search"]);
      for (const control of view.querySelectorAll("[data-action][data-shortcut]")) rows.push([control.dataset.shortcut, [control.dataset.action, control.dataset.item].filter(Boolean).join(" ")]);
      for (const [keys, description] of rows) {
         const row = list.createDiv();
         row.createEl("dt").createEl("kbd", { text: keys });
         row.createEl("dd", { text: description });
      }
   };
   const toggle = () => {
      render();
      panel.hidden = !panel.hidden;
      button.setAttribute("aria-expanded", String(!panel.hidden));
   };
   button.addEventListener("click", toggle);
   button.tufToggle = toggle;
};

const shortcuts = plugin => {
   plugin.registerDomEvent(document, "keydown", event => {
      if (event.defaultPrevented || event.repeat || event.target instanceof Element && event.target.matches("input, textarea, select, [contenteditable]")) return;
      const view = activePreview(plugin);
      if (!view) return;
      if (event.key === "?") {
         event.preventDefault();
         view.querySelector(":scope > .tuf-help")?.tufToggle?.();
         return;
      }
      if (event.key === "/") {
         const search = view.querySelector('input[type="search"], [role="searchbox"]');
         if (search) {
            event.preventDefault();
            search.focus();
         }
         return;
      }
      const button = [...view.querySelectorAll("[data-action][data-shortcut]")].find(candidate => !candidate.hidden && candidate.getAttribute("aria-disabled") !== "true" && shortcutMatches(candidate.dataset.shortcut, event));
      if (button) {
         event.preventDefault();
         button.click();
      }
   }, true);
};

const failure = (element, kind, error) => {
   element.replaceChildren();
   element.createEl("pre", { cls: "tuf-error", text: `${MARK} ${kind}: invalid 1 ${DISCO}.\n${error.message}` });
};

const guard = (kind, element, action) => Promise.resolve().then(action).catch(error => failure(element, kind, error));

/* Reading view builds a CSS selector from the language, and "chart:line" unescaped is not one: it threw, and took the
   whole note with it. Live preview reads the same fence as plain "chart", so the type comes from its first line. */
const charts = plugin => {
   const draw = (source, element, context, type) => guard(`chart:${type}`, element, () => {
      need(TYPES.includes(type), `chart type must be one of ${TYPES.join(", ")}`);
      chart(source, element, context, type);
   });
   for (const type of TYPES) plugin.registerMarkdownPostProcessor(MarkdownPreviewRenderer.createCodeBlockPostProcessor(CSS.escape(`chart:${type}`), (source, element, context) => draw(source, element, context, type)), -100);
   plugin.registerMarkdownCodeBlockProcessor("chart", (source, element, context) => draw(source, element, context, section(context, element)?.own[0]?.match(/chart:(\w+)/)?.[1]));
};

export const markdown = plugin => {
   plugin.catalogued = new Set();
   shortcuts(plugin);
   const figure = (kind, draw) => plugin.registerMarkdownCodeBlockProcessor(kind, (source, element, context) => guard(kind, element, () => draw(source, element, context)));
   charts(plugin);
   figure("automaton", automaton);
   figure("datatree", datatree);
   figure("sparql", sparql);
   figure("map", map);
   figure("pipeline", (source, element, context) => pipeline(plugin, source, element, context));
   figure("promptmap", (source, element, context) => promptmap(plugin, source, element, context));
   figure("embed", (source, element, context) => embed(plugin, source, element, context));
   for (const kind of CONTROL_KINDS) figure(kind, (source, element) => control(source, element, kind));
   plugin.registerMarkdownPostProcessor((element, context) => {
      front(element, context);
      hints(element, context);
      epigraphs(element, context);
      figures(plugin, element, context);
      for (const link of element.querySelectorAll("a[href]")) link.href = referred(link.getAttribute("href"));
      tables(element);
      sortables(element);
      inline(element, context);
   });
   const helps = () => { for (const leaf of plugin.app.workspace.getLeavesOfType("markdown")) help(leaf.view.contentEl.querySelector(".markdown-reading-view > .markdown-preview-view")); };
   plugin.registerEvent(plugin.app.workspace.on("layout-change", helps));
   plugin.app.workspace.onLayoutReady(helps);
   plugin.registerEvent(plugin.app.vault.on("modify", file => {
      plugin.catalogued.delete(file.path);
      plugin.pipelines.delete(file.path);
   }));
};
