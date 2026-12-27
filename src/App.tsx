import { useCallback, useEffect, useRef, useState } from 'react'
import { paintBowl, paintStick, PLATE } from './art.ts'
import { bowls } from './bowls.ts'
import { Bar } from './kit/Bar.tsx'
import { eachFrame, fitCanvas } from './kit/frame.ts'
import { Icon } from './kit/Icon.tsx'
import { between, clamp, ease } from './kit/maths.ts'
import { createRinging, type Ringing } from './ringing.ts'
import { createSand } from './sand.ts'

/** How far the bowl sits inside its square, leaving room for the cushion. */
const FILL = 0.42
/** The shadow and the stick are drawn on larger canvases, so they can reach past the square. */
const SPILL = 1.6

interface Stage {
  ringing: Ringing
  strike: (bowl: number, force: number, edge: number, angle: number) => void
  scatter: () => void
}

export default function App() {
  const still = useRef<HTMLCanvasElement>(null)
  const grains = useRef<HTMLCanvasElement>(null)
  const moving = useRef<HTMLCanvasElement>(null)
  const hit = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage>(null)
  const chosen = useRef(2)
  const [bowl, setBowl] = useState(2)
  const [alone, setAlone] = useState(false)
  const [touched, setTouched] = useState(false)

  const choose = useCallback((index: number) => {
    chosen.current = index
    setBowl(index)
  }, [])

  useEffect(() => {
    const top = hit.current!
    const ctx = moving.current!.getContext('2d')!
    const ringing = createRinging()
    const roomy = Math.min(innerWidth, innerHeight) > 600
    const sand = createSand(grains.current!, roomy ? 22000 : 13000)
    let size = 0
    let ratio = 1
    let time = 0
    const radius = () => (size / SPILL) * FILL

    // Open on a pattern that has already settled, so there is something to see before the first strike.
    sand.turn.fill(0)
    for (let i = 0; i < 260; i++) sand.step(chosen.current, [0.42, 0.2, 0, 0.13, 0], 0.03)

    const unfits = [
      fitCanvas(still.current!, (width, _height, r) => {
        const paint = still.current!.getContext('2d')!
        paint.setTransform(r, 0, 0, r, 0, 0)
        paint.clearRect(0, 0, width, width)
        paintBowl(paint, width / 2, width / 2, (width / SPILL) * FILL)
      }),
      fitCanvas(grains.current!, (_width, _height, r) => sand.resize(r)),
      fitCanvas(moving.current!, (width, _height, r) => {
        size = width
        ratio = r
      }),
    ]

    /** Where the stick is, in bowl widths from the middle, and what it is doing. */
    const stick = { x: 0, y: 0, shown: 0, lift: 1, down: false, inside: false, angle: 0, spin: 0, swept: 0, last: 0 }
    let lean = 0

    const at = (event: PointerEvent) => {
      const box = top.getBoundingClientRect()
      const x = (event.clientX - box.left - box.width / 2) / (box.width * FILL)
      const y = (event.clientY - box.top - box.height / 2) / (box.width * FILL)
      return { x, y, r: Math.hypot(x, y), angle: Math.atan2(y, x) }
    }

    function strike(index: number, force: number, edge: number, angle: number) {
      ringing.strike(index, force, edge)
      // The plate moves most where it was hit, so the pattern lines up with the blow.
      sand.turn.fill(angle)
    }
    stage.current = { ringing, strike, scatter: sand.scatter }

    const down = (event: PointerEvent) => {
      const spot = at(event)
      if (spot.r > 1.2) return
      if (event.pointerType !== 'mouse' || event.button === 0) {
        top.setPointerCapture(event.pointerId)
        Object.assign(stick, { x: spot.x, y: spot.y, down: true, inside: true, angle: spot.angle, spin: 0, swept: 0, last: event.timeStamp })
        stick.shown = Math.max(stick.shown, 0.6)
        strike(chosen.current, 0.72, clamp((spot.r - 0.15) / 0.75), spot.angle)
        setTouched(true)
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
    top.addEventListener('pointerdown', down)
    top.addEventListener('pointermove', move)
    top.addEventListener('pointerup', up)
    top.addEventListener('pointercancel', up)
    top.addEventListener('pointerleave', leave)

    function drawRim(level: number, index: number) {
      const R = radius()
      const { lobes } = bowls[index].partials[0]
      const swing = R * 0.034 * Math.min(1, level)
      ctx.save()
      ctx.translate(size / 2, size / 2)
      ctx.lineWidth = Math.max(1, R * 0.007)
      // The rim bends in and out faster than an eye can follow, so what shows is a blur between the two.
      for (const phase of [-1, -0.5, 0.5, 1]) {
        ctx.strokeStyle = `rgb(255 233 176 / ${(0.24 + 0.5 * Math.abs(phase)) * Math.min(1, level * 1.6)})`
        ctx.beginPath()
        for (let i = 0; i <= 180; i++) {
          const a = (i / 180) * Math.PI * 2
          const r = R * 1.006 + swing * phase * Math.cos(lobes * (a - sand.turn[0]))
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
        }
        ctx.stroke()
      }
      ctx.restore()
    }

    const halt = eachFrame((dt) => {
      time += dt
      const index = chosen.current
      if (stick.down && stick.swept > 0.22) {
        ringing.rub(index, stick.spin, stick.angle, dt)
        // While the stick circles, the pattern turns with it and drags the sand along.
        const chase = Math.atan2(Math.sin(stick.angle - sand.turn[0]), Math.cos(stick.angle - sand.turn[0]))
        sand.turn.fill(sand.turn[0] + chase * (1 - Math.exp(-dt * 2.2)))
        stick.spin *= Math.exp(-dt * 3.2)
      }
      ringing.step(dt)
      const loud = ringing.loudOf(index)
      sand.step(index, loud, dt)
      sand.draw()

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, size, size)
      const level = ringing.levelOf(index)
      if (level > 0.01) drawRim(level, index)

      stick.shown = ease(stick.shown, stick.inside && (stick.down || matchMedia('(hover: hover)').matches) ? 1 : 0, 12, dt)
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

    return () => {
      halt()
      unfits.forEach((unfit) => unfit())
      sand.dispose()
      ringing.release()
      top.removeEventListener('pointerdown', down)
      top.removeEventListener('pointermove', move)
      top.removeEventListener('pointerup', up)
      top.removeEventListener('pointercancel', up)
      top.removeEventListener('pointerleave', leave)
    }
  }, [])

  const ring = useCallback(
    (index: number, force = 0.72) => {
      choose(index)
      stage.current?.strike(index, force, between(Math.random, 0.55, 1), Math.random() * Math.PI * 2)
    },
    [choose],
  )

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      const index = Number(event.key) - 1
      if (bowls[index]) ring(index)
      else if (event.key === ' ' && !(event.target as HTMLElement).closest('button, a')) {
        event.preventDefault()
        ring(chosen.current)
      }
    }
    addEventListener('keydown', press)
    return () => removeEventListener('keydown', press)
  }, [ring])

  // Left alone, it plays slowly, and never quite the same way twice.
  useEffect(() => {
    if (!alone) return
    let timer = 0
    const next = () => {
      const here = chosen.current
      const step = Math.round(between(Math.random, -2.4, 2.4))
      ring(clamp(here + (step || 1), 0, bowls.length - 1), between(Math.random, 0.34, 0.66))
      timer = window.setTimeout(next, between(Math.random, 3400, 8200))
    }
    next()
    return () => clearTimeout(timer)
  }, [alone, ring])

  return (
    <div className="page">
      <Bar name="Singing Bowl" />

      <main>
        <div className="bowl">
          <canvas ref={still} className="spill" aria-hidden="true" />
          <canvas ref={grains} className="grains" style={{ inset: `${50 - FILL * PLATE * 100}%`, width: `${FILL * PLATE * 200}%`, height: `${FILL * PLATE * 200}%` }} aria-hidden="true" />
          <canvas ref={moving} className="spill" aria-hidden="true" />
          <div ref={hit} className="hands" role="img" aria-label="A brass bowl seen from above, with sand on the plate inside it. Press the number keys 1 to 7 to strike a bowl." />
        </div>

        <div className="panel">
          <p className="hint" data-done={touched || undefined}>
            Tap the bowl. Then hold and circle the rim until it sings.
          </p>
          <div className="row" role="group" aria-label="Bowls, largest first">
            {bowls.map(({ note, freq, size }, index) => (
              <button key={index} type="button" className="pick" aria-pressed={bowl === index} aria-label={`Bowl ${index + 1}, ${note}, ${Math.round(freq)} hertz`} onClick={() => ring(index)}>
                <span style={{ '--size': size } as React.CSSProperties} />
              </button>
            ))}
          </div>
          <p className="note">
            {bowls[bowl].note}, {Math.round(bowls[bowl].freq)} Hz
          </p>
          <div className="actions">
            <button type="button" className="button" onClick={() => stage.current?.scatter()}>
              Scatter the sand
            </button>
            <button type="button" className="button" aria-pressed={alone} onClick={() => setAlone(!alone)}>
              <Icon name={alone ? 'pause' : 'play'} /> {alone ? 'Stop playing' : 'Play by itself'}
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}
