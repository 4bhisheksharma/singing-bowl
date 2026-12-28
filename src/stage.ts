import type { RefObject } from 'react'
import { paintBowl, paintStick } from './art.ts'
import { bowls } from './bowls.ts'
import { eachFrame, fitCanvas } from './kit/frame.ts'
import { clamp, ease } from './kit/maths.ts'
import { createRinging } from './ringing.ts'
import { createSand } from './sand.ts'

/** How far the bowl reaches inside its square, leaving room for the cushion. */
export const FILL = 0.42
/** The shadow and the stick are drawn on larger canvases, so they can reach past the square. */
export const SPILL = 1.6

export interface Stage {
  /** `angle` is where it was hit. Without one, the pattern stays as it's turned. */
  strike: (bowl: number, force: number, edge: number, angle?: number) => void
  /** The bowl grows louder by itself over so many seconds. */
  swell: (bowl: number, force: number, length: number) => void
  scatter: () => void
  /** Lets the pattern turn slowly by itself, in radians a second. */
  drift: (speed: number) => void
  dispose: () => void
}

interface Parts {
  still: HTMLCanvasElement
  grains: HTMLCanvasElement
  moving: HTMLCanvasElement
  hands: HTMLElement
}

/** The bowl itself: the metal, the sand on its plate, and the stick in the visitor's hand. */
export function createStage({ still, grains, moving, hands }: Parts, chosenRef: RefObject<number>, onTouch: () => void): Stage {
  const ctx = moving.getContext('2d')!
  const mouse = matchMedia('(hover: hover)')
  const ringing = createRinging()
  const sand = createSand(grains, Math.min(innerWidth, innerHeight) > 600 ? 22000 : 13000)
  let size = 0
  let ratio = 1
  let time = 0
  let turning = 0
  let slowTurn = 0
  const radius = () => (size / SPILL) * FILL

  // Open on a pattern that has already settled, so there is something to see before the first strike.
  sand.turn.fill(0)
  for (let i = 0; i < 260; i++) sand.step(chosenRef.current, [0.42, 0.2, 0, 0.13, 0], 0.03)

  const unfits = [
    fitCanvas(still, (width, _height, r) => {
      const paint = still.getContext('2d')!
      paint.setTransform(r, 0, 0, r, 0, 0)
      paint.clearRect(0, 0, width, width)
      paintBowl(paint, width / 2, width / 2, (width / SPILL) * FILL)
    }),
    fitCanvas(grains, (_width, _height, r) => sand.resize(r)),
    fitCanvas(moving, (width, _height, r) => {
      size = width
      ratio = r
    }),
  ]

  /** Where the stick is, in bowl widths from the middle, and what it is doing. */
  const stick = { x: 0, y: 0, shown: 0, lift: 1, down: false, inside: false, angle: 0, spin: 0, swept: 0, last: 0 }
  let lean = 0

  const at = (event: PointerEvent) => {
    const box = hands.getBoundingClientRect()
    const x = (event.clientX - box.left - box.width / 2) / (box.width * FILL)
    const y = (event.clientY - box.top - box.height / 2) / (box.width * FILL)
    return { x, y, r: Math.hypot(x, y), angle: Math.atan2(y, x) }
  }

  function strike(index: number, force: number, edge: number, angle?: number) {
    ringing.strike(index, force, edge)
    // The plate moves most where it was hit, so the pattern lines up with the blow.
    if (angle !== undefined) sand.turn.fill(angle)
  }

  const down = (event: PointerEvent) => {
    const spot = at(event)
    if (spot.r > 1.2 || stick.down) return
    if (event.pointerType !== 'mouse' || event.button === 0) {
      hands.setPointerCapture(event.pointerId)
      Object.assign(stick, { x: spot.x, y: spot.y, down: true, inside: true, angle: spot.angle, spin: 0, swept: 0, last: event.timeStamp })
      stick.shown = Math.max(stick.shown, 0.6)
      strike(chosenRef.current, 0.72, clamp((spot.r - 0.15) / 0.75), spot.angle)
      onTouch()
    }
  }
  const move = (event: PointerEvent) => {
    const spot = at(event)
    stick.inside = spot.r < 1.25 || stick.down
    stick.x = spot.x
    stick.y = spot.y
    if (!stick.down) return
    const turned = Math.atan2(Math.sin(spot.angle - stick.angle), Math.cos(spot.angle - stick.angle))
    const passed = Math.max(4, event.timeStamp - stick.last) / 1000
    stick.last = event.timeStamp
    stick.angle = spot.angle
    if (spot.r > 0.5) {
      stick.swept += Math.abs(turned)
      stick.spin = Math.max(stick.spin, Math.min(1, Math.abs(turned) / passed / 4.2))
    }
  }
  const up = () => {
    stick.down = false
    ringing.release()
  }
  const leave = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && !stick.down) stick.inside = false
  }
  hands.addEventListener('pointerdown', down)
  hands.addEventListener('pointermove', move)
  hands.addEventListener('pointerup', up)
  hands.addEventListener('pointercancel', up)
  hands.addEventListener('pointerleave', leave)

  function drawRim(level: number, index: number) {
    const R = radius()
    const { lobes } = bowls[index].partials[0]
    const swing = R * 0.034 * Math.min(1, level)
    const shown = Math.min(1, level * 1.6)
    ctx.save()
    ctx.translate(size / 2, size / 2)
    // The rim bends in and out faster than an eye can follow, so what shows is a blur between the two.
    for (const share of [1, 0.72, 0.4]) {
      ctx.beginPath()
      for (const phase of [-share, share]) {
        for (let i = 0; i <= 144; i++) {
          const a = (i / 144) * Math.PI * 2
          const r = R * 0.998 + swing * phase * Math.cos(lobes * (a - sand.turn[0]))
          if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
          else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
        }
        ctx.closePath()
      }
      ctx.fillStyle = `rgb(255 226 158 / ${0.3 * shown})`
      ctx.fill('evenodd')
    }
    ctx.restore()
  }

  const halt = eachFrame((dt) => {
    time += dt
    const index = chosenRef.current
    if (stick.down && stick.swept > 0.22) {
      ringing.rub(index, stick.spin, stick.angle, dt)
      // While the stick circles, the pattern turns with it and drags the sand along.
      const chase = Math.atan2(Math.sin(stick.angle - sand.turn[0]), Math.cos(stick.angle - sand.turn[0]))
      sand.turn.fill(sand.turn[0] + chase * (1 - Math.exp(-dt * 2.2)))
      stick.spin *= Math.exp(-dt * 3.2)
    }
    slowTurn = ease(slowTurn, turning, 0.8, dt)
    if (Math.abs(slowTurn) > 0.001) sand.turn.fill(sand.turn[0] + slowTurn * dt)
    ringing.step(dt)
    sand.step(index, ringing.loudOf(index), dt)
    sand.draw()

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, size, size)
    const level = ringing.levelOf(index)
    if (level > 0.01) drawRim(level, index)

    stick.shown = ease(stick.shown, stick.inside && (stick.down || mouse.matches) ? 1 : 0, 12, dt)
    stick.lift = ease(stick.lift, stick.down ? 0 : 1, 18, dt)
    if (stick.shown > 0.02) {
      const R = radius()
      const away = Math.PI * 0.3 + (stick.x > 0.35 ? 0.25 : 0) - (stick.y > 0.4 ? 0.5 : 0)
      lean = ease(lean, away, 6, dt)
      ctx.globalAlpha = stick.shown
      const shiver = stick.down && stick.spin > 0.1 ? Math.sin(time * 90) * 0.5 : 0
      paintStick(ctx, size / 2 + stick.x * R + shiver, size / 2 + stick.y * R - stick.lift * R * 0.05, lean, R, stick.lift)
      ctx.globalAlpha = 1
    }
  })

  return {
    strike,
    swell: ringing.swell,
    scatter: sand.scatter,
    drift(speed) {
      turning = speed
    },
    dispose() {
      halt()
      for (const unfit of unfits) unfit()
      sand.dispose()
      ringing.release()
      hands.removeEventListener('pointerdown', down)
      hands.removeEventListener('pointermove', move)
      hands.removeEventListener('pointerup', up)
      hands.removeEventListener('pointercancel', up)
      hands.removeEventListener('pointerleave', leave)
    },
  }
}
