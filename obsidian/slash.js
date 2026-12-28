import { nextSnippetField, prevSnippetField, snippet } from "@codemirror/autocomplete";
import { EditorSelection } from "@codemirror/state";
import { EditorSuggest, FuzzySuggestModal, editorLivePreviewField, normalizePath } from "obsidian";

import { DISCO, MARK } from "./mark.js";
import { SNIPPETS, search } from "./snippets.js";

const MEDIA = /^(png|jpe?g|gif|webp|avif|heic|svg|mp4|mov|webm|m4v|mp3|m4a|wav|ogg|flac)$/i;

/* the newest picture first: it is nearly always the one just taken */
class Pick extends FuzzySuggestModal {
   constructor(app, done) {
      super(app);
      this.done = done;
      this.setPlaceholder("picture, film or sound");
   }

   getItems() {
      return this.app.vault.getFiles().filter(file => MEDIA.test(file.extension)).sort((a, b) => b.stat.mtime - a.stat.mtime);
   }

   getItemText(file) { return file.path; }

   onChooseItem(file) { this.done(file); }

   onClose() { setTimeout(() => this.done(null)); }
}

const context = async (app, editor, item) => {
   const file = app.workspace.getActiveFile();
   const cursor = editor.getCursor("from");
   const folder = file?.parent && file.parent.path !== "/" ? file.parent.path : "";
   return {
      selection: editor.getSelection(),
      row: editor.getLine(cursor.line),
      before: editor.getRange({ line: 0, ch: 0 }, editor.getCursor("to")),
      doc: editor.getValue(),
      name: file?.basename || "note",
      today: new Date().toLocaleDateString("sv"),
      // iPadOS asks before each read; a refusal just leaves the fields empty
      clipboard: item.wants === "clipboard" && !editor.getSelection() ? await navigator.clipboard.readText().catch(() => "") : "",
      files: { folder, list: app.vault.getFiles().filter(other => other.parent === file?.parent).map(other => ({ name: other.name, size: other.stat.size })).sort((a, b) => b.size - a.size) },
      pick: () => new Promise(done => {
         new Pick(app, chosen => done(chosen && (folder && chosen.path.startsWith(`${folder}/`) ? chosen.path.slice(folder.length + 1) : chosen.path))).open();
      })
   };
};

/* Live preview hands a table to Obsidian's cell editor, where the fields of a snippet cannot be reached but ⇥ goes from cell to cell */
const grid = (view, text, from, to) => {
   const plain = text.replace(/(?<!\\)\$\{(?:\d+:)?([^{}]*)\}/g, "$1").replace(/\\([{}])/g, "$1");
   view.dispatch({ changes: { from, to, insert: plain }, selection: { anchor: from + plain.length }, userEvent: "input.complete" });
   view.focus();
   setTimeout(() => {
      const at = from + plain.search(/\|/);
      const host = [...view.contentDOM.querySelectorAll(".cm-table-widget")].find(element => view.posAtDOM(element) === at);
      (host?.cmTile ?? host?.cmView)?.widget?.receiveCellFocus?.(0, 0, cell => EditorSelection.single(0, cell.state.doc.length));
   }, 50);
   return true;
};

export const insert = async (plugin, editor, item) => {
   const known = await context(plugin.app, editor, item);
   const made = await item.build(known);
   if (!made) return plugin.signal(item.id, "not inserted", 0);
   const view = editor.cm;
   const { doc, selection: { main } } = view.state;
   let { from, to } = main;
   let { text } = made;
   const row = doc.lineAt(from);
   if (made.top) from = to = 0;
   else if (made.row) ({ from, to } = row);
   else if (made.above) from = doc.lineAt(doc.sliceString(0, from).trimEnd().length).from;
   if (made.block) {
      const whole = made.row || !doc.sliceString(row.from, from).trim() && !doc.sliceString(to, doc.lineAt(to).to).trim();
      if (whole) {
         if (!made.above) from = row.from;
         to = doc.lineAt(to).to;
      } else if (from === to) from = to = row.to;
      const above = doc.sliceString(0, from);
      const below = doc.sliceString(to);
      const lead = !above.trim() || above.endsWith("\n\n") ? "" : above.endsWith("\n") ? "\n" : "\n\n";
      text = `${lead}${text}${!below ? "\n" : below.startsWith("\n\n") || below === "\n" ? "" : below.startsWith("\n") ? "\n" : "\n\n"}`;
   }
   // the last ⇥ leaves the element
   if (!text.endsWith("${}")) text += "${}";
   if (/^\s*\|/.test(text) && view.state.field(editorLivePreviewField, false)) return grid(view, text, from, to);
   snippet(text)(view, null, from, to);
   view.focus();
   return true;
};

class Slash extends EditorSuggest {
   constructor(plugin) {
      super(plugin.app);
      this.plugin = plugin;
      this.limit = SNIPPETS.length;
      this.setInstructions([{ command: "↩", purpose: "insert" }, { command: "⇥", purpose: "next field" }, { command: "⎋", purpose: "close" }]);
   }

   /* nothing of ours matches: Obsidian's own slash menu gets its turn */
   onTrigger(cursor, editor) {
      const match = editor.getLine(cursor.line).slice(0, cursor.ch).match(/(?:^|[\s.,;!?)”“"])\/([\p{L} ]{0,20})$/u);
      if (!match || !search(match[1]).length) return null;
      return { start: { line: cursor.line, ch: cursor.ch - match[1].length - 1 }, end: cursor, query: match[1] };
   }

   getSuggestions({ query }) { return search(query); }

   renderSuggestion(item, element) {
      element.addClass("tuf-snippet");
      element.createSpan({ cls: "tuf-snippet-name", text: item.id });
      element.createEl("pre", { cls: "tuf-snippet-show", text: item.show });
   }

   selectSuggestion(item) {
      const { editor, start, end } = this.context;
      editor.replaceRange("", start, end);
      editor.setCursor(start);
      this.close();
      insert(this.plugin, editor, item);
   }
}

export const slash = plugin => {
   for (const item of SNIPPETS) plugin.addCommand({ id: normalizePath(item.id).replaceAll(" ", "-"), name: `${MARK} insert ${item.id} ${DISCO}`, editorCallback: editor => { insert(plugin, editor, item); } });
   plugin.addCommand({ id: "next-field", name: `${MARK} next field ${DISCO}`, editorCallback: editor => { nextSnippetField(editor.cm); } });
   plugin.addCommand({ id: "previous-field", name: `${MARK} previous field ${DISCO}`, editorCallback: editor => { prevSnippetField(editor.cm); } });
   const menu = new Slash(plugin);
   plugin.registerEditorSuggest(menu);
   // Suggesters are asked in order and Obsidian's slash menu, loaded earlier, would always answer first.
   const order = plugin.app.workspace.editorSuggest?.suggests;
   if (order?.includes(menu)) order.unshift(order.splice(order.indexOf(menu), 1)[0]);
};
