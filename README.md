# game-ngine

A small engine for swipe-controlled, top-down story games lit by a moving lantern, and the game it
ships with: **The Dark Ward**, a noir mystery in a rainy medieval city.

- **Rendering:** [three-flatland](https://github.com/thejustinwalsh/three-flatland) (WebGL 2; add `?webgpu` to the address to try WebGPU, which stays black on some iPhones) with normal-mapped floors and real shadows
- **Maps:** [Tiled](https://www.mapeditor.org/) JSON
- **Story:** [Ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md). Dialogue, events, characters and inventory are all scripts

```sh
npm install
npm run dev      # play at the address shown; edits to content/ reload the page
npm test         # plays the whole story, every ending, without a browser
npm run build    # static site in dist/
```

**Controls.** Flick to run, hold and drag to steer, tap a place to walk there, tap a person or thing
to use it. On a keyboard: arrows or WASD, Space to use. Volumes and walking speed are under the cog.

**Publishing.** Every push to `main` runs the tests, builds, and publishes to GitHub Pages
(`.github/workflows/pages.yml`). Set Settings > Pages > Source to "GitHub Actions" once.

## Where things are

```
content/                    the game: no code
  game.json                 title, first scene, player, interface text
  story/*.ink               shared variables and helper functions
  maps/<scene>/             scene.json, map.tmj, tiles.tsj, tiles.png, tiles.normal.png
  entities/<folder>/        one folder per person, prop, item or trigger
    entity.json             looks, collision, light, states
    logic.ink               what happens, and when
    dialog.ink              what is said
    sprite.png              + sprite.normal.png
    <name>.wav              sounds only this entity makes
  sounds/                   sounds anything may use
src/engine/                 the engine: knows no names, items or lines
tools/                      content checker, art generator, first-draft map
```

The two never mix. The engine reports events to scripts; scripts answer with commands.

## Adding an entity

1. Make `content/entities/cat/entity.json`:
   ```json
   { "name": "Cat", "sprite": { "frame": [32, 48], "walks": true }, "solid": true, "castsShadow": true, "near": 2 }
   ```
2. Add `sprite.png` and `sprite.normal.png`. With `walks`, the sheet has four columns of steps and
   rows facing down, left, right, up. Normal maps use red for right, green for up, blue for elevation.
3. Add `logic.ink`. The knot has the folder's name and each stitch is an event:
   ```ink
   === cat ===
   = on_near
   ~ bark(self, "Mrrp.")
   -> DONE

   = on_interact
   { has(Bread): -> cat_says.interested }
   Cat: ...
   -> DONE
   ```
4. In Tiled, put a rectangle on the `entities` layer with class `cat`. Give it a name if there is more
   than one; scripts see that name as `self`.

The checker stops the build, and says where, on Ink errors, unknown events, missing sprites,
misspelt ids and undeclared items.

### Events

| Stitch | When |
|---|---|
| `on_start` | a new game begins |
| `on_interact` | tapped, bumped into, or used |
| `on_near` | the player comes within `near` tiles |
| `on_enter`, `on_leave` | the player steps onto or off its rectangle |
| `on_use` | an item is chosen in the satchel |

### Commands

Declared in `content/story/lib.ink`: `toast`, `bark`, `set_state`, `show`, `hide`, `play`, `face`, `walk_to`,
`wait`, `finish`, and the questions `state` and `count_state`. `walk_to` goes to a named `marker`
object in the map.

A line starting `Name: ` is speech, and shows that entity's portrait. Any other line is narration.

### Sound

Drop a `.wav`, `.mp3`, `.m4a` or `.ogg` into the entity's folder and play it from a script:

```ink
~ play(self, "purr")
```

It is heard from where the entity stands: quieter with distance, and to the left or right. A name that is
not in the folder is looked up in `content/sounds/`. The rest is data:

- **Loops:** `"sound": { "file": "cat/purr", "radius": 5, "volume": 0.5 }` in `entity.json`, also per state.
- **Footsteps:** `"steps": "player/step"` on anyone who walks. A tile with a `step` property in Tiled, such as
  `wood`, plays `step_wood` instead. New ground needs only the property and the file.
- **Music, rain and items:** `sounds` in `game.json`.

Players set three volumes under Settings: *Music*, *Ambient* (rain and every looping `sound`) and *Effects*
(footsteps, items and everything a script plays).

Settings > *Picture* lays a look over the game: CRT, old film or handheld, and plain unless chosen. They are in
`src/engine/effects.ts`. A chosen look costs a second drawing pass; plain does not.

### Items

An item is an entity whose folder declares it and whose `entity.json` names it:

```ink
LIST bread_item = Bread
```
```json
{ "name": "Loaf of bread", "item": "Bread", "description": "Still warm." }
```

Scripts use `take(Bread)`, `drop(Bread)` and `has(Bread)`. Put `take` or `drop` straight before a line and that line's box
shows the item; with no line to go with, the item gets a box of its own. The satchel simply shows the Ink variable
`inventory`; the line at the top of the screen shows `objective`.

### entity.json

| Field | Meaning |
|---|---|
| `sprite` | `frame` size in pixels; `walks` for four-direction sheets |
| `solid`, `castsShadow`, `flat`, `hidden` | blocks the way; blocks light; lies on the ground; starts out of sight |
| `light` | `color`, `radius` in tiles, `intensity`, `flicker` from 0 to 1, `offset`, `shadows` |
| `states`, `state` | named overrides of `frames`, `solid`, `castsShadow`, `light`; and the first one |
| `sound`, `steps` | looping sound; footsteps |
| `near`, `fps` | reach of `on_near`; animation speed, except for walking |

Whoever carries a light should not cast shadows, or they stand in their own dark.

## Scenes

Each folder in `content/maps` is a scene. Its `scene.json` sets the light, weather and sound:

- `ambient`: light everywhere. `sun` adds daylight with `color`, `intensity` and `from`, and long shadows.
- `ground`: what each kind of ground fades into, as `"cobble": { "color": "#2b2a33", "amount": 0.7 }`. Add
  `"overgrown": "grass"` to let grass grow over its edge, between the stones first, where they meet on the map. The two rectangles of tiles must be the same size.
- `weather`: `rain` or `sunshine`. Both are shaders on one rectangle in front of the scene.
- `sounds`: the `music` and `ambient` loops.

A script moves on with `~ travel("bright-wood", "Ending title", "Ending text")`. Ink variables and the satchel go along,
and the variable `scene` says where the player is. Add `?scene=bright-wood` to the address to try a scene without
touching your saved game.

If a device draws nothing, open the game with `?debug` to see its graphics details and errors.

## Editing a map

Open the scene's `map.tmj` in Tiled. Keep the tile layer format as **CSV**, the map
finite, and the tileset beside the map. Tiles with the property `solid` block movement; tiles with
`castsShadow` block light.

Two more tile properties save work:

- `entity`: wherever the tile is drawn, that entity stands. Every lit window is a `window_glow`, so painting one
  adds its light.
- `ground`: names a rectangle of tiles that repeats without a seam. A shader fades it, in patches of Perlin noise, into
  a background colour, so that the repeat does not show. `scene.json` sets the colour and amount for each name.

The built site carries the map as `.json`, because many hosts refuse Tiled's own file extensions.

`npm run art` redraws the generated sprites and tiles, and `npm run sounds` the generated sounds. Both **overwrite** any you have replaced under
the same name. `npm run seed-map` only writes a map if there is none.

## Good to know

- `patches/` fixes a three-flatland alpha bug that made every shadow caster land on the same spot.
  It is applied on install. Check whether it is still needed before upgrading.
  They also make standing things block light only at their base, about as deep as 0.3 of their width, instead of with
  their whole picture (`shadowBase`).
- Progress is saved in the browser. A save that no longer fits the scripts starts a new game.
