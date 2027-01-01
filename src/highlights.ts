import { Match, type Celebration, type Input } from './match.js'
import type { Replay } from './replay.js'

export const idleSeconds = 15
// These run through the same pass, Fantasy, keeper and goal logic as a live match.
export const plays = [
  { club: 0, receiver: 8, from: [39, 18], run: [22, 0], overhead: true, celebration: 'slide' },
  { club: 5, receiver: 6, from: [30, -6], run: [36, 2], overhead: false, celebration: 'leap' },
  { club: 1, receiver: 5, from: [39, 18], run: [22, 0], overhead: false, celebration: 'wings' },
  { club: 4, receiver: 10, from: [25, -14], run: [34, 2], overhead: false, celebration: 'slide' },
  { club: 2, receiver: 9, from: [37, 14], run: [22, 0], overhead: false, celebration: 'leap' },
] as const

const idle: Input = { x: 0, z: 0, run: false, actions: new Set() }
export type Goal = Match & { replay: Replay; celebration: Celebration }

export function featuredGoal(index: number): Goal | undefined {
  const {
    club,
    receiver,
    from: [x, z],
    run: [runX, runZ],
    overhead,
    celebration,
  } = plays[index]
  const m = new Match([club, club ^ 1], 120, false, 1, () => {})
  m.random = () => 0.36
  m.phase = 'playing'
  const wing = Math.sign(z)
  const passer = m.all[7],
    runner = m.all[receiver]
  m.all.forEach((v, i) => {
    if (v.i) Object.assign(v, { x: -25 + i * 1.6, z: ((i % 4) - 2) * 9 })
  })
  Object.assign(passer, { x, z })
  Object.assign(runner, { x: runX, z: runZ })
  Object.assign(m.all[receiver === 9 ? 8 : 9], { x: 16, z: -16 * wing })
  Object.assign(m.all[12], { x: 32, z: -14 * wing })
  Object.assign(m.all[13], { x: 39, z: -8 * wing })
  Object.assign(m.all[14], { x: 19, z: 4 * wing })
  Object.assign(m.all[15], { x: 26, z: 19 * wing })
  m.give(passer)
  for (let i = 0; i < 96; i++) m.tick(1 / 120, idle)
  m.pass(passer, runX - x, runZ - z, Math.abs(z) > 8, Math.abs(z) > 15 ? 'Rabona cross' : undefined)
  const finish: Input = { x: overhead ? -1 : 0, z: -wing, run: false, actions: new Set(['fantasy']) }
  for (let i = 0; i < 335 && m.phase === 'playing'; i++) m.tick(1 / 120, i === 20 ? finish : idle)
  if (!m.replay?.move || !m.celebration || m.replay.side !== 0) return
  m.celebration.kind = celebration
  return m as Goal
}

// Session highlights never hold onto the live match or change saved results.
export function rememberGoal(m: Match): Goal | undefined {
  const r = m.replay
  if (
    !r?.move ||
    !m.celebration ||
    m.phase !== 'goal' ||
    m.last.side !== r.side ||
    (r.side === 1 && m.style !== 'versus')
  )
    return
  const scene = new Match([...m.teams], m.duration, false, m.level, () => {}, 'solo', m.lineup)
  scene.phase = 'goal'
  scene.replay = r.snapshot()
  scene.celebration = {
    ...m.celebration,
    players: m.celebration.players.map((p) => scene.sides[p.side][p.i]),
  }
  return scene as Goal
}

// A title edit runs on its own clock. Each shot uses a camera from the recorded
// replay, then hands off to the 3D celebration without advancing match physics.
export class Highlight {
  readonly passAt?: number
  readonly impactAt: number
  readonly goalAt: number
  readonly duration: number
  private readonly skillAt: number
  private readonly finishAt: number
  private readonly cheerAt: number
  private readonly skill: number
  private readonly finish: number
  private readonly hold: number
  constructor(
    readonly game: Goal,
    behindGoal: boolean,
    reducedMotion: boolean,
  ) {
    const r = game.replay
    this.skill = r.cuts.findIndex((c) => c.name === 'Skill cam')
    this.finish = r.cuts.findIndex((c) => c.name === (behindGoal ? 'Goal line' : 'Chase cam'))
    const setup = r.pass ? r.cuts[0] : undefined
    this.skillAt = setup ? Math.max(0.38, r.contact - setup.from - 0.18) : 0
    if (setup && r.pass) this.passAt = r.pass.time - setup.from
    this.hold = reducedMotion ? 0 : 0.23
    this.impactAt = this.skillAt + (r.contact - r.cuts[this.skill].from) / 0.23
    this.finishAt = this.impactAt + this.hold + 0.93
    this.goalAt = this.finishAt + Math.min(0.7, r.end - r.contact) / 0.56
    this.cheerAt = this.goalAt + 0.34
    this.duration = this.cheerAt + 2.03
  }
  seek(time: number) {
    const m = this.game,
      r = m.replay
    if (time >= this.cheerAt) {
      r.index = -1
      m.time = m.celebration.start + 0.52 + time - this.cheerAt
      return
    }
    let source: number
    if (time < this.skillAt) {
      r.select(0)
      source = r.cut.from + time
    } else if (time < this.finishAt) {
      r.select(this.skill)
      const delta = time - this.impactAt
      source = r.contact + 0.23 * (delta - Math.min(this.hold, Math.max(0, delta)))
    } else {
      r.select(this.finish)
      source = r.end + (time - this.goalAt) * 0.56
    }
    r.elapsed = Math.max(0, Math.min(r.cut.to, source) - r.cut.from) / r.cut.rate
  }
}
