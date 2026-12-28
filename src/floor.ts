import { CUSHION } from './art.ts'
import { between, clamp, lerp, pick, seeded, type Random } from './kit/maths.ts'

/**
 * The floor the bowl stands on: old boards, marigolds left over from a garland, and a few butter lamps.
 * It's painted once for each size of page. Only the flames move, and those are drawn by the page itself.
 */
type Ink = CanvasRenderingContext2D

export interface Lamp {
  x: number
  y: number
  size: number
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

const TURN = Math.PI * 2

function boards(c: Ink, w: number, h: number, unit: number, random: Random) {
  const tall = unit * 0.62
  for (let y = -random() * tall; y < h; y += tall) {
    // Each row is a few boards laid end to end.
    let x = -random() * unit * 3
    while (x < w) {
      const long = unit * between(random, 3.2, 6)
      const tone = between(random, -1, 1)
      c.fillStyle = `rgb(${Math.round(66 + tone * 7)} ${Math.round(25 + tone * 4)} ${Math.round(28 + tone * 4)})`
      c.fillRect(x, y, long + 1, tall + 1)
      c.save()
      c.beginPath()
      c.rect(x, y, long, tall)
      c.clip()
      // The grain runs along the board, and bends round a knot if there is one.
      const knot = random() < 0.35 ? { x: x + long * between(random, 0.2, 0.8), y: y + tall * between(random, 0.25, 0.75), size: tall * between(random, 0.08, 0.16) } : null
      const lines = Math.max(7, Math.round(tall / 5))
      const phase = random() * 9
      for (let i = 0; i < lines; i++) {
        const base = y + ((i + random() * 0.7) / lines) * tall
        c.strokeStyle = random() < 0.62 ? `rgb(24 6 9 / ${between(random, 0.12, 0.38)})` : `rgb(150 74 58 / ${between(random, 0.05, 0.16)})`
        c.lineWidth = between(random, 0.5, 1.7)
        c.beginPath()
        for (let k = 0; k <= 14; k++) {
          const px = x + (long * k) / 14
          let py = base + Math.sin(px / (unit * 1.4) + phase) * tall * 0.035
          if (knot) {
            const near = Math.exp(-(((px - knot.x) / (knot.size * 3.4)) ** 2))
            const side = Math.sign(base - knot.y) || 1
            py += side * near * knot.size * 1.5 * Math.exp(-Math.abs(base - knot.y) / (knot.size * 3))
          }
          if (k) c.lineTo(px, py)
          else c.moveTo(px, py)
        }
        c.stroke()
      }
      if (knot)
        for (let ring = 4; ring > 0; ring--) {
          c.fillStyle = `rgb(20 5 7 / ${0.13 + (4 - ring) * 0.05})`
          c.beginPath()
          c.ellipse(knot.x, knot.y, (knot.size * 1.5 * ring) / 4, (knot.size * ring) / 4, 0, 0, TURN)
          c.fill()
        }
      c.restore()
      c.fillStyle = 'rgb(14 2 5 / 0.62)'
      c.fillRect(x + long - 0.9, y, 1.8, tall)
      x += long
    }
    c.fillStyle = 'rgb(14 2 5 / 0.7)'
    c.fillRect(0, y - 0.9, w, 1.8)
    c.fillStyle = 'rgb(190 104 78 / 0.09)'
    c.fillRect(0, y + 1.2, w, 1)
  }
}

/** One petal pointing along x: narrow where it's held, wide and a little ruffled at the end. */
function petal(c: Ink, long: number, wide: number) {
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(long * 0.25, -wide * 0.62, long * 0.72, -wide * 0.72, long * 0.95, -wide * 0.3)
  c.quadraticCurveTo(long * 1.06, -wide * 0.12, long * 0.95, 0)
  c.quadraticCurveTo(long * 1.07, wide * 0.16, long * 0.93, wide * 0.34)
  c.bezierCurveTo(long * 0.7, wide * 0.74, long * 0.25, wide * 0.6, 0, 0)
  c.closePath()
}

const flowers = [
  ['#c9480a', '#ee7a10', '#ffa92e'],
  ['#d2700a', '#f59d12', '#ffc94a'],
  ['#c98a05', '#f3bd1c', '#ffe173'],
] as const

/** A soft shadow, falling away from the light. */
function shadow(c: Ink, x: number, y: number, r: number, dark: number) {
  const soft = c.createRadialGradient(x, y, r * 0.35, x, y, r)
  soft.addColorStop(0, `rgb(10 0 3 / ${dark})`)
  soft.addColorStop(0.55, `rgb(10 0 3 / ${dark * 0.6})`)
  soft.addColorStop(1, 'rgb(10 0 3 / 0)')
  c.fillStyle = soft
  c.beginPath()
  c.arc(x, y, r, 0, TURN)
  c.fill()
}

/** A marigold from above: rings of petals, each a little smaller and lighter than the one under it. */
function marigold(c: Ink, x: number, y: number, r: number, random: Random) {
  const [dark, mid, light] = pick(random, flowers)
  c.save()
  c.translate(x, y)
  shadow(c, r * 0.28, r * 0.38, r * 1.5, 0.75)
  const rings = 6
  for (let ring = 0; ring < rings; ring++) {
    const t = ring / (rings - 1)
    const from = r * (0.34 - t * 0.3)
    const long = r * lerp(0.72, 0.3, t)
    const count = Math.round(lerp(17, 7, t))
    const start = random() * TURN
    for (let i = 0; i < count; i++) {
      c.save()
      c.rotate(start + ((i + random() * 0.5) / count) * TURN)
      c.translate(from, 0)
      const size = between(random, 0.86, 1.1)
      petal(c, long * size, r * lerp(0.36, 0.24, t) * size)
      const shine = c.createLinearGradient(0, 0, long, 0)
      shine.addColorStop(0, dark)
      shine.addColorStop(0.55, mid)
      shine.addColorStop(1, t > 0.35 ? light : mid)
      c.fillStyle = shine
      c.fill()
      c.strokeStyle = 'rgb(120 34 0 / 0.34)'
      c.lineWidth = Math.max(0.5, r * 0.022)
      c.stroke()
      c.restore()
    }
  }
  // The light comes from the top left.
  const light2 = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.12)
  light2.addColorStop(0, 'rgb(255 236 170 / 0.32)')
  light2.addColorStop(0.5, 'rgb(255 200 90 / 0)')
  light2.addColorStop(1, 'rgb(70 10 0 / 0.42)')
  c.fillStyle = light2
  c.beginPath()
  c.arc(0, 0, r * 1.06, 0, TURN)
  c.fill()
  c.restore()
}

function loose(c: Ink, x: number, y: number, long: number, random: Random) {
  const [dark, mid, light] = pick(random, flowers)
  const angle = random() * TURN
  for (const shade of [true, false]) {
    c.save()
    c.translate(x + (shade ? long * 0.12 : 0), y + (shade ? long * 0.17 : 0))
    c.rotate(angle)
    petal(c, long, long * 0.56)
    if (shade) c.fillStyle = 'rgb(12 1 4 / 0.36)'
    else {
      const shine = c.createLinearGradient(0, 0, long, 0)
      shine.addColorStop(0, dark)
      shine.addColorStop(0.6, mid)
      shine.addColorStop(1, light)
      c.fillStyle = shine
    }
    c.fill()
    c.restore()
  }
}

/** A mango leaf, long and folded a little along the middle. */
function leaf(c: Ink, x: number, y: number, long: number, angle: number) {
  const wide = long * 0.17
  const shape = () => {
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(long * 0.28, -wide * 1.3, long * 0.72, -wide * 1.1, long, 0)
    c.bezierCurveTo(long * 0.72, wide * 1.1, long * 0.28, wide * 1.3, 0, 0)
  }
  for (const [away, grow] of [[0.075, 1.05], [0.055, 1], [0.035, 0.97]]) {
    c.save()
    c.translate(x + long * away * 0.8, y + long * away)
    c.rotate(angle)
    c.scale(grow, grow)
    shape()
    c.fillStyle = 'rgb(12 1 4 / 0.17)'
    c.fill()
    c.restore()
  }
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  shape()
  const green = c.createLinearGradient(0, -wide, 0, wide)
  green.addColorStop(0, '#4d7f38')
  green.addColorStop(0.49, '#35682d')
  green.addColorStop(0.51, '#1f4a22')
  green.addColorStop(1, '#2d5c29')
  c.fillStyle = green
  c.fill()
  c.strokeStyle = 'rgb(170 200 120 / 0.42)'
  c.lineWidth = Math.max(0.6, long * 0.011)
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(long * 0.97, 0)
  c.stroke()
  c.lineWidth *= 0.55
  c.strokeStyle = 'rgb(170 200 120 / 0.2)'
  for (let i = 1; i < 9; i++) {
    const at = (i / 9.6) * long
    const reach = wide * Math.sin((i / 9.6) * Math.PI) * 0.86
    for (const side of [-1, 1]) {
      c.beginPath()
      c.moveTo(at, 0)
      c.lineTo(at + long * 0.06, side * reach)
      c.stroke()
    }
  }
  c.restore()
}

/** A brass butter lamp from above. The flame isn't in it. */
function lamp(c: Ink, { x, y, size: r }: Lamp) {
  const pool = c.createRadialGradient(x, y, r, x, y, r * 8)
  pool.addColorStop(0, 'rgb(255 172 82 / 0.4)')
  pool.addColorStop(0.35, 'rgb(236 120 56 / 0.16)')
  pool.addColorStop(1, 'rgb(236 120 56 / 0)')
  c.fillStyle = pool
  c.beginPath()
  c.arc(x, y, r * 8, 0, TURN)
  c.fill()
  shadow(c, x + r * 0.12, y + r * 0.2, r * 1.5, 0.8)
  const disc = (size: number, colours: Array<[number, string]>, dx = 0) => {
    const fill = c.createLinearGradient(x - size, y - size, x + size, y + size)
    for (const [at, colour] of colours) fill.addColorStop(at, colour)
    c.fillStyle = fill
    c.beginPath()
    c.arc(x + dx, y + dx, size, 0, TURN)
    c.fill()
  }
  disc(r, [[0, '#ffe6a2'], [0.3, '#c98f38'], [0.62, '#f0c468'], [1, '#6d4110']])
  disc(r * 0.86, [[0, '#6d4110'], [0.6, '#a87327'], [1, '#e6b858']])
  // Melted butter, gold where the light goes through it.
  const butter = c.createRadialGradient(x, y, 0, x, y, r * 0.78)
  butter.addColorStop(0, '#fff3b4')
  butter.addColorStop(0.42, '#f7c75a')
  butter.addColorStop(1, '#b8741d')
  c.fillStyle = butter
  c.beginPath()
  c.arc(x, y, r * 0.78, 0, TURN)
  c.fill()
  c.strokeStyle = 'rgb(255 255 255 / 0.5)'
  c.lineWidth = r * 0.05
  c.beginPath()
  c.arc(x, y, r * 0.62, 3.6, 4.5)
  c.stroke()
}

/** Paints the whole floor, and says where the flames go. `bowl` is where the bowl stands, `words` where the page has things to read. */
export function paintFloor(c: Ink, w: number, h: number, bowl: { x: number; y: number; r: number }, words: Box): Lamp[] {
  const random = seeded(21)
  const unit = clamp(bowl.r * 0.9, 90, 190)
  boards(c, w, h, unit, random)

  // Warm in the middle, dark towards the walls.
  const warm = c.createRadialGradient(bowl.x, bowl.y, bowl.r * 0.4, bowl.x, bowl.y, Math.max(w, h) * 0.78)
  warm.addColorStop(0, 'rgb(255 132 84 / 0.24)')
  warm.addColorStop(0.42, 'rgb(120 26 32 / 0.12)')
  warm.addColorStop(1, 'rgb(12 0 6 / 0.74)')
  c.fillStyle = warm
  c.fillRect(0, 0, w, h)

  const edge = bowl.r * CUSHION
  const size = clamp(bowl.r * 0.15, 15, 36)
  /** Room to put something down, away from the bowl, the words and whatever is already there. */
  const taken: Array<{ x: number; y: number; r: number }> = []
  const free = (x: number, y: number, r: number, gap = 1) =>
    Math.hypot(x - bowl.x, y - bowl.y) > edge + r * 1.25 &&
    !(x > words.x - r * 1.5 && x < words.x + words.width + r * 1.5 && y > words.y - r * 1.5 && y < words.y + words.height + r * 1.5) &&
    y > 58 + r &&
    taken.every((one) => Math.hypot(one.x - x, one.y - y) > (one.r + r) * gap)
  const somewhere = (r: number, gap: number, near: number, tries = 90) => {
    for (let i = 0; i < tries; i++) {
      const angle = random() * TURN
      const away = edge + r * 1.3 + random() ** 1.5 * near
      const [x, y] = [bowl.x + Math.cos(angle) * away, bowl.y + Math.sin(angle) * away]
      if (x > -r * 0.4 && x < w + r * 0.4 && y < h + r * 0.4 && free(x, y, r, gap)) return { x, y }
    }
    return null
  }

  const lamps: Lamp[] = []
  const bright = size * 0.82
  for (let i = 0; i < 40 && lamps.length < (w > 700 ? 5 : 3); i++) {
    const spot = somewhere(bright, i ? 7 : 1, Math.max(w, h) * 0.42, 40)
    if (!spot || spot.x < bright * 1.4 || spot.x > w - bright * 1.4 || spot.y > h - bright * 1.4) continue
    // Not in the shadow of the bowl, where it would look as if it had gone out.
    if (Math.hypot(spot.x - bowl.x, spot.y - bowl.y - bowl.r * 0.09) < bowl.r * 1.4 + bright) continue
    taken.push({ ...spot, r: bright * 1.5 })
    lamps.push({ ...spot, size: bright })
  }

  // Small heaps of flowers, with a leaf or two under each.
  const heaps = Math.round(clamp((w * h) / (size * size * 210), 4, 13))
  const drawn: Array<() => void> = []
  for (let i = 0; i < heaps; i++) {
    const heart = somewhere(size * 1.5, 1.35, Math.max(w, h) * 0.5)
    if (!heart) continue
    const many = pick(random, [1, 2, 3, 3])
    const lean = random() * TURN
    for (let k = 0; k < pick(random, [1, 2, 2]); k++) {
      const [angle, long] = [lean + k * between(random, 1.4, 2.4), size * between(random, 2.7, 3.6)]
      if (free(heart.x + Math.cos(angle) * long, heart.y + Math.sin(angle) * long, size * 0.2, 0.7)) leaf(c, heart.x, heart.y, long, angle)
    }
    for (let k = 0; k < many; k++) {
      const angle = lean + (k / many) * TURN
      const r = size * between(random, 0.8, 1.12)
      const [x, y] = [heart.x + (many > 1 ? Math.cos(angle) * size * 0.98 : 0), heart.y + (many > 1 ? Math.sin(angle) * size * 0.98 : 0)]
      if (!free(x, y, r * 0.9, 0.78)) continue
      taken.push({ x, y, r })
      const seed = random() * 1e6
      drawn.push(() => marigold(c, x, y, r, seeded(seed)))
    }
  }
  const petals = Math.round(clamp((w * h) / (size * size * 38), 18, 90))
  for (let i = 0; i < petals; i++) {
    const spot = somewhere(size * 0.32, 0.9, Math.max(w, h) * 0.6, 12)
    if (spot) loose(c, spot.x, spot.y, size * between(random, 0.42, 0.66), random)
  }
  for (const one of lamps) lamp(c, one)
  for (const draw of drawn) draw()
  return lamps
}
