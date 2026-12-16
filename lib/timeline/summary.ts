import gsap from 'gsap'
import type { Stage } from './stage'
export function summary(s: Stage, reduced: boolean) {
  return gsap
    .timeline()
    .to(
      s,
      { distance: 1.05, shift: 0, summary: 1, spin: 0, duration: reduced ? 0 : 1.6, ease: 'power2.inOut' },
      0,
    )
    .fromTo(
      '.summary',
      { opacity: 0, x: reduced ? 0 : -30 },
      { opacity: 1, x: 0, duration: reduced ? 0.2 : 0.7, ease: 'power3.out' },
      reduced ? 0 : 0.5,
    )
}
