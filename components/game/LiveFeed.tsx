import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import type { RecentPing } from '@/lib/api'
import { tiers } from '@/lib/tiers'
export default function LiveFeed({ rows }: { rows: RecentPing[] }) {
  const [count, set] = useState(0)
  useEffect(() => {
    const first = requestAnimationFrame(() => set(Math.min(1, rows.length)))
    const timer = setInterval(() => set((n) => Math.min(rows.length, n + 1)), 650)
    return () => {
      cancelAnimationFrame(first)
      clearInterval(timer)
    }
  }, [rows])
  if (!rows.length) return null
  return (
    <motion.aside
      className="feed"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { delay: 0.4 } }}
      exit={{ opacity: 0 }}
    >
      <h2>Live pings</h2>
      <ol>
        {rows
          .slice(0, 8)
          .slice(-Math.min(count, 8) || 8)
          .map((row, i) => (
            <motion.li
              key={row.cityName + row.regionCode + (Math.min(count, 8) - i)}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <i style={{ background: tiers[row.tier].color }} />
              <span>
                {row.cityName} → {row.regionCode}
              </span>
              <b>{row.tier ? row.ms + ' ms' : 'Dropped'}</b>
            </motion.li>
          ))}
      </ol>
    </motion.aside>
  )
}
