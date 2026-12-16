import { Anybody, IBM_Plex_Mono, Jersey_10 } from 'next/font/google'
import { TITLE } from '@/lib/config'
import './globals.css'
import './arcade.css'
import './network.css'
const arcade = Jersey_10({
  preload: false,
  weight: '400',
  subsets: ['latin'],
  variable: '--font-arcade',
  display: 'swap',
})
const display = Anybody({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-anybody',
  display: 'swap',
})
const mono = IBM_Plex_Mono({
  preload: false,
  weight: ['300', '400', '500'],
  subsets: ['latin'],
  variable: '--font-plex-mono',
  display: 'swap',
})
export const metadata = {
  metadataBase: new URL(process.env.PTP_ORIGIN ?? 'http://localhost:3000'),
  title: TITLE,
  description:
    'Launch from Singapore. Five AWS answers decide how far you travel. Play as often as you like.',
  openGraph: { title: TITLE, images: ['/api/og'] },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={display.variable + ' ' + mono.variable + ' ' + arcade.variable}>
      <body>{children}</body>
    </html>
  )
}
