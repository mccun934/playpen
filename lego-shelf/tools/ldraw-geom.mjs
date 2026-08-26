// Shared LDraw geometry helpers: resolve part files, walk the reference tree,
// and compute exact bounding boxes. LDraw is +Y down, 20 LDU per stud,
// 24 LDU per brick, 8 LDU per plate.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const LDU_STUD = 20;
export const LDU_PLATE = 8;
export const LDU_BRICK = 24;

// Search order mirrors the LDraw spec: parts, p, then their subdirectories.
const SUBDIRS = ['parts', 'p', 'parts/s', 'p/48', 'p/8', 'models'];

export function makeResolver(root) {
  const cache = new Map();
  return function resolve(name) {
    const key = name.toLowerCase().replace(/\\/g, '/');
    if (cache.has(key)) return cache.get(key);
    let found = null;
    for (const dir of SUBDIRS) {
      const p = join(root, dir, key.startsWith(dir + '/') ? key.slice(dir.length + 1) : key);
      if (existsSync(p)) { found = p; break; }
    }
    // Handle explicit "s\foo.dat" / "48\foo.dat" prefixes already inside the name.
    if (!found) {
      const p = join(root, key);
      if (existsSync(p)) found = p;
    }
    cache.set(key, found);
    return found;
  };
}

export function parseLines(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const t = line[0];
    if (t === '1') {
      const f = line.split(/\s+/);
      if (f.length < 15) continue;
      out.push({
        type: 1,
        color: Number(f[1]),
        // Row-major 3x3 plus translation, exactly as LDraw line type 1 stores it.
        m: [Number(f[5]), Number(f[6]), Number(f[7]),
            Number(f[8]), Number(f[9]), Number(f[10]),
            Number(f[11]), Number(f[12]), Number(f[13])],
        t: [Number(f[2]), Number(f[3]), Number(f[4])],
        file: f.slice(14).join(' '),
      });
    } else if (t === '3' || t === '4') {
      const f = line.split(/\s+/);
      const n = t === '3' ? 3 : 4;
      const pts = [];
      for (let i = 0; i < n; i++) {
        pts.push([Number(f[2 + i * 3]), Number(f[3 + i * 3]), Number(f[4 + i * 3])]);
      }
      out.push({ type: Number(t), pts });
    }
  }
  return out;
}

function apply(m, t, p) {
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + t[0],
    m[3] * p[0] + m[4] * p[1] + m[5] * p[2] + t[1],
    m[6] * p[0] + m[7] * p[1] + m[8] * p[2] + t[2],
  ];
}

function mul(a, b) {
  const m = new Array(9);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      m[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    }
  }
  return m;
}

const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1];

// Exact bbox in LDU, walking every referenced sub-file. Guards against the
// handful of primitives that reference each other in a loop.
export function bbox(name, resolve, depth = 0, m = IDENT, t = [0, 0, 0], acc = null, seen = new Set()) {
  acc = acc || { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  if (depth > 24) return acc;
  const path = resolve(name);
  if (!path) return acc;
  const key = path + '|' + depth;
  if (seen.has(key)) return acc;
  seen.add(key);

  for (const el of parseLines(readFileSync(path, 'latin1'))) {
    if (el.type === 1) {
      bbox(el.file, resolve, depth + 1, mul(m, el.m), apply(m, t, el.t), acc, seen);
    } else {
      for (const p of el.pts) {
        const w = apply(m, t, p);
        for (let i = 0; i < 3; i++) {
          if (w[i] < acc.min[i]) acc.min[i] = w[i];
          if (w[i] > acc.max[i]) acc.max[i] = w[i];
        }
      }
    }
  }
  seen.delete(key);
  return acc;
}

// Every file a model depends on, transitively — used to trim the library.
export function deps(name, resolve, out = new Set(), depth = 0) {
  if (depth > 24) return out;
  const path = resolve(name);
  if (!path) return out;
  const key = name.toLowerCase().replace(/\\/g, '/');
  if (depth > 0) {
    if (out.has(key)) return out;
    out.add(key);
  }
  for (const el of parseLines(readFileSync(path, 'latin1'))) {
    if (el.type === 1) deps(el.file, resolve, out, depth + 1);
  }
  return out;
}
