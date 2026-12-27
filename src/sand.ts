import { bessel, bowls } from './bowls.ts'

/** The plate is measured on a square grid this many cells wide. */
const GRID = 180

interface ModeTable {
  /** The shape split into two halves a quarter-lobe apart, so it can be turned to any angle by mixing them. */
  even: Float32Array
  odd: Float32Array
}

const tables = new Map<string, ModeTable>()

function tableFor(lobes: number, reach: number): ModeTable {
  const key = `${lobes} ${reach}`
  let table = tables.get(key)
  if (!table) {
    const radial = Float32Array.from({ length: 256 }, (_, i) => bessel(lobes, (reach * i) / 255))
    const most = radial.reduce((high, value) => Math.max(high, Math.abs(value)), 0)
    table = { even: new Float32Array(GRID * GRID), odd: new Float32Array(GRID * GRID) }
    for (let row = 0; row < GRID; row++) {
      for (let column = 0; column < GRID; column++) {
        const x = (column / (GRID - 1)) * 2 - 1
        const y = (row / (GRID - 1)) * 2 - 1
        const r = Math.min(1, Math.hypot(x, y))
        const angle = Math.atan2(y, x)
        const height = radial[Math.round(r * 255)] / most
        table.even[row * GRID + column] = height * Math.cos(lobes * angle)
        table.odd[row * GRID + column] = height * Math.sin(lobes * angle)
      }
    }
    tables.set(key, table)
  }
  return table
}

const vertex = `
attribute vec2 spot;
attribute float shade;
uniform float size;
uniform vec2 shift;
varying float tint;
void main() {
  gl_Position = vec4(spot.x + shift.x, -spot.y + shift.y, 0.0, 1.0);
  gl_PointSize = size * (0.75 + shade * 0.6);
  tint = shade;
}`
const fragment = `
precision mediump float;
uniform vec4 low;
uniform vec4 high;
varying float tint;
void main() {
  vec2 from = gl_PointCoord - 0.5;
  if (dot(from, from) > 0.25) discard;
  gl_FragColor = mix(low, high, tint);
}`

/** Grains on a vibrating plate. They are thrown about where it moves and gather where it is still. */
export function createSand(canvas: HTMLCanvasElement, count: number) {
  const spots = new Float32Array(count * 2)
  const shades = Float32Array.from({ length: count }, () => Math.random())
  const field = new Float32Array(GRID * GRID)
  /** Which way each part of the pattern is turned. */
  const turn = [0, 0, 0, 0, 0]
  let gl: WebGLRenderingContext | null = null
  let places: WebGLBuffer | null = null
  let look: { size: WebGLUniformLocation; shift: WebGLUniformLocation; low: WebGLUniformLocation; high: WebGLUniformLocation } | null = null
  let grain = 2
  let dirty = true

  function scatter() {
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(Math.random()) * 0.975
      const angle = Math.random() * Math.PI * 2
      spots[i * 2] = Math.cos(angle) * r
      spots[i * 2 + 1] = Math.sin(angle) * r
    }
    dirty = true
  }

  function setUp() {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!gl) return
    const program = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    places = gl.createBuffer()
    const tints = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, tints)
    gl.bufferData(gl.ARRAY_BUFFER, shades, gl.STATIC_DRAW)
    const shade = gl.getAttribLocation(program, 'shade')
    gl.enableVertexAttribArray(shade)
    gl.vertexAttribPointer(shade, 1, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, places)
    gl.bufferData(gl.ARRAY_BUFFER, spots, gl.DYNAMIC_DRAW)
    const spot = gl.getAttribLocation(program, 'spot')
    gl.enableVertexAttribArray(spot)
    gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0)
    const find = (name: string) => gl!.getUniformLocation(program, name)!
    look = { size: find('size'), shift: find('shift'), low: find('low'), high: find('high') }
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    dirty = true
  }

  /** `loud` is how hard each part of the bowl is vibrating. Returns false once everything is still. */
  function step(bowl: number, loud: number[], dt: number) {
    // High notes throw sand further for the same loudness, so the pattern changes as they die away.
    let total = 0
    const weights = loud.map((value, i) => {
      const weight = value * (1 + i * 1.15)
      total += weight
      return weight
    })
    if (total < 0.012) return false

    // The parts add up to one wave. Where that wave is zero, nothing moves, and those places join into lines.
    field.fill(0)
    bowls[bowl].partials.forEach(({ lobes, reach }, i) => {
      const share = weights[i] / total
      if (share < 0.01) return
      const { even, odd } = tableFor(lobes, reach)
      const c = Math.cos(lobes * turn[i])
      const s = Math.sin(lobes * turn[i])
      for (let cell = 0; cell < field.length; cell++) {
        const height = even[cell] * c + odd[cell] * s
        field[cell] += height * share
      }
    })

    const pace = Math.sqrt(Math.min(1.4, total) * Math.min(dt, 0.034) * 60)
    const half = (GRID - 1) / 2
    for (let i = 0; i < spots.length; i += 2) {
      let x = spots[i]
      let y = spots[i + 1]
      const column = Math.max(1, Math.min(GRID - 2, Math.round((x + 1) * half)))
      const row = Math.max(1, Math.min(GRID - 2, Math.round((y + 1) * half)))
      const cell = row * GRID + column
      const height = field[cell]
      const push = Math.min(1, Math.abs(height) * 2.6)
      const kick = pace * (0.0088 + push * 0.075)
      // Downhill, towards the nearest still line.
      const slide = Math.sign(height) * pace * 0.05
      x += (Math.random() - 0.5) * kick - (field[cell + 1] - field[cell - 1]) * slide
      y += (Math.random() - 0.5) * kick - (field[cell + GRID] - field[cell - GRID]) * slide
      const far = x * x + y * y
      if (far > 0.956) {
        const back = 0.972 / Math.sqrt(far)
        x *= back
        y *= back
      }
      spots[i] = x
      spots[i + 1] = y
    }
    dirty = true
    return true
  }

  function draw() {
    if (!dirty || !gl || !look) return
    dirty = false
    gl.bindBuffer(gl.ARRAY_BUFFER, places)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, spots)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    // A shadow under each grain, then the grain.
    gl.uniform1f(look.size, grain * 1.25)
    gl.uniform2f(look.shift, (grain * 0.9) / canvas.width, (-grain * 1.6) / canvas.height)
    gl.uniform4f(look.low, 0.03, 0.01, 0, 0.34)
    gl.uniform4f(look.high, 0.03, 0.01, 0, 0.34)
    gl.drawArrays(gl.POINTS, 0, count)
    gl.uniform1f(look.size, grain)
    gl.uniform2f(look.shift, 0, 0)
    gl.uniform4f(look.low, 0.79, 0.62, 0.42, 1)
    gl.uniform4f(look.high, 1, 0.95, 0.82, 1)
    gl.drawArrays(gl.POINTS, 0, count)
  }

  const lost = (event: Event) => {
    event.preventDefault()
    gl = null
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', setUp)

  scatter()
  setUp()

  return {
    scatter,
    step,
    draw,
    turn,
    works: () => gl !== null,
    resize(ratio: number) {
      gl?.viewport(0, 0, canvas.width, canvas.height)
      grain = Math.max(1.4, (canvas.width / 560) * 1.25, ratio * 0.95)
      dirty = true
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', setUp)
    },
  }
}
