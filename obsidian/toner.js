import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";

// The ground "toner" as a typewriter has it: black on white like an engraved sheet, each sort of ground
// with its own sign. Water has waves, woods have trees, parks are dotted, houses are black, and the streets stay paper.

const COLUMNS = 72;
const ROWS = 28;
const CELL = [8, 16]; // what one letter covers, in pixels of the usual web map

export const TILES = "https://tiles.openfreemap.org/planet";

const project = ({ lat, lon, z }) => {
   const size = 256 * 2 ** z;
   const sine = Math.sin(lat * Math.PI / 180);
   return [(lon + 180) / 360 * size, (0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI)) * size];
};

const frame = place => {
   const [x, y] = project(place);
   return { left: x - COLUMNS * CELL[0] / 2, top: y - ROWS * CELL[1] / 2 };
};

/* the tiles under the sheet; one of theirs is 512 pixels wide, and none is finer than 14 */
export const sheets = place => {
   const { left, top } = frame(place);
   const zoom = Math.max(0, Math.min(14, place.z - 1));
   const size = 256 * 2 ** (place.z - zoom);
   const found = [];
   for (let y = Math.floor(top / size); y <= Math.floor((top + ROWS * CELL[1]) / size); y += 1) {
      for (let x = Math.floor(left / size); x <= Math.floor((left + COLUMNS * CELL[0]) / size); x += 1) {
         if (y >= 0 && y < 2 ** zoom) found.push({ zoom, x, y, size, column: (x % 2 ** zoom + 2 ** zoom) % 2 ** zoom });
      }
   }
   return found;
};

const every = (sign, across, shift = 0) => (x, y) => (x + y * shift) % across === 0 ? sign : " ";
const GROUND = {
   wood: every("^", 2, 1), grass: every("\"", 3, 1), park: every(".", 2, 1), wetland: every(",", 2, 1), sand: every(".", 3, 1),
   farmland: every("_", 4, 2), cemetery: every("+", 3, 1), industrial: every("x", 4, 2), pitch: every(".", 2, 1), water: every("~", 2, 1), building: () => "#"
};
const ground = (layer, { class: kind }) => {
   if (layer === "water") return "water";
   if (layer === "building") return "building";
   if (layer === "park") return "park";
   return { wood: "wood", forest: "wood", grass: "grass", wetland: "wetland", sand: "sand", farmland: "farmland", cemetery: "cemetery", industrial: "industrial", pitch: "pitch", stadium: "pitch" }[kind];
};
const LAYERS = ["landuse", "landcover", "park", "water", "building"];
const LABELS = { water_name: 2, place: 0, transportation_name: 3 };
const PLACES = ["continent", "country", "state", "city", "town", "suburb", "village", "quarter", "neighbourhood", "hamlet", "island"];
const WAYS = { motorway: 0, trunk: 0, primary: 12, secondary: 14, tertiary: 15 }; // from which zoom on they are drawn

/* tiles: [{ …sheet, data }] */
export const toner = (place, tiles) => {
   const { left, top } = frame(place);
   const cells = Array.from({ length: ROWS }, () => Array(COLUMNS).fill(" "));
   const names = [];
   const layers = tiles.map(({ data, ...sheet }) => ({ ...sheet, layers: new VectorTile(new PbfReader(new Uint8Array(data))).layers }));
   const each = (name, draw) => {
      for (const { layers: found, x, y, size } of layers) {
         const layer = found[name];
         for (let at = 0; at < (layer?.length ?? 0); at += 1) {
            const feature = layer.feature(at);
            const scale = size / feature.extent;
            draw(feature, () => feature.loadGeometry().map(ring => ring.map(point => [(x * size + point.x * scale - left) / CELL[0], (y * size + point.y * scale - top) / CELL[1]])), [x, y, size]);
         }
      }
   };

   for (const name of LAYERS) each(name, (feature, shape, [x, y, size]) => {
      const kind = ground(name, feature.properties);
      if (feature.type !== 3 || !kind || kind === "building" && place.z < 15 || place.z < 11 && !["water", "wood"].includes(kind)) return;
      const rings = shape();
      // a tile draws only its own part; what it knows beyond its edge is its neighbour's
      const [west, north] = [(x * size - left) / CELL[0], (y * size - top) / CELL[1]];
      const [east, south] = [west + size / CELL[0], north + size / CELL[1]];
      for (let row = Math.max(0, Math.ceil(north - 0.5)); row < Math.min(ROWS, south - 0.5); row += 1) {
         const crossings = [];
         for (const ring of rings) for (let at = 1; at < ring.length; at += 1) {
            const [[ax, ay], [bx, by]] = [ring[at - 1], ring[at]];
            if (ay <= row + 0.5 !== by <= row + 0.5) crossings.push(ax + (row + 0.5 - ay) / (by - ay) * (bx - ax));
         }
         crossings.sort((a, b) => a - b);
         for (let at = 1; at < crossings.length; at += 2) {
            for (let column = Math.max(0, Math.ceil(Math.max(west, crossings[at - 1]) - 0.5)); column < Math.min(COLUMNS, east - 0.5, crossings[at] - 0.5); column += 1) cells[row][column] = GROUND[kind](column, row);
         }
      }
   });

   const trace = (lines, sign) => {
      for (const line of lines) for (let at = 1; at < line.length; at += 1) {
         const [[ax, ay], [bx, by]] = [line[at - 1], line[at]];
         const slope = Math.abs(by - ay) * 2 / (Math.abs(bx - ax) || 1e-9); // as seen, a letter being twice as high as wide
         const drawn = sign ?? (slope < 0.5 ? "-" : slope > 3 ? "|" : (by - ay) * (bx - ax) > 0 ? "\\" : "/");
         const steps = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2) || 1;
         for (let step = 0; step <= steps; step += 1) {
            const [column, row] = [Math.floor(ax + (bx - ax) * step / steps), Math.floor(ay + (by - ay) * step / steps)];
            if (cells[row]?.[column] !== undefined) cells[row][column] = drawn;
         }
      }
   };
   each("waterway", ({ properties }, shape) => { if (properties.class === "river" || properties.class === "canal" && place.z >= 13) trace(shape(), "~"); });
   each("transportation", ({ properties, type }, shape) => {
      if (type !== 2) return;
      if (properties.class === "rail" && properties.service === undefined && place.z >= 11) trace(shape(), ":");
      if (place.z >= (WAYS[properties.class] ?? 99) && properties.ramp !== 1 && properties.brunnel !== "tunnel") trace(shape());
   });
   each("boundary", ({ properties }, shape) => { if (properties.admin_level <= 4 && place.z < 11 && !properties.maritime) trace(shape(), "."); });

   for (const [name, order] of Object.entries(LABELS)) each(name, ({ properties, type }, shape) => {
      const text = properties["name:latin"] ?? properties.name;
      const rank = name === "place" ? PLACES.indexOf(properties.class) : 0;
      if (!text || rank < 0 || name === "transportation_name" && place.z < 15) return;
      const points = shape().flat();
      const [column, row] = type === 1 ? points[0] : points[Math.floor(points.length / 2)];
      names.push({ text: rank && rank <= 3 || name === "place" && rank <= 3 ? text.toUpperCase() : text, column, row, order: order * 1000 + rank * 50 + (properties.rank ?? 20) });
   });

   // the place itself, then names as long as there is room for them
   const [middle, centre] = [COLUMNS / 2, ROWS / 2];
   const taken = [[centre, middle - 2, middle + 2]];
   const written = new Set();
   cells[centre].splice(middle - 1, 3, " ", "@", " ");
   for (const { text, column, row } of names.sort((a, b) => a.order - b.order)) {
      const line = [...text];
      const start = Math.round(column - line.length / 2);
      const at = Math.floor(row);
      if (written.has(text) || at < 0 || at >= ROWS - 1 || start < 1 || start + line.length >= COLUMNS) continue;
      if (taken.some(([other, from, to]) => Math.abs(other - at) < 2 && start - 2 < to && start + line.length + 2 > from)) continue;
      written.add(text);
      taken.push([at, start, start + line.length]);
      cells[at].splice(start - 1, line.length + 2, " ", ...line, " ");
   }
   const source = " © OpenStreetMap";
   cells[ROWS - 1].splice(COLUMNS - source.length, source.length, ...source);
   return cells.map(row => row.join("").trimEnd()).join("\n");
};
