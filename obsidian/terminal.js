import { ItemView, Notice } from "obsidian";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";

import { NO_GATEWAY, TerminalSocket, createTerminalSession, terminalDimensions, terminalEndpoint, terminalSession, terminalToken } from "./socket.js";

export const TERMINAL_VIEW = "tuf-tuf-tufte-3000-terminal-vibes";

const PRODUCT = "Terminal Vibes";

const color = (host, property, fallback) => {
   const probe = host.createSpan();
   probe.style.color = `var(${property}, ${fallback})`;
   const value = host.ownerDocument.defaultView.getComputedStyle(probe).color;
   probe.remove();
   return value;
};

export class TerminalVibes extends ItemView {
   constructor(leaf, plugin) {
      super(leaf);
      this.plugin = plugin;
      this.session = null;
      this.socket = null;
      this.terminal = null;
      this.fit = null;
      this.observer = null;
      this.frame = 0;
      this.title = null;
      this.directory = null;
      this.connectionState = "disconnected";
      this.opened = false;
      this.retry = 0;
      this.retryTimer = 0;
      this.manual = false;
      this.online = () => this.reconnectNow();
      this.addAction("rotate-cw", "Reconnect terminal", () => this.connect());
      this.addAction("eraser", "Clear terminal", () => this.clear());
   }

   getViewType() {
      return TERMINAL_VIEW;
   }

   getDisplayText() {
      return this.title || PRODUCT;
   }

   getIcon() {
      return "square-terminal";
   }

   getState() {
      return { session: this.session };
   }

   async setState(state, result) {
      this.session =
         terminalSession(state?.session) ||
         this.session ||
         createTerminalSession(this.contentEl.ownerDocument.defaultView.crypto);
      await super.setState(state, result);
   }

   async onOpen() {
      this.opened = true;
      this.contentEl.empty();
      this.contentEl.addClass("tuf-terminal");

      const head = this.contentEl.createEl("header", { cls: "tuf-terminal-head" });
      this.heading = head.createEl("h1", { text: PRODUCT });
      this.status = head.createEl("output", { text: this.connectionState, attr: { "aria-live": "polite" } });
      this.form = head.createEl("form", { cls: "tuf-terminal-connect" });
      this.button = this.form.createEl("button", { text: "connect", attr: { type: "submit" } });
      this.form.addEventListener("submit", (event) => {
         event.preventDefault();
         if (this.socket) this.disconnect();
         else this.connect();
      });

      this.host = this.contentEl.createDiv({ cls: "tuf-terminal-screen" });
      this.terminal = new Terminal({
         allowProposedApi: false,
         cursorBlink: false,
         fontFamily: '"discofont-3000", ui-monospace, SFMono-Regular, Menlo, Consolas, "DejaVu Sans Mono", monospace',
         fontSize: 13,
         screenReaderMode: true,
         scrollback: 10_000,
         theme: this.colors(),
      });
      this.fit = new FitAddon();
      this.terminal.loadAddon(this.fit);
      this.terminal.open(this.host);
      this.terminal.element?.setAttribute("aria-label", PRODUCT);
      this.terminal.onData((value) => this.socket?.write(value));
      this.terminal.onBinary((value) =>
         this.socket?.write(Uint8Array.from(value, (character) => character.charCodeAt(0))),
      );
      this.terminal.onResize(() => this.resize());
      this.terminal.onTitleChange((value) => this.setTitle(value));
      const WindowResizeObserver = this.contentEl.ownerDocument.defaultView.ResizeObserver;
      this.observer = new WindowResizeObserver(() => this.queueFit());
      this.observer.observe(this.host);
      this.contentEl.ownerDocument.defaultView.addEventListener("online", this.online);
      this.queueFit();
      this.session ||= createTerminalSession(this.contentEl.ownerDocument.defaultView.crypto);
      this.connect();
   }

   async onClose() {
      this.opened = false;
      this.disconnect(false);
      this.contentEl.ownerDocument.defaultView.removeEventListener("online", this.online);
      this.observer?.disconnect();
      this.observer = null;
      if (this.frame) this.contentEl.ownerDocument.defaultView.cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.terminal?.dispose();
      this.terminal = null;
      this.fit = null;
   }

   onResize() {
      this.queueFit();
   }

   connect() {
      const token = terminalToken(this.plugin.settings.terminalToken);
      const endpoint = terminalEndpoint(this.plugin.settings.terminalEndpoint);
      if (!endpoint || !token) {
         this.disconnect(false);
         this.setStateName("no gateway");
         new Notice(NO_GATEWAY);
         return;
      }

      this.cancelRetry();
      this.manual = false;
      const previous = this.socket;
      this.socket = null;
      previous?.close();
      this.setStateName("connecting");
      const Socket = this.contentEl.ownerDocument.defaultView.WebSocket;
      const socket = new TerminalSocket(
         endpoint,
         token,
         {
            open: () => this.resize(),
            output: (bytes) => this.terminal?.write(bytes),
            message: (message) => this.message(message),
            error: (error) =>
               console.error(`[terminal.error][socket] terminal socket failed: ${error.type || "connection"}`),
            close: (event) => this.closed(event),
         },
         Socket,
      );
      this.socket = socket;
      try {
         socket.open(this.dimensions(), this.session);
      } catch (error) {
         this.socket = null;
         console.error(`[terminal.error][socket] terminal socket failed: ${error.message}`);
         this.fail("socket");
      }
   }

   disconnect(render = true) {
      this.manual = true;
      this.cancelRetry();
      const socket = this.socket;
      this.socket = null;
      socket?.close();
      if (render) this.setStateName("disconnected");
   }

   clear() {
      this.terminal?.clear();
      this.terminal?.focus();
   }

   theme() {
      if (this.terminal) this.terminal.options.theme = this.colors();
   }

   colors() {
      return {
         background: color(this.contentEl, "--background-primary", "black"),
         foreground: color(this.contentEl, "--text-normal", "white"),
         cursor: color(this.contentEl, "--interactive-accent", "white"),
         selectionBackground: color(this.contentEl, "--text-selection", "gray"),
      };
   }

   message(message) {
      switch (message.type) {
         case "ready":
            if (terminalSession(message.session) !== this.session) {
               this.fail("session");
               break;
            }
            this.retry = 0;
            this.setStateName("connected");
            this.app.workspace.requestSaveLayout();
            this.terminal?.focus();
            break;
         case "title":
            this.setTitle(message.value);
            break;
         case "directory":
            this.directory = typeof message.value === "string" ? message.value : null;
            this.renderState();
            break;
         case "exit":
            this.terminal?.writeln(`\r\nterminal: exited ${Number.isInteger(message.code) ? message.code : 0}.`);
            this.disconnect();
            break;
         case "error":
            this.fail(typeof message.code === "string" ? message.code : "gateway");
            break;
      }
   }

   fail(code) {
      console.error(`[terminal.error][gateway] terminal gateway failed: ${code}`);
      if (this.connectionState === "failed") return;
      this.setStateName("failed");
      new Notice("terminal: failed 1.");
   }

   closed(event) {
      if (!this.socket) return;
      this.socket = null;
      if (!this.opened || this.manual || event.code === 1000) this.setStateName("disconnected");
      else this.scheduleReconnect(event.code);
   }

   scheduleReconnect(code) {
      this.cancelRetry();
      const delay = Math.min(10_000, 250 * 2 ** this.retry);
      this.retry += 1;
      this.setStateName("reconnecting");
      console.error(`[terminal.retry][socket] terminal socket reconnecting: ${code} in ${delay}ms`);
      this.retryTimer = this.contentEl.ownerDocument.defaultView.setTimeout(() => {
         this.retryTimer = 0;
         if (this.opened && !this.manual) this.connect();
      }, delay);
   }

   reconnectNow() {
      if (!this.opened || this.manual || this.connectionState !== "reconnecting") return;
      this.cancelRetry();
      this.connect();
   }

   cancelRetry() {
      if (this.retryTimer) this.contentEl.ownerDocument.defaultView.clearTimeout(this.retryTimer);
      this.retryTimer = 0;
   }

   setTitle(value) {
      const title = typeof value === "string" ? value.replace(/\p{Cc}/gu, "").slice(0, 256) : "";
      this.title = title || null;
      this.heading?.setText(this.title || PRODUCT);
      this.terminal?.element?.setAttribute("aria-label", this.title || PRODUCT);
   }

   setStateName(value) {
      this.connectionState = value;
      this.renderState();
   }

   renderState() {
      this.status?.setText(this.directory ? `${this.connectionState} · ${this.directory}` : this.connectionState);
      this.button?.setText(
         this.socket
            ? "disconnect"
            : ["failed", "reconnecting"].includes(this.connectionState)
              ? "reconnect"
              : "connect",
      );
   }

   dimensions() {
      const rect = this.host.getBoundingClientRect();
      return terminalDimensions({
         columns: this.terminal?.cols,
         rows: this.terminal?.rows,
         pixelWidth: rect.width * (this.contentEl.ownerDocument.defaultView.devicePixelRatio || 1),
         pixelHeight: rect.height * (this.contentEl.ownerDocument.defaultView.devicePixelRatio || 1),
      });
   }

   resize() {
      this.socket?.resize(this.dimensions());
   }

   queueFit() {
      if (this.frame || !this.opened) return;
      this.frame = this.contentEl.ownerDocument.defaultView.requestAnimationFrame(() => {
         this.frame = 0;
         if (!this.opened || !this.host.clientWidth || !this.host.clientHeight) return;
         try {
            this.fit?.fit();
         } catch (error) {
            console.error(`[terminal.error][fit] terminal fit failed: ${error.message}`);
         }
      });
   }
}
