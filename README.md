# Delirium

**[Open Delirium](https://snicker02.github.io/Delirium/)**

![People on both sides of the stairs](thumbs/both-sides-of-the-stairs.jpg)

Machinery that grows on a form. Pick a head, a skull, an eye, a torso, a hand, a scroll or an orb, build on a tower, a gateway, a cube in a cube, an impossible triangle or a knot, or load your own OBJ or STL model, and gears, pipes, ribs, staircases, armillary rings and tiny figures find its surface, stand up on it and climb it. Every small part is printed with its own ornament and its own colors.

Color and ornament inspired by art by **Charlie Lakel**. Created with help from Claude AI.

## Using it

- **Simple / My setup / Full** in the top bar decides how many settings you see. Simple is just the picture with a bar of buttons on it (Looks, Shape, Colors, More like this, Evolve, Surprise me, Play), My setup is your own pick, Full is everything. Switching never changes the picture.
- Drag to turn it, scroll or pinch to zoom, right-drag or two fingers to move it. Double-click for the start view.
- **Grow another** (G) gives a new machine on the same form. **M** sets the gears, rings and people in motion. **Figures that move** decides how many of them walk, climb or wave.
- **Bare window** decides how much of the form stays visible.
- **Escher gravity** gives the object more than one "up": staircases have steps on both faces with people on each, some flights run sideways, and people walk the walls, the hoop and the rings. At 0 everybody stands upright and the stairs are ordinary ones.
- **Base and wheel shape** follows the form by itself, or can be round, triangular, square, hexagonal or octagonal.
- **Scrolls** are arms that rise out of round openings, sweep over the form and coil up or dive back in. In motion they grow in and out.
- **Load OBJ or STL** grows on your own model. It stays on your computer. Turn on **Model is Z-up** for most CAD and print files.
- Export any size up to 8192 px, or record MP4 / WebM.

## How it works

1. `engine/host.js` turns every form, built in or imported, into a mesh and a grid of signed distances.
2. `engine/accrete.js` grows on it. Stairs and ribs go first, then parts from large to small. Each part is stamped into the grid, so the next one can sit on it: rivets on housings, housings on ribs, ribs on the head.
   Scrolls (`engine/coils.js`) are placed before the parts, which keep clear of them.
3. `engine/parts.js` holds the part vocabulary. Every part stands on y = 0 and grows along +Y.
4. `engine/atlas.js` holds 32 ornament motifs from **Pleroma**, stored as weights instead of colors, so each piece paints them with six colors of its own (`engine/palette.js`).
5. `engine/render.js` draws solid geometry with a shadow map, contact shade and ink lines, and gathers frames while nothing moves.

The controls are snicker-kit, in `kit/` (the copy with the Simple / My setup / Full setups).

No build step and no dependencies. Run `node tools/serve.mjs` and open http://localhost:8137.

Tests: `node tools/geomtest.mjs`, `node tools/growtest.mjs [host]`, `node tools/apptest.mjs desktop|portrait|landscape|files|bar`. Pictures: `node tools/shot.mjs out.png '{"host":"skull"}'`. The pictures in Looks: `node tools/thumbs.mjs` (run it after changing a preset). When a file changes, bump the version in `main.js`, `index.html` and every `?v=`.

## Changelog

- **1.4.0** — Escher gravity: people walk on both sides of the stairs, up the walls and round the rings. Six new forms that are not round: Tower, Gateway, Tesseract, Triangle, Knot and Hand, with bases, rings and backdrops to match.
- **1.3.0** — New name: Delirium. Choose how much you see with **Simple**, **My setup** and **Full**. Simple is just the picture with big buttons: pick a look, shape or colors, see variations, evolve it, or play it.
- **1.2.0** — Scrolls: tapering arms that grow in and out of round openings, on any form, and a new Scroll form made of them. A refused model file now says why.
- **1.1.0** — The people move: they walk the stairs, stroll about, climb ladders and wave while the motion is on.
- **1.0.0** — First release: grow ornate machinery on a head, a skull, an eye, a torso, an orb or your own OBJ or STL model.

## License

MIT, Brad Stefanov
