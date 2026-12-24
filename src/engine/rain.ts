// Thin rain over the scene, brighter near the light the player carries.
export class Rain {
  private readonly drops = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), v: 0.9 + Math.random() * 0.7 }))
  private readonly g: CanvasRenderingContext2D
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)')
  constructor(private readonly canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; this.resize() }
  resize(): void { this.canvas.width = Math.ceil(innerWidth / 2); this.canvas.height = Math.ceil(innerHeight / 2) }
  draw(dt: number, light: { x: number; y: number }): void {
    const { width: w, height: h } = this.canvas, g = this.g
    g.clearRect(0, 0, w, h)
    if (this.still.matches) return
    const lx = light.x / 2, ly = light.y / 2, reach = Math.min(w, h) * 0.5
    for (const d of this.drops) {
      d.y += d.v * dt * 1.5; d.x -= d.v * dt * 0.12
      if (d.y > 1.05) { d.y = -0.05; d.x = Math.random() * 1.15 }
      const x = d.x * w, y = d.y * h, near = Math.max(0, 1 - Math.hypot(x - lx, y - ly) / reach)
      g.strokeStyle = near > 0.05 ? `rgba(255,214,160,${(0.08 + near * 0.3).toFixed(2)})` : 'rgba(140,165,215,0.1)'
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y - 9 * d.v); g.stroke()
    }
  }
}
