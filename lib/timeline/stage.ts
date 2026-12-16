import type { Home } from '../destinations'
import type { Saved } from '../api'
export type Phase =
  | 'boot'
  | 'intro'
  | 'landing'
  | 'starting'
  | 'prompt'
  | 'submitting'
  | 'pinging'
  | 'verdict'
  | 'leaving'
  | 'summary'
export function makeStage() {
  return {
    reveal: 0,
    lights: 0,
    distance: 0.92,
    shift: 0,
    summary: 0,
    spin: 0,
    tracking: 0,
    progress: 0,
    arrival: -1,
    elapsed: 0,
    burst: -1,
    flight: false,
    flash: 0,
  }
}
export type Stage = ReturnType<typeof makeStage>
export type Flight = Saved & { from: Home }
export type SceneProps = {
  home: Home
  phase: Phase
  stage: Stage
  reduced: boolean
  flights: Flight[]
  active: number
  highlight: number
  onReady: () => void
  onHighlight: (i: number) => void
  onOpen: (i: number) => void
  ghosts: import('../api').RecentPing[]
}
