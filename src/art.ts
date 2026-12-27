import { between, lerp, seeded } from './kit/maths.ts'

/** Everything is measured against the outer edge of the rim, which is 1. */
export const PLATE = 0.835
export const CUSHION = 1.17

type Rgb = [number, number, number]
const mix = (a: Rgb, b: Rgb, t: number) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(' ')})`

/** Light falling on polished brass, all the way round. */
const brass: Array<[number, Rgb]> = [
  [0, [126, 80, 24]],
  [0.07, [246, 214, 134]],
  [0.15, [178, 122, 40]],
  [0.29, [230, 184, 94]],
  [0.4, [134, 88, 28]],
  [0.52, [255, 236, 178]],
  [0.62, [166, 112, 38]],
  [0.77, [222, 174, 84]],
  [0.9, [104, 64, 18]],
  [1, [126, 80, 24]],
]

function brassAt(t: number) {
  let i = 1
  while (brass[i][0] < t) i++
  const [from, a] = brass[i - 1]
  const [to, b] = brass[i]
  return mix(a, b, (t - from) / (to - from))
}

/** The cushion and the bowl, seen from above. Drawn once and then left alone. */
export function paintBowl(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number) {
  const random = seeded(5)
  const circle = (r: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(cx, cy, r * R, 0, Math.PI * 2)
    ctx.fill()
  }

  const shadow = ctx.createRadialGradient(cx, cy + R * 0.09, R * 0.9, cx, cy + R * 0.09, R * 1.42)
  shadow.addColorStop(0, 'rgb(24 2 8 / 0.7)')
  shadow.addColorStop(0.5, 'rgb(24 2 8 / 0.28)')
  shadow.addColorStop(1, 'rgb(24 2 8 / 0)')
  ctx.fillStyle = shadow
  ctx.beginPath()
  ctx.arc(cx, cy + R * 0.09, R * 1.42, 0, 7)
  ctx.fill()

  // A silk ring cushion, plump in the middle and stitched into panels.
  const silk = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.8, cx, cy, R * CUSHION)
  silk.addColorStop(0, '#7c1620')
  silk.addColorStop(0.62, '#d0432f')
  silk.addColorStop(1, '#8a1b22')
  circle(CUSHION, silk)
  const panels = 24
  for (let i = 0; i < panels; i++) {
    const a = (i / panels) * Math.PI * 2
    ctx.strokeStyle = 'rgb(60 6 14 / 0.5)'
    ctx.lineWidth = R * 0.008
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R)
    ctx.lineTo(cx + Math.cos(a) * R * CUSHION, cy + Math.sin(a) * R * CUSHION)
    ctx.stroke()
    const b = a + Math.PI / panels
    ctx.save()
    ctx.translate(cx + Math.cos(b) * R * 1.09, cy + Math.sin(b) * R * 1.09)
    ctx.rotate(b)
    ctx.fillStyle = '#f0b750'
    ctx.beginPath()
    ctx.moveTo(-R * 0.036, 0)
    ctx.quadraticCurveTo(0, -R * 0.012, 0, -R * 0.05)
    ctx.quadraticCurveTo(0, -R * 0.012, R * 0.036, 0)
    ctx.quadraticCurveTo(0, R * 0.012, 0, R * 0.05)
    ctx.quadraticCurveTo(0, R * 0.012, -R * 0.036, 0)
    ctx.fill()
    ctx.restore()
  }
  const under = ctx.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.09)
  under.addColorStop(0, 'rgb(40 4 8 / 0.75)')
  under.addColorStop(1, 'rgb(40 4 8 / 0)')
  circle(1.09, under)

  // The rim, one thin wedge of light at a time.
  const wedges = 240
  for (let i = 0; i < wedges; i++) {
    const a = (i / wedges) * Math.PI * 2 - 2.4
    ctx.fillStyle = brassAt(i / wedges)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, R, a, a + (Math.PI * 2) / wedges + 0.012)
    ctx.fill()
  }
  // Marks left by the hammer.
  for (let i = 0; i < 420; i++) {
    const a = random() * Math.PI * 2
    const r = between(random, 0.885, 0.985) * R
    const s = between(random, 0.008, 0.02) * R
    ctx.fillStyle = random() > 0.5 ? `rgb(255 240 196 / ${between(random, 0.05, 0.2)})` : `rgb(70 36 4 / ${between(random, 0.05, 0.18)})`
    ctx.beginPath()
    ctx.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s, s * 0.7, a, 0, 7)
    ctx.fill()
  }
  const line = (r: number, width: number, colour: string) => {
    ctx.strokeStyle = colour
    ctx.lineWidth = width * R
    ctx.beginPath()
    ctx.arc(cx, cy, r * R, 0, 7)
    ctx.stroke()
  }
  line(0.995, 0.01, 'rgb(84 48 10 / 0.75)')
  line(0.975, 0.006, 'rgb(255 244 208 / 0.6)')
  line(0.884, 0.012, 'rgb(255 238 186 / 0.55)')

  // Down the inside wall to the plate.
  const wall = ctx.createLinearGradient(cx - R * 0.6, cy - R * 0.6, cx + R * 0.6, cy + R * 0.6)
  wall.addColorStop(0, '#2a1407')
  wall.addColorStop(0.5, '#6b421a')
  wall.addColorStop(1, '#c08a3c')
  circle(0.876, wall)
  const plate = ctx.createRadialGradient(cx - R * 0.16, cy - R * 0.2, R * 0.05, cx, cy, R * PLATE)
  plate.addColorStop(0, '#5a3524')
  plate.addColorStop(0.6, '#3a1f17')
  plate.addColorStop(1, '#22100c')
  circle(PLATE + 0.004, plate)
  for (let r = 0.05; r < PLATE; r += 0.023) line(r, 0.0024, `rgb(255 214 150 / ${0.03 + random() * 0.035})`)
  const shade = ctx.createRadialGradient(cx + R * 0.05, cy + R * 0.07, R * (PLATE - 0.16), cx, cy, R * PLATE)
  shade.addColorStop(0, 'rgb(10 2 2 / 0)')
  shade.addColorStop(1, 'rgb(10 2 2 / 0.6)')
  circle(PLATE + 0.004, shade)
}

/** The wooden stick. `lift` is 0 when it touches the bowl and 1 when it hovers. */
export function paintStick(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, R: number, lift: number) {
  const long = R * 0.92
  const wide = Math.max(11, R * 0.062)
  const body = (dx: number, dy: number) => {
    ctx.save()
    ctx.translate(x + dx, y + dy)
    ctx.rotate(angle)
  }
  body(wide * (0.3 + lift * 1.1), wide * (0.5 + lift * 1.6))
  ctx.fillStyle = `rgb(18 2 6 / ${0.42 - lift * 0.14})`
  ctx.beginPath()
  ctx.roundRect(-wide * 0.5, -wide * 0.6, long, wide * 1.2, wide * 0.6)
  ctx.fill()
  ctx.restore()

  body(0, 0)
  const wood = ctx.createLinearGradient(0, -wide * 0.6, 0, wide * 0.6)
  wood.addColorStop(0, '#d79a5e')
  wood.addColorStop(0.35, '#a8683a')
  wood.addColorStop(1, '#5a2f18')
  ctx.fillStyle = wood
  ctx.beginPath()
  ctx.roundRect(long * 0.25, -wide * 0.42, long * 0.72, wide * 0.84, wide * 0.42)
  ctx.fill()
  const suede = ctx.createLinearGradient(0, -wide * 0.6, 0, wide * 0.6)
  suede.addColorStop(0, '#f2dcc0')
  suede.addColorStop(0.5, '#d0a984')
  suede.addColorStop(1, '#8d6545')
  ctx.fillStyle = suede
  ctx.beginPath()
  ctx.roundRect(-wide * 0.5, -wide * 0.6, long * 0.36, wide * 1.2, wide * 0.6)
  ctx.fill()
  ctx.fillStyle = '#b3282d'
  ctx.fillRect(long * 0.36 - wide * 0.62, -wide * 0.62, wide * 0.3, wide * 1.24)
  ctx.restore()
}
