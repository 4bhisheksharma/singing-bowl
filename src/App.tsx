import { useCallback, useEffect, useRef, useState } from 'react'
import { places, sigh, surround, type Around } from './air.ts'
import { PLATE } from './art.ts'
import { bowls } from './bowls.ts'
import { Breathing, IN, OUT, type Phase } from './Breathing.tsx'
import { Bar } from './kit/Bar.tsx'
import { Icon } from './kit/Icon.tsx'
import { between, clamp } from './kit/maths.ts'
import { recall, remember } from './kit/memory.ts'
import { Sheet } from './kit/Sheet.tsx'
import { Room } from './Room.tsx'
import { createStage, FILL, type Stage } from './stage.ts'

/** Which bowl swells on the way in, and which one answers on the way out. */
const breaths = [[2, 0], [4, 2], [3, 0], [5, 2], [2, 1], [3, 0]] as const

const lengths = [2, 5, 10, 20]

export default function App() {
  const still = useRef<HTMLCanvasElement>(null)
  const grains = useRef<HTMLCanvasElement>(null)
  const moving = useRef<HTMLCanvasElement>(null)
  const hands = useRef<HTMLDivElement>(null)
  const square = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const begin = useRef<HTMLButtonElement>(null)
  const stop = useRef<HTMLButtonElement>(null)
  const stage = useRef<Stage>(null)
  const chosen = useRef(2)
  const [bowl, setBowl] = useState(2)
  const [alone, setAlone] = useState(false)
  const [touched, setTouched] = useState(false)
  const [around, setAround] = useState<Around>(() => {
    const saved = recall<Around>('singing-bowl-around', 'stream')
    return places.some(({ id }) => id === saved) ? saved : 'stream'
  })
  const [minutes, setMinutes] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [sheet, setSheet] = useState<'around' | 'breathe' | 'about' | null>(null)

  const choose = useCallback((index: number) => {
    chosen.current = index
    setBowl(index)
  }, [])

  useEffect(() => {
    const made = createStage({ still: still.current!, grains: grains.current!, moving: moving.current!, hands: hands.current! }, chosen, () => setTouched(true))
    stage.current = made
    return made.dispose
  }, [])

  useEffect(() => surround(around), [around])

  // By now the sheet has closed, and given the focus back to a button that can't be used while breathing.
  useEffect(() => {
    if (minutes) stop.current?.focus()
  }, [minutes])

  const ring = useCallback(
    (index: number, force = 0.72) => {
      choose(index)
      stage.current?.strike(index, force, between(Math.random, 0.55, 1), Math.random() * Math.PI * 2)
    },
    [choose],
  )

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || (event.target as HTMLElement).closest('dialog')) return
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
      ring(clamp(here + (step || 1), 0, bowls.length - 1), between(Math.random, 0.34, 0.62))
      timer = window.setTimeout(next, between(Math.random, 4200, 9000))
    }
    next()
    return () => clearTimeout(timer)
  }, [alone, ring])

  const turn = useCallback(
    (next: Phase, count: number) => {
      setPhase(next)
      const [up, down] = breaths[Math.floor(count / 2) % breaths.length]
      if (next === 'in') {
        choose(up)
        stage.current?.swell(up, 0.85, IN)
        sigh(true, IN)
      } else if (next === 'out') {
        stage.current?.strike(down, 0.3, 0.1)
        sigh(false, OUT)
      } else if (next === 'end') {
        choose(2)
        stage.current?.strike(2, 0.5 - count * 0.1, 0.2)
      }
    },
    [choose],
  )

  function sitDown(length: number) {
    setSheet(null)
    setAlone(false)
    setTouched(true)
    setPhase('ready')
    setMinutes(length)
    stage.current?.drift(0.05)
  }

  function getUp() {
    setMinutes(0)
    stage.current?.drift(0)
    // The button that was pressed is gone, so the keyboard goes back to where this began.
    requestAnimationFrame(() => begin.current?.focus())
  }

  const place = places.find(({ id }) => id === around)!

  return (
    <div className="page" data-breath={minutes ? phase : undefined}>
      <Room bowlRef={square} wordsRef={panel} />

      <Bar name="Singing Bowl">
        <button type="button" className="tool" aria-label={`Around you: ${place.name}`} title="What you hear around you" onClick={() => setSheet('around')}>
          <Icon name="waves" />
        </button>
        <button type="button" className="tool" aria-label="About the bowls" title="About the bowls" onClick={() => setSheet('about')}>
          <Icon name="help" />
        </button>
      </Bar>

      <main>
        <div ref={square} className="bowl">
          <canvas ref={still} className="spill" aria-hidden="true" />
          <canvas ref={grains} className="grains" style={{ inset: `${50 - FILL * PLATE * 100}%`, width: `${FILL * PLATE * 200}%`, height: `${FILL * PLATE * 200}%` }} aria-hidden="true" />
          <canvas ref={moving} className="spill" aria-hidden="true" />
          <div ref={hands} className="hands" role="img" aria-label="A brass bowl seen from above, with sand on the plate inside it. Press the number keys 1 to 7 to strike a bowl." />
        </div>

        <div className="lower">
          <div ref={panel} className="panel" inert={minutes > 0}>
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
              <button ref={begin} type="button" className="button main" onClick={() => setSheet('breathe')}>
                Breathe
              </button>
              <button type="button" className="button" aria-pressed={alone} onClick={() => setAlone(!alone)}>
                <Icon name={alone ? 'pause' : 'play'} /> {alone ? 'Stop' : 'Let it play'}
              </button>
              <button type="button" className="button round" aria-label="Scatter the sand" title="Scatter the sand" onClick={() => stage.current?.scatter()}>
                <Icon name="sand" />
              </button>
            </div>
          </div>

          {minutes > 0 && (
            <Breathing minutes={minutes} onTurn={turn}>
              <button ref={stop} type="button" className="button" onClick={getUp}>
                {phase === 'end' ? 'Done' : 'Stop'}
              </button>
            </Breathing>
          )}
        </div>
      </main>

      <Sheet open={sheet === 'breathe'} title="Breathe with the bowl" onClose={() => setSheet(null)}>
        <p>Breathe in while the bowl grows louder, and out while it fades: four seconds in, six seconds out.</p>
        <p>You can close your eyes. The sound keeps the pace, and three soft strikes tell you when it’s over.</p>
        <div className="lengths">
          {lengths.map((length) => (
            <button key={length} type="button" className="length" onClick={() => sitDown(length)}>
              <b>{length}</b> minutes
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'around'} title="Around you" onClose={() => setSheet(null)}>
        <ul className="places">
          {places.map(({ id, name, about }) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={around === id}
                onClick={() => {
                  setAround(id)
                  remember('singing-bowl-around', id)
                }}
              >
                <span>
                  <b>{name}</b>
                  {about}
                </span>
                {around === id && <Icon name="check" />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet open={sheet === 'about'} title="About the bowls" onClose={() => setSheet(null)}>
        <h3>Strike</h3>
        <p>Tap the bowl. Near the rim it wakes the high notes too. In the middle it stays low.</p>
        <h3>Sing</h3>
        <p>Hold the stick against the rim and go round slowly. The bowl grows louder the longer you circle.</p>
        <h3>The sand</h3>
        <p>Where the plate shakes, the sand is thrown off. Where it stays still, the sand gathers. Each bowl shakes in its own way, so each one draws its own pattern, and the pattern changes as the high notes fade.</p>
        <p>Ernst Chladni showed this to audiences in the 1780s, with a brass plate and a violin bow.</p>
        <h3 className="keys-title">Keys</h3>
        <p className="keys">1 to 7 strike the bowls. The space bar strikes the same one again.</p>
      </Sheet>
    </div>
  )
}
