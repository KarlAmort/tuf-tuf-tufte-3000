const STORAGE = "tuf-tuf-tufte-style";
const ID = /^[a-z][a-z0-9-]*$/;
const MANIFEST = new URL("./styles/manifest.json", import.meta.url);
const localAsset = (path) => typeof path === "string" && path.length > 0 && !path.startsWith("/") && !path.includes("..") && !/^[a-z]+:/i.test(path);

export const validStyle = (record) => {
   if (!record || !ID.test(record.id) || !record.label || !localAsset(record.css)) return false;
   if (record.js && !localAsset(record.js)) return false;
   if (!Array.isArray(record.schemes) || record.schemes.join(" ") !== "auto light dark") return false;
   return true;
};

export const loadStyles = async (fetcher = fetch) => {
   const response = await fetcher(MANIFEST, { cache: "no-store" });
   if (!response.ok) throw new Error(`style manifest ${response.status}`);
   const entries = await response.json();
   if (!Array.isArray(entries)) throw new Error("style manifest is not an array");
   const records = await Promise.all(entries.map(async (entry) => {
      if (typeof entry !== "string" || !entry.match(/^[a-z][a-z0-9-]*\/style\.json$/)) throw new Error("style manifest path is invalid");
      const manifest = new URL(entry, MANIFEST);
      const result = await fetcher(manifest, { cache: "no-store" });
      if (!result.ok) throw new Error(`style record ${result.status}`);
      const record = await result.json();
      if (!validStyle(record)) throw new Error("style record is invalid");
      if (`${record.id}/style.json` !== entry) throw new Error("style record ID and path differ");
      return { ...record, cssUrl: new URL(record.css, manifest), jsUrl: record.js ? new URL(record.js, manifest) : null };
   }));
   if (!records.length || records[0].id !== "house" || new Set(records.map(({ id }) => id)).size !== records.length)
      throw new Error("style registry needs one leading house record and unique IDs");
   return records;
};

export const requestedStyle = (records, location = window.location, storage = localStorage) => {
   const ids = new Set(records.map(({ id }) => id));
   const query = new URLSearchParams(location.search).get("style");
   if (ids.has(query)) return query;
   try {
      const saved = storage.getItem(STORAGE);
      if (ids.has(saved)) return saved;
   } catch {}
   return records[0].id;
};

export const installStyles = async (root = document) => {
   const selects = [...root.querySelectorAll("[data-style-select]")];
   if (!selects.length) return null;
   let records;
   try {
      records = await loadStyles();
   } catch (error) {
      console.error(`[client.error][style] style registry failed: ${error.message}`);
      return null;
   }
   const byId = new Map(records.map((record) => [record.id, record]));
   let cleanup;
   let sheet;
   const apply = async (id, persist = false) => {
      const record = byId.get(id) ?? records[0];
      let nextSheet;
      let nextCleanup;
      if (record.id !== "house") {
         nextSheet = document.createElement("link");
         nextSheet.rel = "stylesheet";
         nextSheet.dataset.styleSheet = record.id;
         nextSheet.href = record.cssUrl.href;
         document.head.append(nextSheet);
         await new Promise((resolve, reject) => {
            nextSheet.addEventListener("load", resolve, { once: true });
            nextSheet.addEventListener("error", reject, { once: true });
         }).catch((error) => {
            nextSheet.remove();
            throw error;
         });
      }
      if (record.jsUrl) {
         const module = await import(record.jsUrl.href);
         const mounted = await module.mount?.({ root: document, record });
         nextCleanup = typeof mounted === "function" ? mounted : undefined;
      }
      cleanup?.();
      sheet?.remove();
      cleanup = nextCleanup;
      sheet = nextSheet;
      document.documentElement.dataset.style = record.id;
      for (const select of selects) select.value = record.id;
      if (persist) try { localStorage.setItem(STORAGE, record.id); } catch {}
      document.dispatchEvent(new CustomEvent("tufte:style", { detail: { id: record.id } }));
      return record.id;
   };
   for (const select of selects) {
      select.replaceChildren(...records.map((record) => Object.assign(document.createElement("option"), { value: record.id, textContent: record.id === "house" && document.documentElement.lang.startsWith("de") ? "Hausstil" : record.label })));
      select.addEventListener("change", () => apply(select.value, true).catch((error) => {
         console.error(`[client.error][style] style load failed: ${error.message}`);
         select.value = document.documentElement.dataset.style ?? records[0].id;
      }));
   }
   try {
      await apply(requestedStyle(records));
   } catch (error) {
      console.error(`[client.error][style] requested style failed: ${error.message}`);
      await apply(records[0].id);
   }
   return { records, apply, current: () => document.documentElement.dataset.style };
};
