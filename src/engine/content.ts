// The contract between content/ and the engine.

/** Everything the engine reports to scripts. Handlers are Ink stitches: `=== folder ===` / `= on_event`. */
export const EVENTS = ['on_start', 'on_interact', 'on_enter', 'on_leave', 'on_near', 'on_use'] as const
export type EventName = (typeof EVENTS)[number]

export type Facing = 'down' | 'left' | 'right' | 'up'

export interface LightDef {
  color: string
  /** Reach in tiles. */
  radius: number
  intensity: number
  /** 0..1 amount of flame flicker. */
  flicker?: number
  /** Offset from the middle of the footprint, in pixels, y up. */
  offset?: [number, number]
  /** Whether solid things block this light. Default true. */
  shadows?: boolean
}

/** What the player can set the volume of: music, everything that loops in the world, and everything that happens. */
export const CHANNELS = ['music', 'ambient', 'effects'] as const
export type Channel = (typeof CHANNELS)[number]
/** Slider positions, 0 to 100. */
export type Volumes = Record<Channel, number>
export const DEFAULT_VOLUME = 70

/** What can be laid over the picture. */
export const LOOKS = ['none', 'crt', 'film', 'handheld'] as const
export type Look = (typeof LOOKS)[number]

export interface Settings { volumes: Volumes; /** Percent of the game's own walking speed. */ pace: number; look: Look }
export const PACE = { min: 60, max: 200, step: 10, normal: 100 }

/** A looping sound. `file` is "folder/name" for an entity's own sound, or "name" for one in content/sounds. */
export interface SoundDef {
  file: string
  volume?: number
  /** Tiles away at which it fades out. Default 6. */
  radius?: number
}

export interface EntityState {
  /** Frames to loop, or four rows of them for something that faces a direction. */
  frames?: number[]
  solid?: boolean
  castsShadow?: boolean
  light?: LightDef | null
  sound?: SoundDef | null
}

export interface EntityDef extends EntityState {
  id: string
  name?: string
  /** Frame size in pixels. `walks` sheets have rows down, left, right, up. */
  sprite?: { frame: [number, number]; walks?: boolean }
  fps?: number
  /** Footstep sound. Tiles with a `step` property use "<this>_<step>" instead, where there is one. */
  steps?: string
  /** Tiles away at which on_near fires. */
  near?: number
  /** Drawn flat on the ground, below anything standing. */
  flat?: boolean
  hidden?: boolean
  /** Name of the Ink LIST item this folder describes, plus what the satchel shows. */
  item?: string
  description?: string
  states?: Record<string, EntityState>
  state?: string
}

export interface GameDef {
  title: string
  tagline: string
  begin: string
  resume: string
  restart: string
  /** Toasts for the satchel; {item} is replaced by the item's name. */
  taken: string
  dropped: string
  satchel: string
  satchelEmpty: string
  help: string
  /** Button that goes on to the next scene. */
  onward: string
  /** The first scene: a folder in maps/. */
  map: string
  player: string
  close: string
  /** Tiles per second. Players can adjust it. */
  walkSpeed: number
  settings: { title: string; sound: string; movement: string; walkSpeed: string; picture: string; looks: Record<Look, string> } & Record<Channel, string>
  /** Heard when an item changes hands. */
  sounds?: { taken?: string; dropped?: string }
}

/** maps/<folder>/scene.json: the light, the air and the sounds of one map. */
/** `amount`, 0 to 1, is how far the ground fades where it fades most. */
export interface GroundDef {
  color: string
  amount: number
  /** Another kind of ground, which grows over the edge of this one where they meet. */
  overgrown?: string
}

export interface SceneDef {
  id: string
  /** Light that is everywhere. */
  ambient: { color: string; intensity: number }
  /** Daylight. `from` points at the sun, y up; things with `castsShadow` throw a short shadow away from it. */
  sun?: { color: string; intensity: number; from: [number, number] }
  weather?: 'rain' | 'sunshine'
  /** What each kind of ground fades into, by the value of its tiles' `ground` property. */
  ground?: Record<string, GroundDef>
  /** Loops heard everywhere. */
  sounds?: { music?: SoundDef; ambient?: SoundDef }
}

export interface Content { game: GameDef; scenes: Record<string, SceneDef>; entities: Record<string, EntityDef>; story: string; /** Sound name to its file under content/. */ sounds: Record<string, string> }
