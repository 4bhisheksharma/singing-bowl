import { useEffect, useState, type ReactNode } from 'react'

/** Seconds in and seconds out. A longer breath out is the part that calms. */
export const IN = 4
export const OUT = 6
const BREATH = IN + OUT
/** A moment to sit down before the first breath. */
const SETTLE = 3
/** Seconds between the strikes that end it. */
const LAST = 5

export type Phase = 'ready' | 'in' | 'out' | 'end'

const spoken: Record<number, string> = { 2: 'two', 5: 'five', 10: 'ten', 20: 'twenty' }

interface Props {
  minutes: number
  /** Called each time the breath turns, and three times at the end. */
  onTurn: (phase: Phase, count: number) => void
  children: ReactNode
}

/** Keeps time for a few minutes of slow breathing. */
export function Breathing({ minutes, onTurn, children }: Props) {
  const [now, setNow] = useState<{ phase: Phase; breath: number }>({ phase: 'ready', breath: 0 })

  useEffect(() => {
    const total = (minutes * 60) / BREATH
    const start = performance.now() + SETTLE * 1000
    let timer = 0
    const ring = (count: number) => {
      onTurn('end', count)
      if (count < 2) timer = window.setTimeout(ring, LAST * 1000, count + 1)
    }
    const beat = () => {
      // Always read from the clock, so a phone that dozed off for a while doesn't hurry to catch up.
      const passed = (performance.now() - start) / 1000 + 0.03
      const breath = Math.max(0, Math.floor(passed / BREATH))
      if (breath >= total) {
        setNow({ phase: 'end', breath })
        ring(0)
        return
      }
      const phase = passed % BREATH < IN ? 'in' : 'out'
      setNow({ phase, breath })
      onTurn(phase, breath)
      timer = window.setTimeout(beat, (breath * BREATH + (phase === 'in' ? IN : BREATH) - passed + 0.03) * 1000)
    }
    timer = window.setTimeout(beat, SETTLE * 1000)
    onTurn('ready', 0)
    return () => clearTimeout(timer)
  }, [minutes, onTurn])

  // The screen stays on. Not every browser can do this, and none has to.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let over = false
    const hold = async () => {
      if (document.hidden || !('wakeLock' in navigator)) return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (over) void lock.release()
      } catch {
        // Low battery, most likely.
      }
    }
    void hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      over = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [])

  const left = minutes - Math.floor((now.breath * BREATH) / 60)
  return (
    <div className="breathing" data-phase={now.phase}>
      <p className="breath" role={now.phase === 'end' ? 'status' : undefined}>
        {now.phase === 'ready' ? 'Sit comfortably' : now.phase === 'in' ? 'Breathe in' : now.phase === 'out' ? 'Breathe out' : `That was ${spoken[minutes]} minutes`}
      </p>
      <p className="note">{now.phase === 'end' ? 'Take your time getting up.' : `${left} ${left === 1 ? 'minute' : 'minutes'} left`}</p>
      {children}
    </div>
  )
}
