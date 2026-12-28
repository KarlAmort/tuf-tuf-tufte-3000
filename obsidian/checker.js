/* The house Markdown checker, compiled from crystal/src/wasm.cr by script/markdown-wasm; needs neither files nor network */
import data from "./checker.data.js";

const signal = Symbol("raise");
let module;

const load = async () => {
   const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0));
   return WebAssembly.compile(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
};

const run = async (...request) => {
   const compiled = await (module ??= load().catch(error => { module = null; throw error; }));
   let wasm, answer;
   const memory = (from, size) => new Uint8Array(wasm.memory.buffer, from, size);
   const host = {
      tuf_throw: exception => { wasm.tuf_thrown(exception); throw signal; },
      tuf_answer: (from, size) => { answer = JSON.parse(new TextDecoder().decode(memory(from, size))); },
      random_get: (from, size) => { crypto.getRandomValues(memory(from, size)); return 0; },
      proc_exit: code => { throw new Error(`Markdown checker exited with ${code}`); }
   };
   /* a guarded call of Crystal: what it raises is caught here, and its landing pad told */
   const invoke = (index, ...values) => {
      const stack = wasm.__stack_pointer.value;
      try { return wasm.__indirect_function_table.get(index)(...values); }
      catch (error) {
         if (error !== signal) throw error;
         wasm.__stack_pointer.value = stack;
         wasm.setThrew(1, 0);
      }
   };
   const imports = {};
   for (const { module: space, name } of WebAssembly.Module.imports(compiled)) (imports[space] ??= {})[name] = host[name] ?? (name.startsWith("invoke_") ? invoke : space === "env" ? undefined : () => 52); // 52: no such system call
   wasm = (await WebAssembly.instantiate(compiled, imports)).exports;
   wasm.tuf_start();
   const bytes = new TextEncoder().encode(JSON.stringify(request));
   const from = wasm.malloc(bytes.length);
   memory(from, bytes.length).set(bytes);
   try { wasm.tuf_run(from, bytes.length); }
   catch (error) { throw error === signal ? new Error("Markdown checker raised an unexpected exception") : error; }
   return answer;
};

export const check = (text, path, profile = "document") => run(false, text.toWellFormed(), path, profile);
export const fix = (text, path, profile = "document") => run(true, text.toWellFormed(), path, profile);
