import { clubs, numbers } from './clubs.js'
import type { Footballer, Lineup } from './career.js'
import { ratings, technique, type Skills, type SkillMove } from './skills.js'
import { Recorder, type Replay } from './replay.js'
import { leadPass, bounce, drag, launchOffset } from './passing.js'
export const H = 47,
  W = 30,
  GOAL = 4.05
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
type Point = { x: number; z: number }
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const sign = (side: number) => (side === 0 ? 1 : -1)
export const formations = [
  [-45, 0],
  [-30, -20],
  [-32, -7],
  [-32, 7],
  [-30, 20],
  [-20, 0],
  [-13, -11],
  [-13, 11],
  [-7, -21],
  [-7, 21],
  [-1, 0],
]
export type Action = 'pass' | 'lob' | 'shoot' | 'switch' | 'tackle' | 'fantasy'
export type Input = { x: number; z: number; run: boolean; actions: Set<Action> }
export type PlayStyle = 'solo' | 'versus' | 'coop'
const idle: Input = { x: 0, z: 0, run: false, actions: new Set() }
export type Sound = 'whistle' | 'end' | 'strike' | 'touch' | 'pass' | 'tackle' | 'catch' | 'goal' | 'miss'
export class Player {
  x = 0
  z = 0
  vx = 0
  vz = 0
  angle = 0
  phase = 0
  kick = 0
  slide = 0
  dive = 0
  diveSide = 0
  stun = 0
  cool = 0
  readonly skills: Readonly<Skills>
  energy = 1
  moveType: SkillMove | null = null
  moveTime = 0
  feintSide = 1
  trickCooldown = 0
  get pace() {
    return (1 + (this.skills.speed - 78) * 0.006) * (0.79 + 0.21 * this.energy)
  }
  name: string
  number: number
  appearance: number
  constructor(
    public side: number,
    public i: number,
    id: number,
    profile?: Footballer,
  ) {
    this.name = profile?.name ?? clubs[id].players[i]
    this.number = profile?.number ?? numbers[i]
    this.skills = profile?.skills ?? ratings(id, i)
    this.appearance = profile?.id ?? side * 11 + i
  }
}
export type Phase =
  'ready' | 'playing' | 'goal' | 'restart' | 'penalty' | 'penaltyFlight' | 'victory' | 'over'
const celebrations = ['slide', 'leap', 'wings'] as const
export type Celebration = {
  kind: (typeof celebrations)[number] | 'trophy' | 'shootout'
  players: Player[]
  club: number
  headline: string
  detail: string
  start: number
  duration: number
}
export class Match {
  sides: Player[][]
  all: Player[]
  ball = { x: 0, z: 0, h: 0.2, vx: 0, vz: 0, vy: 0 }
  owner: Player | null = null
  controlled: Player[]
  get selected() {
    return this.controlled[0]
  }
  set selected(p: Player) {
    this.controlled[0] = p
  }
  last: Player
  score = [0, 0]
  shots = [0, 0]
  passes = [0, 0]
  saved = [0, 0]
  possession = [0, 0]
  phase: Phase = 'ready'
  elapsed = 0
  countdown = 0
  label = ''
  sub = ''
  scorer = ''
  celebration?: Celebration
  private recorder = new Recorder()
  replay?: Replay
  goals: string[] = []
  protected = 0
  held = 0
  private switchLocks = [0, 0]
  touch = 0
  flight = 0
  shot = false
  receiver: Player | null = null
  meeting: (Point & { time: number; lob: boolean; overhead?: boolean }) | null = null
  firstTime: number | null = null
  fantasyQueued = false
  highlight?: { player: Player; name: SkillMove; until: number }
  restartSide = 0
  restartSpot = { x: 0, z: 0 }
  pens = [0, 0]
  taken = [0, 0]
  penSide = 0
  penSlot = 0
  penAim = 0
  penKeep = 0
  penEnd = false
  time = 0
  // The title reel can stage a repeatable move without changing live match randomness.
  random = () => Math.random()
  constructor(
    public teams: number[],
    public duration: number,
    public cup: boolean,
    public level: number,
    public sound: (s: Sound, x?: number) => void,
    public readonly style: PlayStyle = 'solo',
    public readonly lineup?: Lineup,
  ) {
    this.sides = teams.map((id, s) =>
      formations.map((_, i) => new Player(s, i, id, s === 0 ? lineup?.starters[i] : undefined)),
    )
    this.all = this.sides.flat()
    this.controlled = [this.all[10]]
    this.last = this.selected
    this.kickoff(0)
  }
  get local() {
    return this.style !== 'solo'
  }
  get coop() {
    return this.style === 'coop'
  }
  private cpu(side: number) {
    return side === 1 && this.style !== 'versus'
  }
  // Slots belong to people. On the same team, neither can take the other's
  // player. Follow a pass to an unmarked teammate with the passer's slot.
  private assign(p: Player, lock: number, passer?: Player) {
    if (this.cpu(p.side)) return
    let slot = this.controlled.indexOf(p)
    if (slot < 0 && passer) slot = this.controlled.indexOf(passer)
    if (slot < 0) {
      slot = this.coop ? Number(dist(p, this.controlled[1]) < dist(p, this.selected)) : p.side
    }
    this.controlled[slot] = p
    this.switchLocks[slot] = lock
  }
  get clock() {
    const t = Math.min(5400, Math.floor((this.elapsed * 5400) / this.duration))
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
  }
  kickoff(s: number) {
    this.recorder.clear()
    this.replay = undefined
    this.celebration = undefined
    this.highlight = undefined
    for (const p of this.all) {
      const position = p.side === 0 ? this.lineup?.positions[p.i] : undefined
      const x = position?.x ?? formations[p.i][0]
      const z = position?.z ?? formations[p.i][1]
      Object.assign(p, {
        x: sign(p.side) * (p.i === 10 ? (p.side === s ? -0.62 : -9.8) : x),
        z: p.i === 10 && p.side === s ? 0 : z,
        angle: (sign(p.side) * Math.PI) / 2,
        vx: 0,
        vz: 0,
        stun: 0,
        slide: 0,
        dive: 0,
        diveSide: 0,
        cool: 0,
        kick: 0,
        moveTime: 0,
        moveType: null,
        trickCooldown: 0,
      })
    }
    this.phase = 'ready'
    this.countdown = 1.35
    this.label = 'Kick off'
    this.sub = clubs[this.teams[s]].name
    this.switchLocks.fill(0)
    this.selected = this.sides[0][10]
    if (this.coop) {
      this.controlled[1] = this.sides[0][6]
      if (s === 0) Object.assign(this.controlled[1], { x: -5, z: -6 })
    } else if (this.local) this.controlled[1] = this.sides[1][10]
    this.give(this.sides[s][10])
    this.protected = 1.1
    this.ball.x = this.ball.z = 0
  }
  give(p: Player) {
    this.recorder.receive(p)
    this.last = this.owner = p
    this.clearPass()
    this.shot = false
    this.held = 0
    this.touch = 0.22
    this.protected = 0.57
    Object.assign(this.ball, { x: p.x, z: p.z, vx: 0, vz: 0, vy: 0, h: 0.2 })
    if (!p.i) {
      // The keeper can catch while backpedalling or diving sideways.
      p.angle = Math.atan2(sign(p.side) * H, -p.z)
      p.diveSide = Math.sign(p.vz)
      p.vx = p.vz = p.kick = 0
      this.carry(p)
    }
    this.assign(p, 0.32)
  }
  private carry(p: Player) {
    this.ball.x = p.x + Math.sin(p.angle) * 0.42
    this.ball.z = p.z + Math.cos(p.angle) * 0.42
    this.ball.h = 1.02 - 0.21 * (p.dive / 0.24)
  }
  private clearPass() {
    this.receiver = null
    this.meeting = null
    this.firstTime = null
    this.fantasyQueued = false
  }
  nearest(s: number, point: Point, except?: Player, partner?: Player) {
    let best = this.sides[s][1],
      d = Infinity
    for (const p of this.sides[s]) {
      if (p === except || p === partner || !p.i) continue
      const value = dist(p, point) + p.stun * 12
      if (value < d) {
        best = p
        d = value
      }
    }
    return best
  }
  kick(
    p: Player,
    target: Point,
    speed: number,
    lift: number,
    shot: boolean,
    height = 0.22,
    offset = launchOffset,
  ) {
    this.recorder.kick(p, this.time, shot)
    const len = Math.max(0.1, dist(p, target)),
      dx = (target.x - p.x) / len,
      dz = (target.z - p.z) / len
    Object.assign(this.ball, {
      x: p.x + offset * dx,
      z: p.z + offset * dz,
      h: height,
      vx: dx * speed,
      vz: dz * speed,
      vy: lift,
    })
    this.owner = null
    this.last = p
    this.flight = 0
    this.shot = shot
    p.angle = Math.atan2(dx, dz)
    p.kick = 0.32
    this.sound(shot ? 'strike' : 'pass', p.x)
    if (shot) {
      this.shots[p.side]++
      this.clearPass()
    } else this.passes[p.side]++
  }
  pass(p: Player, x = 0, z = 0, lob = false, special?: 'No-look pass' | 'Rabona cross' | 'Heel flick') {
    const dir = sign(p.side),
      aim = Math.hypot(x, z),
      enemy = this.sides[1 - p.side]
    const partner =
      this.coop && p.side === 0 && this.phase === 'playing'
        ? this.controlled.find((q) => q !== p && q.i)
        : undefined
    let best = -Infinity,
      target = this.sides[p.side][6]
    for (const t of this.sides[p.side]) {
      if (t === p || !t.i) continue
      const point = leadPass(p, t, lob, H, W)
      if (!p.i && dir * (point.x - p.x) < 1.5) continue
      if (t === partner && aim <= 0.2 && p.i) {
        target = t
        best = Infinity
        break
      }
      const d = Math.max(1, dist(p, t)),
        dx = t.x - p.x,
        dz = t.z - p.z
      let value = aim > 0.2 ? ((x * dx + z * dz) / (d * aim)) * 30 : dir * dx * 0.73 - Math.abs(dz) * 0.17
      if (t === partner && value > 24) value += 6
      value -= Math.abs(d - (lob ? 19 : 14)) * 0.48 + Math.max(0, d - 28) * 1.3 + 12 * t.stun
      const laneX = point.x - p.x,
        laneZ = point.z - p.z
      for (const q of enemy) {
        const f = clamp(
          ((q.x - p.x) * laneX + (q.z - p.z) * laneZ) / Math.max(1, point.distance ** 2),
          0.1,
          1,
        )
        if (lob && f > 0.18 && f < 0.84) continue
        if (dist(q, { x: p.x + f * laneX, z: p.z + f * laneZ }) < 1.6) value -= aim > 0.2 ? 4 : 12
      }
      if (value > best) {
        target = t
        best = value
      }
    }
    if (best === -Infinity) {
      this.clearPass()
      this.kick(p, { x: 0, z: 0 }, 32, 5, false)
      return
    }
    const plan = leadPass(p, target, lob, H, W)
    this.receiver = target
    this.meeting = { x: plan.x, z: plan.z, time: plan.time, lob }
    this.firstTime = null
    this.fantasyQueued = false
    // Error rotates the actual ball path, never the point the runner intends to meet.
    const angle = Math.atan2(plan.x - p.x, plan.z - p.z)
    const error =
      (2 * this.random() - 1) *
      (0.004 + (100 - p.skills.passing) * 0.00114 + 0.027 * (1 - p.energy)) *
      (lob ? 1.2 : 1) *
      (special ? 1.84 - p.skills.fantasy * 0.011 : 1)
    const to = {
      x: clamp(p.x + Math.sin(angle + error) * plan.distance, -H + 0.4, H - 0.4),
      z: clamp(p.z + Math.cos(angle + error) * plan.distance, -W + 0.4, W - 0.4),
    }
    if (special === 'Heel flick') {
      // Re-direct the approaching pass without setting the ball down first.
      const height = Math.max(0.22, this.ball.h)
      const lift = (0.41 - height) / plan.time + 4.905 * (plan.time - 1 / 120)
      const airTime = (1 - Math.exp(-0.075 * plan.time)) / 0.075
      this.kick(p, to, Math.max(4, (plan.distance - launchOffset) / airTime), lift, false, height)
    } else this.kick(p, to, plan.speed, plan.lift, false)
    if (special) this.skill(p, special)
    if (
      this.cpu(p.side) &&
      H - dir * plan.x < 17 &&
      Math.abs(plan.z) < 14 &&
      this.random() < target.skills.fantasy / (lob ? 96 : 185)
    )
      this.firstTime = 0
    this.assign(target, 0.5, p)
  }
  private backToGoal(p: Player) {
    const dx = sign(p.side) * H - p.x
    return Math.sin(p.angle) * dx - Math.cos(p.angle) * p.z < -0.42 * Math.hypot(dx, p.z)
  }
  get contactIn() {
    const p = this.receiver
    if (!p || !this.meeting) return Infinity
    // The boot can meet the incoming ball just before the centre of the run.
    const relative = Math.hypot(this.ball.vx - p.vx, this.ball.vz - p.vz)
    return Math.max(0, this.meeting.time - this.flight - 0.94 / Math.max(8, relative))
  }
  private highCross(p: Player) {
    if (!this.meeting?.lob || this.last === p || this.meeting.x * sign(p.side) <= H - 25) return false
    const t = this.contactIn
    return this.ball.h + t * (this.ball.vy - 4.905 * (t - 1 / 120)) >= 1.44
  }
  private overheadOption(p: Player, pullBack = false) {
    if (!this.highCross(p)) return false
    // A diagonal from deep gives the runner time to turn and watch the cross.
    const fromBehind = sign(p.side) * this.ball.vx > 0.47 * Math.abs(this.ball.vz)
    return pullBack || this.backToGoal(p) || (fromBehind && this.contactIn > 0.27)
  }
  shoot(p: Player, aim: number, incoming = false, fantasy = false) {
    const dir = sign(p.side),
      d = Math.hypot(H - p.x * dir, p.z)
    const keeper = this.sides[1 - p.side][0]
    const corner = Math.abs(aim) > 0.25 ? Math.sign(aim) : keeper.z > 0 ? -1 : 1
    const height = incoming ? this.ball.h : 0.22
    const cutback = incoming && this.ball.vx * dir < 0
    const across = incoming ? Math.abs(this.ball.vz) > 5 || cutback : Math.abs(p.z) > 5 && d < 24
    // Read the stance before kick() turns the passer into the shot.
    const cpu = this.cpu(p.side)
    const overhead = incoming && (fantasy || cpu) && this.backToGoal(p)
    const move =
      incoming && this.last === p
        ? 'Volley'
        : technique(height, cutback, across, p.skills.fantasy, this.random(), fantasy, overhead)
    const bicycle = move === 'Bicycle kick'
    const difficulty = bicycle
      ? 1.32
      : move === 'Scorpion' || move === 'Flying header'
        ? 1.26
        : move === 'Rabona'
          ? 1.12
          : 1
    const error =
      (this.random() - 0.5) *
      (cpu ? Math.max(2.3, 4 - this.level) : 2.3) *
      Math.max(0.7, d / 16) *
      (1 + (80 - p.skills.aim) * 0.018 + 0.52 * (1 - p.energy)) *
      difficulty *
      (fantasy ? 1.92 - p.skills.fantasy * 0.011 : 1)
    const z = corner * (cpu ? 2.22 : Math.abs(aim) > 0.25 ? 2.83 : 2.48) + error
    const speed =
      (cpu ? 24 + this.level * 1.6 : 31.5) *
      (move === 'Header'
        ? 0.74
        : move === 'Flying header'
          ? 0.84
          : move === 'Volley'
            ? 1.1
            : move === 'Scorpion'
              ? 0.92
              : 1)
    const offset = bicycle ? 0.08 : launchOffset
    const travel = Math.max(0.12, (d - offset) / speed)
    const lift = incoming
      ? clamp(4.905 * travel + (1.15 - height) / travel, -4.5, 6.65)
      : clamp((d * 4.9) / speed + 1.6, 2.4, 6.65)
    this.kick(p, { x: H * dir, z }, speed, lift, true, height, offset)
    if (bicycle) {
      p.angle = Math.atan2(-this.ball.vx, -this.ball.vz)
      p.stun = 0.55
      p.vx = this.ball.vx * 0.1
      p.vz = this.ball.vz * 0.1
    }
    if (move) this.skill(p, move)
  }
  private skill(p: Player, move: SkillMove) {
    p.moveType = move
    p.moveTime = 0.55
    this.highlight = { player: p, name: move, until: this.time + 1.35 }
    if (this.recorder.strike?.time === this.time) this.recorder.strike.move = move
  }
  get fantasyAction() {
    return this.fantasyFor(this.selected)
  }
  fantasyFor(p: Player) {
    if (this.phase !== 'playing') return ''
    const dir = sign(p.side)
    if (this.receiver === p && this.meeting) {
      if (this.last === p) return 'Volley'
      if (this.meeting.overhead || this.overheadOption(p)) return 'Bicycle kick'
      return dir * this.meeting.x > H - 25 ? 'First time' : 'Heel flick'
    }
    if (this.owner !== p || p.trickCooldown > 0) return ''
    if (!p.i) return 'No-look pass'
    const gap = H - dir * p.x,
      width = Math.abs(p.z)
    if (gap < 22 && width > 12) return 'Rabona cross'
    if (gap < 21 && (gap < 10 || width > 5)) return 'Rabona'
    if (dist(p, this.nearest(1 - p.side, p)) < 3.65) return 'Roulette'
    if (gap < 21) return 'Flick volley'
    return 'No-look pass'
  }
  private fantasy(p: Player, x: number, z: number) {
    const action = this.fantasyFor(p),
      dir = sign(p.side)
    if (!action) return
    if (this.receiver === p && this.meeting) {
      this.firstTime = z
      this.fantasyQueued = true
      this.meeting.overhead = this.overheadOption(p, x * dir < -0.35)
      return
    }
    p.trickCooldown = 1.1
    p.energy = Math.max(0, p.energy - (0.104 - 0.00072 * p.skills.fantasy))
    switch (action) {
      case 'Rabona':
        this.shoot(p, z, false, true)
        break
      case 'Flick volley': {
        // A short, interceptable self-pass. The shot must wait for real contact.
        const time = 0.54,
          speed = 4.3
        this.kick(p, { x: p.x + dir, z: p.z }, speed, 4.05, false)
        this.passes[p.side]--
        this.receiver = p
        this.meeting = { x: p.x + dir * (launchOffset + speed * time), z: p.z, time, lob: true }
        this.firstTime = z
        this.fantasyQueued = true
        this.skill(p, 'Flick up')
        break
      }
      case 'Roulette': {
        const marker = this.nearest(1 - p.side, p)
        p.feintSide =
          Math.abs(p.z) > W - 4
            ? -Math.sign(p.z)
            : Math.abs(z) > 0.2
              ? Math.sign(z)
              : marker.z >= p.z
                ? -1
                : 1
        p.angle = Math.atan2(dir, p.feintSide * 0.63)
        this.protected = 0.13 + 0.0033 * p.skills.fantasy * p.energy
        this.skill(p, 'Roulette')
        break
      }
      case 'Rabona cross':
        this.pass(p, clamp((dir * (H - 10) - p.x) / Math.abs(p.z), -0.7, 0.7), -Math.sign(p.z), true, action)
        break
      case 'No-look pass':
        this.pass(p, x, z, false, action)
        break
    }
  }
  move(p: Player, dx: number, dz: number, speed: number, dt: number, sprint = false) {
    const n = Math.hypot(dx, dz)
    if (n < 0.08 || p.stun > 0) speed = 0
    const condition = p.skills.stamina / 80
    const work = speed > 0 && sprint ? 0.086 : speed > 7 ? 0.028 : 0
    const recover = speed < 2 ? 0.081 : 0.03
    p.energy = clamp(p.energy + dt * (work ? -work / condition : recover * condition), 0, 1)
    speed *= p.pace * (sprint ? 0.81 + 0.19 * p.energy : 1)
    const f = Math.min(1, dt * (p.slide > 0 ? 4 : 12))
    p.vx += ((n ? dx / n : 0) * speed - p.vx) * f
    p.vz += ((n ? dz / n : 0) * speed - p.vz) * f
    if (!p.i) {
      // Ignore the direction of a keeper's recovery steps, even during kick follow-through.
      if (this.owner !== p && p.kick <= 0) {
        const dir = sign(p.side)
        p.angle = Math.atan2(dir * Math.max(0.45, (this.ball.x - p.x) * dir), this.ball.z - p.z)
      }
    } else if (p === this.receiver && this.meeting?.overhead) {
      const turn = Math.atan2(p.x - sign(p.side) * H, p.z) - p.angle
      const limit = dt * 13
      p.angle += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -limit, limit)
    } else if (p.kick < 0.18 && p.moveTime <= 0 && speed > 0.1) p.angle = Math.atan2(dx, dz)
    else if (speed < 0.15 && p.kick <= 0 && p.moveTime <= 0 && p !== this.owner)
      p.angle = Math.atan2(this.ball.x - p.x, this.ball.z - p.z)
    p.x = clamp(p.x + dt * p.vx, -H + 0.36, H - 0.36)
    p.z = clamp(p.z + dt * p.vz, -W + 0.36, W - 0.36)
    p.phase += dt * Math.hypot(p.vx, p.vz) * 1.87
  }
  ai(p: Player, chase: Player, cover: Player, dt: number) {
    const b = this.ball,
      dir = sign(p.side),
      has = (this.owner || this.last).side === p.side
    const skill = this.cpu(p.side) ? this.level : 1
    let x: number,
      z: number,
      v = 5.1 + skill * 0.28
    if (this.owner === p) {
      if (!p.i) {
        this.move(p, 0, 0, 0, dt)
        if (this.held > 0.8) this.pass(p)
        return
      }
      const goalDist = H - dir * p.x,
        close = dist(this.nearest(1 - p.side, p), p)
      if (this.held > 0.57 && goalDist < 19 && Math.abs(p.z) > 11) {
        this.pass(p, dir * 0.4, -Math.sign(p.z), true)
        return
      }
      if (this.held > 0.35 && goalDist < 13 + skill * 1.5 && Math.abs(p.z) < 12) {
        this.shoot(p, 0)
        return
      }
      if (
        (this.held > 1.3 - skill * 0.26 && close < 3.9) ||
        (this.held > 2.65 && goalDist > 22) ||
        goalDist < 2
      ) {
        this.pass(p, 0, 0, goalDist < 32 && this.random() < p.skills.fantasy / 260)
        return
      }
      x = dir * (H - 1)
      z = clamp(-p.z * 0.45, -3, 3) + Math.sin(this.time * 1.9) * 5
      v = 5.8 + skill * 0.55
    } else if (!p.i) {
      x = -dir * (H - clamp(1.1 + (H + b.x * dir) * 0.082, 1.35, 5))
      z = clamp(b.z * 0.34, -3.15, 3.15)
      if (this.shot && !has) {
        const t = (x - b.x) / b.vx
        if (t > 0 && t < 0.46) {
          z = clamp(b.z + b.vz * t, -4, 4)
          v = 4.2 + skill * 0.63
          p.dive = 0.4
        }
      }
    } else if (!this.owner && p === this.receiver && this.meeting && this.flight < this.meeting.time) {
      const { x, z, time } = this.meeting
      const remaining = Math.max(0.035, time - this.flight)
      const speed = Math.min(8.35, dist(p, this.meeting) / remaining / p.pace)
      this.move(p, x - p.x, z - p.z, speed, dt)
      if (this.fantasyQueued && !this.meeting.overhead && this.backToGoal(p) && this.highCross(p))
        this.meeting.overhead = true
      return
    } else if (!this.owner && (p === this.receiver || (p === chase && (!has || !this.receiver)))) {
      const ahead = Math.min(0.35, dist(p, b) / 28)
      x = b.x + b.vx * ahead
      z = b.z + b.vz * ahead
      v = 7.6
    } else if (!has && (p === chase || (p === cover && dist(p, b) < 13))) {
      x = b.x - dir * (p === cover ? 3.7 : 0.38)
      z = b.z + (p === cover ? Math.sign(p.z - b.z) * 2 : 0)
      v = (p === cover ? 5.7 : 6.62) + skill * 0.51
    } else {
      const position = p.side === 0 ? this.lineup?.positions[p.i] : undefined
      const bx = position?.x ?? formations[p.i][0]
      const bz = position?.z ?? formations[p.i][1]
      const forward = position ? position.group === 'FWD' : p.i >= 8
      const defender = position ? position.group === 'DEF' : p.i <= 4
      const bxBall = b.x * dir
      const base = has ? bx + 16 + bxBall * 0.69 : bx + 3 + bxBall * 0.58
      x = dir * clamp(base, -H + 4, H - 4)
      if (has && forward) x = dir * clamp(Math.max(base, bxBall + 7), -H + 5, H - 3)
      z = bz * (1 - Math.max(0, Math.abs(b.x) - 21) * 0.016) + b.z * 0.26
      if (has && forward) z += Math.sin(this.time * 1.06 + p.i) * 3
      if (!has && defender) x = dir * Math.min(x * dir, Math.max(-H + 3, bxBall - 3))
      z = clamp(z, -W + 3, W - 3)
    }
    this.move(p, x - p.x, z - p.z, Math.min(v, dist(p, { x, z }) * 3.6), dt)
  }
  restart(s: number, label: string, x: number, z: number) {
    this.recorder.clear()
    this.phase = 'restart'
    this.label = label
    this.sub = clubs[this.teams[s]].name
    this.restartSide = s
    this.restartSpot = { x, z }
    this.countdown = 1.25
    this.clearPass()
    this.owner = null
    this.shot = false
    Object.assign(this.ball, { x, z, h: 0.2, vx: 0, vz: 0, vy: 0 })
  }
  goal(s: number) {
    this.replay = this.recorder.goal(this, s)
    this.clearPass()
    this.score[s]++
    this.phase = 'goal'
    // Let the ball reach the net in the live camera before cutting to the players.
    const delay = 0.48
    const duration = 4.8
    this.countdown = delay + duration
    this.scorer = this.last.side === s ? this.last.name : this.last.name + ' (OG)'
    const minute = clamp(Math.ceil((this.elapsed * 90) / this.duration), 1, 90)
    this.goals.push(this.scorer + ' ' + minute + '′')
    this.sub = clubs[this.teams[s]].name + '  ·  ' + this.goals.at(-1)
    this.sound('goal')
    this.restartSide = 1 - s
    this.ball.x = sign(s) * (H + 0.85)
    const ownGoal = this.last.side !== s
    const hero = ownGoal ? this.nearest(s, this.ball) : this.last
    this.celebration = {
      kind: celebrations[(this.goals.length - 1) % celebrations.length],
      players: this.celebrants(hero),
      club: this.teams[s],
      headline: ownGoal ? clubs[this.teams[s]].name : hero.name,
      detail: ownGoal ? this.last.name + ' · Own goal' : clubs[this.teams[s]].name,
      start: this.time + delay,
      duration,
    }
    this.label = 'Goal · ' + minute + '′'
  }
  private celebrants(leader: Player) {
    return [
      leader,
      ...this.sides[leader.side]
        .filter((p) => p !== leader && p.i !== 0)
        .sort((a, b) => dist(a, leader) - dist(b, leader))
        .slice(0, 2),
    ]
  }
  victory(side: number, title?: string) {
    const team = this.sides[side]
    // The deciding kick can be won by the goalkeeper.
    const hero = title ? team[9] : this.last.side === side ? this.last : team[0]
    this.phase = 'victory'
    this.countdown = title ? 5.6 : 4.3
    this.label = title ? 'Champions' : 'Penalties'
    this.celebration = {
      kind: title ? 'trophy' : 'shootout',
      players: this.celebrants(hero),
      club: this.teams[side],
      headline: clubs[this.teams[side]].name,
      detail: title
        ? title + ' winners'
        : 'Won ' + this.pens[side] + '–' + this.pens[1 - side] + ' on penalties',
      start: this.time,
      duration: this.countdown,
    }
    this.sound('goal')
  }
  skipCelebration() {
    this.replay = undefined
    if (this.phase === 'penaltyFlight') {
      this.countdown = 0
      return
    }
    if (this.phase === 'goal' && this.elapsed >= this.duration) {
      this.celebration = undefined
      this.elapsed = this.duration
      this.sound('end')
      if (this.cup && this.score[0] === this.score[1]) this.penalty()
      else this.phase = 'over'
    } else if (this.phase === 'goal') this.kickoff(this.restartSide)
    else if (this.phase === 'victory') {
      this.celebration = undefined
      this.phase = 'over'
    }
  }
  freeBall(dt: number) {
    const b = this.ball
    this.flight += dt
    b.x += b.vx * dt
    b.z += b.vz * dt
    Object.assign(b, bounce(b.h, b.vy, dt))
    if (b.h === 0.2 && b.vy > 1.5) this.sound('touch', b.x)
    const friction = drag(b.h, dt)
    b.vx *= friction
    b.vz *= friction
    if (this.meeting && this.flight > this.meeting.time + 0.32) this.clearPass()
    if (Math.abs(b.x) >= H) {
      const s = b.x > 0 ? 0 : 1,
        az = Math.abs(b.z)
      if (az < GOAL && b.h < 2.6) {
        this.goal(s)
        return
      }
      if (this.shot) this.sound('miss')
      if (this.last.side === s) this.restart(1 - s, 'Goal kick', sign(s) * (H - 5), 0)
      else this.restart(s, 'Corner', sign(s) * (H - 0.7), Math.sign(b.z || 1) * (W - 0.65))
      return
    }
    if (Math.abs(b.z) >= W) {
      this.restart(1 - this.last.side, 'Throw-in', b.x, Math.sign(b.z) * (W - 0.45))
      return
    }
    for (const p of this.all) {
      if (p.stun > 0 || (p === this.last && this.flight < 0.42)) continue
      // Allow a keeper to clear past opponents crowding the goalmouth.
      if (!this.last.i && this.flight < 0.23 && p.side !== this.last.side) continue
      const keeper = !p.i,
        own = p.side === this.last.side
      if (own && this.shot && this.flight < 2.2) continue
      const finish = p === this.receiver && this.firstTime !== null && !keeper
      const radius = keeper
        ? this.shot
          ? 1.39 + (this.lineup && !p.side ? (p.skills.stamina + p.skills.speed - 140) * 0.004 : 0)
          : 1.55
        : this.shot
          ? 0.61
          : finish
            ? 0.94
            : p === this.receiver
              ? 1.37
              : 1.03
      if (dist(p, b) < radius && b.h < (keeper ? 2.55 : this.shot ? 1.2 : finish ? 2.22 : 1.8)) {
        if (finish) {
          if (this.fantasyQueued && this.fantasyFor(p) === 'Heel flick') {
            this.pass(p, sign(p.side), this.firstTime!, false, 'Heel flick')
          } else this.shoot(p, this.firstTime!, true, this.fantasyQueued)
          return
        }
        if (keeper) {
          if (this.shot) {
            this.saved[p.side]++
            this.sound('miss')
          }
          this.sound('catch', p.x)
          p.dive = 0.24
        } else this.sound('touch', p.x)
        this.give(p)
        return
      }
    }
  }
  dribble(p: Player, dt: number) {
    const b = this.ball
    this.held += dt
    this.possession[p.side] += dt
    if (!p.i) {
      this.carry(p)
      return
    }
    const speed = Math.hypot(p.vx, p.vz),
      spin = p.moveType === 'Roulette' ? p.feintSide * 2 * Math.PI * (1 - p.moveTime / 0.55) : 0,
      step = spin ? 0.51 : 0.69 + Math.sin(p.phase) * 0.09
    b.x = p.x + Math.sin(p.angle + spin) * step
    b.z = p.z + Math.cos(p.angle + spin) * step
    b.h = 0.2
    this.touch -= dt
    if (this.touch < 0 && speed > 3) {
      this.sound('touch', p.x)
      this.touch = 2.7 / speed
    }
    if (Math.abs(b.x) > H || Math.abs(b.z) > W) {
      this.freeBall(0)
      return
    }
    if (this.protected > 0) return
    for (const q of this.sides[1 - p.side]) {
      if (q.stun > 0 || (q.cool > 0.64 && q.slide <= 0)) continue
      const d = dist(q, b),
        limit = !q.i
          ? 1.35
          : q.slide > 0
            ? 2.1
            : this.controlled.includes(q)
              ? 1
              : 0.66 + (this.cpu(q.side) ? this.level * 0.11 : 0)
      if (d < limit || dist(p, q) < (q.slide > 0 ? 1.9 : 0.64)) {
        p.stun = 0.53
        p.cool = 0.82
        this.sound(!q.i ? 'catch' : 'tackle', q.x)
        this.give(q)
        q.slide = 0
        return
      }
    }
  }
  private control(slot: number, input: Input, dt: number) {
    this.switchLocks[slot] -= dt
    const { x, z, actions } = input,
      b = this.ball,
      current = this.controlled[slot],
      side = current.side,
      partner = this.coop ? this.controlled[1 - slot] : undefined
    if (this.owner === current) {
      const p = this.owner
      if (actions.has('fantasy')) this.fantasy(p, x, z)
      else if (p.i && actions.has('shoot')) this.shoot(p, z)
      else if (actions.has('pass') || actions.has('lob')) this.pass(p, x, z, actions.has('lob'))
    } else {
      const closest = this.nearest(side, b, partner)
      const awaiting = this.receiver === current && !!this.meeting
      const supporting =
        partner &&
        (this.owner === partner || this.receiver === partner || (this.shot && this.last === partner))
      if (partner && !current.i) {
        this.controlled[slot] = closest
        return
      }
      if (actions.has('switch') || (actions.has('pass') && !supporting && !(this.coop && awaiting))) {
        if (awaiting) this.clearPass()
        this.controlled[slot] = this.nearest(side, b, current, partner)
        this.switchLocks[slot] = 1.6
      } else if (
        !supporting &&
        this.switchLocks[slot] <= 0 &&
        this.receiver?.side !== side &&
        dist(current, b) > dist(closest, b) + 4
      )
        this.controlled[slot] = closest
      if (supporting) return
      const p = this.controlled[slot]
      if (awaiting && this.receiver && actions.has('fantasy')) this.fantasy(p, x, z)
      else if (awaiting && this.receiver && actions.has('shoot')) {
        this.firstTime = z
        this.fantasyQueued = false
        if (this.meeting) this.meeting.overhead = false
      } else if (
        (actions.has('tackle') || actions.has('shoot')) &&
        p.stun <= 0 &&
        p.cool <= 0 &&
        p.kick <= 0
      ) {
        const d = Math.max(0.1, dist(p, b))
        p.vx = ((b.x - p.x) * 10) / d
        p.vz = ((b.z - p.z) * 10) / d
        p.angle = Math.atan2(p.vx, p.vz)
        p.slide = 0.32
        p.cool = 0.92
        this.sound('tackle', p.x)
      }
    }
  }
  tick(dt: number, input: Input, other: Input = idle) {
    if (this.replay?.active) {
      if (!this.replay.advance(dt)) this.skipCelebration()
      return
    }
    if (this.phase === 'playing' || (this.phase === 'penaltyFlight' && !this.label))
      this.recorder.capture(this, this.time)
    this.time += dt
    if (this.phase === 'over') return
    if (this.phase === 'penalty' || this.phase === 'penaltyFlight') {
      this.penaltyStep(dt)
      return
    }
    if (this.phase !== 'playing') {
      this.countdown -= dt
      if (this.countdown <= 0) {
        if (this.phase === 'goal' || this.phase === 'victory') {
          if (this.replay) this.replay.select(0)
          else this.skipCelebration()
          return
        }
        if (this.phase === 'restart') {
          const { x, z } = this.restartSpot,
            s = this.restartSide
          const p = this.label === 'Goal kick' ? this.sides[s][0] : this.nearest(s, this.restartSpot)
          Object.assign(p, { x, z, vx: 0, vz: 0, angle: Math.atan2(-x, -z) })
          this.give(p)
          this.protected = 1.2
          if (this.label !== 'Goal kick') this.pass(p)
        } else this.sound('whistle')
        this.phase = 'playing'
      }
      return
    }
    this.elapsed += dt
    if (this.elapsed >= this.duration && (!this.shot || this.flight > 2)) {
      this.elapsed = this.duration
      this.sound('end')
      if (this.cup && this.score[0] === this.score[1]) this.penalty()
      else this.phase = 'over'
      return
    }
    this.protected -= dt
    for (const p of this.all) {
      for (const k of ['kick', 'slide', 'stun', 'cool', 'dive', 'moveTime', 'trickCooldown'] as const)
        p[k] = Math.max(0, p[k] - dt)
      if (p.moveTime <= 0) p.moveType = null
    }
    const b = this.ball
    this.control(0, input, dt)
    if (this.local) this.control(1, other, dt)
    for (let s = 0; s < 2; s++) {
      const closest = this.nearest(s, b),
        second = this.nearest(s, b, closest)
      for (const p of this.sides[s]) {
        const slot = this.controlled.indexOf(p)
        if (p === this.owner && p.moveType === 'Roulette') {
          const progress = 1 - p.moveTime / 0.55
          this.move(
            p,
            sign(p.side) * (0.48 + progress),
            p.feintSide * Math.cos(progress * Math.PI * 0.71),
            6 + p.skills.fantasy * 0.03,
            dt,
          )
        } else if (slot >= 0 && p.i && this.receiver !== p) {
          const { x, z, run } = slot ? other : input
          const tilt = Math.min(1, Math.hypot(x, z))
          this.move(p, x, z, tilt * (run ? 9.25 : 6.85) * (p === this.owner ? 0.94 : 1), dt, run)
        } else this.ai(p, closest, second, dt)
      }
    }
    for (let i = 0; i < 22; i++)
      for (let j = i + 1; j < 22; j++) {
        const p = this.all[i],
          q = this.all[j],
          dx = p.x - q.x,
          dz = p.z - q.z,
          d2 = dx * dx + dz * dz
        const space = p.side === q.side ? 1.32 : 0.58
        if (d2 < space * space && d2 > 0.000001) {
          const k = 0.48 * (space / Math.sqrt(d2) - 1)
          p.x += dx * k
          p.z += dz * k
          q.x -= dx * k
          q.z -= dz * k
        }
      }
    if (this.owner) this.dribble(this.owner, dt)
    else this.freeBall(dt)
  }
  penalty() {
    this.recorder.clear()
    this.replay = undefined
    this.clearPass()
    this.highlight = undefined
    this.phase = 'penalty'
    this.penSide = this.taken[0] === this.taken[1] ? 0 : 1
    const p = this.sides[this.penSide][10 - (this.taken[this.penSide] % 5)],
      k = this.sides[1 - this.penSide][0]
    for (const q of this.all)
      Object.assign(q, { x: 0, z: 0, vx: 0, vz: 0, slide: 0, dive: 0, kick: 0, moveTime: 0, moveType: null })
    Object.assign(p, { x: H - 11.9, z: -0.73, angle: Math.PI / 2 - 0.5 })
    Object.assign(k, { x: H - 0.45, z: 0, angle: -Math.PI / 2 })
    this.last = p
    // Alternate both the taker and the keeper after each pair of kicks.
    this.penSlot = this.coop ? (this.taken[this.penSide] + this.penSide) % 2 : 0
    const active = this.penSide ? k : p
    if (this.coop && this.controlled[1 - this.penSlot] === active) this.controlled.reverse()
    this.controlled[this.penSlot] = active
    this.owner = null
    Object.assign(this.ball, { x: H - 11, z: 0, h: 0.2, vx: 0, vz: 0, vy: 0 })
    this.label = this.coop
      ? 'P' + (this.penSlot + 1) + (this.penSide ? ' · Dive' : ' · Shoot')
      : this.penSide
        ? 'Choose a dive'
        : 'Place your shot'
    this.sub = 'Penalty shootout'
  }
  choose(dir: number) {
    if (this.phase !== 'penalty') return
    const other = Math.floor(this.random() * 3) - 1
    this.penAim = this.penSide ? other : dir
    this.penKeep = this.penSide ? dir : other
    this.phase = 'penaltyFlight'
    this.recorder.kick(this.last, this.time, true)
    this.countdown = 1.75
    this.last.kick = 0.3
    this.sound('strike')
    this.label = ''
    this.sub = ''
  }
  penaltyStep(dt: number) {
    if (this.phase !== 'penaltyFlight') return
    this.countdown -= dt
    const k = this.sides[1 - this.penSide][0],
      r = clamp((1.75 - this.countdown) / 0.48, 0, 1)
    this.last.kick = Math.max(0, this.last.kick - dt)
    this.last.z = -0.73 + 0.56 * Math.min(1, r * 2.7)
    this.last.x = H - 11.9 + 0.38 * r
    this.ball.x = H - 11 + 10.6 * r
    this.ball.z = this.penAim * 2.85 * r
    this.ball.h = 0.2 + Math.sin(r * 2.25) * 1.2
    k.z = this.penKeep * 2.4 * r * r
    k.dive = 0.45
    if (r === 1) {
      const inGoal = this.penAim !== this.penKeep
      if (!this.label) {
        if (inGoal) {
          this.pens[this.penSide]++
          this.scorer = this.last.name
          this.ball.x = H
          // Both takers use the same end. Offer a replay during the goal banner.
          this.replay = this.recorder.goal(this, 0)
        }
        this.taken[this.penSide]++
        this.sound(inGoal ? 'goal' : 'catch')
        this.label = inGoal ? 'Goal!' : 'Saved!'
        this.penEnd =
          this.pens.some((g, i) => g > this.pens[1 - i] + Math.max(0, 5 - this.taken[1 - i])) &&
          (this.taken[0] <= 5 || this.taken[0] === this.taken[1])
      }
      if (inGoal) this.ball.x = H + 0.85
    }
    if (this.countdown <= 0) {
      this.replay = undefined
      if (this.penEnd) {
        this.phase = 'over'
        this.sound('end')
      } else this.penalty()
    }
  }
}
