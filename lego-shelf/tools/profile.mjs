// Reports the height profile of a part so slopes can be oriented correctly.
// LDraw is +Y down, so the "highest" point is the most negative y.
import { readFileSync } from 'node:fs';
import { makeResolver, parseLines, bbox } from './ldraw-geom.mjs';
const root = process.argv[2];
const resolve = makeResolver(root);

function verts(name, m = [1,0,0,0,1,0,0,0,1], t = [0,0,0], out = [], depth = 0, seen = new Set()) {
  if (depth > 24) return out;
  const path = resolve(name); if (!path) return out;
  const key = path + '|' + depth; if (seen.has(key)) return out; seen.add(key);
  const ap = (p) => [m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+t[0], m[3]*p[0]+m[4]*p[1]+m[5]*p[2]+t[1], m[6]*p[0]+m[7]*p[1]+m[8]*p[2]+t[2]];
  const mul = (a,b) => { const r=new Array(9); for(let i=0;i<3;i++) for(let c=0;c<3;c++) r[i*3+c]=a[i*3]*b[c]+a[i*3+1]*b[3+c]+a[i*3+2]*b[6+c]; return r; };
  for (const el of parseLines(readFileSync(path, 'latin1'))) {
    if (el.type === 1) verts(el.file, mul(m, el.m), ap(el.t), out, depth + 1, seen);
    else for (const p of el.pts) out.push(ap(p));
  }
  seen.delete(key);
  return out;
}

for (const n of process.argv.slice(3)) {
  const b = bbox(n + '.dat', resolve);
  const v = verts(n + '.dat');
  const cz = (b.min[2] + b.max[2]) / 2, cx = (b.min[0] + b.max[0]) / 2;
  const top = (f) => Math.min(...v.filter(f).map(p => p[1]));
  console.log(`${n.padEnd(7)} zmin-half top=${String(top(p=>p[2]<cz)).padStart(5)}  zmax-half top=${String(top(p=>p[2]>cz)).padStart(5)}` +
              `   | xmin-half top=${String(top(p=>p[0]<cx)).padStart(5)}  xmax-half top=${String(top(p=>p[0]>cx)).padStart(5)}`);
}
