import { brand, crest, icon } from './art'
import type { Broadcast } from './audio'
import { clubs } from './clubs'
import { featuredGoal, Highlight, plays, rememberGoal, type Goal } from './highlights'
import { clamp, type Match } from './match'
import type { View } from './view'
import './showcase.css'

const digits = (n: number) => String(n).padStart(2, '0')
const smooth = (n: number) => {
  const x = clamp(n, 0, 1)
  return x * x * (3 - 2 * x)
}

export class Showcase {
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private recent?: Goal
  private clip?: Highlight
  private next = 0
  private index = 0
  private time = 0
  private previous = -1
  private readonly layer = document.createElement('div')
  private readonly sounds: GainNode[] = []
  private readonly burst = document.createElement('div')
  private readonly caption = document.createElement('div')
  private readonly progress = document.createElement('div')
  private readonly swipe = document.createElement('div')
  private focus?: HTMLElement
  private get count() {
    return plays.length + Number(!!this.recent)
  }
  constructor(private audio: Broadcast) {
    this.layer.className = 'showcase'
    this.layer.setAttribute('role', 'button')
    this.layer.setAttribute('aria-label', 'Back to main menu')
    this.layer.tabIndex = 0
    this.layer.innerHTML = `
      <div class="show-brand">${brand}<b>Highlights</b></div>
      <span class="show-return">${icon('back')} Back to menu</span>`
    this.burst.className = 'show-burst'
    this.caption.className = 'show-caption'
    this.progress.className = 'show-progress'
    this.swipe.className = 'show-swipe'
    this.swipe.innerHTML = brand
    this.layer.append(this.progress, this.caption, this.burst, this.swipe)
  }
  remember(match: Match) {
    const goal = rememberGoal(match)
    if (goal) this.recent = goal
  }
  get active() {
    return !!this.clip
  }
  get state() {
    if (!this.clip) return
    const { game, duration } = this.clip
    return {
      index: this.index,
      count: this.count,
      elapsed: this.time,
      duration,
      personal: game === this.recent,
      move: game.replay.move,
      angle: game.replay.cut?.name ?? 'Celebration',
      player: game.all[game.replay.scorer].name,
      impact: this.clip.impactAt,
    }
  }
  start(view: View) {
    this.index = 0
    if (!this.load()) return
    this.focus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    document.body.classList.add('showing')
    document.body.append(this.layer)
    this.layer.focus({ preventScroll: true })
    this.draw(view, 0)
  }
  private load() {
    let game: Goal | undefined
    for (; this.index < this.count; this.index++) {
      if (this.index === 0 && this.recent) game = this.recent
      else {
        game = featuredGoal(this.next)
        this.next = (this.next + 1) % plays.length
      }
      if (game) break
    }
    if (!game) return false
    this.clip = new Highlight(game, this.index % 2 === 1, this.reduced.matches)
    this.time = 0
    this.previous = -1
    const player = game.all[game.replay.scorer],
      team = game.teams[player.side]
    this.caption.innerHTML = `
      <div class="show-player">${crest(team)}<b>${player.name}</b><span>${clubs[team].name}</span></div>
      <strong>${game.replay.move}</strong>`
    this.progress.innerHTML = `<b>${game === this.recent ? 'Your goal' : 'Goal'} ${digits(this.index + 1)}</b>
      <div>${Array.from({ length: this.count }, (_, i) => `<i class="${i === this.index ? 'current' : i < this.index ? 'played' : ''}"></i>`).join('')}</div>`
    return true
  }
  draw(view: View, dt: number) {
    this.time += dt
    while (this.clip && this.time >= this.clip.duration) {
      const remainder = this.time - this.clip.duration
      this.index++
      if (!this.load()) {
        this.stop()
        return
      }
      this.time = remainder
    }
    const clip = this.clip!
    const t = this.time
    clip.seek(t)
    const impact = t - clip.impactAt,
      left = clip.duration - t
    const motion = !this.reduced.matches
    const punch = motion ? smooth((impact + 0.19) / 0.28) * (1 - smooth((impact - 0.18) / 0.32)) : 0
    view.render(clip.game, 0, dt, punch)
    // Project the contact point for this camera and screen, including portrait.
    this.burst.style.opacity = String(punch)
    if (punch > 0) {
      const ball = view.ball.position.clone().project(view.cam)
      this.burst.style.setProperty('--x', 50 * (1 + ball.x) + '%')
      this.burst.style.setProperty('--y', 50 * (1 - ball.y) + '%')
      this.burst.style.setProperty('--ripple', String(0.5 + smooth((impact + 0.08) / 0.52)))
    }
    this.progress.style.setProperty('--played', String(t / clip.duration))
    const entry = motion ? smooth((t - 0.2) / 0.43) : 1
    this.caption.style.opacity = String(entry)
    this.caption.style.translate = 100 * (entry - 1) + '% 0'
    const edge = left < 0.24 ? -left : t
    this.swipe.style.translate = motion ? (smooth((edge + 0.24) / 0.48) - 0.5) * 240 + '% 0' : '120% 0'
    this.sound(clip)
    this.previous = t
  }
  private sound(clip: Highlight) {
    if (!this.audio.ctx || this.audio.ctx.state !== 'running' || this.audio.mix.muted) return
    const cue = (at: number | undefined, id: string, volume: number, rate: number) => {
      if (at === undefined || this.previous >= at || this.time < at || this.time - at > 0.15) return
      const gain = this.audio.source(id, volume, rate, 0, id === 'goal')
      if (gain) this.sounds.push(gain)
    }
    cue(clip.passAt, 'touch', 0.25, 1)
    cue(clip.impactAt, 'strike', 0.54, 0.76)
    cue(clip.goalAt, 'goal', 0.28, 1)
  }
  stop() {
    if (!this.clip) return
    for (const node of this.sounds) node.gain.setTargetAtTime(0, node.context.currentTime, 0.025)
    this.sounds.length = 0
    this.clip = undefined
    this.layer.remove()
    document.body.classList.remove('showing')
    this.focus?.focus({ preventScroll: true })
    this.focus = undefined
  }
}
