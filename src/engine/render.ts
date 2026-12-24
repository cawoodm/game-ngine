// Draws a World with three-flatland. Reads the world every frame and never changes it.
import { CanvasTexture, Color, NearestFilter, NoColorSpace, OrthographicCamera, SRGBColorSpace, TextureLoader, type Texture } from 'three'
import { WebGPURenderer } from 'three/webgpu'
import { Flatland, Light2D, Sprite2D, TileMap2D, TiledLoader, type SpriteFrame } from 'three-flatland'
import { DefaultLightEffect, NormalMapProvider } from '@three-flatland/presets'
import type { Content, EntityDef, Facing, LightDef } from './content'
import { vary, type Block } from './ground'
import { Rain } from './rain'
import type { Entity, World } from './world'

const ROW: Record<Facing, number> = { down: 0, left: 1, right: 2, up: 3 }
/** Tiles across the shorter side of the screen. */
const VIEW = 11
const ENTITIES = 3

interface Sheet { image: HTMLImageElement; x: number; y: number; cols: number }
interface View { sprite?: Sprite2D; light: Light2D; phase: number; frame: string }

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = () => fail(new Error(`Could not load ${src}`))
  i.crossOrigin = 'anonymous' // the atlas canvas must stay readable when assets come from another host
  i.src = src
})
function pixelated<T extends Texture>(t: T, colorSpace: string): T {
  t.magFilter = t.minFilter = NearestFilter
  t.generateMipmaps = false
  t.colorSpace = colorSpace
  return t
}

export class Renderer {
  readonly sheets = new Map<string, Sheet>()
  private readonly gpu: WebGPURenderer
  private readonly flat: Flatland
  private readonly rain = new Rain()
  private readonly camera = new OrthographicCamera(0, 1, 1, 0, 0.1, 1000)
  private readonly views = new Map<string, View>()
  private tiles!: TileMap2D
  private colours!: Texture
  private world!: World
  private atlas = { w: 1, h: 1 }
  private time = 0
  /** World pixels per CSS pixel. */
  private unit = 1
  private quality = 2
  private slow = 0

  constructor(private readonly canvas: HTMLCanvasElement, private readonly content: Content, private readonly base: string, private readonly mapFile: string) {
    this.gpu = new WebGPURenderer({ canvas, antialias: false, forceWebGL: new URLSearchParams(location.search).has('webgl') })
    this.camera.position.z = 100
    this.flat = new Flatland({ clearColor: 0x05060a, aspect: 1 })
    this.flat.camera = this.camera
  }

  async load(): Promise<void> {
    await this.gpu.init()
    const dir = `${this.base}content/maps/${this.content.game.map}/`
    const [data, normals] = await Promise.all([TiledLoader.load(dir + this.mapFile), new TextureLoader().loadAsync(dir + 'tiles.normal.png'), this.buildAtlas()])
    const lighting = new DefaultLightEffect()
    lighting.shadowStrength = 0.94
    lighting.bandsEnabled = false
    lighting.lightHeight = 0.62
    this.flat.setLighting(lighting)
    const { ambient } = this.content.game
    this.flat.add(new Light2D({ type: 'ambient', color: ambient.color, intensity: ambient.intensity }))

    this.tiles = new TileMap2D({ data })
    const provider = new NormalMapProvider()
    provider.normalMap = pixelated(normals, NoColorSpace)
    this.tiles.addEffect(provider)
    const casts = (gid: number) => data.tilesets.some((t) => t.tiles.get(gid - t.firstGid)?.properties?.castsShadow === true)
    for (const layer of this.tiles.getLayers()) {
      layer.data.data.forEach((_, i) => {
        const x = i % layer.data.width, y = Math.floor(i / layer.data.width), gid = layer.getTileAt(x, y)
        if (gid && casts(gid)) layer.setCastsShadowAt(x, y, true)
      })
    }
    this.flat.add(this.tiles)
    // After the map has joined the scene, which is when its materials get their lighting.
    for (const t of data.tilesets) {
      const ids = [...t.tiles].filter(([, tile]) => tile.properties?.vary === true).map(([id]) => id)
      if (!ids.length || !t.texture) continue
      const cols = ids.map((id) => id % t.columns), rows = ids.map((id) => Math.floor(id / t.columns)), x = Math.min(...cols), y = Math.min(...rows)
      const block: Block = { x: x * t.tileWidth, y: y * t.tileHeight, w: (Math.max(...cols) - x + 1) * t.tileWidth, h: (Math.max(...rows) - y + 1) * t.tileHeight }
      for (const layer of this.tiles.getLayers()) {
        if (layer.data.data.some((gid) => ids.includes(gid - t.firstGid))) vary(layer.material, t.texture, { w: t.imageWidth, h: t.imageHeight }, block)
      }
    }
    this.flat.add(this.rain.mesh)
  }

  /** All entity sheets share one texture, so sprites of any kind sort against each other. */
  private async buildAtlas(): Promise<void> {
    const defs = Object.values(this.content.entities).filter((d) => d.sprite)
    const load = (d: EntityDef, f: string) => loadImage(`${this.base}content/entities/${d.id}/${f}`)
    const images = await Promise.all(defs.map((d) => Promise.all([load(d, 'sprite.png'), load(d, 'sprite.normal.png')])))
    const W = 1024, PAD = 2
    let x = PAD, y = PAD, row = 0
    const spots = images.map(([img]) => {
      if (x + img.width + PAD > W) { x = PAD; y += row + PAD; row = 0 }
      const at = { x, y }
      x += img.width + PAD; row = Math.max(row, img.height)
      return at
    })
    this.atlas = { w: W, h: y + row + PAD }
    const draw = (which: 0 | 1) => {
      const c = document.createElement('canvas')
      c.width = this.atlas.w; c.height = this.atlas.h
      const g = c.getContext('2d')!
      images.forEach((pair, i) => g.drawImage(pair[which], spots[i]!.x, spots[i]!.y))
      return pixelated(new CanvasTexture(c), which ? NoColorSpace : SRGBColorSpace)
    }
    defs.forEach((d, i) => this.sheets.set(d.id, { image: images[i]![0], ...spots[i]!, cols: Math.floor(images[i]![0].width / d.sprite!.frame[0]) }))
    this.colours = draw(0)
    this.normals = draw(1)
  }
  private normals!: Texture

  show(world: World): void {
    for (const v of this.views.values()) { if (v.sprite) this.flat.remove(v.sprite); this.flat.remove(v.light) }
    this.views.clear()
    this.world = world
    for (const e of world.entities.values()) {
      const light = new Light2D({ type: 'point', intensity: 0, decay: 1.1, importance: e.id === this.content.game.player ? 10 : 1 })
      light.enabled = false
      this.flat.add(light)
      let sprite: Sprite2D | undefined
      if (e.def.sprite) {
        const [w, h] = e.def.sprite.frame
        sprite = new Sprite2D({ texture: this.colours, anchor: [0.5, 0], sortLayer: ENTITIES, frame: this.frame(e.def, 0), shadowRadius: Math.max(w, h) })
        sprite.scale.set(w, h, 1)
        const provider = new NormalMapProvider()
        provider.normalMap = this.normals
        sprite.addEffect(provider)
        this.flat.add(sprite)
      }
      this.views.set(e.id, { sprite, light, phase: Math.random() * 100, frame: '' })
    }
  }

  private frame(def: EntityDef, index: number): SpriteFrame {
    const s = this.sheets.get(def.id)!, [w, h] = def.sprite!.frame, A = this.atlas
    const px = s.x + (index % s.cols) * w, py = s.y + Math.floor(index / s.cols) * h
    return { name: `${def.id}:${index}`, x: px / A.w, y: 1 - (py + h) / A.h, width: w / A.w, height: h / A.h, sourceWidth: w, sourceHeight: h }
  }

  /** For fault reports: how this device is drawing. */
  describe(): string {
    const b = this.gpu.backend as unknown as { isWebGPUBackend?: boolean; gl?: WebGL2RenderingContext }
    const card = b.gl?.getExtension('WEBGL_debug_renderer_info')
    return `${b.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'} ${card ? b.gl!.getParameter(card.UNMASKED_RENDERER_WEBGL) : ''}\ncanvas ${this.canvas.width} x ${this.canvas.height}, quality ${this.quality}, dpr ${devicePixelRatio}`
  }

  resize(): void {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight
    this.unit = (VIEW * 32) / Math.min(w, h)
    const px = Math.min(this.quality, Math.max(1, (devicePixelRatio || 1) / this.unit))
    this.gpu.setPixelRatio(1)
    this.gpu.setSize(Math.round(w * this.unit * px), Math.round(h * this.unit * px), false)
    this.scale = px
  }
  private scale = 1

  draw(dt: number, focus: Entity): void {
    this.time += dt
    this.keepUp(dt)
    const T = 32, H = this.world.height * T, W = this.world.width * T
    const vw = this.canvas.clientWidth * this.unit, vh = this.canvas.clientHeight * this.unit
    // Scrolling moves the frustum rather than the camera: the light and shadow passes read these bounds.
    const place = (centre: number, view: number, size: number) => {
      const c = view >= size ? size / 2 : Math.min(size - view / 2, Math.max(view / 2, centre))
      return Math.round((c - view / 2) * this.scale) / this.scale
    }
    const left = place((focus.px + 0.5) * T, vw, W), bottom = place(H - (focus.py + 0.5) * T, vh, H)
    Object.assign(this.camera, { left, right: left + vw, bottom, top: bottom + vh })
    this.camera.updateProjectionMatrix()

    for (const e of this.world.entities.values()) {
      const v = this.views.get(e.id)!, look = this.world.look(e)
      const x = (e.px + e.w / 2) * T, foot = H - (e.py + e.h) * T
      if (v.sprite) {
        v.sprite.visible = e.visible
        const index = this.frameIndex(e, look.frames, v.phase), key = `${index}`
        if (key !== v.frame) { v.frame = key; v.sprite.setFrame(this.frame(e.def, index)) }
        v.sprite.position.set(Math.round(x), Math.round(foot) + (e.def.sprite!.frame[0] <= 16 ? 8 : 2), 0)
        v.sprite.zIndex = e.def.flat ? -2000 : Math.round((e.py + e.h) * T)
        v.sprite.castsShadow = !!look.castsShadow
      }
      this.updateLight(v, e.visible ? look.light : null, x, foot + (e.h * T) / 2, left, bottom, vw, vh)
    }
    this.tiles.update(dt * 1000)
    this.rain.update(Math.min(dt, 0.05), [left, bottom], [vw, vh], [(focus.px + 0.5) * T, H - (focus.py + 0.5) * T + 16])
    this.flat.render(this.gpu)
  }

  private frameIndex(e: Entity, frames: number[] | undefined, phase: number): number {
    if (e.def.sprite!.walks) {
      // One stride per tile, whatever the speed, so that feet and footsteps agree.
      const walked = { down: e.py, up: -e.py, right: e.px, left: -e.px }[e.facing]
      return ROW[e.facing] * 4 + (e.moving ? (((Math.floor(walked * 2) % 4) + 4) % 4) : 0)
    }
    const t = Math.floor((this.time + phase) * (e.def.fps ?? 6))
    return frames?.[t % frames.length] ?? 0
  }

  private updateLight(v: View, def: LightDef | null | undefined, x: number, y: number, left: number, bottom: number, vw: number, vh: number): void {
    const L = v.light
    if (!def) { L.enabled = false; return }
    const r = def.radius * 32, lx = x + (def.offset?.[0] ?? 0), ly = y + (def.offset?.[1] ?? 0)
    L.enabled = lx > left - r && lx < left + vw + r && ly > bottom - r && ly < bottom + vh + r
    if (!L.enabled) return
    const t = this.time * 9 + v.phase, f = def.flicker ?? 0
    const flame = 1 + f * (Math.sin(t) * 0.5 + Math.sin(t * 2.3) * 0.3 + Math.sin(t * 5.1) * 0.2)
    L.position.set(lx, ly, 0)
    L.color = new Color(def.color)
    L.distance = r * (0.97 + flame * 0.03)
    L.intensity = def.intensity * flame
    L.castsShadow = def.shadows !== false
  }

  /** Halve the resolution once if the device cannot hold a playable frame rate. */
  private keepUp(dt: number): void {
    if (this.quality === 1) return
    this.slow = this.slow * 0.97 + (dt > 0.034 ? 0.03 : 0)
    if (this.time > 3 && this.slow > 0.6) { this.quality = 1; this.resize() }
  }

  toTile(cssX: number, cssY: number): { x: number; y: number } {
    const wx = this.camera.left + cssX * this.unit, wy = this.camera.top - cssY * this.unit
    return { x: Math.floor(wx / 32), y: Math.floor((this.world.height * 32 - wy) / 32) }
  }
  /** Whoever is drawn under a point: people are taller than the tile they stand on. */
  pick(cssX: number, cssY: number): Entity | undefined {
    const wx = this.camera.left + cssX * this.unit, wy = this.world.height * 32 - (this.camera.top - cssY * this.unit)
    return [...this.world.entities.values()].filter((e) => {
      if (!e.visible || !e.def.sprite) return false
      const w = Math.max(24, e.def.sprite.frame[0]), h = Math.max(28, e.def.sprite.frame[1]), foot = (e.py + e.h) * 32
      return Math.abs(wx - (e.px + e.w / 2) * 32) <= w / 2 && wy <= foot && wy >= foot - h
    }).sort((a, b) => b.py - a.py)[0]
  }
  /** Where to float a caption for an entity, in CSS pixels. */
  above(e: Entity): { x: number; y: number } {
    const wx = (e.px + e.w / 2) * 32, wy = (this.world.height - e.py - e.h) * 32 + (e.def.sprite?.frame[1] ?? 32) + 6
    return { x: (wx - this.camera.left) / this.unit, y: (this.camera.top - wy) / this.unit }
  }
}
