import { useEffect, useState } from 'react'
import { format } from '@/lib/config'
export const offset = (digit: string) => -Number(digit) * 1.2
function Digit({ digit }: { digit: string }) {
  const [current, set] = useState('0')
  const [blur, setBlur] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      set(digit)
      setBlur(true)
    })
    const timer = setTimeout(() => setBlur(false), 260)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [digit])
  return (
    <span className="dg">
      <span
        className="col"
        style={{
          transform: 'translateY(' + offset(current) + 'em)',
          filter: blur ? 'blur(1.6px)' : 'none',
        }}
      >
        {'0123456789'.split('').map((n) => (
          <span key={n}>{n}</span>
        ))}
      </span>
    </span>
  )
}
export default function RollingNumber({ value }: { value: number }) {
  const text = format(value)
  return (
    <span className="roll">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="digits" key={text.length}>
        {[...text].map((d, i) => (/\d/.test(d) ? <Digit key={i} digit={d} /> : <span key={i}>{d}</span>))}
      </span>
    </span>
  )
}
