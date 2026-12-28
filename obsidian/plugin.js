import { Notice, Plugin, TFile, normalizePath } from "obsidian";

import { check, fix } from "./checker.js";
import { Control, Settings, VIEW } from "./control.js";
import { indent } from "./indent.js";
import { live } from "./live.js";
import template from "./template.md";
import { COLORS, DISCO, MARK } from "./mark.js";
import { markdown } from "./markdown.js";
import { posts } from "./post.js";
import { slash } from "./slash.js";
import { NO_GATEWAY, terminalEndpoint, terminalToken } from "./socket.js";
import { TERMINAL_VIEW, TerminalVibes } from "./terminal.js";

const DEFAULTS = {
   color: "blue",
   template: "templates/tuf-tuf-tufte-3000.md",
   terminalEndpoint: "",
   terminalToken: ""
};

export default class extends Plugin {
   async onload() {
      const loaded = await this.loadData() || {};
      this.settings = Object.fromEntries(Object.keys(DEFAULTS).map(key => [key, loaded[key] ?? DEFAULTS[key]]));
      this.pending = false;
      this.pipelines = new Map();
      this.status = this.addStatusBarItem();
      this.status.addClass("tuf-status");
      this.status.setAttribute("role", "status");
      this.registerDomEvent(this.status, "click", () => this.open());

      this.registerView(VIEW, leaf => new Control(leaf, this));
      this.registerView(TERMINAL_VIEW, leaf => new TerminalVibes(leaf, this));
      this.addSettingTab(new Settings(this.app, this));
      this.mark();
      indent(this);
      markdown(this);
      live(this);
      slash(this);
      posts(this);

      this.addRibbonIcon("palette", `${MARK} vault control ${DISCO}`, () => this.open());
      this.addRibbonIcon("square-terminal", `${MARK} open terminal vibes ${DISCO}`, () => this.openTerminal());
      this.addCommand({ id: "control", name: `${MARK} open vault control ${DISCO}`, callback: () => this.open() });
      this.addCommand({ id: "template", name: `${MARK} insert template ${DISCO}`, editorCallback: editor => this.insert(editor) });
      this.addCommand({ id: "fix", name: `${MARK} fix this note ${DISCO}`, editorCallback: (editor, { file }) => this.read(editor, file, true) });
      this.addCommand({ id: "check", name: `${MARK} check this note ${DISCO}`, editorCallback: (editor, { file }) => this.read(editor, file, false) });
      this.addCommand({ id: "cycle", name: `${MARK} cycle mark ${DISCO}`, callback: () => this.cycle() });
      this.addCommand({ id: "refresh", name: `${MARK} refresh control state ${DISCO}`, callback: () => this.refresh(true) });
      this.addCommand({ id: "terminal", name: `${MARK} open terminal vibes ${DISCO}`, callback: () => this.openTerminal() });
      this.registerObsidianProtocolHandler("tuf-tuf-tufte-3000", parameters => {
         if (COLORS.includes(parameters.color)) this.choose(parameters.color);
         this.open();
      });

      const refresh = () => this.refresh();
      for (const event of ["create", "delete", "rename", "modify"]) this.registerEvent(this.app.vault.on(event, refresh));
      this.registerEvent(this.app.metadataCache.on("resolved", refresh));
      this.registerEvent(this.app.workspace.on("file-open", refresh));
      this.registerEvent(this.app.workspace.on("layout-change", refresh));
      this.registerEvent(this.app.workspace.on("css-change", () => {
         for (const leaf of this.app.workspace.getLeavesOfType(TERMINAL_VIEW)) leaf.view.theme?.();
      }));
      this.registerEvent(this.app.workspace.on("file-menu", menu => {
         menu.addItem(item => item.setTitle(`${MARK} open vault control ${DISCO}`).setIcon("palette").onClick(() => this.open()));
      }));
      this.app.workspace.onLayoutReady(() => this.refresh());
   }

   onunload() {
      document.body.classList.remove("tuf-controlled");
      delete document.body.dataset.tufMark;
      document.body.style.removeProperty("--tuf-mark");
      this.app.workspace.detachLeavesOfType(VIEW);
      this.app.workspace.detachLeavesOfType(TERMINAL_VIEW);
   }

   mark() {
      const color = COLORS.includes(this.settings.color) ? this.settings.color : DEFAULTS.color;
      document.body.classList.add("tuf-controlled");
      document.body.dataset.tufMark = color;
      document.body.style.setProperty("--tuf-mark", `var(--${color}, var(--tuf-${color}))`);
   }

   scan() {
      const files = this.app.vault.getFiles();
      const notes = this.app.vault.getMarkdownFiles().length;
      const links = this.app.metadataCache.unresolvedLinks || {};
      const unresolved = Object.values(links).reduce((sum, paths) => sum + Object.values(paths).reduce((count, value) => count + value, 0), 0);
      const folder = normalizePath(this.settings.template.split("/").slice(0, -1).join("/"));
      const templates = files.filter(file => file.extension === "md" && (!folder || file.path.startsWith(`${folder}/`))).length;
      return {
         notes,
         attachments: files.length - notes,
         unresolved,
         templates,
         font: document.fonts?.check('16px "discofont-3000"') ? "loaded" : "fallback",
         color: this.settings.color,
         active: this.app.workspace.getActiveFile()?.path || "—"
      };
   }

   refresh(notice = false) {
      if (this.pending) return;
      this.pending = true;
      queueMicrotask(() => {
         this.pending = false;
         const state = this.scan();
         this.status.setText(`${MARK} ${state.notes}/${state.attachments} ${DISCO}`);
         for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) leaf.view.render?.();
         if (notice) this.signal("vault", "refreshed", state.notes);
      });
   }

   async choose(color) {
      if (!COLORS.includes(color)) return;
      this.settings.color = color;
      await this.saveData(this.settings);
      this.mark();
      this.refresh();
      this.signal("mark", color, COLORS.indexOf(color) + 1);
   }

   cycle() {
      const index = COLORS.indexOf(this.settings.color);
      return this.choose(COLORS[(index + 1) % COLORS.length]);
   }

   /* the house checker over the open note: what it can write itself it writes, the rest it says */
   async read(editor, file, correct) {
      const text = editor.getValue();
      const path = file?.path ?? "note.md";
      const { text: fixed, diagnostics } = await (correct ? fix(text, path) : check(text, path).then(found => ({ text, diagnostics: found }))).catch(error => ({ text, diagnostics: [{ line: 0, message: error.message }] }));
      if (editor.getValue() !== text) return this.signal("fix", "note changed meanwhile", 0);
      if (fixed !== text) {
         let from = 0;
         while (from < text.length && text[from] === fixed[from]) from += 1;
         let end = 0;
         while (end < Math.min(text.length, fixed.length) - from && text.at(-1 - end) === fixed.at(-1 - end)) end += 1;
         editor.replaceRange(fixed.slice(from, fixed.length - end), editor.offsetToPos(from), editor.offsetToPos(text.length - end));
      }
      if (!diagnostics.length) return this.signal(correct ? "fix" : "check", correct && fixed !== text ? "note rewritten" : "nothing to do", 0);
      new Notice(`${MARK} ${diagnostics.length} ${DISCO}\n${diagnostics.slice(0, 8).map(({ line, message }) => `${line}: ${message}`).join("\n")}`, 12000);
   }

   async insert(editor = this.app.workspace.activeEditor?.editor) {
      const file = this.app.vault.getAbstractFileByPath(normalizePath(this.settings.template));
      if (!editor) {
         this.signal("template", "unavailable", 0);
         return;
      }
      const now = new Date();
      const active = this.app.workspace.getActiveFile();
      // a vault without its own template gets the one in the plugin
      const source = file instanceof TFile ? await this.app.vault.cachedRead(file) : template;
      const content = source
         .replaceAll("{{title}}", active?.basename || `${MARK} note ${DISCO}`)
         .replaceAll("{{date}}", now.toISOString().slice(0, 10))
         .replaceAll("{{time}}", now.toTimeString().slice(0, 5));
      editor.replaceSelection(content);
      this.signal("template", "inserted", active?.basename || 1);
   }

   async open() {
      let leaf = this.app.workspace.getLeavesOfType(VIEW)[0];
      if (!leaf) {
         leaf = this.app.workspace.getRightLeaf(false) || this.app.workspace.getLeaf("tab");
         await leaf.setViewState({ type: VIEW, active: true });
      }
      await this.app.workspace.revealLeaf(leaf);
      leaf.view.render?.();
   }

   async openTerminal() {
      if (!terminalEndpoint(this.settings.terminalEndpoint) || !terminalToken(this.settings.terminalToken)) return void new Notice(NO_GATEWAY);
      const leaf = this.app.workspace.getLeaf("tab");
      await leaf.setViewState({ type: TERMINAL_VIEW, active: true });
      await this.app.workspace.revealLeaf(leaf);
   }

   signal(subject, fact, id) {
      new Notice(`${MARK} ${subject}: ${fact} ${id} ${DISCO}.`);
   }
}
