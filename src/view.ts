import { football } from './football'
import { Figure } from './figure'
import { CelebrationView } from './celebration'
import * as T from 'three'
import { buildStadium, texture } from './stadium'
import { Match, Player, clamp, H } from './match'
import type { Replay } from './replay'

export const cameras = ['Broadcast', 'Wide', 'Pitchside', 'Tactical']

// Share the close-up rig with live play. Batch unprinted pieces across all 22
// footballers and leave only their illustrated faces and numbered shirts separate.
class Figures {
  actors: Figure[] = []
  batches = new Map<
    T.BufferGeometry,
    { draw: T.InstancedMesh; pieces: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] }
  >()
  constructor(public scene: T.Scene) {}
  create() {
    const actor = new Figure(false)
    this.actors.push(actor)
    const { root, body, hips, head, legs, arms } = actor
    this.scene.add(root)
    root.scale.setScalar(1.055)
    const shade = shadow(this.scene, 1.08, 1.1),
      trail = shadow(this.scene, 0.73, 2.52)
    trail.rotation.z = 0.69
    return (live: Player, m: Match, pen: boolean, frame?: ReturnType<Replay['sample']>) => {
      const index = 11 * live.side + live.i
      const p = frame?.players[index] ?? live
      const show = !pen || live === m.last || (live.i === 0 && live.side !== m.penSide)
      root.visible = shade.visible = trail.visible = show
      root.position.set(p.x, show ? 0 : -20, p.z)
      root.rotation.y = p.angle
      if (!show) return
      const speed = clamp(Math.hypot(p.vx, p.vz) / 6.7, 0, 1)
      const goal = !frame && m.phase === 'goal' && live.side !== m.restartSide
      const kick = p.kick > 0 && !p.moveType ? Math.sin((p.kick * Math.PI) / 0.32) : 0
      const carrying = frame ? frame.held === index : !live.i && live === m.owner && !pen
      const dive = p.dive > 0,
        slide = p.slide > 0
      actor.stride(p.phase, speed)
      hips.position.y -= Number(slide) * 0.36 + Number(dive) * 0.095
      if (dive)
        hips.rotation.z = pen
          ? -1.03 * m.penKeep
          : Math.sin(p.angle) * 0.69 * (carrying ? (p.diveSide * p.dive) / 0.24 : Math.sign(p.vz))
      body.rotation.x += 0.035 - kick * 0.19 - (slide ? 0.69 : 0)
      head.rotation.x += 0.025
      if (slide || kick || dive) {
        for (const { upper, knee, s } of legs) {
          upper.rotation.z += s * Number(dive) * 0.26
          if (slide || (s === 1 && kick)) {
            upper.rotation.x = slide ? -1.38 : -1.21 * kick
            knee.rotation.x = slide ? 0.24 : 0.035
          }
        }
      }
      for (const { arm, elbow, s } of arms) {
        if (goal || dive || slide) arm.rotation.z = s * (goal ? 2.36 : dive ? 1.8 : 1.4)
        else arm.rotation.z += s * kick * 0.78
        if (goal) {
          arm.rotation.x = 0.12
          elbow.rotation.x = -0.27
        }
      }
      if (carrying) {
        for (const [i, { s }] of arms.entries()) actor.reach(i, new T.Vector3(s * 0.183, 0.27, 0.39))
      }
      const r = frame && m.replay
      const contact = r ? r.sourceTime - r.contact : 0
      const bicycle = r?.move === 'Bicycle kick'
      const start = bicycle ? -0.29 : -0.19
      const end = bicycle ? 0.55 : 0.47
      if (r && r.scorer === index && r.move && contact > start && contact < end) {
        // Start the anticipation before impact so the boot or head meets the ball at release.
        const turn = T.MathUtils.smoothstep(contact, start, -0.045)
        const delta = r.origin.angle - p.angle
        root.rotation.y += turn * Math.atan2(Math.sin(delta), Math.cos(delta))
        actor.stride(p.phase, speed * (1 - Math.sin((Math.PI * (contact - start)) / (end - start))))
        actor.finish(r.move, contact + 0.08, p.feintSide)
      } else if (p.moveType)
        actor.finish(p.moveType, (p.moveType === 'Bicycle kick' ? 0.63 : 0.55) - p.moveTime, p.feintSide)
      else if (!frame && live === m.receiver && m.meeting?.overhead)
        actor.finish('Bicycle kick', 0.08 - m.contactIn)
      else if (!frame && live === m.receiver && m.firstTime !== null && m.meeting) {
        const ready = 1 - clamp((m.meeting.time - m.flight) / 0.26, 0, 1)
        hips.position.y -= 0.088 * ready
        for (const { upper, knee } of legs) {
          upper.rotation.x -= 0.52 * ready
          knee.rotation.x += 1.01 * ready
        }
      }
      shade.position.set(p.x, 0.027, p.z)
      trail.position.set(p.x + 0.53, 0.018, p.z - 0.66)
    }
  }
  paint(m: Match) {
    for (const batch of this.batches.values()) batch.pieces.length = 0
    for (const [i, actor] of this.actors.entries()) {
      const p = m.all[i]
      actor.dress(p, m.teams[p.side])
      actor.root.traverse((o) => {
        if (!(o instanceof T.Mesh) || o.material.map) return
        let batch = this.batches.get(o.geometry)
        if (!batch) {
          const draw = new T.InstancedMesh(
            o.geometry,
            new T.MeshStandardMaterial({ roughness: 0.79 }),
            22 * 32,
          )
          draw.frustumCulled = false
          draw.instanceMatrix.setUsage(T.DynamicDrawUsage)
          batch = { draw, pieces: [] }
          this.batches.set(o.geometry, batch)
          this.scene.add(draw)
        }
        o.visible = false
        batch.draw.setColorAt(batch.pieces.length, o.material.color)
        batch.pieces.push(o)
      })
    }
    for (const { draw, pieces } of this.batches.values()) {
      draw.count = pieces.length
      if (draw.instanceColor) draw.instanceColor.needsUpdate = true
    }
  }
  update() {
    this.scene.updateMatrixWorld()
    for (const { draw, pieces } of this.batches.values()) {
      for (const [i, o] of pieces.entries()) draw.setMatrixAt(i, o.matrixWorld)
      draw.instanceMatrix.needsUpdate = true
    }
  }
}
let shadowMap: T.CanvasTexture
function shadow(scene: T.Scene, w: number, h: number) {
  shadowMap ??= texture(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 1, 48, 48, 48)
    g.addColorStop(0, '#000813a5')
    g.addColorStop(0.52, '#06130d66')
    g.addColorStop(1, '#02142200')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
  const o = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      opacity: h > 2 ? 0.62 : 1,
      depthWrite: false,
    }),
  )
  o.rotation.x = -Math.PI / 2
  scene.add(o)
  return o
}
export class View {
  cinema?: CelebrationView
  gl: T.WebGLRenderer
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(45, 1, 0.1, 220)
  figures: Figures
  players: ReturnType<Figures['create']>[]
  ball = football()
  under = shadow(this.scene, 0.57, 0.72)
  marker = new T.Mesh(
    new T.ConeGeometry(0.29, 0.48, 4),
    new T.MeshBasicMaterial({ color: '#e4ff10', depthTest: false }),
  )
  ring = new T.Mesh(
    new T.RingGeometry(0.574, 0.66, 36),
    new T.MeshBasicMaterial({ color: '#ddff3a', transparent: true, opacity: 0.91 }),
  )
  private awayMarker = new T.Mesh(
    this.marker.geometry,
    new T.MeshBasicMaterial({ color: '#40efff', depthTest: false }),
  )
  private awayRing = new T.Mesh(
    this.ring.geometry,
    new T.MeshBasicMaterial({ color: '#40efff', transparent: true, opacity: 0.98 }),
  )
  private framingPoint = new T.Vector3()
  private passFocus = new T.Vector3()
  private pullback = 0
  private readonly baseFar = this.cam.far
  private readonly haze: number
  tx = 0
  tz = 0
  mode = -1
  frame = 0
  lastMatch?: Match
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
    this.gl.outputColorSpace = T.SRGBColorSpace
    this.resize()
    buildStadium(this.scene)
    this.haze = this.scene.fog instanceof T.FogExp2 ? this.scene.fog.density : 0
    this.figures = new Figures(this.scene)
    this.players = Array.from({ length: 22 }, () => this.figures.create())
    this.marker.rotation.z = this.awayMarker.rotation.z = Math.PI
    this.marker.renderOrder = this.awayMarker.renderOrder = 10
    this.ring.rotation.x = this.awayRing.rotation.x = -Math.PI / 2
    this.scene.add(this.ball, this.marker, this.ring, this.awayMarker, this.awayRing)
  }
  resize() {
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.85))
    this.gl.setSize(innerWidth, innerHeight, false)
    this.cam.aspect = innerWidth / innerHeight
    this.cam.updateProjectionMatrix()
  }
  render(m: Match, mode: number, dt: number, punch = 0) {
    this.frame++
    const replay = m.replay?.active ? m.replay : undefined
    if (!replay && m.celebration && m.time >= m.celebration.start) {
      this.cinema ??= new CelebrationView()
      this.cinema.render(this.gl, m.celebration, m.time - m.celebration.start, this.cam.aspect)
      return
    }
    const frame = replay?.sample()
    this.cam.far = this.baseFar
    if (this.scene.fog instanceof T.FogExp2) this.scene.fog.density = this.haze
    const b = frame?.ball ?? m.ball,
      p = m.selected,
      k = m.phase.startsWith('penalty') || (m.phase === 'over' && m.taken[0] > 0)
    const snap = m !== this.lastMatch || mode !== this.mode || m.phase === 'ready'
    if (this.lastMatch !== m) {
      this.figures.paint(m)
      this.lastMatch = m
    }
    this.mode = mode
    for (let i = 0; i < 22; i++) this.players[i](m.all[i], m, k, frame)
    this.figures.update()
    this.marker.visible = !replay && !k && mode !== 3
    this.ring.visible = !replay && !k
    this.marker.position.set(p.x, 2.62 + 0.044 * Math.sin(m.time * 5), p.z)
    this.ring.position.set(p.x, 0.042, p.z)
    this.awayMarker.visible = m.local && this.marker.visible
    this.awayRing.visible = m.local && this.ring.visible
    const away = m.controlled[1]
    if (away) {
      this.awayMarker.position.set(away.x, this.marker.position.y, away.z)
      this.awayRing.position.set(away.x, 0.042, away.z)
    }
    const oldX = this.ball.position.x,
      oldZ = this.ball.position.z
    this.ball.position.set(b.x, Math.max(0.228, b.h), b.z)
    if (replay) this.replayCamera(replay, b.vx, b.vz)
    const ball = this.ball.position
    this.ball.rotation.z -= (ball.x - oldX) * 4.3
    this.ball.rotation.x += (ball.z - oldZ) * 4.3
    this.under.position.set(ball.x + 0.08 * ball.y, 0.043, ball.z - 0.095 * ball.y)
    const a = this.cam.aspect,
      portrait = a < 1
    const scale = portrait ? 1.12 : 1
    if (replay) {
      this.cam.fov *= 1 - 0.085 * punch
      this.cam.updateProjectionMatrix()
      this.gl.render(this.scene, this.cam)
      return
    }
    if (k) {
      this.cam.position.set(H - (portrait ? 28 : 23.5), 6.6, 0)
      this.cam.lookAt(H - 6, 0.58, 0)
      this.cam.fov = portrait ? 53 : 40
    } else {
      const look = clamp(m.ball.vx * 0.12, -3, 3) + (m.owner ? clamp(m.owner.vx * 0.39, -3.3, 3.3) : 0)
      const lag = snap ? 1 : 1 - Math.exp(-dt * 6.6)
      const aimX = away ? (p.x + away.x + 2 * b.x + look) / 4 : b.x + look
      const aimZ = away ? (p.z + away.z + 2 * b.z) / 4 : b.z
      this.tx += (clamp(aimX, -(portrait ? 45 : 39), portrait ? 45 : 39) - this.tx) * lag
      this.tz += (clamp(aimZ, -26, 27) - this.tz) * lag
      const x = this.tx,
        z = this.tz
      const [height, range, fov, shift] = [
        [18.8, 29, 44, 0.76],
        [30, 40, 47, 0.65],
        [10.5, 19, 42, 0.86],
        [51, 0.5, 55, 1],
      ][mode]
      this.cam.position.set(x * shift, height * scale, range * scale + z * (mode === 3 ? 1 : 0.9))
      this.cam.lookAt(x, 0.5, z)
      this.cam.fov = fov + (portrait ? 14 : Math.max(0, 1.44 - a) * 14)
      if (away) this.frameBoth(dt, snap)
    }
    this.cam.updateProjectionMatrix()
    this.gl.render(this.scene, this.cam)
  }
  private fitDistance(a: T.Vector3, b: T.Vector3) {
    const cam = this.cam
    cam.updateMatrixWorld()
    const slope = Math.tan((cam.fov * Math.PI) / 360)
    let distance = 0
    const fit = (x: number, y: number, z: number) => {
      const q = this.framingPoint.set(x, y, z).applyMatrix4(cam.matrixWorldInverse)
      distance = Math.max(
        distance,
        q.z + Math.abs(q.x) / (0.86 * slope * cam.aspect),
        q.z + Math.abs(q.y) / (0.73 * slope),
      )
    }
    fit(a.x, 0, a.z)
    fit(a.x, 2.9, a.z)
    fit(b.x, 0, b.z)
    fit(b.x, 2.9, b.z)
    const ball = this.ball.position
    fit(ball.x, ball.y, ball.z)
    return distance
  }
  private moveBack(distance: number) {
    const cam = this.cam
    cam.translateZ(distance)
    // On a portrait screen two distant players can push the camera back beyond
    // the stadium's normal clipping distance. Keep the pitch clear at that range.
    cam.far += distance
    if (this.scene.fog instanceof T.FogExp2) this.scene.fog.density *= 80 / (80 + distance)
  }
  private frameBoth(dt: number, snap: boolean) {
    // Ease back in when the players close the gap so switching defender stays readable.
    const distance = this.fitDistance(this.marker.position, this.awayMarker.position)
    this.pullback =
      snap || distance > this.pullback ? distance : distance + (this.pullback - distance) * Math.exp(-dt * 3)
    this.moveBack(this.pullback)
  }
  private replayCamera(r: Replay, vx: number, vz: number) {
    const cam = this.cam,
      actor = this.figures.actors[r.scorer],
      hero = actor.root.position
    const b = this.ball.position,
      dt = r.sourceTime - r.contact,
      dir = r.side ? -1 : 1
    const portrait = cam.aspect < 1
    const turn = r.origin.angle
    // The live collision test uses a radius. Close the small visual gap at the
    // contact frame while keeping the recorded approach and outgoing trajectory.
    if (r.move && Math.abs(dt) < 0.085 && r.sourceTime < r.end) {
      const head = r.move === 'Header' || r.move === 'Flying header'
      const point = (head ? actor.head : actor.legs[1].foot).getWorldPosition(new T.Vector3())
      if (r.move === 'Bicycle kick') {
        // Keep the cross moving across the boot, then follow the strike over the head.
        point.x += vx * dt * 0.8 - Math.sin(turn) * 0.085
        point.z += vz * dt * 0.8 - Math.cos(turn) * 0.085
        point.y = Math.max(point.y + 0.32, b.y)
      } else if (r.move === 'Scorpion') point.y += 0.286
      else point.addScaledVector(new T.Vector3(Math.sin(turn), 0, Math.cos(turn)), head ? 0.586 : 0.329)
      point.y = Math.max(0.228, point.y)
      b.lerp(point, 1 - T.MathUtils.smoothstep(Math.abs(dt), 0.013, 0.085))
    }
    const x = r.origin.x,
      z = r.origin.z,
      finish = r.destination
    const heading = Math.atan2(finish.x - x, finish.z - z)
    const sx = Math.sin(heading),
      sz = Math.cos(heading)
    const lead = T.MathUtils.smoothstep(dt, -0.06, 0.4)
    const p = r.progress
    switch (r.cut.name) {
      case 'Build-up': {
        // Hold both players for the release, then pan with the ball into the finish.
        // Use the recorded poses, so restarting a replay always gives the same framing.
        const passer = this.figures.actors[r.pass!.index].root.position
        const follow = T.MathUtils.smoothstep(r.sourceTime - r.pass!.time, 0, 0.65)
        const focus = this.passFocus.lerpVectors(passer, b, follow)
        const cx = (focus.x + hero.x) / 2
        const cz = (focus.z + hero.z) / 2
        cam.position.set(cx - dir * 6, 11, cz + 12)
        cam.lookAt(cx, 1.05, cz)
        cam.fov = portrait ? 54 : 41
        this.moveBack(this.fitDistance(focus, hero))
        break
      }
      case 'Skill cam': {
        const a = heading + r.skillAngle + Math.sign(r.skillAngle) * 0.63 * (p - 0.5),
          radius = portrait ? Math.max(5.5, 3.5 / cam.aspect) : 4.75
        cam.position.set(hero.x + Math.sin(a) * radius, 1.51 - 0.42 * p, hero.z + Math.cos(a) * radius)
        cam.position.x = clamp(cam.position.x, -H + 0.28, H - 0.28)
        // A diving player's face extends well beyond the hips, especially in portrait.
        const dive = r.move === 'Scorpion' || r.move === 'Flying header'
        const shift = dive ? 0.47 * (1 - T.MathUtils.smoothstep(Math.abs(dt), 0.05, 0.23)) : 0
        const pan = portrait ? 0.075 : 0.135
        cam.lookAt(
          hero.x + sx * shift + pan * (b.x - hero.x),
          1.04 + 0.18 * (b.y - 1),
          hero.z + sz * shift + pan * (b.z - hero.z),
        )
        cam.fov = portrait ? 47 : r.move === 'Bicycle kick' ? 38 : 35
        break
      }
      case 'Chase cam': {
        const pull = portrait ? 7.2 : 5.7
        const follow = 0.58 * lead
        const offset = (portrait ? 1.38 : 2.69) * dir
        cam.position.set(
          x - sx * pull + sz * offset + (b.x - x) * follow,
          3.8 + 1.65 * lead,
          z - sz * pull - sx * offset + (b.z - z) * follow,
        )
        cam.lookAt(
          T.MathUtils.lerp(x, b.x, 0.23 + 0.77 * lead),
          1.08 + 0.36 * (b.y - 1),
          T.MathUtils.lerp(z, b.z, 0.23 + 0.77 * lead),
        )
        cam.fov = portrait ? 56 : 40
        break
      }
      case 'Goal line': {
        const side = finish.z >= 0 ? -1 : 1
        const depth = Math.max(0, (finish.x - b.x) * dir)
        cam.position.set(
          dir * (H - 2.6 + 1.73 * p),
          2.27 + 0.92 * (1 - p),
          side * (10.3 + (portrait ? 3 : 0)),
        )
        cam.lookAt(b.x + dir * Math.min(2.2, depth * 0.34), 0.75 + b.y * 0.39, b.z * 0.79)
        cam.fov = portrait ? 56 : 35
        break
      }
    }
  }
  metrics() {
    const { render, memory } = this.gl.info
    const framing = this.awayRing.visible
      ? [this.marker, this.awayMarker, this.ring, this.awayRing, this.ball].map((obj) =>
          obj.position.clone().project(this.cam).toArray(),
        )
      : undefined
    return { frame: this.frame, draws: render.calls, triangles: render.triangles, framing, ...memory }
  }
}
