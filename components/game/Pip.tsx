import { useEffect, useRef } from 'react'
import { pip, type Mood } from './drawPip'

export default function Pip({ mood = 'idle', reduced }: { mood?: Mood; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    let frame = 0,
      last = -Infinity
    function draw(t: number) {
      if (!reduced) frame = requestAnimationFrame(draw)
      if (t - last < 60) return
      last = t
      ctx.clearRect(0, 0, 36, 36)
      pip(ctx, 18, 19, 1, t / 1000, mood)
    }
    draw(reduced ? 0 : performance.now())
    return () => cancelAnimationFrame(frame)
  }, [mood, reduced])
  return (
    <canvas width={36} height={36} className="pip" aria-label="Pip the signal cat" role="img" ref={ref} />
  )
}
