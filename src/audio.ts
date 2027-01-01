import type { Sound } from './match'
declare global {
  interface Window {
    matchAudio?: Record<string, string>
  }
}
const names = ['title', 'stadium', 'terrace', 'whistle', 'touch', 'strike', 'tackle', 'catch', 'goal', 'miss']
export type Mix = { muted: boolean; crowd: number; effects: number; music: number }
export class Broadcast {
  ctx?: AudioContext
  master?: GainNode
  crowd?: GainNode
  effects?: GainNode
  theme?: { source: AudioBufferSourceNode; gain: GainNode }
  onMusicChange?: () => void
  stands?: GainNode
  buffers = new Map<string, AudioBuffer>()
  playing = new Set<AudioBufferSourceNode>()
  events: Record<string, number> = {}
  load?: Promise<void>
  reaction?: GainNode
  mode = 'off'
  lastTackle = -1
  failures: string[] = []
  constructor(public mix: Mix) {}
  prepare() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      ctx.onstatechange = () => this.onMusicChange?.()
      this.master = ctx.createGain()
      this.master.gain.value = this.mix.muted ? 0 : 0.93
      this.crowd = ctx.createGain()
      this.effects = ctx.createGain()
      this.crowd.connect(this.master)
      this.effects.connect(this.master)
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -7
      limiter.knee.value = 6
      limiter.ratio.value = 8
      this.master.connect(limiter).connect(ctx.destination)
      this.sync()
      this.load = Promise.all(
        names.map(async (n) => {
          try {
            const r = await fetch(window.matchAudio?.[n] || './audio/' + n + '.mp3')
            this.buffers.set(n, await ctx.decodeAudioData(await r.arrayBuffer()))
            if (n === 'title') this.syncMusic()
          } catch {
            this.failures.push(n)
          }
        }),
      ).then(() => {
        this.beds()
      })
    }
  }
  unlock() {
    this.prepare()
    if (this.ctx!.state !== 'running') void this.ctx!.resume()
  }
  sync() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master!.gain.setTargetAtTime(this.mix.muted ? 0 : 0.93, t, 0.015)
    this.crowd!.gain.setTargetAtTime(this.mix.crowd / 100, t, 0.05)
    this.effects!.gain.setTargetAtTime(this.mix.effects / 100, t, 0.05)
    this.syncMusic()
  }
  get musicPlaying() {
    return !!this.theme && !this.mix.muted && this.ctx?.state === 'running'
  }
  private syncMusic() {
    const ctx = this.ctx,
      buffer = this.buffers.get('title')
    if (!ctx || !buffer) return
    const t = ctx.currentTime
    if (this.mode === 'menu' && this.mix.music > 0) {
      if (!this.theme) {
        const source = ctx.createBufferSource(),
          gain = ctx.createGain()
        source.buffer = buffer
        source.loop = true
        gain.gain.value = 0
        source.connect(gain).connect(this.master!)
        source.onended = () => {
          source.disconnect()
          gain.disconnect()
        }
        source.start()
        this.theme = { source, gain }
      }
      this.theme.gain.gain.setTargetAtTime(this.mix.music / 100, t, 0.06)
    } else if (this.theme) {
      // Fade the music independently so kickoff and the crowd can start immediately.
      this.theme.gain.gain.setTargetAtTime(0, t, 0.09)
      this.theme.source.stop(t + 0.65)
      this.theme = undefined
    }
    this.onMusicChange?.()
  }
  stop() {
    for (const s of this.playing) s.stop()
    this.playing.clear()
    this.mode = 'off'
    this.syncMusic()
    this.stands = undefined
    this.reaction = undefined
  }
  start(mode: 'match' | 'menu' | 'preview' = 'match') {
    if (mode === 'menu' && this.mode === mode) return
    this.stop()
    this.mode = mode
    this.syncMusic()
    this.lastTackle = -1
    this.events = {}
    if (this.buffers.size + this.failures.length === names.length) this.beds()
  }
  beds() {
    if (this.mode === 'off' || this.mode === 'menu' || this.stands) return
    const match = this.mode === 'match'
    this.stands = this.source('terrace', match ? 0.64 : 0.44, 1, 0, true, true)
    this.source('stadium', match ? 0.49 : 0.35, 0.978, 0, true, true)
  }
  intensity(x: number) {
    if (this.stands && this.mode === 'match')
      this.stands.gain.setTargetAtTime(
        0.64 + 0.76 * Math.max(0, (Math.abs(x) - 20) / 27),
        this.ctx!.currentTime,
        0.45,
      )
  }
  source(id: string, volume: number, rate: number, pan: number, ambient = false, loop = false, delay = 0) {
    const b = this.buffers.get(id),
      ctx = this.ctx
    if (!b || !ctx) return
    const s = ctx.createBufferSource(),
      g = ctx.createGain(),
      p = ctx.createStereoPanner()
    s.buffer = b
    s.loop = loop
    s.playbackRate.value = rate
    p.pan.value = pan
    g.gain.value = loop ? 0 : volume
    if (loop) g.gain.setTargetAtTime(volume, ctx.currentTime, 0.13)
    s.connect(g)
      .connect(p)
      .connect(ambient ? this.crowd! : this.effects!)
    this.playing.add(s)
    s.onended = () => {
      this.playing.delete(s)
      s.disconnect()
      g.disconnect()
      p.disconnect()
    }
    s.start(ctx.currentTime + delay)
    return g
  }
  play(id: Sound, x = 0) {
    if (this.mode !== 'match' || !this.ctx) return
    if (id === 'tackle') {
      if (this.ctx.currentTime - this.lastTackle < 0.37) return
      this.lastTackle = this.ctx.currentTime
    }
    this.events[id] = (this.events[id] || 0) + 1
    const r = 0.93 + Math.random() * 0.14,
      pan = x / 140
    switch (id) {
      case 'whistle':
        this.source('whistle', 0.38, 1, 0)
        break
      case 'end':
        this.source('whistle', 0.33, 1.08, 0)
        this.source('whistle', 0.38, 0.88, 0, false, false, 1)
        break
      case 'strike':
        this.source('strike', 0.86, r, pan)
        break
      case 'touch':
        this.source('touch', 0.32, r, pan)
        break
      case 'pass':
        this.source('strike', 0.49, r * 1.17, pan)
        this.source('touch', 0.32, r * 0.84, pan)
        break
      case 'tackle':
        this.source('tackle', 0.72, r, pan)
        break
      case 'catch':
        this.source('catch', 0.83, r, pan)
        break
      case 'goal':
      case 'miss':
        // Crowd responses blend into each other when a second chance follows a save.
        this.reaction?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.19)
        this.reaction = this.source(id, id === 'goal' ? 0.84 : 0.6, r, 0, true)
        break
    }
  }
  pause() {
    void this.ctx?.suspend()
  }
  diagnostics() {
    return {
      state: this.ctx?.state,
      loaded: this.buffers.size,
      failures: this.failures,
      mode: this.mode,
      active: this.playing.size,
      music: this.musicPlaying,
      musicGain: this.theme?.gain.gain.value ?? 0,
      events: this.events,
      gain: this.master?.gain.value,
    }
  }
}
