// What fills the air of a scene: a shader on one rectangle in front of everything, as large as the view.
// It is part of the scene, not a post-processing pass. Passes draw the scene to a texture first, and at least one
// device showed only black from that.
import { AddEquation, CustomBlending, Mesh, OneFactor, PlaneGeometry, SrcAlphaFactor, ZeroFactor } from 'three'
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu'

export type Point = [number, number]

export interface Weather {
  readonly mesh: Mesh
  /** `corner` and `view` are what the screen shows, in world pixels; `focus` is where the player is. */
  update(dt: number, corner: Point, view: Point, focus: Point): void
}

/** `air` gives light to add, and in its fourth part how much of the scene behind to keep. */
export function veil(air: Node<'vec4'>): Mesh {
  const material = new MeshBasicNodeMaterial({ depthTest: false, depthWrite: false, transparent: true })
  Object.assign(material, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor })
  material.fragmentNode = air
  const mesh = new Mesh(new PlaneGeometry(1, 1), material)
  mesh.renderOrder = 1e6
  mesh.frustumCulled = false
  return mesh
}
export function cover(mesh: Mesh, corner: Point, view: Point): void {
  mesh.position.set(corner[0] + view[0] / 2, corner[1] + view[1] / 2, 50)
  mesh.scale.set(view[0], view[1], 1)
}
