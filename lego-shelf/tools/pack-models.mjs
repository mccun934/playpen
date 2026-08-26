// Packs each authored model into a single self-contained LDraw .mpd.
//
// LDrawLoader resolves a bare "3001.dat" by trying parts/, then p/, then
// models/ — one failed HTTP request per miss. Inlining every dependency as a
// "0 FILE <library-relative-path>" section turns a model into one request,
// works offline, and keeps the repo free of a 24k-file parts tree.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLines } from './ldraw-geom.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const LIB = process.argv[2];
const MODELS = join(HERE, '..', 'models');
const OUT = join(HERE, '..', 'packed');

// Where the loader expects each library subdirectory to live.
const SEARCH = ['parts', 'p', 'parts/s', 'p/48', 'p/8'];

// Map every library file to its canonical library-relative path, once.
const index = new Map();
for (const dir of SEARCH) {
  let entries;
  try { entries = readdirSync(join(LIB, dir)); } catch { continue; }
  for (const e of entries) {
    const full = join(LIB, dir, e);
    if (!statSync(full).isFile()) continue;
    const rel = `${dir}/${e}`.toLowerCase();
    // A bare name resolves in SEARCH order, so don't let a later dir win.
    if (!index.has(e.toLowerCase())) index.set(e.toLowerCase(), rel);
    index.set(rel, rel);
  }
}

const norm = (s) => s.toLowerCase().replace(/\\/g, '/');

function locate(name) {
  const k = norm(name);
  if (index.has(k)) return index.get(k);
  // References like "s\\3001s01.dat" or "48\\4-4cyli.dat" name a subdirectory
  // relative to the library root, not to parts/ or p/.
  for (const [prefix, dir] of [['s/', 'parts/s/'], ['48/', 'p/48/'], ['8/', 'p/8/']]) {
    if (k.startsWith(prefix)) {
      const mapped = dir + k.slice(prefix.length);
      if (index.has(mapped)) return index.get(mapped);
    }
  }
  const base = k.slice(k.lastIndexOf('/') + 1);
  return index.get(base) || null;
}

// Lines worth keeping: geometry, plus the metadata the loader and the CC BY
// licence actually need. Everything else (history, keywords) is dead weight.
const KEEP_META = /^0\s+(!LDRAW_ORG|!LICENSE|!HISTORY|BFC|Name:|Author:)/i;

function bodyOf(relPath) {
  const text = readFileSync(join(LIB, relPath), 'latin1');
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line[0] === '0') {
      if (KEEP_META.test(line)) out.push(line);
      continue;
    }
    if (line[0] === '1') {
      const f = line.split(/\s+/);
      if (f.length < 15) continue;
      const ref = f.slice(14).join(' ');
      const loc = locate(ref);
      if (!loc) { console.warn(`  ! unresolved reference: ${ref}`); continue; }
      out.push([...f.slice(0, 14), loc].join(' '));
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}

// Transitive closure of every file a model touches.
function closure(relPath, seen = new Set()) {
  if (seen.has(relPath)) return seen;
  seen.add(relPath);
  const text = readFileSync(join(LIB, relPath), 'latin1');
  for (const el of parseLines(text)) {
    if (el.type !== 1) continue;
    const loc = locate(el.file);
    if (loc) closure(loc, seen);
  }
  return seen;
}

// The colour table, prepended so the packed file carries its own palette.
const colours = readFileSync(join(LIB, 'LDConfig.ldr'), 'latin1')
  .split(/\r?\n/).map(l => l.trim()).filter(l => /^0\s+!COLOUR/i.test(l));

mkdirSync(OUT, { recursive: true });
const manifest = JSON.parse(readFileSync(join(MODELS, 'manifest.json'), 'utf8'));
const report = [];

for (const entry of manifest) {
  const modelText = readFileSync(join(MODELS, entry.file), 'latin1');
  const deps = new Set();
  const head = [];

  for (const raw of modelText.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line[0] === '1') {
      const f = line.split(/\s+/);
      const ref = f.slice(14).join(' ');
      const loc = locate(ref);
      if (!loc) throw new Error(`model ${entry.file} references missing part: ${ref}`);
      closure(loc, deps);
      head.push([...f.slice(0, 14), loc].join(' '));
    } else if (line[0] === '0') {
      if (/^0\s+(Name:|Author:|!LDRAW_ORG|\w)/i.test(line)) head.push(line);
    } else {
      head.push(line);
    }
  }

  const chunks = [
    '0 ' + entry.name,
    '0 Name: ' + entry.file.replace(/\.ldr$/, '.mpd'),
    '0 Author: mccune.io',
    '0 // Model CC BY 4.0. Bundled LDraw parts are (c) their authors,',
    '0 // redistributed under CC BY 4.0 / CCAL 2.0 - see LDRAW-LICENSE.txt.',
    '',
    ...colours,
    '',
    ...head,
    '',
  ];
  // Deterministic order keeps the packed output diff-friendly.
  for (const dep of [...deps].sort()) {
    chunks.push(`0 FILE ${dep}`, bodyOf(dep), '');
  }

  const outFile = entry.file.replace(/\.ldr$/, '.mpd');
  const text = chunks.join('\n');
  writeFileSync(join(OUT, outFile), text, 'latin1');
  const kb = Math.round(text.length / 1024);
  report.push({ ...entry, packed: outFile, files: deps.size, kb });
  console.log(`${outFile.padEnd(18)} ${String(entry.parts).padStart(4)} parts  ${String(deps.size).padStart(4)} files  ${String(kb).padStart(5)} KB`);
}

writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(report, null, 2) + '\n');
console.log('total KB:', report.reduce((a, r) => a + r.kb, 0));
