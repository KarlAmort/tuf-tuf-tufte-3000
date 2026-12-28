import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const directory = mkdtempSync(join(tmpdir(), "tuf-toner-"));
const bundle = join(directory, "toner.mjs");
execFileSync(join(root, "node_modules/.bin/esbuild"), [join(root, "../obsidian/toner.js"), "--bundle", "--format=esm", `--outfile=${bundle}`], { stdio: "pipe", env: { ...process.env, NODE_PATH: join(root, "node_modules") } });
const { sheets, toner } = await import(bundle);
rmSync(directory, { recursive: true });

// one tile as Mapbox encodes it: a lake over its whole western half
const field = (number, wire, ...bytes) => [number << 3 | wire, ...wire === 2 ? [bytes.length] : [], ...bytes];
const varint = value => value > 127 ? [value & 127 | 128, ...varint(value >>> 7)] : [value];
const zigzag = value => varint(value << 1 ^ value >> 31);
const shape = [9, ...zigzag(0), ...zigzag(0), 26, ...zigzag(2048), ...zigzag(0), ...zigzag(0), ...zigzag(4096), ...zigzag(-2048), ...zigzag(0), 15];
const name = [...new TextEncoder().encode("water")];
const data = field(3, 2, ...field(15, 0, 2), ...field(1, 2, ...name), ...field(2, 2, ...field(3, 0, 3), ...field(4, 2, ...shape)), ...field(5, 0, ...varint(4096)));
const place = { lat: 0, lon: 0, z: 1 };
const sheet = sheets(place).find(({ x }) => x === 0);
assert.deepEqual(sheet, { zoom: 0, x: 0, y: 0, size: 512, column: 0 });
const rows = toner(place, [{ ...sheet, data: Uint8Array.from(data).buffer }]).split("\n");
assert.equal(rows.length, 28);
assert.match(rows[5], /^ {4,5}(?:~ ){15}~?$/);
assert.equal(rows[14][36], "@");
assert.ok(rows[27].endsWith("© OpenStreetMap") && rows.every(row => row.length <= 72));
