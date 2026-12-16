import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { Flip } from 'gsap/Flip'
import type { Stage } from './stage'
gsap.registerPlugin(useGSAP, Flip)
export function bootIntro(stage: Stage, done: () => void) {
  return gsap
    .timeline({ onComplete: done })
    .set(stage, { reveal: 1, lights: 1, distance: 1, shift: 1, burst: 6 }, 0)
    .to('.loading', { autoAlpha: 0, duration: 0.18 }, 0)
    .fromTo(
      '.network',
      { filter: 'brightness(0.15)' },
      { filter: 'brightness(1)', clearProps: 'filter', duration: 1.05 },
      0,
    )
    .fromTo('.top, .sound', { opacity: 0 }, { opacity: 1, duration: 0.34 }, 0.58)
    .fromTo(
      '.landing h1',
      { opacity: 0, y: -18, scale: 0.91 },
      { opacity: 1, y: 0, scale: 1, duration: 0.58, ease: 'back.out(1.6)' },
      0.44,
    )
    .fromTo(
      ['.landing .sub', '.landing .lede', '.launch'],
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, stagger: 0.12, duration: 0.35 },
      0.8,
    )
    .to('.skip', { opacity: 0, duration: 0.2 }, 1.32)
}
export function startSequence(stage: Stage, reduced: boolean) {
  return gsap
    .timeline()
    .to(stage, { shift: 0, distance: 0.78, spin: 0, duration: reduced ? 0 : 0.5, ease: 'power3.inOut' })
}
