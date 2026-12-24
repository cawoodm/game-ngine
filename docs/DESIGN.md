# Design

**Intent.** A swipe-controlled, top-down noir medieval mystery for the browser. The player's lantern
lights normal-mapped cobbles and throws real shadows. All story, text, events, NPC behaviour and
inventory live in scripts and data; the engine contains no game content.

## Decisions

| Topic | Choice | Why not the alternative |
|---|---|---|
| Rendering | `three-flatland` (pinned alpha), its Tiled loader, normal-map provider and SDF shadows | required |
| Script language | Ink, compiled at build time | Yarn is weaker on state; a home-made language needs its own tooling |
| Script/engine contract | Handlers are `entity.on_event` stitches; engine actions are `EXTERNAL` functions; `inventory` and `objective` are Ink variables the UI only displays | an engine-owned inventory would split game state in two |
| Movement | Grid steps: flick to run, hold to steer, tap to walk or talk | free movement is imprecise by swipe |
| World model | Renderer-free, so the whole story can be played in unit tests | |

## Boundaries

- `content/` holds folders of data and Ink. It never imports from `src/`.
- `src/engine/` never names an entity, item or line of text.
- `tools/content.ts` discovers, validates and compiles `content/`, failing the build on bad references.

## Out of scope for the first version

Combat, audio, multiple maps in play.
