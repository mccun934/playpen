// Authors the shelf models as real LDraw .ldr files.
//
// Placing parts by their raw LDraw origin is a trap: a brick's origin sits at
// the top face, a curved slope's at the bottom, and slopes are offset half a
// stud in z. So this DSL places every part by its *measured* bounding box —
// x/z are the min corner in studs, y is the bottom face in plates.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeResolver, bbox, LDU_STUD, LDU_PLATE } from './ldraw-geom.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const LIB = process.argv[2];
const OUT = join(HERE, '..', 'models');
const resolve = makeResolver(LIB);

// LDraw colour codes.
const BLACK = 0, BLUE = 1, GREEN = 2, RED = 4, BROWN = 6, YELLOW = 14, WHITE = 15;
const LGREY = 71, DGREY = 72, TAN = 19, RBROWN = 70, TCLEAR = 47, TYELLOW = 46;
const ORANGE = 25, DRED = 320, DGREEN = 288, SAND = 78;

const bboxCache = new Map();
function partBox(part) {
  if (!bboxCache.has(part)) {
    const b = bbox(part + '.dat', resolve);
    if (!Number.isFinite(b.min[0])) throw new Error(`part not found or empty: ${part}`);
    bboxCache.set(part, b);
  }
  return bboxCache.get(part);
}

const ROT = {
  0:   [1, 0, 0, 0, 1, 0, 0, 0, 1],
  90:  [0, 0, 1, 0, 1, 0, -1, 0, 0],
  180: [-1, 0, 0, 0, 1, 0, 0, 0, -1],
  270: [0, 0, -1, 0, 1, 0, 1, 0, 0],
};

function rotatedBox(part, rot) {
  const b = partBox(part), m = ROT[rot];
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const xi of [b.min[0], b.max[0]]) {
    for (const yi of [b.min[1], b.max[1]]) {
      for (const zi of [b.min[2], b.max[2]]) {
        const p = [m[0]*xi + m[1]*yi + m[2]*zi, m[3]*xi + m[4]*yi + m[5]*zi, m[6]*xi + m[7]*yi + m[8]*zi];
        for (let i = 0; i < 3; i++) { if (p[i] < min[i]) min[i] = p[i]; if (p[i] > max[i]) max[i] = p[i]; }
      }
    }
  }
  return { min, max };
}

const n = (v) => (Math.round(v * 1000) / 1000).toString();

class Model {
  constructor(name, file, meta = {}) {
    this.name = name; this.file = file; this.meta = meta; this.lines = [];
  }
  // x, z: min corner of the footprint in studs. y: bottom face in plates.
  put(part, color, x, y, z, rot = 0) {
    if (!(rot in ROT)) throw new Error(`bad rotation ${rot}`);
    const rb = rotatedBox(part, rot), m = ROT[rot];
    const tx = x * LDU_STUD - rb.min[0];
    const tz = z * LDU_STUD - rb.min[2];
    const ty = -(y * LDU_PLATE) - rb.max[1];
    this.lines.push(`1 ${color} ${n(tx)} ${n(ty)} ${n(tz)} ${m.map(n).join(' ')} ${part}.dat`);
    return this;
  }
  // Footprint of a part in studs, after rotation — handy for laying out loops.
  size(part, rot = 0) {
    const rb = rotatedBox(part, rot);
    return {
      x: Math.round((rb.max[0] - rb.min[0]) / LDU_STUD),
      z: Math.round((rb.max[2] - rb.min[2]) / LDU_STUD),
    };
  }
  get count() { return this.lines.length; }
  text() {
    const head = [
      `0 ${this.name}`,
      `0 Name: ${this.file}`,
      `0 Author: mccune.io`,
      `0 !LDRAW_ORG Model`,
      `0 // Built from official LDraw parts, CC BY 4.0.`,
      '',
    ];
    return head.concat(this.lines).join('\n') + '\n';
  }
}

/* ------------------------------------------------------------------ duck */
// The small one. Facing -x. The head rides high on a two-brick neck — sat any
// lower it reads as a quadruped rather than a bird.
function duck() {
  const m = new Model('Rubber Duck', 'duck.ldr');
  m.put('3001', YELLOW, 1, 0, 0);          // body, x 1..5, y 0..3
  m.put('3020', YELLOW, 1, 3, 0);          // deck over the body
  m.put('3039', YELLOW, 4, 4, 0, 90);      // tail, rising toward the back
  m.put('3004', YELLOW, 1, 4, 0, 90);      // neck
  m.put('3004', YELLOW, 1, 7, 0, 90);      // neck
  m.put('3003', YELLOW, 0, 10, 0);         // head
  m.put('3023b', ORANGE, -1, 11, 0, 90);   // beak
  m.put('6141', BLACK, 0, 13, 0);          // eye
  m.put('6141', BLACK, 0, 13, 1);          // eye
  m.put('3023b', YELLOW, 2, 4, 0);         // folded wing
  m.put('3023b', YELLOW, 2, 4, 1);         // folded wing
  m.put('3024', ORANGE, 2, -1, 0);         // foot
  m.put('3024', ORANGE, 2, -1, 1);         // foot
  return m;
}

/* ------------------------------------------------------------ lighthouse */
// A 4x4 tower of 2x4 bricks laid in alternating courses, banded red and white.
function lighthouse() {
  const m = new Model('Lighthouse', 'lighthouse.ldr');
  const X = 1, Z = 1;                      // tower min corner on the base plate

  m.put('3958', DGREY, 0, 0, 0);           // 6x6 base plate
  // A ragged rock skirt around the base.
  const skirt = [[0,0],[2,0],[4,0],[0,4],[2,4],[4,4]];
  for (const [x, z] of skirt) m.put('3003', DGREY, x, 1, z);
  m.put('3003', DGREY, 0, 1, 2); m.put('3003', DGREY, 4, 1, 2);
  m.put('3004', DGREY, 1, 4, 0, 0); m.put('3004', DGREY, 3, 4, 4, 0);

  // Tower: 10 courses, each two 2x4 bricks, rotated 90 degrees per course.
  const COURSES = 10;
  for (let i = 0; i < COURSES; i++) {
    const y = 4 + i * 3;
    const color = Math.floor(i / 2) % 2 === 0 ? RED : WHITE;
    if (i % 2 === 0) {
      m.put('3001', color, X, y, Z);
      m.put('3001', color, X, y, Z + 2);
    } else {
      m.put('3001', color, X, y, Z, 90);
      m.put('3001', color, X + 2, y, Z, 90);
    }
  }

  // A door at the foot and a window on every other course.
  m.put('3004', RBROWN, X + 1, 4, Z, 0);
  m.put('3070b', TYELLOW, X + 1, 10, Z);
  m.put('3070b', TYELLOW, X + 2, 19, Z);
  m.put('3070b', TYELLOW, X + 1, 28, Z);

  const top = 4 + COURSES * 3;             // = 34 plates
  m.put('3031', LGREY, X, top, Z);         // gallery deck, 4x4 plate
  // Railing posts around the deck.
  for (const [x, z] of [[X,Z],[X+3,Z],[X,Z+3],[X+3,Z+3]]) m.put('3005', LGREY, x, top + 1, z);

  // Lantern room: two trans-yellow round bricks.
  m.put('3941', TYELLOW, X + 1, top + 1, Z + 1);
  m.put('3941', TYELLOW, X + 1, top + 4, Z + 1);
  m.put('3022', LGREY, X + 1, top + 7, Z + 1);   // cap plate
  m.put('3942c', RED, X + 1, top + 8, Z + 1);    // conical roof
  m.put('4589', LGREY, X + 1.5, top + 14, Z + 1.5); // finial
  return m;
}

/* --------------------------------------------------------------- cottage */
// 8 x 8 studs. The extra depth matters: it leaves room for two courses of
// roof slope that meet in a real apex, instead of a shallow scalloped ridge.
function cottage() {
  const m = new Model('Cottage', 'cottage.ldr');
  const W = 8, D = 8;

  m.put('3035', GREEN, 0, 0, 0);           // 4x8 base plates, front and back
  m.put('3035', GREEN, 0, 0, 4);

  const courses = [1, 4, 7, 10];
  courses.forEach((y, ci) => {
    const lowFront = ci < 2;               // doorway height

    // Front wall (z = 0): doorway at x 4..6, a window either side.
    if (lowFront) {
      m.put('3004', TAN, 0, y, 0);
      m.put('3004', TCLEAR, 2, y, 0);
      m.put('3004', RBROWN, 4, y, 0);      // door
      m.put('3004', TAN, 6, y, 0);
    } else {
      m.put('3010', TAN, 0, y, 0);
      m.put('3010', TAN, 4, y, 0);
    }

    // Back wall (z = D-1).
    if (ci === 1) {
      m.put('3002', TAN, 0, y, D - 1);
      m.put('3004', TCLEAR, 3, y, D - 1);
      m.put('3002', TAN, 5, y, D - 1);
    } else {
      m.put('3008', TAN, 0, y, D - 1);
    }

    // Side walls, filling z 1..7 between the front and back rows.
    if (ci === 1) {
      m.put('3004', TCLEAR, 0, y, 2, 90);
      m.put('3010', TAN, 0, y, 4, 90);
      m.put('3004', TAN, 0, y, 1, 90);
      m.put('3004', TCLEAR, W - 1, y, 2, 90);
      m.put('3010', TAN, W - 1, y, 4, 90);
      m.put('3004', TAN, W - 1, y, 1, 90);
    } else {
      m.put('3009', TAN, 0, y, 1, 90);
      m.put('3009', TAN, W - 1, y, 1, 90);
    }
  });

  m.put('3069b', RBROWN, 4, 13, 0);        // lintel over the door
  m.put('3070b', YELLOW, 6, 13, 0);        // lamp beside it
  m.put('3023b', DGREY, 4, 0, -1);         // doorstep

  const wallTop = 13;
  m.put('3035', TAN, 0, wallTop, 0);       // eaves plates
  m.put('3035', TAN, 0, wallTop, 4);

  // Roof: two courses of pitch per side, meeting along the apex at z = 4.
  const roofY = wallTop + 1;
  for (let x = 0; x < W; x += 4) {
    m.put('3037', DRED, x, roofY, 0, 0);         // lower front pitch
    m.put('3037', DRED, x, roofY, D - 2, 180);   // lower back pitch
    m.put('3001', DRED, x, roofY, 2);            // packing under the upper course
    m.put('3001', DRED, x, roofY, 4);
    m.put('3037', DRED, x, roofY + 3, 2, 0);     // upper front pitch
    m.put('3037', DRED, x, roofY + 3, 4, 180);   // upper back pitch
  }

  // Chimney up the left gable end.
  for (let i = 0; i < 6; i++) m.put('3004', RBROWN, 1, wallTop + 1 + i * 3, 2, 90);
  m.put('3070b', DGREY, 1, wallTop + 19, 2);
  m.put('3070b', DGREY, 1, wallTop + 19, 3);
  return m;
}

/* ---------------------------------------------------------------- rocket */
// Slender stack of 2x2 round bricks on a pad, with four fins and a nose cone.
function rocket() {
  const m = new Model('Rocket', 'rocket.ldr');
  const cx = 3, cz = 3;                    // body min corner (2x2 footprint)

  m.put('3036', DGREY, 0, 0, 0);           // 6x8 pad
  for (const [x, z] of [[0,0],[6,0],[0,4],[6,4]]) m.put('3003', DGREY, x, 1, z);
  m.put('3034', DGREY, 0, 1, 2);           // 2x8 strip across the pad

  // Body.
  const N = 11;
  for (let i = 0; i < N; i++) {
    const color = i === 0 ? DGREY : (Math.floor(i / 3) % 2 === 0 ? WHITE : RED);
    m.put('3941', color, cx, 2 + i * 3, cz);
  }
  const top = 2 + N * 3;

  // Fins: four slopes at the base, one per side.
  m.put('3039', RED, cx, 2, cz - 2, 0);
  m.put('3039', RED, cx, 2, cz + 2, 180);
  m.put('3039', RED, cx - 2, 2, cz, 90);
  m.put('3039', RED, cx + 2, 2, cz, 270);

  m.put('3942c', DGREY, cx, 2, cz);        // engine bell flaring under the stack

  // A porthole band and the nose.
  m.put('3062b', TCLEAR, cx, top - 9, cz - 1);
  m.put('3062b', TCLEAR, cx + 1, top - 9, cz + 2);
  m.put('4740', WHITE, cx, top, cz);       // inverted dish shoulder
  m.put('3942c', RED, cx, top + 1, cz);    // nose cone
  m.put('4589', WHITE, cx + 0.5, top + 7, cz + 0.5);
  return m;
}

const models = [duck(), lighthouse(), cottage(), rocket()];
mkdirSync(OUT, { recursive: true });
const manifest = [];
for (const mo of models) {
  writeFileSync(join(OUT, mo.file), mo.text());
  manifest.push({ file: mo.file, name: mo.name, parts: mo.count });
  console.log(`${mo.file.padEnd(18)} ${String(mo.count).padStart(4)} parts`);
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
