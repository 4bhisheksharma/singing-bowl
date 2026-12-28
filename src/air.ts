import { between } from './kit/maths.ts'
import { soothe } from './kit/music.ts'
import { bird, breeze, brook, crickets, sea } from './kit/nature.ts'
import { everyBeat, loopNoise, noiseBuffer, place, play, whenSoundStarts, type Desk } from './kit/sound.ts'

/** What can be heard around the bowl. */
export const places = [
  { id: 'stream', name: 'A stream', about: 'Water over stones, and a bird now and then' },
  { id: 'rain', name: 'Rain', about: 'Falling on leaves outside an open window' },
  { id: 'night', name: 'Night', about: 'Crickets in the grass and a little wind' },
  { id: 'sea', name: 'The sea', about: 'Slow waves on a long beach' },
  { id: 'hum', name: 'A low hum', about: 'One note, held very quietly' },
  { id: 'silence', name: 'Silence', about: 'Only the bowls' },
] as const

export type Around = (typeof places)[number]['id']

interface Quiet {
  stop: () => void
}

/** Rain on leaves: a dark, even hush, and single drops close by. */
function rain(desk: Desk): Quiet {
  const { ctx } = desk
  const level = ctx.createGain()
  level.gain.setValueAtTime(0, ctx.currentTime)
  level.gain.linearRampToValueAtTime(1, ctx.currentTime + 4)
  level.connect(desk.bed)
  const sources = ([
    ['pink', 'lowpass', 900, 0.1, -0.5],
    ['pink', 'lowpass', 1300, 0.07, 0.5],
    ['brown', 'lowpass', 240, 0.09, 0],
  ] as const).map(([colour, type, freq, gain, side]) => {
    const source = loopNoise(desk, colour)
    const soft = ctx.createBiquadFilter()
    soft.type = type
    soft.frequency.value = freq
    soft.Q.value = 0.2
    const much = ctx.createGain()
    much.gain.value = gain
    const pan = ctx.createStereoPanner()
    pan.pan.value = side
    source.connect(soft).connect(much).connect(pan).connect(level)
    return source
  })
  const drops = everyBeat(
    desk,
    () => between(Math.random, 0.09, 0.42),
    (when) => {
      // A drop is a tiny round blip, not a click.
      const freq = between(Math.random, 420, 980)
      const osc = ctx.createOscillator()
      osc.frequency.setValueAtTime(freq, when)
      osc.frequency.exponentialRampToValueAtTime(freq * 1.3, when + 0.05)
      const env = ctx.createGain()
      env.gain.setValueAtTime(0, when)
      env.gain.linearRampToValueAtTime(between(Math.random, 0.003, 0.011), when + 0.009)
      env.gain.setTargetAtTime(0, when + 0.012, 0.022)
      osc.connect(env)
      place(desk, env, { out: level, pan: between(Math.random, -0.9, 0.9), room: 0.5 })
      osc.start(when)
      osc.stop(when + 0.16)
    },
  )
  return {
    stop() {
      drops()
      level.gain.cancelScheduledValues(ctx.currentTime)
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.5)
      setTimeout(() => {
        for (const source of sources) source.stop()
        level.disconnect()
      }, 2600)
    },
  }
}

/** Turns one of the beds down before it stops, so nothing is ever cut off. */
function fading(desk: Desk, bed: { gain: AudioParam; stop: () => void }): Quiet {
  return {
    stop() {
      const now = desk.ctx.currentTime
      bed.gain.cancelScheduledValues(now)
      bed.gain.setTargetAtTime(0, now, 0.5)
      setTimeout(bed.stop, 2600)
    },
  }
}

/** F, two octaves down: every bowl belongs to its scale. */
const HOME = -28

/** Two notes that lean in and out. Under the bowls you feel it more than you hear it. */
const hum = (desk: Desk, gain: number): Quiet => soothe(desk, { root: HOME + 12, chords: [[0, 7, 12], [0, 7, 14], [0, 9, 12], [0, 7, 9]], slow: 12, gain: 0.016 * gain, hum: 0.05 * gain, air: 0, open: 0.24 })

function birds(desk: Desk): Quiet {
  const stop = everyBeat(
    desk,
    () => between(Math.random, 9, 22),
    (when, count) => {
      if (count) bird(desk, (['dove', 'thrush', 'cuckoo'] as const)[count % 3], { when, gain: 0.008, room: 1.6 })
    },
  )
  return { stop }
}

const beds: Record<Around, (desk: Desk) => Quiet[]> = {
  stream: (desk) => [fading(desk, brook(desk, { gain: 0.075, room: 0.2 })), birds(desk), hum(desk, 0.55)],
  rain: (desk) => [rain(desk), hum(desk, 0.55)],
  night: (desk) => [fading(desk, crickets(desk, { gain: 0.006, room: 0.5 })), fading(desk, breeze(desk, { gain: 0.05 }, 300)), hum(desk, 0.55)],
  sea: (desk) => [fading(desk, sea(desk, { gain: 0.5 })), hum(desk, 0.4)],
  hum: (desk) => [hum(desk, 1)],
  silence: () => [],
}

/** Starts the surroundings as soon as sound is allowed. Returns a way to stop them. */
export function surround(around: Around) {
  return whenSoundStarts((desk) => {
    // Made here once, so the first note doesn't have to wait for it.
    noiseBuffer(desk.ctx, 'pink')
    const parts = beds[around](desk)
    return () => {
      for (const part of parts) part.stop()
    }
  })
}

/** One breath of air, in or out, so the pace can be followed with closed eyes. */
export function sigh(inward: boolean, seconds: number) {
  play((desk) => {
    const { ctx } = desk
    const now = ctx.currentTime + 0.02
    const source = loopNoise(desk, 'pink')
    const mouth = ctx.createBiquadFilter()
    mouth.type = 'bandpass'
    mouth.Q.value = 0.7
    mouth.frequency.setValueAtTime(inward ? 260 : 620, now)
    mouth.frequency.linearRampToValueAtTime(inward ? 640 : 210, now + seconds)
    const env = ctx.createGain()
    env.gain.value = 0
    env.gain.setValueCurveAtTime(
      Float32Array.from({ length: 65 }, (_, i) => 0.05 * Math.sin(Math.PI * (i / 64) ** (inward ? 1.5 : 0.62)) ** 2),
      now,
      seconds,
    )
    source.connect(mouth).connect(env)
    place(desk, env, { out: desk.bed, room: 0.7 })
    source.stop(now + seconds + 0.1)
  })
}
