import { bowls } from './bowls.ts'
import { clamp, ease } from './kit/maths.ts'
import { hiss, loopNoise, play, setUpSound, tone } from './kit/sound.ts'

setUpSound({ tail: 5.5, brightness: 0.28, session: 'playback' })

interface Bank {
  gains: GainNode[]
  stop: () => void
}

/**
 * Keeps track of how hard each part of each bowl is vibrating.
 * The sand and the speakers both follow these numbers, so what you see is what you hear.
 */
export function createRinging() {
  const loud = bowls.map(({ partials }) => partials.map(() => 0))
  const banks: Array<Bank | null> = bowls.map(() => null)
  let friction: { level: GainNode; tone: BiquadFilterNode } | null = null
  let rubbing = -1

  /** The oscillators for a bowl. They start when it is first struck and stop once it is silent. */
  function bank(index: number) {
    if (!banks[index]) {
      play((desk) => {
        const { ctx, fx, room } = desk
        const out = ctx.createGain()
        const send = ctx.createGain()
        send.gain.value = 0.55
        out.connect(fx)
        out.connect(send).connect(room)
        const oscillators: OscillatorNode[] = []
        const gains = bowls[index].partials.map(({ ratio, split }) => {
          const level = ctx.createGain()
          level.gain.value = 0
          level.connect(out)
          for (const side of [-1, 1]) {
            const osc = ctx.createOscillator()
            osc.frequency.value = bowls[index].freq * ratio + (side * split) / 2
            const pan = ctx.createStereoPanner()
            pan.pan.value = side * 0.35
            const half = ctx.createGain()
            half.gain.value = 0.5
            osc.connect(half).connect(pan).connect(level)
            osc.start()
            oscillators.push(osc)
          }
          return level
        })
        banks[index] = {
          gains,
          stop: () => {
            oscillators.forEach((osc) => osc.stop())
            out.disconnect()
            send.disconnect()
          },
        }
      })
    }
    return banks[index]
  }

  /** `edge` is 1 at the rim, which wakes the high notes, and 0 in the middle, which does not. */
  function strike(index: number, force: number, edge: number) {
    const { partials, freq } = bowls[index]
    partials.forEach((_, i) => {
      const share = i === 0 ? 1 : (0.25 + edge * 0.75) ** (1 + i * 0.3)
      loud[index][i] = Math.min(1.25, loud[index][i] * 0.75 + force * share)
    })
    const sounding = bank(index)
    play((desk) => {
      const now = desk.ctx.currentTime
      sounding?.gains.forEach(({ gain }, i) => {
        const { level, ring } = partials[i]
        gain.cancelScheduledValues(now)
        gain.setTargetAtTime(loud[index][i] * level, now, 0.004 + i * 0.0005)
        gain.setTargetAtTime(0, now + 0.03, ring)
      })
      // The soft knock of the mallet itself.
      tone(desk, { freq: freq * 0.5, to: freq * 0.36, gain: 0.1 * force, attack: 0.002, decay: 0.07 })
      hiss(desk, { colour: 'pink', filter: 'lowpass', freq: 500 + edge * 1700, gain: 0.3 * force, attack: 0.002, decay: 0.035, room: 0.3 })
    })
  }

  /** Circling the rim feeds the lowest notes a little at a time. `speed` is 0 to 1. */
  function rub(index: number, speed: number, angle: number, dt: number) {
    if (rubbing !== index) release()
    rubbing = index
    const { partials } = bowls[index]
    const drive = [0.95, 0.42, 0.06, 0, 0]
    const sounding = bank(index)
    partials.forEach((_, i) => {
      const target = Math.max(drive[i] * speed, loud[index][i] * Math.exp(-dt / partials[i].ring))
      loud[index][i] = ease(loud[index][i], target, 1.1, dt)
    })
    play((desk) => {
      const now = desk.ctx.currentTime
      // The still points of the rim turn with the stick, so the sound swells twice each time round.
      const swell = 1 + 0.16 * Math.cos(2 * angle) * speed
      sounding?.gains.forEach(({ gain }, i) => gain.setTargetAtTime(loud[index][i] * partials[i].level * swell, now, 0.06))
      if (!friction) {
        const colour = desk.ctx.createBiquadFilter()
        colour.type = 'bandpass'
        colour.Q.value = 1.1
        const level = desk.ctx.createGain()
        level.gain.value = 0
        loopNoise(desk, 'pink').connect(colour).connect(level).connect(desk.fx)
        friction = { level, tone: colour }
      }
      friction.tone.frequency.setTargetAtTime(900 + speed * 900, now, 0.1)
      friction.level.gain.setTargetAtTime(0.045 * speed, now, 0.08)
    })
  }

  function release() {
    if (rubbing < 0) return
    const index = rubbing
    rubbing = -1
    play(({ ctx }) => {
      friction?.level.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
      banks[index]?.gains.forEach(({ gain }, i) => gain.setTargetAtTime(0, ctx.currentTime, bowls[index].partials[i].ring))
    })
  }

  function step(dt: number) {
    loud.forEach((parts, index) => {
      if (index === rubbing) return
      let total = 0
      parts.forEach((value, i) => {
        parts[i] = value * Math.exp(-dt / bowls[index].partials[i].ring)
        total += parts[i]
      })
      if (total < 0.0006 && banks[index]) {
        banks[index].stop()
        banks[index] = null
      }
    })
  }

  return { strike, rub, release, step, loudOf: (index: number) => loud[index], levelOf: (index: number) => clamp(loud[index][0] + loud[index][1] * 0.6) }
}

export type Ringing = ReturnType<typeof createRinging>
