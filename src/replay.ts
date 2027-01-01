import type { Match, Player } from './match.js'
import type { SkillMove } from './skills.js'

// Only visual state is stored. The fixed-step simulation owns the live roster.
export type Pose = Pick<
  Player,
  | 'x'
  | 'z'
  | 'angle'
  | 'phase'
  | 'vx'
  | 'vz'
  | 'kick'
  | 'slide'
  | 'dive'
  | 'diveSide'
  | 'moveTime'
  | 'moveType'
  | 'feintSide'
>
const pose = (): Pose => ({
  x: 0,
  z: 0,
  angle: 0,
  phase: 0,
  vx: 0,
  vz: 0,
  kick: 0,
  slide: 0,
  dive: 0,
  diveSide: 0,
  moveTime: 0,
  moveType: null,
  feintSide: 1,
})
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number) => Math.min(1, Math.max(0, v))
// Seconds of live play, independent of the accelerated scoreboard clock.
const passWindow = 3
const capacity = 120 * (passWindow + 3) // Also retain the wind-up and the flight of the shot.
class Frame {
  time = 0
  ball = { x: 0, z: 0, h: 0, vx: 0, vz: 0 }
  players = Array.from({ length: 22 }, pose)
  held = -1
  read(m: Match, time: number) {
    this.time = time
    this.held = m.owner && !m.owner.i ? m.owner.side * 11 : -1
    this.ball.x = m.ball.x
    this.ball.z = m.ball.z
    this.ball.h = m.ball.h
    this.ball.vx = m.ball.vx
    this.ball.vz = m.ball.vz
    for (let i = 0; i < 22; i++) {
      const p = m.all[i],
        out = this.players[i]
      out.x = p.x
      out.z = p.z
      out.vx = p.vx
      out.vz = p.vz
      out.phase = p.phase
      out.angle = p.angle
      out.kick = p.kick
      out.slide = p.slide
      out.dive = p.dive
      out.diveSide = p.diveSide
      out.moveTime = p.moveTime
      out.moveType = p.moveType
      out.feintSide = p.feintSide
    }
  }
  blend(a: Frame, b: Frame, alpha: number) {
    const near = alpha < 0.5 ? a : b
    this.held = near.held
    this.time = lerp(a.time, b.time, alpha)
    for (const k of ['x', 'z', 'h'] as const) this.ball[k] = lerp(a.ball[k], b.ball[k], alpha)
    // At impact the velocity changes instantly, even when frames are blended.
    this.ball.vx = a.ball.vx
    this.ball.vz = a.ball.vz
    for (let i = 0; i < 22; i++) {
      const p = a.players[i],
        q = b.players[i],
        out = this.players[i]
      out.x = lerp(p.x, q.x, alpha)
      out.z = lerp(p.z, q.z, alpha)
      out.vx = lerp(p.vx, q.vx, alpha)
      out.vz = lerp(p.vz, q.vz, alpha)
      out.phase = lerp(p.phase, q.phase, alpha)
      const diff = q.angle - p.angle
      out.angle = p.angle + alpha * (Math.abs(diff) < Math.PI ? diff : diff - Math.sign(diff) * 2 * Math.PI)
      out.kick = near.players[i].kick
      out.slide = near.players[i].slide
      out.dive = near.players[i].dive
      out.diveSide = near.players[i].diveSide
      out.moveTime = near.players[i].moveTime
      out.moveType = near.players[i].moveType
      out.feintSide = near.players[i].feintSide
    }
    return this
  }
}

type Strike = { time: number; index: number; move: SkillMove | null; shot: boolean }
type Camera = 'Build-up' | 'Skill cam' | 'Chase cam' | 'Goal line'
type Cut = { name: Camera; from: number; to: number; rate: number }

export class Recorder {
  private frames: Frame[] = []
  private count = 0
  private next = 0
  private pass?: Strike
  strike?: Strike
  clear() {
    this.count = this.next = 0
    this.pass = undefined
    this.strike = undefined
  }
  receive(p: Player) {
    const incoming = this.strike
    this.strike = undefined
    // A flick into a volley is part of the same player's finish.
    if (incoming?.move === 'Flick up' && incoming.index === p.side * 11 + p.i) return
    this.pass =
      incoming && !incoming.shot && Math.floor(incoming.index / 11) === p.side && incoming.index % 11 !== p.i
        ? incoming
        : undefined
  }
  kick(p: Player, time: number, shot: boolean) {
    // A first-time finish or heel flick never goes through Match.give().
    if (this.strike) this.receive(p)
    this.strike = { time, index: p.side * 11 + p.i, move: null, shot }
  }
  capture(m: Match, time: number) {
    const frame = (this.frames[this.next] ??= new Frame())
    frame.read(m, time)
    this.next = (this.next + 1) % capacity
    this.count = Math.min(this.count + 1, capacity)
  }
  goal(m: Match, side: number) {
    this.capture(m, m.time)
    if (this.count < 3) return
    const frames = Array.from(
      { length: this.count },
      (_, i) => this.frames[(this.next - this.count + i + capacity) % capacity],
    )
    const scorer = m.last.side * 11 + m.last.i
    const strike =
      this.strike?.index === scorer && this.strike.time >= frames[0].time ? this.strike : undefined
    const pass =
      strike?.shot &&
      m.last.side === side &&
      this.pass &&
      this.pass.time >= frames[0].time &&
      this.pass.time < strike.time &&
      strike.time - this.pass.time <= passWindow + 1e-8
        ? this.pass
        : undefined
    return new Replay(frames, side, scorer, strike, pass)
  }
}

export class Replay {
  cuts: Cut[] = []
  index = -1
  elapsed = 0
  contact: number
  end: number
  move: SkillMove | null
  readonly skillAngle: number
  readonly origin: Pose
  readonly destination: { x: number; z: number; h: number }
  private display = new Frame()
  constructor(
    private frames: Frame[],
    public side: number,
    public scorer: number,
    strike?: Strike,
    readonly pass?: Strike,
  ) {
    this.end = frames.at(-1)!.time
    const start = frames[0].time
    this.contact = strike?.time ?? Math.max(start, this.end - 0.7)
    this.move = strike?.move ?? null
    const impact = frames.find((f) => f.time >= this.contact)!
    this.origin = impact.players[scorer]
    this.destination = frames.at(-1)!.ball
    this.skillAngle = this.move ? this.chooseAngle(impact) : 0
    if (pass)
      this.cuts.push({
        name: 'Build-up',
        from: Math.max(start, pass.time - 0.3),
        to: this.contact,
        rate: 0.8,
      })
    if (this.move)
      this.cuts.push({
        name: 'Skill cam',
        from: Math.max(start, this.contact - 0.29),
        to: Math.min(this.contact + 0.34, this.end + 0.15),
        rate: 0.2,
      })
    this.cuts.push(
      {
        name: 'Chase cam',
        // After a wide view of an ordinary goal, repeat just the shooting motion.
        from:
          pass && !this.move
            ? Math.max(pass.time, this.contact - 0.18)
            : Math.max(start, this.end - 1.77, this.contact - 0.54),
        to: this.end + 0.23,
        rate: 0.5,
      },
      { name: 'Goal line', from: Math.max(start, this.end - 0.73), to: this.end + 0.25, rate: 0.4 },
    )
  }
  private chooseAngle(impact: Frame) {
    // See the crossed legs from the front and a diving finish in profile.
    // Pick the clearest orbit once so a running defender cannot flip the view.
    const heading = Math.atan2(this.destination.x - this.origin.x, this.destination.z - this.origin.z)
    const preferred =
      this.move === 'Bicycle kick'
        ? -1.9
        : this.move === 'Volley'
          ? 1.16
          : this.move === 'Rabona'
            ? -0.79
            : this.side
              ? 1.475
              : -1.475
    let best = preferred,
      cost = Infinity
    for (const angle of [preferred, -preferred, -1.8, 1.8, -2.25, 2.25]) {
      const sx = Math.sin(heading + angle),
        sz = Math.cos(heading + angle)
      const behindNet = Math.abs(this.origin.x + sx * 6) > Math.abs(this.destination.x) - 0.75
      let penalty = behindNet ? 4 : 0
      for (const p of impact.players) {
        if (p === this.origin) continue
        const dx = p.x - this.origin.x,
          dz = p.z - this.origin.z
        const depth = sx * dx + sz * dz
        const offset = Math.abs(sx * dz - sz * dx)
        if (depth > 0 && depth < 6.5 && offset < 1.35) penalty += 1.35 - offset
      }
      if (penalty < cost) {
        best = angle
        cost = penalty
      }
      if (cost === 0) break
    }
    return best
  }
  get active() {
    return this.index >= 0
  }
  // Live matches reuse the recorder's frames after kickoff. Keep only the
  // visible part of one goal, with a separate playback cursor for the title.
  snapshot() {
    const start = Math.min(...this.cuts.map((cut) => cut.from))
    const frames = this.frames.filter((f) => f.time >= start - 1 / 120).map((f) => new Frame().blend(f, f, 0))
    return new Replay(
      frames,
      this.side,
      this.scorer,
      {
        time: this.contact,
        index: this.scorer,
        move: this.move,
        shot: true,
      },
      this.pass,
    )
  }
  get cut() {
    return this.cuts[this.index]
  }
  get sourceTime() {
    return this.cut.from + this.elapsed * this.cut.rate
  }
  get progress() {
    return clamp((this.elapsed * this.cut.rate) / (this.cut.to - this.cut.from))
  }
  select(index: number) {
    this.index = index % this.cuts.length
    this.elapsed = 0
  }
  advance(dt: number) {
    this.elapsed += dt
    if (this.progress < 1) return true
    if (this.index + 1 >= this.cuts.length) return false
    this.select(this.index + 1)
    return true
  }
  sample() {
    const t = this.sourceTime
    let lo = 0,
      hi = this.frames.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (this.frames[mid].time > t) hi = mid
      else lo = mid
    }
    const a = this.frames[lo],
      b = this.frames[hi]
    const frame = this.display.blend(a, b, clamp((t - a.time) / Math.max(1e-6, b.time - a.time)))
    if (t > this.end) {
      // Carry the ball into the net beyond the instant the goal line sensor fired.
      const dt = t - this.end
      frame.ball.x += (this.side ? -1 : 1) * 1.32 * (1 - Math.exp(-dt * 20))
      frame.ball.h = Math.max(0.22, frame.ball.h - 4.9 * dt * dt)
    }
    return frame
  }
}
