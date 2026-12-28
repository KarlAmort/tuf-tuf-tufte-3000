import { indentUnit } from "@codemirror/language";
import { EditorState, Prec } from "@codemirror/state";

/* An indent is three spaces, never a tab. It is not a setting. */
const INDENT = 3;

export const indent = plugin => {
   // Obsidian indents lists by its own two settings and other lines by those of the editor
   plugin.app.vault.setConfig?.("useTab", false);
   plugin.app.vault.setConfig?.("tabSize", INDENT);
   plugin.registerEditorExtension(Prec.highest([EditorState.tabSize.of(INDENT), indentUnit.of(" ".repeat(INDENT))]));
};
