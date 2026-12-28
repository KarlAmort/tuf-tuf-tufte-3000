// The marks of the house, read as crystal/src/markdown/marks.cr reads them: (->an aside), (#>a numbered note),
// [p. 12 = ii] where a scanned page starts, and CAPITAL WORDS that open a paragraph.
const LITERAL = /(`+).*?\1|\]\((?:[^()]|\([^()]*\))*\)|<[a-z/][^<>]*>|\$\$.*?\$\$/gi;
const PAGE = /\[p\. ([1-9]\d*)(?: = (\w+))?\](?![[(:])/g;
const WORD = "(?:\\p{Lu}[\\p{Lu}\\p{M}\\d’'-]*|\\d+)";
const CAPITALS = new RegExp(`^((?:\\[p\\. \\d+(?: = \\w+)?\\]\\s*)?)(${WORD}(?: ${WORD})+)(?![\\p{L}\\p{N}])(?=.*\\p{Ll})`, "u");
const KINDS = { "-": "sidenote", "#": "note" };

export const INDENTED = /^ {3}(?!(?:[-+*>|]|\d+[.)]|#{1,6}|```|~~~) ?)\S/;
export const ATTRIBUTION = /^ {3}— \S/;
export const LIST = /^ *(?:[-+*] |\d+[.)] )/;

const WEB = [
   ["youtube", /^<?(?:https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|live\/|embed\/)|youtu\.be\/)|youtube:)([\w-]+)/i],
   ["instagram", /^<?(?:https?:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/|instagram:)([\w-]+)/i],
   ["tiktok", /^<?(?:https?:\/\/(?:www\.|m\.)?tiktok\.com\/@[\w.]*\/(?:video|photo)\/|tiktok:)(\d+)/i],
   ["twitter", /^<?https?:\/\/(?:www\.|mobile\.|m\.)?(?:twitter|x)\.com\/(\w+)\/(?:status\/)?(\d+)/i]
];

/* a film or a post that so far is only its address */
export const WAITING = /^(?: {0,3}(?:--|—) ?)?<?((?:https?:\/\/|youtube:|instagram:|tiktok:)[^\s<>]+)>?\s*$/;

/* a place on the map: latitude and longitude as in RFC 5870, and the zoom of the usual web maps */
export const PLACE = /^```(geo:(-?[\d.]+),(-?[\d.]+)(?:\?z=(\d+))?)(?:\s+caption="([^"]*)")?\s*$/;

/* the fence that holds the picture of a film in letters */
export const FILM = /^```((?:youtube|instagram|tiktok):[\w-]+(?:\?t=\d+)?)(?:\s+caption="([^"]*)")?\s*$/;

/* what an address shows: a film by source and id, a post by its address under the only name it has */
export const medium = address => {
   for (const [scheme, pattern] of WEB) {
      const [, first, second] = address.match(pattern) ?? [];
      if (!first) continue;
      const time = scheme === "youtube" ? address.match(/[?&](?:t|start)=(\d+)/)?.[1] : "";
      return { scheme, id: second ?? first, time, uri: second ? `https://twitter.com/${first}/status/${second}` : `${scheme}:${first}${time ? `?t=${time}` : ""}` };
   }
   return null;
};

/* the post a line names as its source, with or without its author */
export const source = line => {
   const found = medium(line.match(WAITING)?.[1] ?? line.match(/^ {3}— .*?(https?:\/\/[^\s<>]+)>?\s*$/)?.[1] ?? "");
   return found?.scheme === "twitter" ? found : null;
};

const thought = words => {
   const written = words.split(" ").filter(word => !/^\d+$/.test(word));
   return written.length > 1 && written.some(word => (word.match(/\p{L}/gu) ?? []).length > 1);
};

const parse = text => {
   // what is not prose keeps its length, so that every place stays where it is
   const plain = text.replace(LITERAL, found => found.startsWith("](") ? `](${" ".repeat(found.length - 3)})` : " ".repeat(found.length));
   const found = [];
   for (let at = 0; at < plain.length; at += 1) {
      if (plain[at] !== "(" || !(plain[at + 1] in KINDS) || plain[at + 2] !== ">") continue;
      let close = at + 3;
      for (let depth = 1; close < plain.length; close += 1) {
         if (plain[close] === "(") depth += 1;
         if (plain[close] === ")") depth -= 1;
         if (!depth) break;
      }
      const start = plain.slice(0, at).trimEnd().length;
      found.push({ kind: KINDS[plain[at + 1]], body: text.slice(at + 3, close).trim(), start, mark: at, open: at + 3, close, end: Math.min(plain.length, close + 1), ended: close < plain.length });
      at = close;
   }
   for (const { index, 0: whole, 1: number, 2: folio } of plain.matchAll(PAGE)) {
      if (!found.some(({ start, end }) => index > start && index < end)) found.push({ kind: "pagebreak", body: folio ?? "", start: index, mark: index, open: index + whole.length, close: index + whole.length, end: index + whole.length, ended: true, page: number });
   }
   const opening = plain.match(CAPITALS);
   if (opening && thought(opening[2])) {
      const [start, end] = [opening[1].length, opening[1].length + opening[2].length];
      found.push({ kind: "new-thought", body: opening[2], start, mark: start, open: start, close: end, end, ended: true });
   }
   return found.sort((a, b) => a.start - b.start);
};

/* every mark of a line: where it is, what it holds; a line is parsed once */
const seen = new Map();
export const marks = text => {
   if (!/\([-#]>|\[p\. |^\p{Lu}|^\d/u.test(text) || /^\s*\|/.test(text)) return [];
   if (!seen.has(text)) {
      if (seen.size > 2000) seen.clear();
      seen.set(text, parse(text));
   }
   return seen.get(text);
};

export const count = text => text.split("\n").reduce((sum, line) => sum + (line.includes("(#>") ? marks(line).filter(({ kind }) => kind === "note").length : 0), 0);
