import { useEffect, useState } from 'react'
import { leaderboard, type Leader } from '@/lib/api'

export default function Leaderboard({ day, player }: { day: string; player?: string | null }) {
  const [rows, setRows] = useState<Leader[] | null>()
  useEffect(() => {
    let active = true
    leaderboard(day)
      .then((scores) => {
        if (active) setRows(scores)
      })
      .catch(() => {
        if (active) setRows(null)
      })
    return () => {
      active = false
    }
  }, [day])
  if (rows === null) return <p role="alert">Unable to load scores.</p>
  if (!rows) return <p role="status">Loading…</p>
  if (!rows.length) return <p>No signed-in players yet.</p>
  return (
    <ol>
      {rows.map((row, i) => (
        <li
          className="flex justify-between"
          aria-current={row.name === player ? 'true' : undefined}
          key={i}
        >
          <span>
            {row.rank}. {row.name}
            {row.name === player ? ' · You' : ''}
          </span>
          <span>{row.total} pts</span>
        </li>
      ))}
    </ol>
  )
}
