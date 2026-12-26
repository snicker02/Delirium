# Delirium

**[Open Delirium](https://snicker02.github.io/Delirium/)**

![Delirium City](thumbs/delirium-city.jpg) ![Into the eye](thumbs/into-the-eye.jpg)

Machinery that grows on a form. Pick a head, a skull, an eye, a torso, a hand, a scroll or an orb, build on a tower, a gateway, a cube in a cube, an impossible triangle or a knot, or load your own OBJ or STL model, and gears, pipes, ribs, staircases, armillary rings and tiny figures find its surface, stand up on it and climb it. Every small part is printed with its own ornament and its own colors.

Color and ornament inspired by art by **Charlie Lakel**. Created with help from Claude AI.

## Using it

- **Simple / My setup / Full** in the top bar decides how many settings you see. Simple is just the picture with a bar of buttons on it (Looks, More like this, Evolve, Surprise me, Play), My setup is your own pick, Full is everything. Switching never changes the picture.
- **Looks** opens a panel beside the picture with six tabs: Looks, World, Trips, Shape, Colors and Video. Every pick shows at once, and the panel stays until you close it.
- Drag to turn it, scroll or pinch to zoom, right-drag or two fingers to move it. Double-click for the start view.
- **Grow another** (G) gives a new machine on the same form. **M** sets the gears, rings and people in motion. **Figures that move** decides how many of them walk, climb or wave.
- **Bare window** decides how much of the form stays visible.
- **Escher gravity** gives the object more than one "up": staircases have steps on both faces with people on each, some flights run sideways, and people walk the walls, the hoop and the rings. At 0 everybody stands upright and the stairs are ordinary ones.
- **Base and wheel shape** follows the form by itself, or can be round, triangular, square, hexagonal or octagonal.
- **Scrolls** are arms that rise out of round openings, sweep over the form and coil up or dive back in. In motion they grow in and out.
- **Critters** are odd animals: beetles, snails and eyeball spiders climb anything, birds in top hats, walking fish, eyeball cats and crowned frogs keep to the floors and stairs. **Odd gizmos** swaps some of the parts for teapots, televisions, gramophones, clocks, fans, bells, hourglasses, governors, telescopes and cuckoo clocks.
- **World** takes it off its stand:
  - **City**: streets of Delirium objects, with two-sided staircases bridging the roofs and people everywhere. The far end curls up and hangs over your head (**City curls overhead**).
  - **Tunnel**: the same city rolled into a tube around you.
  - **Apartments**: everything packed into one hallway that never ends or repeats. It turns like a corkscrew, so the floor climbs the wall ahead, rooms and shelves open on both sides, and people walk on the ceiling. Glide strolls by itself, Walk is up to you, and you can step into the rooms. **Hallway twists** and **Hallway bends** set how far it winds.
  - **Fractal world**: a room with a doorway in every wall, and behind each one the same kind of room, smaller. It goes on without end, inward and outward. Glide picks a way by itself; Fly goes wherever you like, also back out.
  - **Snakes in the halls** decides how many snakes crawl through the apartments, from none to every bay. People stop and turn back when they come to one.
  - **Carnival**: Ferris wheels, carousels, tents, swings and stalls, with a roller coaster that runs through all of it. Glide puts you in a seat; Fly and Walk let you wander.
  - **Doors to other worlds** stand in the apartment walls and beside the streets, and swing open as you come near. Each shows another world, and you can walk right through, or click it to be led through. One leads to the same hallway upside down. The door you came by takes you back.
  - **Doll's house rooms** hold the hallway you are standing in, tiny, with you in it, looking into an even smaller one.
  - **Mirror hall**: the object you grew, mirrored in every direction, ceiling included.
  - Travel by **Glide** (a round trip along the streets, drag to look around), **Fly** (W A S D, Space and C, Shift for faster) or **Walk**. On a phone, drag to look, pinch to go, and double-tap to keep going.
- **Keyframes** make your own camera move, in every world and round the object on its stand. They have their own area along the bottom of the picture: open it from the **Video** tab in Looks, or with **Keyframes** in the top bar in Full. Add what you see (or press K while you fly), click a keyframe to go to it, then **Update** or **Remove** it, drag it to another spot, or duplicate it for a pause. Type the seconds between two of them, or leave it at one even speed. The slider moves through it, **Undo** takes back any change, and the path goes round buildings by itself. **Save video** makes an MP4; in Full, **Export** records it at any size up to 3840 px.
- **Fractal gizmos** and **Spiral gizmos**, two sliders among the parts in Full, set how many grow: snowflakes, sponges, boxes on boxes, pyramids of pyramids, whirlpools, sunflowers, nautilus shells, double helixes and more. Turned up, one of them crowns the object.
- **Night** lights the lamps, the windows and the eyes, and brings in the fog. **Under water** floods any world: drifting light, swaying scrolls, jellyfish, fish and an octopus. Both are in the **World** tab, and in **Light** in Full.
- **Ink drawing**, in the **Colors** tab, turns everything into black and white pen work, and **Color bleeds in** lets the colors soak back through it.
- **Trips** bends the picture: the **Trip dial** at the top brings it all in, from calm to gone, and stays put when you pick another look. Or mix your own: **Smeared time** (the lower on the picture, the longer ago you see it), **Melt**, **Breathe**, **Living patterns**, **Gravity slips**, **Kaleidoscope**, **Endless spiral**, **Shape-shift** (one form flows into the next) and **Endless zoom** (into the pupil, where another one waits, and round to the first again after 45 seconds). Three are recursive: **Grows itself** (a copy stands on the crown and more bud from the rim, each with copies of its own, and the climb to the top never ends), **Picture in a picture** (a framed picture of itself, inside itself, that you fall into) and **Fractal mirror** (the picture folded in half again and again). Most trips can be mixed, in the city too.
- **Music** plays a song from your computer, or listens to the room, and everything moves to it. You can also drop a song on the picture. Nothing is uploaded, and recorded videos have no sound.
- **Eyes follow you**: eyes turn to your pointer while things move, and blink. **Extra eyes** grow on stalks and peer out of ports; some only open when you are not pointing at them.
- **Load OBJ or STL** grows on your own model. It stays on your computer. Turn on **Model is Z-up** for most CAD and print files.
- Export any size up to 8192 px, or record MP4 / WebM.

## How it works

1. `engine/host.js` turns every form, built in or imported, into a mesh and a grid of signed distances.
2. `engine/accrete.js` grows on it. Stairs and ribs go first, then parts from large to small. Each part is stamped into the grid, so the next one can sit on it: rivets on housings, housings on ribs, ribs on the head.
   Scrolls (`engine/coils.js`) are placed before the parts, which keep clear of them.
3. `engine/parts.js` holds the part vocabulary. Every part stands on y = 0 and grows along +Y.
4. `engine/atlas.js` holds 32 ornament motifs from **Pleroma**, stored as weights instead of colors, so each piece paints them with six colors of its own (`engine/palette.js`).
5. `engine/render.js` draws solid geometry with a shadow map, contact shade and ink lines, and gathers frames while nothing moves.

6. `engine/city.js` grows a small set of buildings once and places them on a grid that repeats. The city stays flat; the drawing bends it. `engine/hall.js` does the same for the apartments, one bay of hallway at a time. `engine/fractals.js` makes the fractals and spirals. `engine/fractiles.js` draws the fractal patterns. `engine/deep.js` is the Fractal world. `engine/fair.js` builds the carnival and its track, `engine/doors.js` the wrong doors, and `engine/sea.js` whatever swims. `engine/trip.js` moves you through it, and `engine/sound.js` listens to the music.

The controls are snicker-kit, in `kit/` (the copy with the Simple / My setup / Full setups).

No build step and no dependencies. Run `node tools/serve.mjs` and open http://localhost:8137.

Tests: `node tools/geomtest.mjs`, `node tools/growtest.mjs [host]`, `node tools/snaketest.mjs`, `node tools/doortest.mjs`, `node tools/newtest.mjs`, `node tools/savetest.mjs`, `node tools/patterntest.mjs`, `node tools/deeptest.mjs`, `node tools/apptest.mjs desktop|portrait|landscape|files|bar|worlds|path`. Frame rates: `node tools/pace.mjs`. Any place from any spot: `node tools/peek.mjs`. Contact sheets: `node tools/sheet.mjs`. Pictures: `node tools/shot.mjs out.png '{"host":"skull"}'`. The pictures in Looks: `node tools/thumbs.mjs` (run it after changing a preset). When a file changes, bump the version in `main.js`, `index.html` and every `?v=`.

## Changelog

- **2.10.0** — A **Fractal world** to fly through: every doorway leads to the same kind of room, only smaller, without end. **Smeared time** wrings whatever turns like taffy, and the new **Trip dial** takes everything from calm to gone with one slider. Five new looks show them off.
- **2.9.0** — Fractal patterns on everything: ten new ornaments cover the floors, walls, objects and sky, with smaller copies inside them as you come close. New too are a drifting **Fractal sky** and four looks.
- **2.8.2** — Much quicker on phones: the app answers sooner, moves more smoothly and saves pictures in a fraction of the time, with nearly the same look.
- **2.8.1** — Fix: saving a picture on a phone could make the picture vanish. Saving now asks much less of the device, falls back to a smaller size when it must, and the picture comes back by itself.
- **2.8.0** — Fifteen new gizmos: **fractals** made of smaller copies of themselves and **spirals** that wind and turn. They grow on every object, a few of them large, and stand in every world, with two new city squares and five looks.
- **2.7.0** — Doors that open onto the wrong place: walk from the apartments into the city, a carnival, the mirror hall or the same hallway upside down. New too are the **Carnival** with a roller coaster to ride, a doll's house with you inside it, **Night**, **Under water** and **Ink drawing**, and eleven looks.
- **2.6.1** — The moths are gone from every world. All the other critters stay.
- **2.6.0** — Snakes crawl across the apartment halls, in and out of round openings in the floors, ceilings and walls. Eight odd critters move in everywhere, among them an eyeball cat and a bird in a top hat, with ten new gizmos and two new looks.
- **2.5.0** — Keyframes have their own area: add, change, remove, reorder and time them along the bottom of the picture, in Simple and in Full.
- **2.4.0** — Make your own fly-through: the new **Video** tab joins the views you add into one smooth camera move, and saves it as a video.
- **2.3.0** — **Apartments**, a new world: walk down a twisting hallway that never ends, packed with rooms, shelves, stairs and neighbors on the walls and the ceiling. Three new looks go with it.
- **2.2.0** — Three recursive trips: **Grows itself** stands copies of the object on the object and climbs forever, **Picture in a picture** falls endlessly into its own frame, and **Fractal mirror** folds the picture into a snowflake. Five new looks show them off.
- **2.1.0** — A simpler Simple: five buttons instead of nine. **Looks** now holds World, Trips, Shape and Colors as tabs, all with pictures, in a panel beside the picture, so you see every choice as you make it.
- **2.0.0** — Delirium City: glide, fly or walk through streets of Delirium objects that curl up over your head, or roll them into a tunnel or a mirror hall. New trips to mix: melting, breathing, living patterns, gravity slips, a kaleidoscope, an endless spiral, forms that turn into each other, an endless zoom into the eye, eyes that follow you, and motion that follows your music.
- **1.4.0** — Escher gravity: people walk on both sides of the stairs, up the walls and round the rings. Six new forms that are not round: Tower, Gateway, Tesseract, Triangle, Knot and Hand, with bases, rings and backdrops to match.
- **1.3.0** — New name: Delirium. Choose how much you see with **Simple**, **My setup** and **Full**. Simple is just the picture with big buttons: pick a look, shape or colors, see variations, evolve it, or play it.
- **1.2.0** — Scrolls: tapering arms that grow in and out of round openings, on any form, and a new Scroll form made of them. A refused model file now says why.
- **1.1.0** — The people move: they walk the stairs, stroll about, climb ladders and wave while the motion is on.
- **1.0.0** — First release: grow ornate machinery on a head, a skull, an eye, a torso, an orb or your own OBJ or STL model.

## License

MIT, Brad Stefanov
