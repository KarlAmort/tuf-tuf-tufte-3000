const PROTOCOL = "terminal.v1";
const AUTH = "terminal.auth.";
export const NO_GATEWAY = "The terminal needs a gateway of your own: set its wss:// address and its token in the settings of this plugin.";
const SESSION = /^[a-z0-9]{32}$/;

const whole = (value, fallback, minimum = 0) => {
   const number = Number(value);
   return Number.isFinite(number) ? Math.max(minimum, Math.round(number)) : fallback;
};

export const terminalToken = value => {
   const token = String(value || "").trim();
   return /^[A-Za-z0-9_-]{32,256}$/.test(token) ? token : null;
};

/* the token is sent there, so only encrypted, or to this machine */
export const terminalEndpoint = value => {
   try {
      const url = new URL(String(value || "").trim());
      const local = url.protocol === "ws:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      return (url.protocol === "wss:" || local) && !url.username && !url.password && !url.hash ? url.href : null;
   } catch {
      return null;
   }
};

export const terminalSession = value => SESSION.test(String(value || "")) ? String(value) : null;

export const createTerminalSession = crypto => Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, "0")).join("");

export const terminalDimensions = value => ({
   columns: whole(value.columns, 80, 1),
   rows: whole(value.rows, 24, 1),
   pixelWidth: whole(value.pixelWidth, 0),
   pixelHeight: whole(value.pixelHeight, 0)
});

export const terminalFrame = (type, value, session) => JSON.stringify({
   type,
   ...(terminalSession(session) ? { session } : {}),
   ...terminalDimensions(value)
});

export class TerminalSocket {
   constructor(endpoint, token, events = {}, Socket = WebSocket) {
      this.endpoint = terminalEndpoint(endpoint);
      this.token = terminalToken(token);
      this.events = events;
      this.Socket = Socket;
      this.socket = null;
      this.encoder = new TextEncoder();
   }

   open(dimensions, session) {
      this.close();
      if (!this.endpoint) throw new Error("terminal endpoint is invalid");
      if (!this.token) throw new Error("terminal token is invalid");
      if (!terminalSession(session)) throw new Error("terminal session is invalid");
      const socket = new this.Socket(this.endpoint, [PROTOCOL, `${AUTH}${this.token}`]);
      this.socket = socket;
      socket.binaryType = "arraybuffer";
      socket.addEventListener("open", () => {
         if (this.socket !== socket) return;
         socket.send(terminalFrame("open", dimensions, session));
         this.events.open?.();
      });
      socket.addEventListener("message", event => this.receive(socket, event.data));
      socket.addEventListener("error", event => {
         if (this.socket === socket) this.events.error?.(event);
      });
      socket.addEventListener("close", event => {
         if (this.socket !== socket) return;
         this.socket = null;
         this.events.close?.(event);
      });
   }

   write(value) {
      if (this.socket?.readyState !== 1) return;
      this.socket.send(typeof value === "string" ? this.encoder.encode(value) : value);
   }

   resize(dimensions) {
      if (this.socket?.readyState === 1) this.socket.send(terminalFrame("resize", dimensions));
   }

   close() {
      const socket = this.socket;
      this.socket = null;
      if (socket && socket.readyState < 2) socket.close(1000, "terminal closed");
   }

   async receive(socket, value) {
      if (this.socket !== socket) return;
      if (typeof value === "string") {
         try {
            const message = JSON.parse(value);
            if (message && typeof message.type === "string") {
               this.events.message?.(message);
               return;
            }
         } catch {}
         this.events.output?.(this.encoder.encode(value));
         return;
      }
      if (value instanceof ArrayBuffer) {
         this.events.output?.(new Uint8Array(value));
         return;
      }
      if (ArrayBuffer.isView(value)) {
         this.events.output?.(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
         return;
      }
      if (typeof value?.arrayBuffer === "function") {
         this.events.output?.(new Uint8Array(await value.arrayBuffer()));
      }
   }
}
