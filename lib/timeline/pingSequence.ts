import gsap from 'gsap'
import type { SubmitRes } from '../api'
import type { Stage } from './stage'
import { answerRun, type Passage, type RunBeat } from './run'

export function pingSequence(
  s: Stage,
  result: Pick<SubmitRes, 'tier'>,
  reduced: boolean,
  arrive: () => void,
  verdict: () => void,
  passage: Passage & { preview?: boolean },
  onBeat: (beat: RunBeat) => void,
) {
  const preview = passage.preview
  const run = answerRun(result.tier, passage)
  const scale = preview ? 0.85 : 1
  const lead = preview && passage.first && !reduced ? 0.9 : 0
  const end = reduced ? 0.18 : lead + run.duration * scale
  Object.assign(s, { elapsed: 0, arrival: -1, progress: reduced ? 1 : 0, flight: true })
  const timeline = gsap.timeline()
  timeline.to(s, { progress: 1, duration: end - lead, ease: 'none' }, lead)
  onBeat(reduced ? run.legs[run.boosts] : run.legs[0])
  if (!reduced)
    for (const leg of run.legs) {
      if (leg.boost) timeline.call(() => onBeat(leg), [], lead + leg.start * scale)
      if (leg.resume > leg.end)
        timeline.call(() => onBeat({ ...leg, paused: true }), [], lead + leg.end * scale)
    }
  timeline.call(arrive, [], end)
  timeline.fromTo(
    s,
    { arrival: 0 },
    { arrival: 3.5, duration: 3.5, ease: 'none', immediateRender: false },
    end,
  )
  // Hold each sample long enough to read the total, and leave the final hall on screen.
  if (!preview || !passage.last) {
    const hold = preview ? (reduced ? 1.7 : 1.25) : reduced ? 0 : passage.last ? 1.46 : 0.82
    timeline.call(verdict, [], end + hold)
  }
  return timeline
}
