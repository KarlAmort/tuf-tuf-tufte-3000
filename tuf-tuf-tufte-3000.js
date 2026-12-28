/* tuf-tuf-tufte-3000 — progressive enhancement only. The document is complete
   without this file; here live the enhancements CSS does not completely supply:
   reference-line offsets, theme persistence, data-drawn charts, streams and embeds. */

import { drawAutomata, drawCharts, drawPipelines, embedded, fmt, renderers, sidenotes, sortables, sparqls, tableGroups } from "./render.js";
import { installStyles } from "./styles.js";

sidenotes(document);

/* ---- shortcuts and options: one registry, one contextual view ------------ */
const german = document.documentElement.lang.startsWith("de");
const shortcutGroups = new Map();
let shortcutOverlay = document.querySelector("[data-shortcut-overlay]");
if (!shortcutOverlay && document.body) {
   shortcutOverlay = document.createElement("div");
   shortcutOverlay.id = "page-options";
   shortcutOverlay.className = "shortcut-overlay";
   shortcutOverlay.setAttribute("popover", "auto");
   shortcutOverlay.setAttribute("role", "dialog");
   shortcutOverlay.setAttribute("data-shortcut-overlay", "");
   shortcutOverlay.setAttribute("aria-label", german ? "Tastatur" : "Keyboard");
   const groups = document.createElement("div");
   groups.setAttribute("data-shortcut-groups", "");
   shortcutOverlay.append(groups);
   const help = document.createElement("button");
   help.type = "button";
   help.className = "help-link";
   help.textContent = "?";
   help.setAttribute("popovertarget", shortcutOverlay.id);
   help.setAttribute("aria-label", german ? "Tastaturbefehle anzeigen" : "show keyboard shortcuts");
   help.setAttribute("aria-keyshortcuts", "?");
   (document.querySelector(".masthead") ?? document.body).append(help);
   document.body.append(shortcutOverlay);
}
const shortcutHost = document.querySelector("[data-shortcut-groups]");
const pressedKeys = new Map();
let pressedModifiers = { ctrlKey: false, altKey: false, shiftKey: false, metaKey: false };
const modifierKeys = new Set(["Control", "Alt", "Shift", "Meta", "OS", "AltGraph", "Fn"]);
const pressedOutput = document.createElement("output");
pressedOutput.className = "shortcut-keys";
pressedOutput.setAttribute("aria-label", german ? "Gedrückte Tasten" : "Pressed keys");
pressedOutput.setAttribute("aria-live", "polite");
pressedOutput.value = "∅";
shortcutHost?.before(pressedOutput);

const heldEvents = () => [...pressedKeys.values()].filter(event => !modifierKeys.has(event.key))
   .map(event => ({ ...event, ...pressedModifiers }));
const displayKeys = () => {
   const modifiers = [["ctrlKey", "Ctrl"], ["altKey", "Alt"], ["shiftKey", "Shift"], ["metaKey", "Meta"]]
      .filter(([key]) => pressedModifiers[key]).map(([, label]) => label);
   const keys = [...pressedKeys.values()].filter(event => !modifierKeys.has(event.key)).map(event => event.key === " " ? "Space" : event.key === "Unidentified" ? event.code || event.key : event.key);
   const extra = [...pressedKeys.values()].filter(event => ["AltGraph", "Fn"].includes(event.key)).map(event => event.key);
   pressedOutput.value = [...modifiers, ...extra, ...keys].join(" + ") || "∅";
};
const recordKeys = (event) => {
   const identity = event.code || event.key.toLocaleLowerCase();
   if (event.type === "keydown") pressedKeys.set(identity, { key: event.key, code: event.code });
   else pressedKeys.delete(identity);
   pressedModifiers = Object.fromEntries(["ctrlKey", "altKey", "shiftKey", "metaKey"].map(key => [key, event[key]]));
   displayKeys();
   if (shortcutOverlay?.matches(":popover-open")) renderShortcuts();
};
const clearKeys = () => {
   pressedKeys.clear();
   pressedModifiers = { ctrlKey: false, altKey: false, shiftKey: false, metaKey: false };
   displayKeys();
   if (shortcutOverlay?.matches(":popover-open")) renderShortcuts();
};
// Window capture also observes keys consumed by an application's capture handler.
for (const type of ["keydown", "keyup"]) window.addEventListener(type, recordKeys, true);
window.addEventListener("blur", clearKeys);
document.addEventListener("visibilitychange", () => { if (document.hidden) clearKeys(); });
shortcutOverlay?.addEventListener("toggle", () => { if (shortcutOverlay.matches(":popover-open")) renderShortcuts(); });

const available = (item) => (typeof item.available === "function" ? item.available() : item.available !== false);
const current = (item) => (typeof item.value === "function" ? item.value() : item.value);
const inEditor = (target) => target instanceof Element && (target.isContentEditable || target.matches("input, textarea, select, [contenteditable], [role='textbox'], [role='searchbox'], [role='combobox']") || Boolean(target.closest?.("[contenteditable]:not([contenteditable='false']), [role='textbox'], [role='searchbox'], [role='combobox']")));
const searchField = () => document.querySelector('input[type="search"], [role="searchbox"], search input, [role="search"] input');
const shortcutMatches = (shortcut, event) => {
   const written = String(shortcut).replace(/(?:Ctrl|Control)\+/gi, "⌃")
      .replace(/(?:Alt|Option)\+/gi, "⌥").replace(/Shift\+/gi, "⇧").replace(/(?:Meta|Cmd|Command)\+/gi, "⌘");
   const modifiers = {
      metaKey: written.includes("⌘"),
      altKey: written.includes("⌥"),
      ctrlKey: written.includes("⌃"),
      shiftKey: written.includes("⇧"),
   };
   if (Object.entries(modifiers).some(([name, required]) => Boolean(event[name]) !== required && !(name === "shiftKey" && written.endsWith("?")))) return false;
   const key = written.replace(/[⌘⌥⌃⇧+\s]/g, "");
   const aliases = {
      "Space": " ",
      "Spacebar": " ",
      "⌫": "Backspace",
      "⎋": "Escape",
      "↩": "Enter",
      "←": "ArrowLeft",
      "→": "ArrowRight",
      "↑": "ArrowUp",
      "↓": "ArrowDown",
   };
   const actual = event.key === "Unidentified" && /^(?:Digit|Numpad)[0-9]$/.test(event.code) ? event.code.at(-1) : event.key;
   return actual.toLocaleLowerCase() === (aliases[key] ?? key).toLocaleLowerCase();
};

const renderShortcuts = () => {
   if (!shortcutHost) return;
   shortcutHost.replaceChildren();
   for (const group of shortcutGroups.values()) {
      const context = group.inspect ?? group.context;
      if (typeof context === "function" && !context()) continue;
      const section = document.createElement("section");
      const heading = document.createElement("h2");
      const list = document.createElement("dl");
      heading.textContent = group.label;
      list.className = "shortcut-list";
      for (const item of group.items) {
         const row = document.createElement("div");
         const term = document.createElement("dt");
         const description = document.createElement("dd");
         const key = document.createElement("kbd");
         const state = current(item);
         if (available(item) && heldEvents().some(event => shortcutMatches(item.keys ?? item.key, event))) row.dataset.pressed = "";
         key.textContent = item.keys ?? item.key;
         term.append(key);
         description.append(item.label);
         if (!available(item)) {
            row.setAttribute("aria-disabled", "true");
            description.append(
               " ",
               Object.assign(document.createElement("output"), {
                  value: german ? "nicht verfügbar" : "unavailable",
               }),
            );
         } else if (state !== undefined && state !== null && state !== "") {
            description.append(
               " ",
               Object.assign(document.createElement("output"), {
                  value: String(state),
               }),
            );
         }
         row.append(term, description);
         list.append(row);
      }
      section.append(heading, list);
      shortcutHost.append(section);
   }
};

export const registerShortcuts = (group) => {
   if (!group?.id || !group?.label || !Array.isArray(group.items)) throw new TypeError("shortcut group needs id, label, and items");
   shortcutGroups.set(group.id, group);
   renderShortcuts();
   return {
      refresh: renderShortcuts,
      unregister: () => {
         shortcutGroups.delete(group.id);
         renderShortcuts();
      },
   };
};

const toggleShortcuts = () => {
   renderShortcuts();
   if (shortcutOverlay.matches(":popover-open")) shortcutOverlay.hidePopover();
   else shortcutOverlay.showPopover();
};
document.addEventListener("keydown", (event) => {
   if (event.defaultPrevented || event.repeat || event.isComposing || inEditor(event.target)) return;
   const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
   if (plain && event.key === "?") {
      if (shortcutOverlay) {
         event.preventDefault();
         toggleShortcuts();
      }
      return;
   }
   if (plain && !event.shiftKey && event.key === "/") {
      if (searchField()) {
         event.preventDefault();
         if (shortcutOverlay?.matches(":popover-open")) shortcutOverlay.hidePopover();
         searchField().focus();
      }
      return;
   }
   for (const group of [...shortcutGroups.values()].reverse()) {
      if (typeof group.context === "function" && !group.context()) continue;
      const item = group.items.find((candidate) => candidate.run && shortcutMatches(candidate.keys ?? candidate.key, event));
      if (!item || !available(item)) continue;
      event.preventDefault();
      item.run();
      renderShortcuts();
      return;
   }
});
for (const type of ["input", "change"]) document.addEventListener(type, renderShortcuts);
registerShortcuts({
   id: "keyboard",
   label: german ? "Tastatur" : "Keyboard",
   items: [
      {
         key: "?",
         label: german ? "Tastaturbefehle anzeigen" : "show keyboard shortcuts",
         available: () => Boolean(shortcutOverlay),
         run: toggleShortcuts,
      },
      {
         key: "⎋",
         label: german ? "schließen" : "close keyboard shortcuts",
         available: () => Boolean(shortcutOverlay?.matches(":popover-open")),
         run: () => shortcutOverlay.hidePopover(),
      },
   ],
});

/* ---- color scheme: cycle auto → light → dark, animated as one transition -- */
const THEMES = ["auto", "light", "dark"];
const applyTheme = (theme) => {
   if (theme === "auto") delete document.documentElement.dataset.theme;
   else document.documentElement.dataset.theme = theme;
   for (const b of document.querySelectorAll("[data-theme-cycle]")) {
      b.querySelector("output").value = theme;
   }
   for (const select of document.querySelectorAll("[data-theme-select]")) select.value = theme;
   renderShortcuts();
};
const theme = () => document.documentElement.dataset.theme ?? "auto";
const chooseTheme = (next) => {
   const swap = () => applyTheme(next);
   if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.startViewTransition(swap);
   } else swap();
   try {
      localStorage.setItem("tuf-tuf-tufte-theme", next);
   } catch {}
};
const cycleTheme = () => chooseTheme(THEMES[(THEMES.indexOf(theme()) + 1) % THEMES.length]);
try {
   applyTheme(localStorage.getItem("tuf-tuf-tufte-theme") ?? "auto");
} catch {}
for (const button of document.querySelectorAll("[data-theme-cycle]")) {
   button.addEventListener("click", cycleTheme);
}
for (const select of document.querySelectorAll("[data-theme-select]")) {
   select.addEventListener("change", () => chooseTheme(select.value));
}
installStyles(document).catch((error) => console.error(`[client.error][style] style setup failed: ${error.message}`));
registerShortcuts({
   id: "view",
   label: german ? "Ansicht" : "View",
   items: [
      {
         key: "t",
         keys: "T",
         label: german ? "Farbschema wechseln" : "cycle scheme",
         run: cycleTheme,
         value: () => document.querySelector("[data-theme-select] option:checked")?.textContent || theme(),
      },
   ],
});

const authoredControls = [...document.querySelectorAll("[data-action][data-shortcut]")];
if (authoredControls.length)
   registerShortcuts({
      id: "controls",
      label: german ? "Aktionen" : "Controls",
      items: authoredControls.map((control) => ({
         key: control.dataset.shortcut,
         label: control.querySelector("span")?.textContent || control.textContent,
         run: () => control.click(),
         available: () => !control.hidden && !control.disabled && control.getAttribute("aria-disabled") !== "true",
         value: () => control.getAttribute("href"),
      })),
   });

for (const range of document.querySelectorAll('input[type="range"]')) {
   const output = document.querySelector(`output[for="${CSS.escape(range.id)}"]`);
   if (output)
      range.addEventListener("input", () => {
         output.value = range.value;
      });
}

registerShortcuts({
   id: "search",
   label: "Search",
   context: () => Boolean(searchField()),
   items: [
      {
         key: "/",
         label: "search",
         run: () => searchField()?.focus(),
         available: () => Boolean(searchField()) && document.activeElement !== searchField(),
         value: () => searchField()?.getAttribute("aria-label") || searchField()?.labels?.[0]?.textContent.trim(),
      },
   ],
});
/* Draw every data figure now and after a live section enters the page. */
drawCharts();
drawAutomata();
drawPipelines();
sortables(document);
sparqls(document);
tableGroups(document);
document.addEventListener("🪩", (event) => {
   const root = event.detail?.root ?? document;
   drawCharts(root);
   drawAutomata(root);
   drawPipelines(root);
   sortables(root);
   sparqls(root);
   tableGroups(root);
});

/* ---- streaming: honest live data — timestamped rows plus a moving trace -- */
for (const host of document.querySelectorAll('[data-stream="demo"]')) {
   const feed = host.querySelector(".feed");
   const spark = host.querySelector("[data-chart='sparkline']");
   const values = spark ? JSON.parse(spark.querySelector("script").textContent).values : [];
   let value = values.at(-1) ?? 100;
   const tick = () => {
      value = Math.max(0, value + (Math.random() - 0.48) * 6);
      const row = document.createElement("p");
      const at = document.createElement("time");
      const now = new Date();
      at.dateTime = now.toISOString();
      at.textContent = now.toLocaleTimeString("en-GB");
      const what = document.createElement("span");
      what.textContent = value > (values.at(-1) ?? value) ? "load rising" : "load easing";
      const num = document.createElement("data");
      num.value = value.toFixed(1);
      num.textContent = fmt.format(value);
      row.append(at, what, num);
      feed.prepend(row);
      while (feed.childElementCount > 30) feed.lastElementChild.remove();
      if (spark) {
         values.push(value);
         if (values.length > 60) values.shift();
         renderers.sparkline(spark.querySelector(".sparkline"), { values });
      }
   };
   let timer;
   const toggle = host.querySelector("[data-stream-toggle]");
   const run = (on) => {
      clearInterval(timer);
      if (on) timer = setInterval(tick, 1600);
      if (toggle) toggle.setAttribute("aria-pressed", String(on));
   };
   toggle?.addEventListener("click", () => run(toggle.getAttribute("aria-pressed") !== "true"));
   run(!matchMedia("(prefers-reduced-motion: reduce)").matches);
}

/* ---- controls: a range reports its value through its <output> ------------ */
for (const range of document.querySelectorAll('input[type="range"]')) {
   const readout = document.querySelector(`output[for="${range.id}"]`);
   if (readout)
      range.addEventListener("input", () => {
         readout.value = range.value;
      });
}

/* ---- embeds: nothing loads from a third party until asked ---------------- */
for (const button of document.querySelectorAll("button[data-embed]")) {
   button.addEventListener("click", () => {
      button.parentElement.querySelector(".letters")?.setAttribute("hidden", "");
      button.replaceWith(embedded(button.dataset.embed, button.parentElement.querySelector(".words")));
   });
}

/* ---- Mermaid: vendored package, loaded only when the document has one ---- */
if (document.querySelector("pre.mermaid")) {
   const source = new URL("node_modules/mermaid/dist/mermaid.esm.min.mjs", import.meta.url);
   import(source.href).then(({ default: mermaid }) => {
      mermaid.initialize({
         startOnLoad: false,
         theme: "neutral",
         securityLevel: "strict",
         flowchart: { htmlLabels: false, curve: "linear" },
      });
      mermaid.run({ querySelector: "pre.mermaid" });
   });
}
