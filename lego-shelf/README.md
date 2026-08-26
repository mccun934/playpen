# The Shelf — Brickworks

Four models built from **real LDraw parts**, assembled and smashed in the
browser with **three.js**. Drag to orbit, hit *Build all*, then *SMASH ALL* and
watch 142 bricks tumble into a heap on the floor.

Open `index.html` from any static server (the model files are fetched over
HTTP, so `file://` will not work).

```
python3 -m http.server 8000    # then visit /lego-shelf/
```

## How it fits together

```
index.html          the app — scene, animation, UI
packed/*.mpd        the models, each one self-contained
models/*.ldr        the authored model sources
tools/              the build chain that turns one into the other
LDRAW-LICENSE.txt   LDraw Parts Library agreement (CC BY)
```

### Why the models are "packed"

three.js's `LDrawLoader` resolves a reference like `3001.dat` by *trying*
`parts/3001.dat`, then `p/3001.dat`, then `models/3001.dat` — a failed HTTP
request for every miss. A single brick pulls in a dozen primitives, so a real
parts tree would mean thousands of requests and a 24,000-file directory in the
repo.

Instead `tools/pack-models.mjs` walks each model's full dependency closure and
inlines every part and primitive as a `0 FILE <path>` section, with the colour
table prepended. Each model becomes **one request, ~100 KB, no parts library**.

### Authoring models

LDraw places a brick's origin at its *top* face, a curved slope's at its
*bottom*, and offsets slopes half a stud in z. Placing parts by raw origin is
therefore a guessing game, so `tools/build-models.mjs` provides a DSL that
places every part by its **measured bounding box**:

```js
m.put('3001', RED, x, y, z, rot)   // x,z = min corner in studs; y = bottom in plates
```

Rebuild after editing a model (needs a local copy of the
[LDraw parts library](https://library.ldraw.org/updates?latest)):

```
node tools/build-models.mjs /path/to/ldraw   # .ldr sources
node tools/pack-models.mjs  /path/to/ldraw   # .mpd bundles
```

Two helpers back that up: `tools/probe.mjs` prints a part's bounding box, and
`tools/profile.mjs` reports which edge of a slope is the high one — which is
how the roof pitches got oriented the right way round.

## Credits

Bricks are official [LDraw](https://www.ldraw.org/) parts, redistributed under
CC BY 2.0 / CC BY 4.0 — see `LDRAW-LICENSE.txt`. Each packed part keeps its
author, licence and history lines. The four models are original.

LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this.
