import { bowls } from './bowls.ts'
import { clamp, ease } from './kit/maths.ts'
import { hiss, loopNoise, play, setUpSound, tone } from './kit/sound.ts'

// It goes on when the page is out of sight, so a phone can be put down.
setUpSound({ tail: 7.5, brightness: 0.17, session: 'playback', background: true })

/** Seconds for each part of the sound to open up. A padded mallet wakes a bowl, it doesn't hit it. */
const BLOOM = [0.055, 0.03, 0.016, 0.01, 0.008]

/** Which parts of a bowl a stick going round its rim can feed. */
const DRIVE = [1, 0.34, 0.03, 0, 0]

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
  /** A bowl that sings by itself for a while, as if somebody were circling it. */
  let swelling: { index: number; force: number; age: number; length: number } | null = null

  /** The oscillators for a bowl. They start when it is first struck and stop once it is silent. */
  function bank(index: number) {
    if (!banks[index]) {
      play((desk) => {
        const { ctx, fx, room } = desk
        const out = ctx.createGain()
        out.gain.value = 0.72
        const veil = ctx.createBiquadFilter()
        veil.type = 'lowpass'
        veil.frequency.value = 1500
        veil.Q.value = 0.2
        const send = ctx.createGain()
        send.gain.value = 0.7
        out.connect(veil).connect(fx)
        veil.connect(send).connect(room)
        const oscillators: OscillatorNode[] = []
        const gains = bowls[index].partials.map(({ ratio, split }) => {
          const level = ctx.createGain()
          level.gain.value = 0
          level.connect(out)
          for (const side of [-1, 1]) {
            const osc = ctx.createOscillator()
            osc.frequency.value = bowls[index].freq * ratio + (side * split) / 2
            const pan = ctx.createStereoPanner()
            pan.pan.value = side * 0.45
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
            veil.disconnect()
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
      const share = i === 0 ? 1 : (0.3 + edge * 0.7) ** (1 + i * 0.4) * force ** (i * 0.35)
      loud[index][i] = Math.min(1.25, loud[index][i] * 0.75 + force * share)
    })
    const sounding = bank(index)
    play((desk) => {
      const now = desk.ctx.currentTime
      sounding?.gains.forEach(({ gain }, i) => {
        const { level, ring } = partials[i]
        gain.cancelScheduledValues(now)
        gain.setTargetAtTime(loud[index][i] * level, now, BLOOM[i])
        gain.setTargetAtTime(0, now + BLOOM[i] * 5, ring)
      })
      // The felt itself: more of a breath than a knock.
      tone(desk, { freq: freq * 0.5, to: freq * 0.42, gain: 0.07 * force, attack: 0.02, decay: 0.24, room: 0.4 })
      hiss(desk, { colour: 'pink', filter: 'lowpass', freq: 240 + edge * 320, gain: 0.16 * force, attack: 0.012, decay: 0.09, room: 0.4 })
    })
  }

  /** The bowl grows louder over `length` seconds, and then rings on by itself. */
  function swell(index: number, force: number, length: number) {
    const { partials } = bowls[index]
    const sounding = bank(index)
    swelling = { index, force, age: 0, length }
    play((desk) => {
      const now = desk.ctx.currentTime
      sounding?.gains.forEach(({ gain }, i) => {
        gain.cancelScheduledValues(now)
        gain.setTargetAtTime(force * DRIVE[i] * partials[i].level, now, length / 2.2)
        gain.setTargetAtTime(0, now + length, partials[i].ring * 0.5)
      })
    })
  }

  /** Circling the rim feeds the lowest notes a little at a time. `speed` is 0 to 1. */
  function rub(index: number, speed: number, angle: number, dt: number) {
    if (rubbing !== index) release()
    rubbing = index
    const { partials } = bowls[index]
    const sounding = bank(index)
    partials.forEach((_, i) => {
      const target = Math.max(DRIVE[i] * speed, loud[index][i] * Math.exp(-dt / partials[i].ring))
      loud[index][i] = ease(loud[index][i], target, 1.1, dt)
    })
    play((desk) => {
      const now = desk.ctx.currentTime
      // The still points of the rim turn with the stick, so the sound swells twice each time round.
      const sway = 1 + 0.12 * Math.cos(2 * angle) * speed
      sounding?.gains.forEach(({ gain }, i) => gain.setTargetAtTime(loud[index][i] * partials[i].level * sway, now, 0.12))
      if (!friction) {
        const colour = desk.ctx.createBiquadFilter()
        colour.type = 'bandpass'
        colour.Q.value = 0.8
        const level = desk.ctx.createGain()
        level.gain.value = 0
        loopNoise(desk, 'pink').connect(colour).connect(level).connect(desk.fx)
        friction = { level, tone: colour }
      }
      friction.tone.frequency.setTargetAtTime(420 + speed * 380, now, 0.2)
      friction.level.gain.setTargetAtTime(0.022 * speed, now, 0.15)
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
    if (swelling) {
      const { index, force, length } = swelling
      swelling.age += dt
      loud[index].forEach((value, i) => (loud[index][i] = Math.max(value, value + (force * DRIVE[i] - value) * (1 - Math.exp((-dt * 2.2) / length)))))
      if (swelling.age >= length) swelling = null
    }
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

  return { strike, swell, rub, release, step, loudOf: (index: number) => loud[index], levelOf: (index: number) => clamp(loud[index][0] + loud[index][1] * 0.6) }
}

export type Ringing = ReturnType<typeof createRinging>
