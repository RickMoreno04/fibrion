import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
export function chipToCard(card: HTMLElement, chip: HTMLElement | null, reduced: boolean) {
  const tl = gsap.timeline()
  if (reduced || !chip) return tl.fromTo(card, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 })
  const start = chip.getBoundingClientRect()
  const end = card.getBoundingClientRect()
  // Flip.fit captures the same viewport geometry even when the chip is inside a projected label.
  if (start.width && start.height && end.width) {
    gsap.set(card, { transformOrigin: '0 0', autoAlpha: 1, borderRadius: 10 })
    Flip.fit(card, chip, { scale: true })
  }
  return tl
    .to(
      card,
      { x: 0, y: 0, scaleX: 1, scaleY: 1, autoAlpha: 1, borderRadius: 18, duration: 0.6, ease: 'expo.out' },
      0,
    )
    .fromTo(
      card.children,
      { opacity: 0.2, filter: 'blur(10px)' },
      { opacity: 1, filter: 'blur(0px)', duration: 0.55, stagger: 0.04 },
      0.12,
    )
    .to(chip, { opacity: 0, duration: 0.15 }, 0)
}
