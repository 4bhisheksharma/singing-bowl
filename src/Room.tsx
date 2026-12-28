import { useEffect, useRef, useState, type RefObject } from 'react'
import { fitCanvas } from './kit/frame.ts'
import { paintFloor, type Lamp } from './floor.ts'
import { FILL } from './stage.ts'

interface Bowl {
  x: number
  y: number
  r: number
}

/** The floor behind everything, with a flame in each of its lamps and a light under the bowl that breathes. */
export function Room({ bowlRef, wordsRef }: { bowlRef: RefObject<HTMLElement | null>; wordsRef: RefObject<HTMLElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [{ lamps, bowl }, setLights] = useState<{ lamps: Lamp[]; bowl: Bowl }>({ lamps: [], bowl: { x: 0, y: 0, r: 0 } })

  useEffect(() => {
    const floor = canvas.current!
    return fitCanvas(
      floor,
      (width, height, ratio) => {
        const page = floor.getBoundingClientRect()
        const square = bowlRef.current!.getBoundingClientRect()
        const bowl = { x: square.left - page.left + square.width / 2, y: square.top - page.top + square.height / 2, r: square.width * FILL }
        // Everything there is to read or press, so no flower lies under it.
        const words = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
        for (const one of wordsRef.current!.querySelectorAll('p, button')) {
          const { left, top, right, bottom } = one.getBoundingClientRect()
          words.left = Math.min(words.left, left - page.left)
          words.top = Math.min(words.top, top - page.top)
          words.right = Math.max(words.right, right - page.left)
          words.bottom = Math.max(words.bottom, bottom - page.top)
        }
        const paint = floor.getContext('2d')!
        paint.setTransform(ratio, 0, 0, ratio, 0, 0)
        setLights({ bowl, lamps: paintFloor(paint, width, height, bowl, { x: words.left, y: words.top, width: words.right - words.left, height: words.bottom - words.top }) })
      },
      1.5,
    )
  }, [bowlRef, wordsRef])

  return (
    <div className="room" aria-hidden="true">
      <canvas ref={canvas} />
      {lamps.map(({ x, y, size }, i) => (
        <i key={i} className="flame" style={{ left: x, top: y, '--size': `${size}px`, '--pace': `${2.3 + (i % 3) * 0.7}s`, '--late': `${i * -0.9}s` } as React.CSSProperties} />
      ))}
      <div className="dusk" />
      <div className="halo" style={{ left: bowl.x, top: bowl.y, '--size': `${bowl.r}px` } as React.CSSProperties} />
    </div>
  )
}
