import { between, clamp, lerp, seeded } from './kit/maths.ts'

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

  // A ring of stuffed silk, sewn into panels: each one swells in the middle and tucks in at its seams.
  const panels = 20
  const slices = panels * 18
  for (let i = 0; i < slices; i++) {
    const a = (i / slices) * Math.PI * 2
    const across = ((i + 0.5) % 18) / 18
    const plump = Math.sin(across * Math.PI) ** 0.55
    // The light comes from the top left.
    const lit = 0.5 + 0.5 * Math.cos(a + 2.36)
    const fold = Math.cos(across * Math.PI) * Math.sin(a + 2.36) * 0.16
    ctx.fillStyle = mix([86, 10, 24], [222, 62, 50], clamp(plump * (0.5 + lit * 0.42) + fold))
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, R * (CUSHION - 0.006 + 0.012 * plump), a, a + (Math.PI * 2) / slices + 0.008)
    ctx.fill()
  }
  const round = ctx.createRadialGradient(cx - R * 0.025, cy - R * 0.03, R * 0.98, cx, cy, R * (CUSHION + 0.008))
  round.addColorStop(0, 'rgb(46 2 12 / 0.75)')
  round.addColorStop(0.42, 'rgb(255 150 110 / 0.13)')
  round.addColorStop(0.6, 'rgb(255 190 150 / 0.2)')
  round.addColorStop(0.78, 'rgb(120 10 24 / 0)')
  round.addColorStop(1, 'rgb(40 2 10 / 0.62)')
  circle(CUSHION + 0.008, round)
  ctx.lineCap = 'round'
  for (let i = 0; i < panels; i++) {
    const middle = ((i + 0.5) / panels) * Math.PI * 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(middle)
    ctx.translate(R * 1.094, 0)
    // Three petals in gold thread, and a knot under them.
    for (const [turn, long] of [[-0.95, 0.04], [0.95, 0.04], [0, 0.054]]) {
      ctx.save()
      ctx.translate(-R * 0.03, 0)
      ctx.rotate(turn)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(R * long * 0.35, -R * long * 0.42, R * long * 0.75, -R * long * 0.34, R * long, 0)
      ctx.bezierCurveTo(R * long * 0.75, R * long * 0.34, R * long * 0.35, R * long * 0.42, 0, 0)
      ctx.fillStyle = 'rgb(120 14 26 / 0.55)'
      ctx.fill()
      ctx.strokeStyle = 'rgb(236 176 84 / 0.92)'
      ctx.lineWidth = R * 0.0052
      ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = '#f2c46c'
    ctx.beginPath()
    ctx.arc(-R * 0.034, 0, R * 0.007, 0, 7)
    ctx.fill()
    ctx.restore()
    // The seam.
    const seam = (i / panels) * Math.PI * 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(seam)
    ctx.strokeStyle = 'rgb(48 2 12 / 0.72)'
    ctx.lineWidth = R * 0.006
    ctx.beginPath()
    ctx.moveTo(R, 0)
    ctx.quadraticCurveTo(R * 1.09, R * 0.004, R * CUSHION, 0)
    ctx.stroke()
    ctx.restore()
  }
  // A twisted gold cord round the outside.
  ctx.strokeStyle = '#7d4a16'
  ctx.lineWidth = R * 0.017
  ctx.beginPath()
  ctx.arc(cx, cy, R * (CUSHION + 0.004), 0, 7)
  ctx.stroke()
  const twists = 380
  for (let i = 0; i < twists; i++) {
    const a = (i / twists) * Math.PI * 2
    const lit = 0.5 + 0.5 * Math.cos(a + 2.36)
    ctx.save()
    ctx.translate(cx + Math.cos(a) * R * (CUSHION + 0.004), cy + Math.sin(a) * R * (CUSHION + 0.004))
    ctx.rotate(a + 0.7)
    ctx.strokeStyle = mix([158, 98, 30], [255, 218, 130], lit)
    ctx.lineWidth = R * 0.0085
    ctx.beginPath()
    ctx.moveTo(-R * 0.007, 0)
    ctx.lineTo(R * 0.007, 0)
    ctx.stroke()
    ctx.restore()
  }
  ctx.lineCap = 'butt'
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
  // Marks left by the hammer: little hollows, dark on the side the light comes from and bright on the other.
  for (let i = 0; i < 900; i++) {
    const a = random() * Math.PI * 2
    const r = between(random, 0.892, 0.982) * R
    const s = between(random, 0.006, 0.014) * R
    const deep = between(random, 0.05, 0.17)
    for (const [side, colour] of [[-1, '58 28 4'], [1, '255 240 196']] as const) {
      ctx.fillStyle = `rgb(${colour} / ${deep})`
      ctx.beginPath()
      ctx.ellipse(cx + Math.cos(a) * r + side * s * 0.34, cy + Math.sin(a) * r + side * s * 0.34, s, s * 0.78, a, 0, 7)
      ctx.fill()
    }
  }
  // Lotus petals cut into the metal: a dark line, and the bright edge the tool leaves beside it.
  const petals = 44
  for (const [shift, colour] of [[0.0032, 'rgb(255 242 200 / 0.6)'], [0, 'rgb(74 38 6 / 0.72)']] as const) {
    ctx.strokeStyle = colour
    ctx.lineWidth = Math.max(0.7, R * 0.0042)
    ctx.beginPath()
    for (let i = 0; i < petals; i++) {
      const wide = Math.PI / petals
      const a = (i / petals) * Math.PI * 2
      const at = (turn: number, r: number) => [cx + (Math.cos(a + turn * wide) * r + shift) * R, cy + (Math.sin(a + turn * wide) * r + shift) * R] as const
      for (const [size, low] of [[1, 0.908], [0.52, 0.914]]) {
        const high = low + 0.052 * size + 0.002
        ctx.moveTo(...at(-size, low))
        ctx.bezierCurveTo(...at(-size, lerp(low, high, 0.62)), ...at(-size * 0.34, lerp(low, high, 0.8)), ...at(0, high))
        ctx.bezierCurveTo(...at(size * 0.34, lerp(low, high, 0.8)), ...at(size, lerp(low, high, 0.62)), ...at(size, low))
      }
    }
    ctx.stroke()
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

/** A rounded bar. Older phones have no roundRect. */
function bar(ctx: CanvasRenderingContext2D, x: number, y: number, long: number, wide: number) {
  const r = wide / 2
  ctx.beginPath()
  ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5)
  ctx.arc(x + long - r, y + r, r, -Math.PI / 2, Math.PI / 2)
  ctx.closePath()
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
  bar(ctx, -wide * 0.5, -wide * 0.6, long, wide * 1.2)
  ctx.fill()
  ctx.restore()

  body(0, 0)
  const wood = ctx.createLinearGradient(0, -wide * 0.6, 0, wide * 0.6)
  wood.addColorStop(0, '#d79a5e')
  wood.addColorStop(0.35, '#a8683a')
  wood.addColorStop(1, '#5a2f18')
  ctx.fillStyle = wood
  bar(ctx, long * 0.25, -wide * 0.42, long * 0.72, wide * 0.84)
  ctx.fill()
  const suede = ctx.createLinearGradient(0, -wide * 0.6, 0, wide * 0.6)
  suede.addColorStop(0, '#f2dcc0')
  suede.addColorStop(0.5, '#d0a984')
  suede.addColorStop(1, '#8d6545')
  ctx.fillStyle = suede
  bar(ctx, -wide * 0.5, -wide * 0.6, long * 0.36, wide * 1.2)
  ctx.fill()
  ctx.fillStyle = '#b3282d'
  ctx.fillRect(long * 0.36 - wide * 0.62, -wide * 0.62, wide * 0.3, wide * 1.24)
  ctx.restore()
}
