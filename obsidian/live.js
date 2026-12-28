import { syntaxTree } from "@codemirror/language";
import { Prec } from "@codemirror/state";
import { Decoration, ViewPlugin, WidgetType, keymap } from "@codemirror/view";
import { Component, MarkdownRenderer, editorInfoField, editorLivePreviewField } from "obsidian";

import { play } from "./markdown.js";
import { ATTRIBUTION, FILM, INDENTED, LIST, PLACE, count, marks, medium, source } from "./marks.js";

// Live preview: the source keeps its lines and its characters. An element whose text the cursor is in shows its
// marks; every other one looks as it does in reading view, from the same classes and the same rules in obsidian.css.

const HINT = /^\{(?:\.(?:wide|margin|sortable)\s*)+\}$/;

class Note extends WidgetType {
   constructor(plugin, kind, text, index, path, draft) {
      super();
      Object.assign(this, { plugin, kind, text, index, path, draft });
   }

   eq(other) { return other.kind === this.kind && other.text === this.text && other.index === this.index && other.draft === this.draft; }

   toDOM(view) {
      const host = createSpan({ cls: this.draft ? "tuf-noted tuf-draft" : "tuf-noted" });
      host.dataset.kind = this.kind;
      if (this.kind === "note") host.createSpan({ cls: "sn", text: String(this.index) });
      host.createSpan({ cls: this.kind, attr: this.kind === "new-thought" ? {} : { role: "note" } });
      this.fill(host, view);
      // a click opens the element with the cursor after its last word
      if (!this.draft) host.addEventListener("mousedown", event => {
         if (event.target.closest("a")) return;
         event.preventDefault();
         const at = view.posAtDOM(host);
         const line = view.state.doc.lineAt(at);
         const mark = marks(line.text).find(({ start }) => line.from + start === at);
         if (mark) view.dispatch({ selection: { anchor: line.from + mark.close } });
         view.focus();
      });
      return host;
   }

   /* while a note is being typed its margin copy changes in place, without a flicker */
   updateDOM(host, view) {
      if (!this.draft || !host.classList.contains("tuf-draft") || host.dataset.kind !== this.kind) return false;
      this.fill(host, view);
      return true;
   }

   fill(host, view) {
      const note = host.lastElementChild;
      if (this.kind === "note") {
         host.firstElementChild.textContent = String(this.index);
         note.dataset.note = String(this.index);
      }
      const component = new Component();
      component.load();
      const page = createDiv();
      host.tufText = this.text;
      MarkdownRenderer.render(this.plugin.app, this.text, page, this.path, component).then(() => {
         if (host.tufText !== this.text) return component.unload();
         host.tufComponent?.unload();
         host.tufComponent = component;
         note.replaceChildren(...(page.querySelector("p") ?? page).childNodes);
         view.requestMeasure();
      });
   }

   destroy(host) { host.tufComponent?.unload(); }

   ignoreEvent(event) { return !this.draft && event.type === "mousedown"; }
}

class Page extends WidgetType {
   constructor(text) { super(); this.text = text; }
   eq(other) { return other.text === this.text; }
   toDOM() { return createSpan({ cls: "pagebreak", text: this.text }); }
}

class Play extends WidgetType {
   constructor(plugin, line, path) {
      super();
      const address = line.match(/\]\(<?([^\s<>)]+)/)?.[1] ?? line.trim();
      Object.assign(this, { plugin, path, address: medium(address)?.uri ?? address });
   }
   eq(other) { return other.address === this.address; }
   toDOM() {
      const host = createSpan({ cls: "tuf-play markdown-rendered" });
      host.tufComponent = new Component();
      host.tufComponent.load();
      host.append(play(this.plugin, this.address, this.path, host.tufComponent) ?? "");
      return host;
   }
   destroy(host) { host.tufComponent?.unload(); }
   ignoreEvent() { return false; }
}

const TAG = Decoration.mark({ class: "tuf-tag" });
const row = name => Decoration.line({ class: name });

const decorate = (view, plugin) => {
   const { state } = view;
   const { doc } = state;
   const live = state.field(editorLivePreviewField, false);
   const path = state.field(editorInfoField, false)?.file?.path ?? "";
   const drawn = [];
   const add = (from, to, value) => drawn.push(value.range(from, to));
   const touched = (from, to) => view.hasFocus && state.selection.ranges.some(range => range.from <= to && range.to >= from);
   const within = (from, to) => view.hasFocus && state.selection.ranges.some(range => range.from < to && range.to > from);
   const inCode = position => /code|math/.test(syntaxTree(state).resolveInner(position, 1).name);

   let first = 1;
   if (doc.line(1).text === "+++") {
      let end = 2;
      while (end < doc.lines && doc.line(end).text !== "+++") end += 1;
      if (doc.line(end).text === "+++") {
         for (let index = 1; index <= end; index += 1) {
            const { from, text } = doc.line(index);
            add(from, from, row(/^title = /.test(text) ? "tuf-front tuf-front-title" : "tuf-front"));
         }
         first = end + 1;
      }
   }

   // two ranges may share a line, which is drawn once
   let done = first - 1;
   for (const visible of view.visibleRanges) {
      const top = Math.max(done + 1, doc.lineAt(visible.from).number);
      if (top > doc.lines) break;
      let index = count(doc.sliceString(0, doc.line(top).from));
      // the view may begin in the middle of a picture
      let lettered = false;
      for (let above = Math.max(first, top - 60); above < top; above += 1) {
         const { text } = doc.line(above);
         if (text.startsWith("```")) lettered = FILM.test(text) || PLACE.test(text);
      }
      for (let at = top; at <= doc.lineAt(visible.to).number; at += 1) {
         done = at;
         const { from, to, text } = doc.line(at);
         const under = /^(=+|-+)$/.test(text) && at > first && doc.line(at - 1).text.trim() && !inCode(from) ? text[0] : "";
         if (under) add(from, from, row(`tuf-under tuf-under-${under === "=" ? 1 : 2}`));
         const caption = live && text.match(/^```.*caption="([^"]+)"/)?.[1];
         if (caption && !touched(from, to)) add(from, from, Decoration.line({ attributes: { "data-caption": caption } }));
         if (HINT.test(text)) add(from, from, row("tuf-hint-line"));
         if (INDENTED.test(text) && !inCode(from)) {
            let above = at - 1;
            while (above >= first && (!doc.line(above).text.trim() || doc.line(above).text.startsWith(" "))) above -= 1;
            if (above < first || !LIST.test(doc.line(above).text)) add(from, from, row(ATTRIBUTION.test(text) ? "tuf-epigraph tuf-attribution" : "tuf-epigraph"));
         }
         // The film or the post stands above its line and is no part of the note. It is drawn when the line comes into
         // view and again when the address changes, never because of the typing around it.
         if (live && /^(?:!\[[^\]]*\]\()?<?(?:(?:youtube|instagram|tiktok):[\w-]|https?:\S+\.(?:mp4|mov|webm|m4v|mp3|m4a|wav|ogg|flac)\b)/i.test(text) && !inCode(from + 1)) {
            add(from, from, Decoration.widget({ widget: new Play(plugin, text, path), side: -1 }));
            continue;
         }
         const film = live && text.match(FILM)?.[1];
         if (film || PLACE.test(text)) lettered = true;
         else if (lettered && text.startsWith("```")) lettered = false;
         else if (lettered) add(from, from, row("tuf-letters"));
         if (film) add(from, from, Decoration.widget({ widget: new Play(plugin, film, path), side: -1 }));
         const post = live && !inCode(from + 1) && source(text);
         if (post) {
            let above = at;
            while (above > first && INDENTED.test(doc.line(above - 1).text) && !ATTRIBUTION.test(doc.line(above - 1).text)) above -= 1;
            add(doc.line(above).from, doc.line(above).from, Decoration.widget({ widget: new Play(plugin, post.uri, path), side: -1 }));
         }
         for (const mark of marks(text)) {
            const { kind, body, ended } = mark;
            const [start, tip, open, close, end] = [mark.start, mark.mark, mark.open, mark.close, mark.end].map(offset => from + offset);
            if (kind === "note") index += 1;
            if (inCode(tip + 1)) continue;
            if (kind === "new-thought") {
               if (at === doc.lines || !/^(=+|-+)$/.test(doc.line(at + 1).text)) add(start, end, Decoration.mark({ class: kind }));
               continue;
            }
            if (kind === "pagebreak") {
               add(start, end, live && !within(start, end) ? Decoration.replace({ widget: new Page(body || mark.page) }) : TAG);
               continue;
            }
            // without its ")" the note runs to the end of the line, and so does the typing
            const inside = ended ? within(tip, end) : view.hasFocus && state.selection.ranges.some(range => range.from <= end && range.to > tip);
            // one piece, because Obsidian draws any HTML in it as a piece of its own
            if (live && body && !inside) {
               add(start, end, Decoration.replace({ widget: new Note(plugin, kind, body, index, path) }));
               continue;
            }
            add(tip, open, TAG);
            if (close > open) add(open, close, Decoration.mark({ class: "tuf-note" }));
            if (end > close) add(close, end, TAG);
            if (live) add(end, end, Decoration.widget({ widget: new Note(plugin, kind, body, index, path, true), side: ended ? -1 : 1 }));
         }
      }
   }
   return Decoration.set(drawn, true);
};

/* ← and → step into a drawn element, which the cursor would otherwise jump across */
const enter = side => view => {
   const { main } = view.state.selection;
   const { from, text } = view.state.doc.lineAt(main.head);
   const found = main.empty && view.state.field(editorLivePreviewField, false) && marks(text).find(mark => mark.kind !== "new-thought" && from + (side < 0 ? mark.end : mark.start) === main.head);
   if (!found || side < 0 && !found.ended) return false;
   view.dispatch({ selection: { anchor: from + (side < 0 ? found.close : found.open) }, scrollIntoView: true });
   return true;
};

/* ⇥ leaves the element the cursor is in and closes one still open; the fields of a snippet just inserted come before this */
const leave = view => {
   const { main } = view.state.selection;
   const { from, to, text } = view.state.doc.lineAt(main.head);
   const found = main.empty && marks(text).find(({ kind, mark, end, ended }) => kind !== "new-thought" && main.head > from + mark && (main.head < from + end || !ended));
   if (!found) return false;
   view.dispatch({ changes: found.ended ? [] : { from: to, insert: ")" }, selection: { anchor: from + found.end + (found.ended ? 0 : 1) }, scrollIntoView: true });
   return true;
};

export const live = plugin => plugin.registerEditorExtension([Prec.high(keymap.of([{ key: "Tab", run: leave }, { key: "ArrowLeft", run: enter(-1) }, { key: "ArrowRight", run: enter(1) }])), Prec.highest(ViewPlugin.fromClass(class {
   constructor(view) { this.decorations = decorate(view, plugin); }

   update(update) {
      const mode = state => state.field(editorLivePreviewField, false);
      if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged || mode(update.startState) !== mode(update.state) || syntaxTree(update.startState) !== syntaxTree(update.state)) this.decorations = decorate(update.view, plugin);
   }
}, { decorations: value => value.decorations }))]);
