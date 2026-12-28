export interface Partial {
  /** Pitch compared with the bowl's lowest note. */
  ratio: number
  /** A bowl is never perfectly round, so each note is really two, this many hertz apart. That is the wobble you hear. */
  split: number
  /** Seconds for the note to fall to about a third. */
  ring: number
  level: number
  /** How many times the shape repeats around the rim, and how tightly it is packed towards the middle. */
  lobes: number
  reach: number
}

export interface Bowl {
  note: string
  freq: number
  /** Size of its button, compared with the largest. */
  size: number
  partials: Partial[]
}

/** The overtones of a real bowl do not sit in a neat series the way a string's do. These are heavy bowls, so the low notes last. */
const voice = [
  { ratio: 1, split: 0.36, ring: 13, level: 0.25 },
  { ratio: 2.76, split: 0.74, ring: 7.5, level: 0.095 },
  { ratio: 5.14, split: 1.3, ring: 3.4, level: 0.022 },
  { ratio: 8.1, split: 2.1, ring: 1.7, level: 0.006 },
  { ratio: 11.5, split: 3, ring: 0.9, level: 0.002 },
]

type Shape = [lobes: number, reach: number]

/** Each shape is a way a round plate can vibrate with a free edge. The second number is a root of J'ₙ. */
const make = (note: string, freq: number, size: number, shapes: Shape[]): Bowl => ({
  note,
  freq,
  size,
  partials: voice.map((part, i) => ({
    ...part,
    split: part.split * (freq / 220) ** 0.5,
    ring: part.ring * (220 / freq) ** 0.35,
    // The upper notes of a small bowl are high enough to be sharp, so they stay further back.
    level: part.level * (i ? (190 / freq) ** (0.5 + i * 0.3) : (220 / freq) ** 0.25),
    lobes: shapes[i][0],
    reach: shapes[i][1],
  })),
})

export const bowls: Bowl[] = [
  make('C', 130.81, 1, [[2, 6.7061], [4, 9.2824], [3, 11.3459], [0, 13.3237], [8, 14.1155]]),
  make('D', 146.83, 0.92, [[3, 8.0152], [2, 9.9695], [6, 11.7349], [4, 15.9641], [0, 16.4706]]),
  make('F', 174.61, 0.84, [[4, 9.2824], [0, 10.1735], [5, 13.9872], [8, 14.1155], [3, 17.7887]]),
  make('G', 196, 0.76, [[5, 10.5199], [3, 11.3459], [4, 15.9641], [0, 16.4706], [10, 16.4479]]),
  make('A', 220, 0.69, [[3, 11.3459], [6, 11.7349], [2, 16.3475], [8, 17.774], [5, 17.3128]]),
  make('C', 261.63, 0.62, [[6, 15.2682], [4, 12.6819], [0, 13.3237], [9, 18.9908], [3, 20.9725]]),
  make('D', 293.66, 0.55, [[4, 15.9641], [8, 14.1155], [5, 17.3128], [12, 18.745], [0, 19.6159]]),
]

/** Bessel function of the first kind, from its integral. Only used to build small tables. */
export function bessel(order: number, x: number) {
  const steps = 48
  let sum = 0
  for (let i = 0; i <= steps; i++) {
    const t = (Math.PI * i) / steps
    sum += Math.cos(order * t - x * Math.sin(t)) * (i === 0 || i === steps ? 0.5 : 1)
  }
  return sum / steps
}
