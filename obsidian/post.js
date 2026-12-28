import { Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { requestUrl } from "obsidian";

import { INDENTED, WAITING, medium } from "./marks.js";
import { DISCO, MARK } from "./mark.js";
import { film, letters, post } from "./snippets.js";
import { TILES, sheets, toner } from "./toner.js";

// --https://twitter.com/NAME/ID, youtube:ID, instagram:ID, tiktok:ID and geo:ADDRESS are still to be fetched. The words
// of a post, the picture of a film and the map of a place, both in letters, are written into the note, where git keeps them; the embed is only drawn.

const COLUMNS = 72;
const ROWS = 32;

const get = async (url, headers = {}) => {
   const answer = await requestUrl({ url, headers, throw: false });
   if (answer.status !== 200) throw new Error(`${answer.status}`);
   return answer;
};

const picture = async url => {
   const image = await createImageBitmap(new Blob([(await get(url)).arrayBuffer]));
   // a letter is twice as high as it is wide
   const columns = Math.min(COLUMNS, Math.round(ROWS * 2 * image.width / image.height));
   const rows = Math.round(columns * image.height / image.width / 2);
   const canvas = createEl("canvas", { attr: { width: columns, height: rows } });
   const context = canvas.getContext("2d", { willReadFrequently: true });
   context.imageSmoothingQuality = "high";
   context.drawImage(image, 0, 0, columns, rows);
   return letters(context.getImageData(0, 0, columns, rows).data, columns);
};

/* its policy: one request per second at most, from an application that says its name */
let turn = Promise.resolve();
const nominatim = query => {
   const answer = turn.then(() => get(`https://nominatim.openstreetmap.org/${query}`, { "User-Agent": "tuf-tuf-tufte-3000" }));
   turn = answer.catch(() => {}).then(() => new Promise(done => setTimeout(done, 1000)));
   return answer;
};

/* a zoom at which the whole of it is on the sheet, which is 576 pixels wide */
const zoomed = ([south, north, west, east]) => Math.max(3, Math.min(16, Math.floor(Math.log2(576 / 256 * 360 / Math.max(east - west, 1.3 * (north - south), 1e-6)))));

/* geo:Alexanderplatz 1, Berlin · geo:52.52,13.405?z=12 · an address of openstreetmap.org */
const located = async ({ place }) => {
   const [, zoom, latitude, longitude] = place.match(/#map=([\d.]+)\/(-?[\d.]+)\/(-?[\d.]+)/) ?? [];
   const marked = ["mlat", "mlon"].map(key => place.match(new RegExp(`[?&]${key}=(-?[\\d.]+)`))?.[1]);
   const [, plainLat, plainLon, plainZoom] = place.match(/^(-?\d[\d.]*), ?(-?\d[\d.]*)(?:\?z=(\d+))?$/) ?? [];
   const [, kind, number] = place.match(/openstreetmap\.org\/(node|way|relation)\/(\d+)/) ?? [];
   const [lat, lon] = [marked[0] ?? plainLat ?? latitude, marked[1] ?? plainLon ?? longitude];
   if (kind || !lat) {
      const [found] = (await nominatim(kind ? `lookup?format=jsonv2&osm_ids=${kind[0].toUpperCase()}${number}` : `search?format=jsonv2&limit=1&q=${encodeURIComponent(place)}`)).json;
      return { lat: Number(found.lat), lon: Number(found.lon), z: zoomed(found.boundingbox.map(Number)), name: kind ? found.name || found.display_name.split(", ").slice(0, 3).join(", ") : place };
   }
   const z = Math.max(1, Math.min(19, Math.round(Number(plainZoom ?? zoom ?? 15))));
   const { display_name: name = "" } = (await nominatim(`reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=${Math.min(18, z)}`)).json;
   return { lat: Number(lat), lon: Number(lon), z, name: name.split(", ").slice(0, 3).join(", ") };
};

const map = async found => {
   const place = await located(found);
   const template = (await get(TILES)).json.tiles[0];
   const tiles = await Promise.all(sheets(place).map(async sheet => ({ ...sheet, data: (await get(template.replace("{z}", sheet.zoom).replace("{x}", sheet.column).replace("{y}", sheet.y))).arrayBuffer })));
   return film({ uri: `geo:${Number(place.lat.toFixed(5))},${Number(place.lon.toFixed(5))}?z=${place.z}`, author: place.name }, toner(place, tiles));
};

const day = seconds => new Date(seconds * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

const SOURCES = {
   geo: map,
   twitter: async ({ uri }) => post((await get(`https://publish.twitter.com/oembed?omit_script=1&dnt=1&url=${encodeURIComponent(uri)}`)).json, uri),
   youtube: async ({ id, uri }) => {
      const { title, author_name: author } = (await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`)).json;
      return film({ uri, text: title, author }, await picture(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`));
   },
   instagram: async ({ id, uri }) => {
      const { title, author_name: author, thumbnail_url: image } = (await get(`https://www.instagram.com/api/v1/oembed/?url=${encodeURIComponent(`https://www.instagram.com/p/${id}/`)}`)).json;
      return film({ uri, text: title, author }, image && await picture(image));
   },
   tiktok: async ({ page, id }) => {
      const { text } = await get(page ?? `https://www.tiktok.com/@_/video/${id}`);
      const data = JSON.parse(text.match(/id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)<\/script>/s)[1]);
      const item = Object.values(data.__DEFAULT_SCOPE__).find(value => value?.itemInfo)?.itemInfo.itemStruct;
      return film({ uri: `tiktok:${item.id}`, text: item.desc, author: item.author?.uniqueId, date: day(item.createTime) }, await picture(item.video?.cover || item.imagePost.images[0].imageURL.urlList[0]));
   }
};

/* the links TikTok hands out for sharing name no video; only the page behind them does */
const waiting = line => {
   const place = line.match(/^(?: {0,3}(?:--|—) ?)?(?:geo: *(\S.*?)|<?(https?:\/\/(?:www\.)?openstreetmap\.org\/\S*(?:#map=|node\/|way\/|relation\/)[^\s>]+)>?)\s*$/);
   if (place) return { scheme: "geo", id: place[1] ?? place[2], uri: line.trim(), place: place[1] ?? place[2] };
   const address = line.match(WAITING)?.[1] ?? "";
   return medium(address) ?? (/^https?:\/\/(?:(?:vm|vt)\.tiktok\.com|(?:www\.)?tiktok\.com\/t)\/\w+/i.test(address) ? { scheme: "tiktok", id: address, uri: address, page: address } : null);
};

const fetching = new Set();

const write = async (plugin, view, found) => {
   if (fetching.has(found.uri)) return;
   fetching.add(found.uri);
   try {
      const made = await SOURCES[found.scheme](found).catch(() => null);
      if (!made) return void plugin.signal(found.scheme, "not to be had", found.id);
      // the note may have changed meanwhile, or be another one
      const { doc } = view.state;
      for (let at = 1; at <= doc.lines; at += 1) {
         const line = doc.line(at);
         if (waiting(line.text)?.uri !== found.uri) continue;
         const above = at > 1 ? doc.line(at - 1).text : "";
         const block = made.words ? `${made.words}\n${made.name}` : made;
         // words already there are the quotation; only the name is missing
         const insert = made.name && INDENTED.test(above) ? made.name : `${above.trim() ? "\n" : ""}${block}${at < doc.lines && doc.line(at + 1).text.trim() ? "\n" : ""}`;
         view.dispatch({ changes: { from: line.from, to: line.to, insert }, userEvent: "input.complete" });
         return;
      }
   } finally {
      fetching.delete(found.uri);
   }
};

const each = (plugin, view, from, to) => {
   let fence = false;
   for (let at = 1; at <= to; at += 1) {
      const { text } = view.state.doc.line(at);
      if (/^ {0,3}(?:```|~~~)/.test(text)) fence = !fence;
      const found = at >= from && !fence && waiting(text);
      if (found) write(plugin, view, found);
   }
};

export const posts = plugin => {
   plugin.registerEditorExtension([
      // typed: with ↩; pasted: at once
      Prec.highest(keymap.of([{ key: "Enter", run: view => {
         const { number } = view.state.doc.lineAt(view.state.selection.main.head);
         each(plugin, view, number, number);
         return false;
      } }])),
      EditorView.updateListener.of(update => {
         for (const transaction of update.transactions) {
            if (!transaction.docChanged || transaction.isUserEvent("undo") || transaction.isUserEvent("redo")) continue;
            transaction.changes.iterChanges((_fromA, _toA, _fromB, to, inserted) => {
               if (inserted.lines > 1 || inserted.length < 10 || to > update.state.doc.length) return;
               const { number, text } = update.state.doc.lineAt(to);
               if (waiting(text)) each(plugin, update.view, number, number);
            });
         }
      })
   ]);
   plugin.addCommand({ id: "quote-posts", name: `${MARK} fetch films and posts ${DISCO}`, editorCallback: editor => { each(plugin, editor.cm, 1, editor.cm.state.doc.lines); } });
};
