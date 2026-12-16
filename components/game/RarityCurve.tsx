import { useId } from 'react'
export default function RarityCurve({ curve, percent }: { curve: number[]; percent: number }) {
  const id = useId()
  const data = curve.length === 1 ? [curve[0], curve[0]] : curve
  const point = (i: number) => [6 + (i * 336) / (data.length - 1), 58 - (data[i] / (data[0] || 1)) * 52]
  const line = data.map((v, i) => (i ? 'L' : 'M') + point(i).join(' ')).join(' ')
  const f = ((data.length - 1) * percent) / 100
  const [x, y] = point(Math.floor(f)),
    [x2, y2] = point(Math.ceil(f)),
    k = f % 1
  const cx = x + (x2 - x) * k,
    cy = y + (y2 - y) * k
  return (
    <section className="curve">
      <div className="ct">
        <span>Today&apos;s answers to this prompt</span>
        <b>Rarer than {percent}% of answers</b>
      </div>
      <svg className="curve-svg" viewBox="0 0 348 64" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="var(--tc)" stopOpacity=".25" />
            <stop offset="1" stopColor="var(--tc)" stopOpacity=".01" />
          </linearGradient>
        </defs>
        <path d={line + ' L342 63 L6 63 Z'} fill={'url(#' + id + ')'} />
        <path className="trace" pathLength={1} d={line} stroke="var(--tc)" strokeWidth="1.3" fill="none" />
        <path d={'M' + cx + ' 3V62'} stroke="var(--tc)" strokeDasharray="3 3" opacity=".68" />
        <circle cx={cx} cy={cy} r={4} fill="var(--tc)" />
      </svg>
      <div className="cl">
        <span>Common</span>
        <span>Rare</span>
      </div>
    </section>
  )
}
