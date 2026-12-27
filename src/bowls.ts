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

/** The overtones of a real bowl do not sit in a neat series the way a string's do. */
const voice = [
  { ratio: 1, split: 0.62, ring: 9.5, level: 0.2 },
  { ratio: 2.78, split: 1.15, ring: 5.6, level: 0.125 },
  { ratio: 5.19, split: 2.1, ring: 2.9, level: 0.06 },
  { ratio: 8.16, split: 3.4, ring: 1.6, level: 0.032 },
  { ratio: 11.66, split: 4.6, ring: 0.9, level: 0.016 },
]

type Shape = [lobes: number, reach: number]

/** Each shape is a way a round plate can vibrate with a free edge. The second number is a root of J'ₙ. */
const make = (note: string, freq: number, size: number, shapes: Shape[]): Bowl => ({
  note,
  freq,
  size,
  partials: voice.map((part, i) => ({ ...part, split: part.split * (freq / 220) ** 0.5, ring: part.ring * (220 / freq) ** 0.35, lobes: shapes[i][0], reach: shapes[i][1] })),
})

export const bowls: Bowl[] = [
  make('F', 174.61, 1, [[2, 6.7061], [4, 9.2824], [3, 11.3459], [0, 13.3237], [8, 14.1155]]),
  make('G', 196, 0.92, [[3, 8.0152], [2, 9.9695], [6, 11.7349], [4, 15.9641], [0, 16.4706]]),
  make('A', 220, 0.84, [[4, 9.2824], [0, 10.1735], [5, 13.9872], [8, 14.1155], [3, 17.7887]]),
  make('C', 261.63, 0.76, [[5, 10.5199], [3, 11.3459], [4, 15.9641], [0, 16.4706], [10, 16.4479]]),
  make('D', 293.66, 0.69, [[3, 11.3459], [6, 11.7349], [2, 16.3475], [8, 17.774], [5, 17.3128]]),
  make('F', 349.23, 0.62, [[6, 15.2682], [4, 12.6819], [0, 13.3237], [9, 18.9908], [3, 20.9725]]),
  make('G', 392, 0.55, [[4, 15.9641], [8, 14.1155], [5, 17.3128], [12, 18.745], [0, 19.6159]]),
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
