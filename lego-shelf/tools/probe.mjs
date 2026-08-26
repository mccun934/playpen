import { makeResolver, bbox } from './ldraw-geom.mjs';
const root = process.argv[2];
const resolve = makeResolver(root);
const names = process.argv.slice(3);
for (const n of names) {
  const b = bbox(n + '.dat', resolve);
  const f = (a) => a.map(v => String(Math.round(v * 10) / 10).padStart(7)).join(' ');
  console.log(`${n.padEnd(8)} min[${f(b.min)}]  max[${f(b.max)}]  size[${f([b.max[0]-b.min[0], b.max[1]-b.min[1], b.max[2]-b.min[2]])}]`);
}
