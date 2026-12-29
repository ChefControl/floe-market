# Graphics: how the game is drawn, and how to add to it

What to know before drawing anything new, changing how something looks, or adding a graphics mode or setting. It covers the Graphics setting and its menu row, how High and Low versions are built, the rules that keep the game's luck and look intact, what keeps it fast, and how to check your work.

The graphics were reworked in #37 (the people) and #39 (everything else). The rules below come from what went wrong along the way.

## The Graphics setting

The player picks **Auto**, **🥔 Potato**, **Low** or **High** in the ✨ row of the settings.

- **High** draws the world the way the people are drawn: low poly but rounded, with small details, a rolling sea, cloud shadows (not in winter), seasonal snow with drifts and footprints, the pines' seeds and leaves, and the effects.
- **Low** draws what's still made in code exactly as it was before the rework (but for the paint of the water and the ground, rule 1 below), and the models as High does (people, pines and her fence have a plainer version), with a lighter renderer (a half-size shadow map with hard edges, at most 1.5 pixels a point). It's for computers that can't keep up. On a load that starts on Low or Potato, the floor markings (decals.ts, 80-odd of them) are drawn on 128-pixel canvases instead of 256, scaled so the same drawing fits: 5 MB instead of 22.
- **Potato** draws exactly what Low draws (but for the far pines, the clouds and the beach's grass: see The backdrop, below), for the least the renderer can do, on very weak computers: no shadows (the sun casts none and no shadow map is held), one pixel a point, no smoothing of edges (`antialias`, only set when the 3D view is made), at most 30 frames a second (main.ts), and two stand-in lamps in the cellar instead of four. **High isn't kept on a load that starts on Potato** (`highBuilt` in graphics.ts): it's still made, to keep the luck in step (below), but the kit's baked meshes under a High version give up their shapes as they're made (`letGo`, kit.ts, called by `detail`), and the effect pools get no room. So going from Potato to Low or High takes a reload, and so does going into it if the memory's to be freed: a pick into or out of Potato shows a "Reload to apply" button under the choices (`gfx.reload`). Until then, a pick of High on a Potato load draws Low.
- **Auto**, the default, starts on High and watches the frames in two-second looks. A look is bad if it ran under 50 fps, or it stuttered: its p95 frame slower than 25 ms or its p99 slower than 50 ms. When four of the last five looks are bad it drops to Low, and it starts on Low on that device from then on (`localStorage` key `floe-market-graphics-auto`). A hitch counts as a slow frame; only a gap of over a second (the tab hidden, the computer asleep) makes it settle and start watching again. On Low it keeps watching, by a lower bar kept for a computer that's still struggling: a look is bad if it ran under 25 fps or its p95 frame was slower than 50 ms (under 20 fps the game itself slows down, main.ts). Four of five drop it to Potato, for good on that device too (the same key, `potato`), and a toast says "🥔 Switched to Potato graphics", once. It never switches back up by itself; choosing Auto in the settings starts it on High again. It also drops a step for good each time the browser takes the 3D view away while the game's on screen (a WebGL context loss: a computer short of graphics memory, or its graphics chip restarting): High to Low, which needs about half the memory, and Low to Potato (`lowAfterLoss`, called by render.ts). If the view isn't back within 3 seconds, or the browser won't make one at all, a dialog (`#glLost`, errors.ts) says so and offers a reload.

The choice is kept on the device (`localStorage` key `floe-market-graphics`), never in the save or the cloud.

### The code

| Where | What |
|---|---|
| `src/graphics.ts` | The state: `gfx.quality` (`'potato'`, `'low'` or `'high'`), `gfx.choice`, `gfx.picked`, `gfx.reload`, `highBuilt`, `isHigh()`, `isPotato()`, `onQuality(f)`, `choose(c)`, and Auto's watch, `frameDrawn(sec)`, called by main.ts each frame |
| `index.html` | The ✨ category in the settings' Graphics & sound group: the `#gfxCat` row (its name, the current choice in `#gfxPick` and a chevron) opens `<div id="gfx">` under it, with one `<button data-q="…">` per choice, `#gfxNow` under them ("Auto is on High now", "… Low now" or "… Potato now" while on Auto), and `#gfxReload` ("Reload to apply", shown while `gfx.reload`). Its styles are under `#gfx` in the same file |
| `src/settings.ts` | Wires it: `category` opens and closes the panel with a click, like Sound; each button calls `choose(button.dataset.q)`; and `showGfx` (run on every `onQuality`) presses the right button, fills in `#gfxPick` and `#gfxNow`, shows `#gfxReload`, and toasts when Auto drops to Potato |
| `src/render.ts` | `fitRenderer()`: the shadow map size and softness, the sun's shadow (none on Potato) and the pixel ratio for each setting, run again on every change; and the renderer's `antialias`, off on a Potato load |
| `src/kit.ts` | `letGo(high)`: on a Potato load, a High version's baked meshes give up their shapes, and their shadow's hooks, which would keep them |
| `src/main.ts` | Potato's 30-frames-a-second cap, at the top of `frame` |
| `src/demo.ts` | The demo build's 🛠 panel has its own Potato/Low/High buttons, which call `choose` |

### Reacting to the setting

Anything that looks different on Low and High reads `isHigh()` when it's built and listens with `onQuality(f)` for changes. Most things don't call these directly; they use `detail` (below). Changing the setting never rebuilds anything: both versions are built up front and one of them is hidden. The switch is instant, at the cost of building both. Potato is Low to everything that asks `isHigh()`; only the renderer, the main loop, the cellar's lamps and its shadow sweep ask `isPotato()`. On a Potato load High is still made, so the game's luck and the scenery's dice stay in step, and its shapes are let go at once (the empty shape they're given is made on its first use, on dice of its own, so it takes nothing from the luck either): anything new with a High version goes through `detail` (or a helper that calls it), or calls `letGo` on it, so Potato drops it too.

### Adding a level (say, Medium)

`Quality` has three levels today, Potato, Low and High, but some 40 files ask a yes-or-no question of it (`isHigh()`, `onQuality`, `detail`). Before adding a level:

1. Find every consumer: `grep -rn "isHigh\|onQuality\|detail(" src`. Decide for each what the new level shows. A level in between usually means some things take High's look and others Low's, so a yes/no question won't do for everything. Add a small helper in graphics.ts (for example `atLeast('medium')`) rather than comparing strings all over.
2. Add it to `Quality`, to the line that reads the saved choice, and to `choose`.
3. Add a `<button data-q="medium">` to the row in index.html, between Low and High. settings.ts picks it up without changes, but `showGfx`'s `#gfxPick` and "Auto is on … now" texts need the new name.
4. Decide what Auto does with it. Today it drops from High to Low and from Low to Potato (`drop` in `frameDrawn` and `lowAfterLoss`), each with its own bar (`BAR`).
5. Give it renderer settings in `fitRenderer`.
6. Add it to the demo panel's Graphics row (demo.ts).
7. Test it in `test/graphics.test.ts` (the choice, Auto) and `test/eyecandy.test.ts` (what shows).

### Adding a separate graphics setting (say, an Effects switch)

Copy the Graphics row's pattern rather than folding it into Quality:

- **Its own module** with its state, a `localStorage` key, a getter and an `onX(f)` listener list.
- **A row in index.html**, in the settings' Graphics & sound group: a switch inside the Graphics panel (`#gfx`), or a category of its own (`class="cat"` row and `class="catPanel"` panel, opened by settings.ts's `category`), like Graphics and Sound.
- **The wiring in settings.ts:** a click handler calling your module, and a `show` function that runs on your listener.
- **Device only:** keep it on the device, out of the save (save.ts), like the Graphics choice.
- **A test** for the choice being kept and for what it turns on and off.

## Building something with a High and a Low version

### The rules

1. **Low is the old version, exactly.** Don't change Low's shapes, colours, textures or layout. Small props keep their exact old version on Low. Sky and effects fall back to the old ones on Low, and so does the shape of the water: one still picture, but in High's new colours, with a few brush marks. The ground is the same paint on both, without the sparkle, the footprints and the drifts on Low. Big new buildings keep their new shape on Low minus the extras. New things that never had a Low version get a plain one in Low's style (boxes and cylinders in flat colours).
2. **Keep the layout when adding detail.** High adds detail on top of Low's pattern; it doesn't redesign it. When the deck got real boards, they first went in at random, and that was rejected. What High adds never varies at random where Low has a pattern. The dock's floor itself, which looks the same on every setting, was redesigned on purpose in December 2026: big old boards in crooked rows. They always lie the same way, from a table (`src/dock/boardRows.ts`), never by luck.
3. **Keep what's drawn off the shared luck** (below).
4. **Keep it fast** (below).

### Models made in Blender

The dock and what's on it, the people, the street with her house and the village, the harbour and the casino yacht, the restaurant with its garden, the farm, the beach and the plants on the lawn are models, made in Blender: they look the same on every setting, but for the plainer versions below. Rules 1 and 2 are about what's still drawn in code. More of the game moves over to models area by area, and when a model takes something's place, its shapes drawn in code go, Low's too.

- The files come from the private repo (`npm run art`). `src/models.ts` fetches them all before the game starts (`src/boot.ts`), so the rest of the code can put them down as it builds the world. `src/models/lists/` names them, one list for each folder in `public/models`, with their extra paint jobs and repeating ground pictures. A list names only what the game already uses. To add a model, put its name in its folder's list.
- A file that fails is tried once more. If it fails again, only what it holds is left out, and a real build says "Some things didn't load. Restart to try again." On GitHub, `scripts/art/check.mjs` fails the `build` job when a file in the lists is missing.
- `standing(name, spots)` (`src/models/places.ts`) puts down any number that never move, as one mesh for each material, with their snow apart so it can melt. `still(models)` does the same for models you've changed or placed yourself. `showing(name, screen)` puts the game's live picture on a model's screen. For a part that moves, take it with `pieceOf` or `partOf`.
- `copyIn(name, paint)` is a copy in another paint job. Copies in the same paint share their materials, so `joined` can make them one mesh.
- `plainerOnLow(high, low)` is for a model with a plainer version in it: Low and Potato draw that one, and the shadow comes from it on every setting. `many(name, part, count)` is one instanced mesh, for copies that move or shrink by themselves. It has a material of its own, as anything instanced should.
- `followSeasons(material, name)` (`src/models/paint.ts`) fades a painted model from one season's picture to the next. It changes the material itself, so everything sharing it fades too: clone it first if that's not what you want, and before setting `vertexColors`. `seeThrough(model, fading)` gives a copy see-through materials of its own, for walls and roofs that fade.
- Ground the game lays by itself takes its paint from a model or a picture: `groundPaint(swatch)` (`src/ground/paint.ts`) for snow and grass, laid by where it lies in the world so pieces meet without a step (more under "Snow and grass" below), and `paintOf` and `surface` (`src/ground/roadPieces.ts`) for the road.
- Pines come from `pineAt` (`src/woods/pines.ts`), so they all share one material and turn with the season together. Strings of bulbs come from `bulbsAt` (`src/bulbString.ts`).
- Words are never part of a model. The game writes them on top (`src/dock/signs.ts`, `src/casino/ship.ts`), and `inFrontOf(part, words)` hangs them just in front of a flat part. `written(part, picture, cells)` (`src/models/words.ts`) puts them on the flat part itself, one word or several from the same picture.
- Copies of the code without the models, and all the tests, draw nothing where they'd be. `test/madeUpModels.ts` makes stand-ins for what does need testing.

### Luck

The orders, the fish and the customers have luck of their own (src/simulation.ts), so nothing drawn can change them. Everything that's drawn shares `Math.random`, and three.js gives every object, geometry and material an id drawn with it: creating one extra mesh shifts the looks after it. The tests hold its order the same on every setting. So:

- **Low objects are created in the same order and number as before.** Don't add, remove or reorder anything created outside `quietly`.
- **Everything new is created inside `quietly(() => …)`** (kit.ts), which swaps `Math.random` for the scenery's own dice while it runs. The per-file helpers below do this for you.
- **For random variation, use `jitter(a, b)`**, which draws from the scenery's dice, never `Math.random`.
- **Code creating its own objects outside the scenery's flow** can pass its own dice: `quietly(f, dice(seed))`. That's how sea.ts makes the foam rings' mesh without shifting the scenery.
- **The scenery's dice have to stay in step too.** If you change how many objects are created inside `quietly` (merging two meshes into one, say), everything built after it gets different `jitter` values, and trees, rocks and floes change shape. Either keep the count (sea.ts's `foamRing` and kit.ts's `seasonLayer` burn the four draws their old objects took), or move the new objects to their own dice.

`test/eyecandy.test.ts` checks that the luck comes out the same whichever setting a device starts on. Run it after any change.

### The tools (src/kit.ts)

- **`Build`**: collect shapes with `add({ geo, color, x, y, z, rot, scale })` (the last two can be left out) and `addAll(build, matrix)`, then `mesh({ cast = true, material = painted })` bakes them all into one mesh.
- **`pack(pieces)`**: what `mesh` uses. It merges the pieces into one small geometry: no texture coordinates, and a byte per normal and colour channel (18 bytes a vertex instead of 44). It's drawn with render.ts's `painted` material, which shades each vertex colour exactly like `mat(colour)` would, because colour management is off (render.ts). So any number of colours bake into one mesh and one draw call.
- **Shapes:**
  - `rbox({ width, height, depth, radius })` is a bevelled box, 44 triangles, shared by size.
  - `tube({ top, bottom, height, sides = 8, open })` is a tapering post or log.
  - `K` holds unit shapes to scale: `K.ball` (7×5), `K.dot` (6×4, for small things), `K.dome`, `K.post` and `K.ring`.
  - Reuse these rather than making new geometry each time.
- **Placing:** `at({ x, y, z, ry })` gives a matrix for `addAll`.
- **Colours:** `shade(c, k)` darkens or lightens; `mix(c, to, k)` blends.
- **Low and High:** `detail(low, high)` shows one or the other, now and on every change. Either may be `null`.
- **Seasons:** `seasonLayer(mesh, swatch)` fades a mesh in and out with the seasons. A swatch is `[winter, spring, summer, autumn]`: `[1, 0, 0, 0]` is snow, `[0, 1, 0, 0]` the pines' seeds, `[0, 0, 0, 1]` fallen leaves. Layers with the same material and swatch share one material, so they merge. Snow lying on something goes through `snowLayer(mesh)`, which also keeps it cool in the evening. The layers blend with `CustomBlending`: with the usual blending, three.js compiles a layer as solid while it's all there, and then it goes in one frame instead of fading. The lawn's grass sinks into the snow, so only its tips show (`src/wild.ts`), and the dwarf bamboo's winter picture carries snow along its leaves. The plants stand in other places in stage 1 (`src/wild/marketSpots.json`) than in stage 2 (`src/wild/spots.json`), and `plantLawn` moves them at the stage change.
- **Colour names:** `src/palette.ts` (`C`) names the colours that recur.

High props drawn in code live in `src/props*.ts`, one file per area: `propsWorld.ts` (the tutorial's arrow and ring), `propsSpring.ts` (the hot spring's water, and how high its hill is) and `propsAds.ts` (the restaurant's campaigns). The rest of stages 1 and 2 are models. Each function returns a `Build`, built about its own origin; the scene file places it.

### Wiring the two versions into a scene

Each scene file has a small helper that builds High off the game's luck and calls `detail`. Use the one in the file you're in:

| File | Helper | Use |
|---|---|---|
| kit.ts | `high(to, build, low?)` | Adds `build()`'s High version to `to`, with `low` shown on Low |
| marketAds.ts | `highIn(to, low, build)`, `lowIn(to)` | The same, for campaigns |
| items.ts | `looks(mesh, low, high)` | For items that come and go by the hundred: one mesh that swaps its geometry and material when drawn, rather than two meshes each (and drawn pooled, pooled.ts, which does that swap as it fills its pools) |

Wrap the High and Low versions in groups under the thing's own group, so pop-ins and scaling still happen about the same centre.

A typical High prop:

```ts
// in a props file
export function crate(width: number)
{
    const build = new Build();
    build.add({ geo: rbox({ width, height: 0.4, depth: 0.5, radius: 0.03 }), color: C.plank, x: 0, y: 0.2, z: 0 });

    for (const side of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.04, height: 0.42, depth: 0.52, radius: 0.01 }), color: shade(C.plank, 0.8), x: side * (width / 2 - 0.1), y: 0.2, z: 0 });
    }

    return build;
}

// in the scene file, next to the Low version that was already there
const low = mesh({ geo: new BoxGeometry(width, 0.4, 0.5), material: 0x9C6644, x, y: FY + 0.2, z, cast: true });
scene.add(low);
high(scene, () =>
{
    const fine = crate(width).mesh();
    fine.position.set(x, FY, z);

    return fine;
}, low);
```

### Effects

The effects (src/fx.ts) show on High only and are visual only: they never change the game. Each kind is one `InstancedMesh` pool, named `'fx'`, made up front. Nothing is created while playing, and an empty pool isn't drawn. To add a kind, add a pool to `P` with a gravity, drag and `sizeAt(k)` curve, and a function that `emit`s into it. Check `on()` (High) before emitting. Each new effect is shown to the owner for review (a clip they can watch on their phone), and kept, changed or dropped on their word.

### The dock's boards

The dock, the pier and the quay behind its kerb have one floor, laid by `floorOf` (`src/dock/boards.ts`) from one model, `deckPlanks`: sixteen boards (`board0` to `board15`) of three widths, and `under`, the dark bed. `src/dock/boardRows.ts` lists the rows: where the first joint falls, how wide, how long the boards are. The last 0.3 m of a board and 0.13 m along its sides keep their shape, and the middle stretches to any length. The lines between rows lean by up to 4.5 cm, but never at the floor's own edges. In the evening `lightenBoards` makes the wood a fifth lighter, because the low sun leaves it too dark.

### The sea

- `src/sea.ts` puts the shader together. `src/sea/look.ts` has the paint: turquoise in the shallows, deeper from the shore out, long soft swells and rounded glints. `src/sea/tile.ts` draws the one small picture of noise that all of it is made of. The open sea past the bay (`src/horizon.ts`) takes its deep colour.
- `src/sea/shores.ts` works out for each point how far it is from the land, the dock, the quay and the yacht. The foam breathes along those edges, so no strips of foam are laid. The yacht tells it where she is (`yachtAfloat`), and her wake and the wave at her bow follow her until she's at the quay.
- At a bank of grass or sand, `washStrip` runs a thin wash up and back over the edge.
- All of it is lit like the ground, so it goes dark with the evening, the rain and the night. In a winter evening the foam is as cool as the snow.
- Fish get lost on dark water, so each near the surface has a pale patch, a ripple and a soft shadow (`src/sea/fishMarks.ts`, High only). At night the patch glimmers.
- Low draws one still picture (`src/sea/low.ts`) in the same colours.
- The farm's waters (fields, ditch, hot spring) share one painter, `src/farm/waterPaint.ts`, made from the sea's noise, light and foam. It stands still on Low, and in winter ice grows in from the banks far from where the spring's warm water comes in. Where that warmth keeps the snow away is in `src/ground/warmPlaces.ts`, for the ground and the footprints alike. Behind the spring the land runs out into the sea as a small cape with rocks (`src/farm/shore.ts`), well clear of the yacht's way in.

### Snow and grass

- **The relief** is a picture of which way the snow leans, `snowRidge.jpg`, laid twice at different sizes, with `snowGrain.jpg` for the lumps. The shader in `src/ground/paint.ts` lights it from where the sun stands, so flat ground looks like wind-blown ridges for no triangles. It flattens out before the hills. Grass uses the broad one only. If the ridges are too busy, lower `small * 0.80` there.
- **Drifts** are real shapes: against the fence, along the road, round her yard and in the fields (`src/ground/drifts.ts`, shapes in `src/ground/driftShapes.ts`, places in `src/ground/snowPlaces.ts`), and a low ring round each tree. They wear the ground's own paint, so nothing shows where they end, and they sink as the snow melts. High only.
- **Footprints:** `animPerson` calls `leaveSteps` (`src/ground/footprints.ts`) for anyone walking. All prints are one instanced mesh of up to 900 (`src/ground/treads.ts`). They fade within two and a half minutes, and a step into an old print only freshens it. Three old tracks across the fields stay. Drawn on High only.
- **Cool snow in warm light:** `src/season.ts` works out each frame what falls on the ground and undoes its colour: `winterLight` for ground painted as it should look, `capLight` for snow lying on things (`snowLayer` uses it), `snowHue` for things with snow painted on them (pines, bushes, ice floes), and `seasonalSnow` for a plain colour that is snow in winter. Anything new with snow on it takes one of these, or it turns cream in the evening. Moonlight is left as blue as it is.

### Lamplight

The lamps outside are painted light, never real lamps: soft gold laid over what they'd light (`src/shine.ts`). `lightOn` draws the shapes near a lamp once more in gold, so its light follows the boards, the kerb and the snow. `lightBehind` does it for glass, `halo` is a soft ball round a lamp, and `card` a flat oval. All of one place's light is one mesh with one shared material. `setMood` (`src/stage.ts`) sets how strong it is, and by day none of it is drawn. The quay's is in `src/shine/quay.ts`, the yacht's in `src/shine/casino.ts`, her streaks on the water in `src/shine/streaks.ts`, and the yard's in `src/herYard.ts`. The yacht's windows are found by their finish: `Gloss` in `body` and `roof`, `Glass` in `wallQuay`.

The front stall's two lanterns shine by day too, small then and wide in the evening. `src/shine/stall.ts` lights the lanterns, the posts and the counter. What falls on the ground is part of the ground's own paint (`src/shine/stallLight.ts`, used by `src/ground/paint.ts`), so it lies on the drifts, under the footprints and in the shadows without an edge. It goes out when Floe Sushi opens.

### The backdrop: past the playable area

For wide shots (the store's screenshots and trailer, the stage-up's overview) the world carries on past where anyone walks. It's the same on Low and High, built once, at fixed places, on dice of its own (`apart`), with no shadows:

| Where | What |
|---|---|
| `src/backdrop.ts` | All of it in order, each part from a file of its own (`backdrop/land.ts`, `backdrop/woods.ts`, `backdrop/sea.ts`, `backdrop/sky.ts`): a sky that deepens overhead (a dome round the camera, in the game's own sky colour), rolling hills round the land side with pines in groves, two rows of far mountains, icebergs (they melt with the floes), sailboats (summer only), clouds (round the camera, gone at night), four gulls over the bay, and the roads carried on: each bends east past its end and joins one road behind the hills |
| `src/village.ts` | The village east past her house: houses along a lane, and a chapel |
| `src/beachEdge.ts` | The beach's edges: its sand cut to a wandering line (an `alphaMap`), soft sand and lapping wet sand over that, sand on up the coast, beach grass |
| `src/horizon.ts` | The open sea (with ripples), the islands, the lighthouse on the biggest, the moon and stars |
| `src/ground.ts` | The ground, painted by `src/ground/paint.ts`: snow in winter and grass the rest of the year, both with a relief that the shader lights |

Rules for adding to it:

- **Keep it cheap.** All of it takes a few dozen draw calls. Each part is merged into one mesh for each material (the gulls and icebergs, which move or melt by themselves, are instanced); give a new far thing a paint that's already there if it never needs hiding on its own.
- **Keep it out of the way.** Nothing over the dock, the restaurant's plot, the terraces, the beach or the quay (test/backdrop.test.ts walks every corner), and clear of the casino yacht's way in. Every mesh's `raycast` is switched off.
- **The cellar.** Down there the world above is hidden by its bounds (levelCull.ts). The sky and the clouds are drawn round the camera (`onBeforeRender`), so where they're kept is 400 m up: anything else that follows the camera must be parked the same way, or the whole backdrop is drawn in the cellar. The game doesn't call `updHorizon` down there either.
- **The seasons.** Things take the ground's or the trees' seasonal colours (`seasonal`), and what belongs to one season shows in it only (`seasonLayer`): sailboats in summer, snow on the village's roofs in winter.
- **Potato** leaves out the far pines, the clouds and the beach's grass, most of the backdrop's triangles: never built on a load that starts there (`highBuilt`), hidden on one that goes there. test/eyecandy.test.ts names them as the one exception to "Potato draws what Low draws".
- **The game's own fog** (34 to 70 m, 41 to 84 m in stage 2) hides most of it in normal play. A wide shot pushes the fog out (the stage-teaser kit's `fogNear` and `fogFar`).

### Not in scope of the rework

The DOM interface (the HUD, menus, toasts) isn't drawn in three.js and isn't part of High or Low. Emoji drawn into the 3D world are vector icons (src/icons.ts, `drawIcon`), on both settings, so they look the same on every phone.

## Stage 3 (the cellar)

Stage 3 was built after the rework, at High's detail, so there **High is the cellar as it was drawn** and Low is a cut-down copy of it for weaker computers: the same place, the same layout, for less. (The rule above, "Low is the old version", doesn't apply down there; the owner decided this on 2026-10-19.) The one exception is the Undertow's figures (family.ts's `Hood`): their old look is Low's, and High is finer. The wrestlers, the bosses and the referee are Blender models, the same on every setting: each is one mesh for each material, moved by the bones the poses turn (`src/models/jointed.ts`).

What Low leaves out down there:

- **Lamps:** four stand-in lamps (two on Potato; cellar.ts `standIns`) take the colour, strength, reach and place of the four that light where the camera looks most, fading as they swap; High has all fourteen (`lights`). Every light is worked out for every pixel of everything drawn, so this is most of Low's saving on the graphics chip.
- **Small shadows:** anything under half a metre, or rod-thin, casts none (cellar.ts `sweepShadows`); the fans cast none (swarm.ts); the figures cast only their bigger pieces (family.ts `castAs`); people drawn as one cast from their body's pieces only, not their arms' and legs' (`limbShadows`, set by the same sweep).
- **The figures** are a notch plainer: their balls have fewer sides (family.ts `shapeFor`), and High's finer pieces (`fine`, `finePiece`) aren't drawn.

On every setting, the figures' merged meshes (family.ts `flatten`, used for the Undertow, the casino's tables and band) keep each corner once, by index, with their normals and colours in a byte a channel (kit.ts `compact`), as the kit's baked meshes do. Merged as plain floats with every corner of every triangle, the cellar's figures took 54 MB while hidden upstairs; now 12 MB. `flatten` copies each shape with `new BufferGeometry().copy(geo)`, one new geometry as `toNonIndexed` made, so the luck is what it was. On Potato, the figures' High copies give up their shapes too.
- **The hatch's smoke:** half the puffs (hatchFx.ts).

On both settings, while the player's down there (levelCull.ts):

- **The sun's shadow box is fitted to the floor on screen,** turned square to the screen. Up top it's a fixed square, stretched to take in the whole yacht while that's on screen (`src/yachtShade.ts`), and down here that square took in rooms off screen and drew them all again for their shadows.
- **The Undertow's figures cast their shadows only while they, or their shadow, could be on screen** (`castsWhenSeen`).
- **`eachDrawing(f)`** runs `f` each time the cellar's drawn, whatever the game's doing (a scene, a menu): Low's lamps are set there.

The crowds down there are each a handful of drawings. What isn't merged is looked at one frame in eight (batch.ts `TURNS`).

- **The fans** (src/swarm/) are twelve kinds (`kinds.ts`), half people and half sea creatures, each one instanced mesh with everything that kind wears. A corner's `hinge` says which arm or leg it's on, a fan's `limbs` how far each of the four is swung, and the graphics chip turns them, in the shadow's material as well (`paint.ts`). A corner's alpha says whether it's in the fan's own colour. Set `pose` and call `drawFan`: what hasn't changed isn't sent.
- **The club's guests** (src/crowd/) are pieces of models hung on the bones of a `Hood` each, all of them in one `SkinnedMesh` for each material (`together.ts`). Not a `BatchedMesh`: that looks like one drawing, but the graphics chip still gets one for every piece.
- **A copy in its own colour glows in that colour** with `tintGlow` (src/models/glow.ts). Otherwise a finish's own glow makes it pale.
- **Give anything instanced a material of its own:** three.js keys a material's shader on whether what it draws is instanced or coloured each, so one shared with plain meshes has the shader looked up again at every switch.

### One level at a time

In stage 3 only the level the player's on is drawn and runs; the other holds still, as it was left, and pays by a formula instead:

- **Up top** (the dock, the restaurant, the casino boat), the cellar isn't drawn: levelCull.ts hides what's marked `userData.below` (the cellar's group, the fans' meshes, which are never frustum culled) and whatever's wholly below `CELLAR_Y + 15`, for each frame's render. Each thing's bounds are taken as three.js' `Box3.setFromObject` takes them, a few dozen things a frame, but given up at the first piece that settles it (`bounds`): the cellar's group is thousands of pieces, and its first one down on the floor says it isn't wholly up top. What's marked `below` and the instanced meshes aren't measured at all. With no boss in or called, it doesn't run either (src/ecs/cellarTurn.ts `isResting`). What it makes on its own comes in at a steady rate instead: src/ecs/forecast.ts `usualIncome()` runs a copy of the cellar 5 minutes ahead with nobody in it, as the gong's forecast runs a rush, and counts what its bowls and Mama Moray's take. It's worked out as the player climbs up (about 11 ms), and paid a chip at a time, Harry taking his share; near the hatch a "+🐡" pops over it every 3 s. With a boss in or called, the cellar runs as it is, undrawn.
- **Down in the cellar**, the world up top isn't drawn (`hideAbove`), and its fishing, boats, customers, crew, counters, farm, sea and roof don't run (game.ts `away`). Its tills pay the player's share (`tillShare`) of what its customers were paying a second over the last 3 minutes it ran (src/ecs/takings.ts `takingsRate`, `updTakings`): none while it's Mr. Fugu's rent, all of it once he's bought out. Not kept in the save.

Anything new on one level that has to go on while the player's on the other (a timer, a sound) goes outside those updates. Tests: `test/stage3Away.test.ts`.

Measure stage 3 in Fukure's rush with the biggest crowd and in the Undertow's club: the demo build's `?stage3=on&cellar&beaten=4&chips=50000&full` (everything bought) and ring the gong. Tests: `test/stage3Graphics.test.ts`.

## Keeping it fast

The bar: on a CPU slowed 4× (a weak laptop), both settings hold 60 fps in the busiest scene (inside the stage 2 hall), and Auto never drops to Low there. Phones aren't supported ([AGENTS.md](../AGENTS.md)), so there's nothing to measure on one. Don't let a change undo that.

### What costs what

- **Objects, more than triangles.** Every frame, three.js walks every visible object, tests it against the view and sets up its state, twice if it casts a shadow. So 500 small meshes cost far more CPU than one mesh with the same triangles. Bake with `Build`. Never add a separate mesh per board, tile or post.
- **Triangles** cost the graphics chip. The hall on High is about 575k triangles a frame, the shadow pass included. Use the kit's shapes at their sizes. Don't raise segment counts: a ball is 7×5 and a small one is `K.dot`. Leave out detail that's smaller than a few centimetres.
- **Shadows** draw a second time everything that casts. `mesh({ cast: false })` for flat or thin things (boards, snow layers, decals, foam). A mesh baked with `cast` carries a plainer copy of itself that only the shadow pass draws: boxes without bevels, round things with fewer sides, anything under 7 cm left out. You get this for free from `Build.mesh()` and `baked()`. Don't set `castShadow` on a baked mesh by hand.

### Don't make the page lay itself out mid-frame

The HUD, the strip, the bubbles and the panels are the page's own elements, and the game changes them every frame. Asked for a size after that (`window.innerWidth` or `innerHeight`, an element's `clientWidth`, `scrollWidth`, `offsetWidth` or `getBoundingClientRect()`, `getComputedStyle`), the browser lays the whole page out again there and then to answer; asked again after another change, again. In the cellar's rush that was several layouts a frame, billed to the code that asked: the HUD's `keepInSight`, the fans' bubbles and the strip's `fit` came to about 5% of the CPU in the profile of 2026-10-28.

- **The window's size:** read `viewSize` (src/viewSize.ts), kept from the window's `resize` (and the visual viewport's), never the window itself. (A test that sets the window's size calls `resizeTo(w, h)` in test/helpers.ts, so the game sees it.)
- **An element's size:** in new code, measure it only when what's in it has changed, not every frame: as gong.ts' strip fits its names only when they or the words between them change (and again on a resize, or a font coming in). Some older code still measures every frame (speech.ts' `room`, the bubbles' `offsetWidth` in meet.ts, offer.ts, southDoor.ts and the rest, an open panel's rect in `keepInSight`), so a layout a frame is still forced when they run.

`test/cellarFrame.test.ts` checks that a frame in the rush never reads the window's size, and that the strip measures its names only when they change.

### Merging what stands still (src/batch.ts)

Whatever has stood still for a second is drawn merged with its neighbours: one mesh per material in each 12 m patch of the map, with all the plain colours (`mat(c)`) as one, painted on. Anything that moves, hides, changes material or is taken away drops out at once and is drawn by itself again. Something seen to move waits 20 s before it's merged again, and something that keeps moving is left out. This works on both settings without anything to call. To get the most from it:

- **Static things should stay still:** don't set their position, rotation or scale each frame, or touch their geometry. Animate only what moves.
- **Share materials:** use `mat(colour)` (cached by colour) or a shared constant, not a `new MeshLambertMaterial` per mesh, so things can merge.
- **Things the merging leaves alone:**
  - transparent materials;
  - `ShaderMaterial` and any material with `onBeforeCompile` (its shader may use the mesh's own coordinates, like the sea);
  - meshes with an `onBeforeRender`, a `renderOrder`, `frustumCulled = false`, several materials, morph targets or a draw range;
  - instanced and skinned meshes;
  - anything under an object with `userData.noBatch = true`, as people have, and what's drawn pooled (below).

  Use `noBatch` for anything that moves all the time. People who stay put for good (the casino yacht's staff and
  guests) call `standStill()` (characters.ts): no `noBatch` and no breathing, so they're merged while they hold still,
  and an arm that moves drops out of the merge while it does. On the yacht that took about 85 draw calls off the frame
  at the quay.
- **Lots of moving copies:** use one `InstancedMesh` instead, as the effects and the foam rings (sea.ts) do, or draw them pooled (below).

What's merged is looked at every frame, so it drops out the moment it moves or hides, and that look is cheap. It reads `place`'s marks (below). Walked this pass (`placed.walkedAt`), it's showing. It can only have moved if its world matrix was worked out since it was last looked at (`placed.movedAt`). Only then are its 16 numbers compared with where it was merged, so a false alarm (a matrix built again where it stands) costs a compare, never a merge. What `place` didn't walk is hidden, taken away, in something that places itself its own way, or under `matrixWorldAutoUpdate = false`, and is looked at the long way: up through its parents, and its numbers compared. Its shape, material and colour are checked every frame too: each geometry's version once a frame however many things share it, the colour as its three numbers (and as a hex only when they've changed, so a change too small to show isn't one). What isn't merged is looked at in turns, one frame in eight (`TURNS`). Tests: `test/batch.test.ts`.

### Things made by the hundred (src/pooled.ts)

What's carried and stacked (every item made in items.ts: plates and their nigiri, takeout boxes, fillets, rice bags, bills, the cellar's bowls and ingredients, Fugu Chips) come and go by the hundred and keep moving, so the merging can't take them; drawn one by one, they were about 180 calls of Floe Sushi's 1,200. So they're drawn **pooled**: a call for each kind of piece, however many there are.

- **`pooled(o)`** marks something (and every mesh in it) as drawn pooled, and leaves it out of the merging (`noBatch`). Call it as the thing's made; nothing else changes for the game. Holders, flights, counters and the save move it, hide it, scale it and take it away as before.
- **Take things out of it, and put new things in.** It hears it (`childadded`, `childremoved`, on everything in it) and looks again before the next frame. A mesh taken out (a plate's nigiri, eaten: restaurant.ts `finishPlate` clears it) is let go of: it draws itself again wherever it's put, or is pooled with what it's put in if that's pooled. A mesh put in is pooled with it. Something pooled itself that's put in draws its own pieces, so they're never drawn twice. Don't put in a mesh that's stood in the world by itself: the merging may have it (batch.ts looks at whether something's pooled only when it first finds it), and it'd be drawn twice.
- **Never set a pooled piece's world matrix by hand** (`matrixWorld.copy`): its pool sends it up only when `place` has worked it out afresh (`placed.movedAt`). Move it with its position, rotation and scale.
- **Hide it, or take it out, before the frame's drawn,** not as it is (in `scene.onBeforeRender` or a piece's `onBeforeRender`): what's showing is read from `place`'s marks, so it'd be drawn that frame where it was.
- **`drawPooled(scene)`** (main.ts, after `batchStill`) runs just before each frame's drawn, once the world's matrices are worked out: every piece that's showing, of everything pooled that's in the scene, is copied, where it is, into an `InstancedMesh` for its shape, its material and its shadows. Whether it's showing is read from `place`'s marks, as the merging does (below): walked this pass (`placed.walkedAt`), it is. What `place` didn't walk is looked at the long way, up through its parents. Its own mesh is left out of the drawing (`layers.mask = 0`, as batch.ts does). Whatever it does as it's drawn (`onBeforeRender`: its look for the graphics, items.ts `looks`, and the cellar ledge's darker copies, ringKitchen.ts) is done as it's copied.
- **The pools** draw copies of the pieces' materials (three.js keys a shader on whether it's instanced), are never culled (they're drawn wherever their instances are; so off-screen items are drawn too, at a few triangles each), have no bounds (so levelCull.ts never hides them, three.js never works them out over every instance, and rays pass through them), send up only the places whose piece changed or moved since it was put there (each pool keeps which piece it drew in each place, and the `placePass` it was put there in, against `place`'s `placed.movedAt`; a piece `place` didn't walk, in something that places itself its own way, is sent every frame). So a stack that stands still costs nothing to send, while nothing before it in the pool comes or goes (one hidden or taken away moves those after it up a place, sent once). They're `DynamicDrawUsage`, and are made as they're first needed, on dice of their own, in one group (`pooled`) put in the scene at the start. A pool doubles when it fills.
- **Each piece keeps the pool it's drawn in,** and what it was worked out from (its shape, material, shadows, draw order, the material's see-through, showing and cutting planes, its own shadow, the shape's draw range). It's looked up again only when one of those changes, and whether it's turned inside out only when it's moved. A shape's morphs, and a material's being a shader or changing its own (`onBeforeCompile`), are looked at only then too: set them as it's made.
- **A piece that draws its own way draws itself** while it does, and goes back into its pool after: one cut with a clipping plane, see-through, with a draw order, several materials, a shadow of its own (`onBeforeShadow`, a baked shadow copy), a draw range or morphs, or turned inside out.
- **Something in a group that's taken out of the scene** (its own `removed` never fires) is let go of after 600 frames out, and draws itself if that group's ever put back.
- **Share shapes between pooled things:** a pool is kept for every shape it's drawn, so a shape made afresh for each one is a pool each, kept for good (`src/items/food.ts` makes each once).
- **Recolour a pooled thing by giving it another material,** as ringKitchen.ts does its ledge's things. Changing the colour of a material it shares in place doesn't reach its pool's copy.

Tests: `test/pooled.test.ts`.

### People and sleds (src/characters.ts)

Someone who moves is drawn as **one mesh** (`Jointed`, a three.js `SkinnedMesh`): everything they wear, baked as the
rest of the people are, each corner marked with what it hangs from (`Piece.bone`: the body, an arm, a leg, the toque's
band or puff, the headband). Their `arms`, `legs`, the toque's and the headband's groups are still where they always
were, and animate as before (`animPerson`, an arm set on its own, a headband popping in); the graphics chip moves each
corner by its bone's matrix, read in the body's own space (`Joints`), and sent up only on a frame one of them moved.
That's one draw call and one for the shadow, where a person in pieces took six and five. Its shadow is the same mesh:
the pieces that cast none come first, then the arms', legs' and toque band's (all of an arm's or leg's cast, as each
did as a mesh of its own), then the body's, and the shadow pass draws from the first that casts (from the body's, on
Low in the cellar, where those were too slight to cast: `limbShadows`). It's drawn there with a depth material of its
own: three.js keys a material's shader on whether it draws a skinned mesh, and the shadow pass draws in no order. So:

- **Anything worn goes in as a piece,** never as a mesh added to the body: `put(part, colour, seasons)` when
  dressing (characterClothes.ts, characterFeatures.ts), `sew(part, colour)` from outside (the cellar hires' patches,
  cellarLooks.ts). What someone holds goes in `grips[0]` or `grips[1]`, which sit where the hands are.
- **The parts are models** (`people.glb`, and `people-light.glb` with fewer corners for Low and the crowd), fetched by
  models/people.ts. A part's name is all the code knows of it. Arms and legs are modelled for one side and mirrored.
- **Everyone shares one material and one picture** (`peoplePaint`), which holds only light and shade. A part's colour is
  in its corners. Nearly black colours are lifted a little (`lifted`), or the folds in them wouldn't show.
- **Without the models** each part is a shape too small to see, so the game and the tests still know what's worn.
  Tests that need shapes ask for boxes (`withPeople`, test/peopleShapes.ts).
- **A bone only moves and turns what hangs from it, or sizes it evenly** (the headband popping in): the graphics
  chip turns its corners' normals by the bone's matrix as it is, so a squashed ball's would lean. Squash the piece,
  or stretch only what has straight sides along it (the toque's band, growing taller).
- **Hiding a group doesn't hide what hangs from it.** Take the pieces off and wear again (a disguise puts the
  singer's on instead: characterClothes.ts).
- **Its box is worked out where it stands** (each bone's pieces' box, moved by that bone), so `Box3.setFromObject` and
  the spotlight frame them as before; its sphere for culling is a fixed one round all they can reach.
- **The graphics chip's copy of where their bones are** is let go by the same sweep as the clothes nobody wears
  (`updBakes`), and sent again if they come back.

Someone who stands still for good (`standStill`) is drawn in six meshes as before (the body's two and one for each arm
and leg), so the batcher merges them with the scenery round them; it can't merge a skinned mesh.

A **sled** is a model (`sledOf`, dock/pieces.ts) with a driver in it. Its skis and its wheels each know their seasons, and
show only in those. Cars of one colour share their shapes and paint.

### Hidden things aren't placed, nor still ones

Each frame, the scene only works out world positions for what's showing (render.ts `place`), not for the hidden copies of the other setting. A hidden object's `matrixWorld` can be out of date. If you need where something hidden is, call `o.updateWorldMatrix(true, false)` first, or use `getWorldPosition`, which does that itself.

Nor does it work them out again for what stands still. Each object keeps a record (`o.placed`, a `Placed`) of the position, rotation and scale its matrix was last built from and of the parent it was placed in. Its matrix is built again only when they've changed, and its world matrix only then, when its parent's has changed since, or when it's marked to be (`matrixWorldNeedsUpdate`). So:

- **Move things with `position`, `rotation`/`quaternion` and `scale`,** as ever. Don't write `o.matrix` by hand on something that builds its own (`matrixAutoUpdate`): it used to be overwritten each frame, and now it's kept. With `matrixAutoUpdate = false`, the matrix you set is placed whenever it changes, marked or not (the record's `held` keeps a copy).
- **Placing something yourself is fine** (`getWorldPosition`, `updateMatrixWorld(true)`, `localToWorld`, `Box3.setFromObject`). If three.js builds a matrix from another pose or in another parent than `place` last did (posed for a measure and put back, or measured while taken out of its group), `place` builds it again on its next pass (render.ts wraps `Object3D.updateMatrix` for that). On something still it costs nothing more.
- **three.js's `pivot`:** something with one is built again every pass.
- **The marks it leaves** (for batch.ts and pooled.ts): `placePass` counts each placing of the scene, `o.placed.walkedAt` is the pass that last walked an object, and `o.placed.movedAt` the pass its world matrix was last worked out (it moved, or something it's in did). What's hidden, and what places itself its own way (cameras, three.js's own skinned meshes, and what's in them), isn't walked and isn't marked (`o.placed` stays as it was, or isn't there). Everything `place` keeps is in that one record, made the first time it walks an object, because the objects are of many kinds and laid out differently: writing a property onto each of them is slow, while the records are all alike. So `place` writes nothing else on what stands still (it reads `matrixWorldNeedsUpdate` first, and writes it only to change it), and anything new it needs to keep goes in `Placed`. A moving person (`Jointed`, characters.ts) is a skinned mesh too, but `place` walks and marks it like anything else: its `updateMatrixWorld` is the plain `Object3D` one, as its bind matrix never changes and there's nothing to invert.

Tests: `test/place.test.ts`.

## Checking your work

- **Tests:** `npm test`. Graphics tests are in `test/eyecandy.test.ts` and `test/graphics.test.ts`, and the models' in `test/models.test.ts` and `test/modelPaint.test.ts`. They cover:
  - Low drawing nothing new;
  - the luck staying the same;
  - the sea, the renderer and the effect pools;
  - the kit;
  - the merging.

  Add to them for anything new. Tests load the game with a stub renderer, so they check structure, not pixels. Loading builds both settings, so the timeout is 15 s (vite.config.ts).
- **Look at it on both settings, in winter and summer.** Force a setting with `localStorage.setItem('floe-market-graphics', 'high')` before the game loads; otherwise Auto may drop to Low in a slow headless browser. Make sure Low looks exactly as it did on main.
- **The demo build:** `npx vite build --mode demo` adds a 🛠 panel with:
  - the frame rate, draw calls and triangles;
  - Low/High buttons;
  - jumps into a ready stage 1, 2 or 3 game, and for stage 3 how many bosses are beaten and whether the cellar is as won or all bought (the playtest build, `VITE_FUGU_DEMO=1`, only);
  - money to add (chips down in the cellar).

  The panel is loaded only in that mode (main.ts), never in the game itself.
- **Measure the cost.** Measure in the stage 2 hall at 1920×1080, on both settings, after 20 s of customers:
  - draw calls and triangles from `renderer.info`, which count both the main and the shadow pass;
  - frame-time percentiles (p90, p95, p99) at full speed and with the CPU slowed 4× (Chrome DevTools' CPU throttling).

  Measure with the machine otherwise idle. Load on the machine distorts slowed-CPU numbers badly.
- **Show the owner:** before and after pictures of each place, Low and High, winter and summer, on a page, and clips of anything that moves.
