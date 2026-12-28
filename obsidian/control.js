import { ItemView, PluginSettingTab, Setting, setIcon } from "obsidian";

import { COLORS, DISCO, MARK } from "./mark.js";

export const VIEW = "tuf-tuf-tufte-3000-control";

const button = (host, text, icon, action) => {
   const control = host.createEl("button", { cls: "tuf-action", attr: { type: "button" } });
   const glyph = control.createSpan({ cls: "tuf-action-icon" });
   setIcon(glyph, icon);
   control.createSpan({ text });
   control.addEventListener("click", action);
   return control;
};

export class Control extends ItemView {
   constructor(leaf, plugin) {
      super(leaf);
      this.plugin = plugin;
   }

   getViewType() {
      return VIEW;
   }

   getDisplayText() {
      return `${MARK} ${this.app.vault.getName()} ${DISCO}`;
   }

   getIcon() {
      return "palette";
   }

   async onOpen() {
      this.render();
   }

   async onClose() {}

   render() {
      const state = this.plugin.scan();
      this.contentEl.empty();
      this.contentEl.addClass("tuf-control");
      this.contentEl.dataset.mark = state.color;
      this.contentEl.createEl("h1", { text: `${MARK} ${this.app.vault.getName()} ${DISCO}` });
      const facts = this.contentEl.createEl("dl", { cls: "tuf-facts" });
      for (const [name, value] of Object.entries(state)) {
         facts.createEl("dt", { text: `${MARK} ${name} ${DISCO}` });
         facts.createEl("dd", { text: String(value) });
      }
      const actions = this.contentEl.createDiv({ cls: "tuf-actions" });
      button(actions, `${MARK} refresh ${DISCO}`, "refresh-cw", () => this.plugin.refresh(true));
      button(actions, `${MARK} template ${DISCO}`, "file-plus-2", () => this.plugin.insert());
      button(actions, `${MARK} cycle ${DISCO}`, "palette", () => this.plugin.cycle());
   }
}

export class Settings extends PluginSettingTab {
   constructor(app, plugin) {
      super(app, plugin);
      this.plugin = plugin;
   }

   display() {
      this.containerEl.empty();
      this.containerEl.createEl("h1", { text: `${MARK} ${this.app.vault.getName()} ${DISCO}` });
      new Setting(this.containerEl)
         .setName(`${MARK} mark ${DISCO}`)
         .addDropdown(dropdown => {
            for (const color of COLORS) dropdown.addOption(color, `${MARK} ${color} ${DISCO}`);
            dropdown.setValue(this.plugin.settings.color);
            dropdown.onChange(color => this.plugin.choose(color));
         });
      new Setting(this.containerEl)
         .setName(`${MARK} template ${DISCO}`)
         .addText(text => text
            .setValue(this.plugin.settings.template)
            .onChange(async value => {
               this.plugin.settings.template = value;
               await this.plugin.saveData(this.plugin.settings);
               this.plugin.refresh();
            }));
      new Setting(this.containerEl)
         .setName(`${MARK} terminal gateway ${DISCO}`)
         .setDesc("A server of your own; wss://, or ws:// on this machine. Without one there is no terminal.")
         .addText(text => text
            .setPlaceholder("wss://")
            .setValue(this.plugin.settings.terminalEndpoint)
            .onChange(async value => {
               this.plugin.settings.terminalEndpoint = value.trim();
               await this.plugin.saveData(this.plugin.settings);
            }));
      new Setting(this.containerEl)
         .setName(`${MARK} terminal token ${DISCO}`)
         .addText(text => {
            text.inputEl.type = "password";
            text.setValue(this.plugin.settings.terminalToken)
               .onChange(async value => {
                  this.plugin.settings.terminalToken = value;
                  await this.plugin.saveData(this.plugin.settings);
               });
         });
      new Setting(this.containerEl)
         .setName(`${MARK} control ${DISCO}`)
         .addButton(control => control.setButtonText(`${MARK} open ${DISCO}`).onClick(() => this.plugin.open()));
      new Setting(this.containerEl)
         .setName(`${MARK} terminal vibes ${DISCO}`)
         .addButton(control => control.setButtonText(`${MARK} open ${DISCO}`).onClick(() => this.plugin.openTerminal()));
   }
}
