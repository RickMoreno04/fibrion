import { ImageResponse } from 'next/og'
import { geoEqualEarth, geoPath, geoGraticule10 } from 'd3-geo'
import { feature } from 'topojson-client'
import world from 'world-atlas/land-110m.json'
import { z } from 'zod'
import { regionAt, singapore as home } from '@/lib/journey'
import { dayTag, TITLE, utcDay, dayNumber } from '@/lib/config'
import { runMeters } from '@/lib/timeline/run'
import { tiers, type Outcome } from '@/lib/tiers'
const topo = world as unknown as Parameters<typeof feature>[0]
const land = feature(topo, topo.objects.land as Parameters<typeof feature>[1])
const projection = geoEqualEarth().scale(176).translate([693, 342])
const draw = geoPath(projection)
const data = z.strictObject({
  d: z.iso.date(),
  p: z
    .string()
    .max(80)
    .regex(/^[a-z0-9-]+\.[0-6]{5}$/)
    .nullable(),
})
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const parsed = data.safeParse({ d: params.get('d') ?? utcDay(), p: params.get('p') })
  if (!parsed.success) return new Response('Invalid result', { status: 400 })
  const { p, d } = parsed.data
  const [id, values] = (p ?? home.id + '.23456').split('.')
  if (id !== home.id) return new Response('Unknown city', { status: 400 })
  const start: [number, number] = [home.lon, home.lat]
  const [x, y] = projection(start)!
  const routes = [...values].map((t) => Number(t) as Outcome)
  const total = routes.reduce<number>((a, b) => a + tiers[b].points, 0)
  const map = (
    <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: 'absolute', top: 0, left: 0 }}>
      {Array.from({ length: 240 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 89) % 1200}
          cy={(i * i * 53) % 630}
          r={i % 7 === 0 ? 1.3 : 0.7}
          fill="#446391"
        />
      ))}
      <path d={draw({ type: 'Sphere' })!} stroke="#223556" fill="#070e20" />
      <path d={draw(geoGraticule10())!} strokeWidth=".7" stroke="#132139" fill="none" />
      <path d={draw(land)!} fill="#182947" stroke="#37527c" strokeWidth=".85" />
      {routes.map((tier, i) => {
        if (!tier) return null
        const c = tiers[tier].color
        const to = regionAt(
          runMeters(routes.slice(0, i + 1).reduce<number>((sum, t) => sum + tiers[t].points, 0)),
        )
        const target: [number, number] = [to.lon, to.lat]
        const [a, b] = projection(target)!
        if (to.city === home.city)
          return <circle key={i} cx={x} cy={y} r={11 + i * 3} stroke={c} strokeWidth="3" fill="none" />
        const path = draw({ type: 'LineString', coordinates: [start, target] })!
        return (
          <g key={i}>
            <path d={path} stroke={c} fill="none" strokeWidth="11" opacity=".15" />
            <path d={path} stroke={c} fill="none" strokeWidth="3.5" />
            <circle cx={a} cy={b} r="5" fill={c} />
          </g>
        )
      })}
      <circle cx={x} cy={y} r="7" fill="#3ddcff" />
    </svg>
  )
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: '#03050c',
        color: '#eef3ff',
        padding: 48,
      }}
    >
      {map}
      <div style={{ display: 'flex', fontSize: 50, fontWeight: 700, letterSpacing: -2 }}>{TITLE}</div>
      <div style={{ display: 'flex', color: '#3ddcff', fontSize: 30, marginTop: 12 }}>
        {dayTag(dayNumber(d))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', bottom: 54, left: 48 }}>
        <div style={{ display: 'flex', fontSize: p ? 132 : 48, fontWeight: 700, letterSpacing: -3 }}>
          {p ? String(total) : 'Five prompts'}
        </div>
        <div style={{ display: 'flex', color: '#c4d4f6', fontSize: 24 }}>
          {p ? 'points · Singapore → ' + regionAt(runMeters(total)).city : '15 seconds per prompt'}
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control':
          'public, max-age=0, s-maxage=' +
          (p ? 86400 : Math.max(1, 86400 - (Math.floor(Date.now() / 1000) % 86400))),
      },
    },
  )
}
