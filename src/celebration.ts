import * as T from 'three'
import { Figure } from './figure'
import { Lens } from './lens'
import { clubs } from './clubs'
import { clamp, type Celebration } from './match'
import { texture } from './stadium'

const pi = Math.PI
const ease = (low: number, high: number, value: number) => T.MathUtils.smoothstep(value, low, high)

function mesh<M extends T.Material>(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  mat: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const obj = new T.Mesh(geometry, mat)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function form(parent: T.Object3D, mat: T.Material, depth: number, ...rings: [number, number][]) {
  const obj = mesh(
    parent,
    new T.LatheGeometry(
      rings.map(([r, y]) => new T.Vector2(r, y)),
      32,
      -pi,
    ),
    mat,
  )
  obj.scale.z = depth
  return obj
}
function tube(parent: T.Object3D, mat: T.Material, r: number, ...nodes: number[][]) {
  const path = new T.CatmullRomCurve3(nodes.map(([x, y, z]) => new T.Vector3(x, y, z)))
  return mesh(parent, new T.TubeGeometry(path, 16, r, 8), mat)
}
const fabric = (color = '#ffffff') => new T.MeshStandardMaterial({ color, roughness: 0.8 })

function contact(parent: T.Object3D, map: T.Texture, width: number, depth: number, opacity: number) {
  const shade = mesh(
    parent,
    new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }),
    0,
    0.01,
    0,
  )
  shade.rotation.x = -pi / 2
  return shade
}

const V = T.Vector3
class Performer extends Figure {
  shadow: ReturnType<typeof contact>
  soles: ReturnType<typeof contact>[]
  constructor(scene: T.Scene, shade: T.Texture) {
    super()
    scene.add(this.root)
    this.shadow = contact(this.root, shade, 1.63, 1.22, 0.62)
    this.soles = this.legs.map(() => contact(this.root, shade, 0.48, 0.59, 0.78))
  }
  ground(jump: number, kneel: number) {
    this.shadow.material.opacity = 0.67 - 0.34 * jump
    for (const [i, { foot, knee }] of this.legs.entries()) {
      const pt = this.root.worldToLocal(foot.getWorldPosition(new V()))
      if (kneel) pt.lerp(this.root.worldToLocal(knee.getWorldPosition(new V())), kneel)
      this.soles[i].position.set(pt.x, 0.009, pt.z)
      this.soles[i].material.opacity = 0.8 * (1 - ease(0.135, 0.36, pt.y))
    }
  }
  crouch(dip: number, jump: number) {
    this.hips.position.y += jump * 0.445 - 0.115 * dip
    for (const { upper, knee, foot, s } of this.legs) {
      upper.rotation.x -= 0.63 * dip + jump * (s > 0 ? 1.08 : 0.18)
      knee.rotation.x += 1.25 * dip + jump * (s > 0 ? 0.76 : 1.13)
      foot.rotation.x -= 0.62 * dip
    }
  }
  slide(t: number, k: number) {
    this.hips.position.y = T.MathUtils.lerp(this.hips.position.y, 0.36, k)
    for (const { upper, knee, foot, s } of this.legs) {
      upper.rotation.x = T.MathUtils.lerp(upper.rotation.x, -0.176, k)
      upper.rotation.z += s * 0.127 * k
      knee.rotation.x = T.MathUtils.lerp(knee.rotation.x, 1.76, k)
      foot.rotation.x = T.MathUtils.lerp(foot.rotation.x, 1.16, k)
    }
    const sway = Math.sin(ease(1.34, 2.77, t) * pi)
    this.body.rotation.x -= k * (0.09 + 0.17 * sway)
    this.head.rotation.x += k * (0.19 + 0.13 * sway)
  }
  // With short arms the captain can throw the cup high and catch it with both hands.
  lift(cup: T.Group, t: number) {
    const flight = clamp((t - 1.62) / 1.78, 0, 1)
    const arc = 4 * flight * (1 - flight)
    const dip = ease(0.63, 1.24, t) - ease(1.24, 1.61, t) + ease(3.4, 3.55, t) - ease(3.55, 3.97, t)
    const up = ease(1.23, 1.66, t) - ease(3.38, 3.61, t)
    const cheer = ease(3.59, 4.14, t)
    this.crouch(dip, 0)
    this.head.rotation.x = 0.175 - 0.49 * arc - 0.18 * cheer
    this.head.rotation.z = 0.065 * Math.sin(t * 3)
    const target = 0.9 + 0.28 * up - 0.209 * dip + 0.062 * cheer + 0.016 * Math.sin(t * 5)
    cup.position.set(0.03 * Math.sin(t * 4), target + arc * 1.35, 0.431 + 0.096 * arc)
    cup.rotation.set(0, 2 * pi * ease(0, 1, flight), 0.05 * Math.sin(t * 4) + 0.125 * arc)
    for (const [i, { s }] of this.arms.entries()) {
      const goal = new V(s * 0.312, -0.023, 0).applyQuaternion(cup.quaternion).add(cup.position)
      goal.y -= this.hips.position.y
      goal.lerp(new V(0.547 * s, 0.747 + 0.048 * Math.sin(t * 6), 0.152), ease(0, 0.37, arc))
      this.reach(i, goal)
    }
    this.expression(arc > 0.29 ? 'laugh' : dip > 0.63 ? 'blink' : cheer > 0.7 ? 'grin' : 'smile')
  }
}

function makeCup() {
  const cup = new T.Group()
  // Painted reflection strip gives the polished metal the same banks of stadium lights as the background.
  const metal = texture(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 0)
    for (const [x, color] of [
      [0, '#b07919'],
      [0.12, '#ffc032'],
      [0.19, '#fff9c9'],
      [0.24, '#c28722'],
      [0.35, '#ffffcd'],
      [0.39, '#ffb81e'],
      [0.45, '#9b500e'],
      [0.49, '#ffb325'],
      [0.59, '#fff7b2'],
      [0.64, '#c8871e'],
      [0.71, '#fffbd9'],
      [0.78, '#ffd13c'],
      [1, '#b07919'],
    ] as const)
      g.addColorStop(x, color)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 256)
  })
  const gold = new T.MeshStandardMaterial({
    map: metal,
    roughness: 0.22,
    metalness: 0.33,
    side: T.DoubleSide,
  })
  const base = fabric('#0d1c31')
  form(cup, base, 1, [0.134, -0.246], [0.14, -0.23], [0.118, -0.197], [0, -0.197])
  form(
    cup,
    gold,
    1,
    [0.141, -0.235],
    [0.145, -0.223],
    [0.113, -0.215],
    [0.125, -0.2],
    [0.12, -0.192],
    [0.061, -0.182],
    [0.046, -0.155],
    [0.056, -0.14],
    [0.112, -0.13],
    [0.152, -0.116],
    [0.182, -0.056],
    [0.203, 0.107],
    [0.225, 0.17],
    [0.239, 0.184],
    [0.239, 0.204],
    [0.217, 0.206],
    [0.185, 0.08],
    [0, -0.084],
  )
  for (const s of [-1, 1])
    tube(
      cup,
      gold,
      0.024,
      [0.2 * s, 0.142, 0],
      [0.302 * s, 0.147, 0],
      [0.31 * s, 0.001, 0],
      [0.23 * s, -0.116, 0],
      [0.142 * s, -0.121, 0],
    )
  for (const [y, r] of [
    [-0.14, 0.073],
    [-0.18, 0.063],
    [0.142, 0.216],
    [0.202, 0.232],
  ]) {
    mesh(cup, new T.TorusGeometry(r, 0.012, 8, 36), gold, 0, y, 0).rotation.x = pi / 2
  }
  return cup
}

function seeded() {
  let seed = 1234567
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
function backdrop(scene: T.Scene) {
  const random = seeded()
  const crowd = texture(2048, 1024, (c) => {
    const dusk = c.createLinearGradient(0, 0, 0, 1024)
    dusk.addColorStop(0, '#041026')
    dusk.addColorStop(0.7, '#162b4c')
    dusk.addColorStop(1, '#12304b')
    c.fillStyle = dusk
    c.fillRect(0, 0, 2048, 1024)
    for (let i = 0; i < 2000; i++) {
      const x = random() * 2048,
        y = random() * 335
      c.fillStyle = '#6489c226'
      c.fillRect(x, y, 1, 1)
    }
    const colors = ['#152444', '#3762a1', '#9a4e52', '#b7cde0', '#efbe87', '#7592b4', '#175fe8', '#3b6481']
    for (let tier = 0; tier < 3; tier++) {
      const top = 395 + 194 * tier
      for (let j = 0; j < 8000; j++) {
        const x = random() * 2048
        if (x % 255 < 17) continue
        const y = top + random() * 153
        c.fillStyle = colors[Math.floor(random() * colors.length)]
        c.globalAlpha = 0.22 + random() * 0.72
        c.fillRect(x, y, 3 + random() * 6, 4 + random() * 10)
      }
      c.globalAlpha = 1
      c.fillStyle = '#07132b'
      c.fillRect(0, top + 157, 2048, 39)
      c.fillStyle = '#2e5892'
      c.fillRect(0, top + 160, 2048, 5)
      for (let i = 0; i < 80; i++) {
        c.fillStyle = random() > 0.4 ? '#b9dfff' : '#ffe6c3'
        c.beginPath()
        c.arc(random() * 2048, top + random() * 147, random() * 4, 0, 2 * pi)
        c.fill()
      }
    }
    // Defocus a single completed layer. Filtering each spectator separately exhausts the GPU.
    c.filter = 'blur(4px)'
    c.drawImage(c.canvas, 0, 0)
    c.filter = 'none'
    c.fillStyle = '#06132d4a'
    c.fillRect(0, 0, 2048, 1024)
    for (let i = 0; i < 4; i++) {
      const x = i * 512 + 260
      const glow = c.createRadialGradient(x, 350, 2, x, 350, 325)
      glow.addColorStop(0, '#cbf0ffeb')
      glow.addColorStop(0.48, '#61b0ff62')
      glow.addColorStop(1, '#71a8ff00')
      c.fillStyle = glow
      c.fillRect(0, 0, 2048, 1000)
      c.shadowColor = '#9fd6ff'
      c.shadowBlur = 23
      c.fillStyle = '#f0ffff'
      for (let k = 0; k < 14; k++)
        for (let j = 0; j < 3; j++) {
          c.beginPath()
          c.arc(x + k * 19 - 125, 333 + j * 15, 6.6, 0, pi * 2)
          c.fill()
        }
      c.shadowBlur = 0
    }
  })
  const ring = (radius: number, y: number, height: number, map: T.Texture, copies: number) => {
    map.wrapS = T.RepeatWrapping
    map.repeat.x = -copies
    return mesh(
      scene,
      new T.CylinderGeometry(radius, radius, height, 96, 1, true),
      new T.MeshBasicMaterial({ side: T.BackSide, map }),
      0,
      y,
      0,
    )
  }
  ring(42, 13.7, 28, crowd, 4)
  const led = texture(1024, 84, () => {})
  const board = ring(35, 0.69, 1.32, led, 14)
  ring(41, 7.3, 0.56, led, 18)
  const grass = texture(1024, 1024, (c) => {
    c.fillStyle = '#245b36'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 140000; i++) {
      c.fillStyle = random() > 0.45 ? '#9cc85739' : '#062b3536'
      c.fillRect(random() * 1024, random() * 1024, 1 + random() * 3, 2 + random() * 5)
    }
  })
  grass.wrapS = grass.wrapT = T.RepeatWrapping
  grass.repeat.set(10, 10)
  const pitch = mesh(
    scene,
    new T.PlaneGeometry(84, 84),
    new T.MeshStandardMaterial({ map: grass, roughness: 0.98 }),
  )
  pitch.rotation.x = -pi / 2
  pitch.receiveShadow = true
  const chalk = new T.MeshBasicMaterial({ color: '#d6e7d8' })
  mesh(scene, new T.PlaneGeometry(69, 0.12), chalk, 0, 0.005, -13).rotation.x = -pi / 2
  mesh(scene, new T.PlaneGeometry(0.12, 56), chalk, 8, 0.005, 0).rotation.x = -pi / 2
  // Individual blades break up the turf at the lower tracking angle.
  const blades = new T.InstancedMesh(new T.ConeGeometry(0.009, 0.058, 3), fabric(), 12000)
  const pen = new T.Object3D()
  for (let i = 0; i < blades.count; i++) {
    pen.position.set((random() - 0.5) * 12, 0.009, random() * 13 - 9)
    pen.rotation.z = random() - 0.5
    pen.scale.setScalar(0.32 + random() * 0.74)
    pen.updateMatrix()
    blades.setMatrixAt(i, pen.matrix)
    blades.setColorAt(i, new T.Color(random() > 0.5 ? '#5ea547' : '#217544'))
  }
  scene.add(blades)
  return { led, board }
}

class Streamers {
  mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide }), 360)
  items: { x: number; y: number; z: number; r: number }[] = []
  pen = new T.Object3D()
  constructor(scene: T.Scene) {
    const random = seeded()
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
    for (let i = 0; i < this.mesh.count; i++) {
      this.items.push({ x: random() * 11 - 5.5, y: random() * 7, z: random() * 8 - 6, r: random() })
    }
  }
  paint(c: Celebration) {
    const club = clubs[c.club]
    const inks = [club.shirt, club.trim, '#e3ff7e', '#ffd54d', '#f7feff']
    for (let i = 0; i < this.items.length; i++) this.mesh.setColorAt(i, new T.Color(inks[i % inks.length]))
    this.mesh.instanceColor!.needsUpdate = true
  }
  update(c: Celebration, t: number) {
    const win = c.kind === 'trophy' || c.kind === 'shootout'
    this.mesh.count = win ? 360 : 105
    const age = t - (c.kind === 'trophy' ? 1.34 : 1.04)
    this.mesh.visible = age > 0
    if (age <= 0) return
    for (let i = 0; i < this.mesh.count; i++) {
      const { x, y, z, r } = this.items[i]
      const a = age * (1.9 + r * 0.5) + r * 7
      const h = 3.35 + y - age * (1.76 + r * 0.7)
      const off = z > -0.45 && Math.abs(x) < 1.16 ? Math.sign(x) * 1.3 : 0
      this.pen.position.set(x + off + Math.sin(a) * 0.37, Math.max(0.018, h), z + Math.cos(a * 0.94) * 0.39)
      this.pen.rotation.set(h < 0.02 ? pi / 2 : a * 2.7, a * 0.92, a * 1.67)
      const size = (win ? 1 : 0.64) * (0.63 + r * 0.7)
      this.pen.scale.set(0.028 * size, 0.084 * size, 1)
      this.pen.updateMatrix()
      this.mesh.setMatrixAt(i, this.pen.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

// A pitchside insert uses local coordinates. The live match stays frozen at the goal line.
export class CelebrationView {
  lens = new Lens()
  key = new T.DirectionalLight('#fff1e0', 2.06)
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(36, 1, 0.05, 110)
  players: Performer[]
  backdrop = backdrop(this.scene)
  cup = makeCup()
  paper = new Streamers(this.scene)
  current?: Celebration
  constructor() {
    const shade = texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 1, 64, 64, 64)
      g.addColorStop(0, '#00121a')
      g.addColorStop(0.5, '#0018229a')
      g.addColorStop(1, '#00132200')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
    this.players = [0, 1, 2].map(() => new Performer(this.scene, shade))
    this.scene.background = new T.Color('#07152c')
    this.scene.fog = new T.FogExp2('#284674', 0.011)
    this.scene.add(new T.HemisphereLight('#eaf3ff', '#ffdfd3', 1.51))
    const key = this.key
    key.castShadow = true
    key.shadow.mapSize.set(1536, 1536)
    Object.assign(key.shadow.camera, { left: -3.3, right: 3.3, top: 3.3, bottom: -3.3, near: 0.25, far: 23 })
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.normalBias = 0.008
    key.shadow.bias = -0.00015
    key.shadow.radius = 2
    this.scene.add(key.target)
    const rim = new T.DirectionalLight('#c2e0ff', 3.13)
    rim.position.set(1, 3, -6)
    const side = new T.DirectionalLight('#d5e8ff', 0.84)
    side.position.set(6, 2, 1)
    this.scene.add(key, rim, side)
  }
  stage(c: Celebration) {
    this.current = c
    this.players.forEach((rig, i) => rig.dress(c.players[i], c.club))
    this.paper.paint(c)
    const trophy = c.kind === 'trophy'
    this.cup.visible = trophy
    if (trophy) this.players[0].root.add(this.cup)
    const club = clubs[c.club]
    const ctx = (this.backdrop.led.image as HTMLCanvasElement).getContext('2d')!
    ctx.fillStyle = club.shirt
    ctx.fillRect(0, 0, 1024, 84)
    ctx.fillStyle = club.trim
    ctx.font = 'italic 900 60px Arial'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText(club.name.toUpperCase(), 320, 45, 570)
    ctx.fillStyle = '#c0ff32'
    ctx.fillRect(634, 0, 390, 84)
    ctx.fillStyle = '#081526'
    ctx.fillText(trophy ? 'CHAMPIONS' : c.kind === 'shootout' ? 'VICTORY' : 'GOAL!', 828, 45, 355)
    this.backdrop.led.needsUpdate = true
  }
  render(gl: T.WebGLRenderer, c: Celebration, t: number, aspect: number) {
    if (c !== this.current) this.stage(c)
    const trophy = c.kind === 'trophy',
      knees = c.kind === 'slide',
      wing = c.kind === 'wings'
    const hero = this.players[0],
      end = ease(2.48, 4.52, t)
    const slow = ease(1.05, 2.4, t)
    const slide = knees ? ease(1.04, 1.5, t) : 0
    const leap = c.kind === 'leap' || c.kind === 'shootout'
    const air = clamp((t - 1.29) / 0.74, 0, 1)
    const jump = leap ? 4 * air * (1 - air) : 0
    const dip = leap ? ease(0.97, 1.2, t) - ease(1.2, 1.34, t) + ease(1.96, 2.1, t) - ease(2.1, 2.35, t) : 0
    const run = trophy ? 0 : knees ? 1 - slide : 1 - ease(1.04, 1.94, t)
    // Integrate forward speed with constant deceleration through the stop.
    const stopTime = knees ? 2.45 : 2.05
    const remaining = Math.max(0, stopTime - t)
    const z = trophy
      ? 0
      : -(t < 1 ? stopTime - 1 + 2 * (1 - t) : (remaining * remaining) / (stopTime - 1)) * 2.35
    hero.root.position.set(0, 0, z)
    hero.root.rotation.y = trophy
      ? 0.09 * Math.sin(t * 2)
      : 0.28 * (1 - slow) + 0.12 * Math.sin(3 * t) + 0.1 * end
    const embrace = wing ? ease(2.58, 3.54, t) : 0
    const toss = trophy ? ease(1.07, 1.95, t) - ease(3.16, 4.15, t) : 0
    hero.stride(z * 3.94, run)
    if (trophy) hero.lift(this.cup, t)
    else {
      if (knees) hero.slide(t, slide)
      if (leap) hero.crouch(dip, jump)
      hero.head.rotation.y += 0.16 * (1 - slow) + 0.132 * Math.sin(t * 3 + 0.4) - 0.21 * end
      hero.head.rotation.x += 0.145 * slow - 0.07 * end
      hero.head.rotation.z += 0.116 * Math.sin(t * 4) * slow + 0.04 * embrace
      const spread = ease(0.39, 1.12, t)
      for (const [i, { s }] of hero.arms.entries()) {
        const hand = new V(s * 0.733, 0.427 + 0.071 * Math.sin(t * 5 + s), 0.084)
        if (wing) {
          if (s === 1) hand.lerp(new V(0.493, 0.747, 0.09), ease(1.38, 1.94, t) * (1 - embrace))
          hand.lerp(new V(s * 0.618, 0.39, -0.237), embrace)
        } else if (leap) {
          const pump = ease(0.94, 1.57, t) - ease(1.66, 2.19, t)
          hand.lerp(new V(s * 0.507, s < 0 ? 0.816 : 0.126, s < 0 ? 0.123 : 0.27), pump)
        }
        if (!wing)
          hand.lerp(
            new V(s * (0.55 + 0.057 * Math.cos(t * 6)), 0.726 + 0.085 * Math.sin(t * 8 + s), 0.16),
            ease(2.05, 2.74, t),
          )
        hero.reach(i, hand, spread)
      }
      hero.expression(
        t < 0.68
          ? 'smile'
          : jump > 0.61 || (slide && t > 1.45 && t < 2.22) || (wing && t > 3.64)
            ? 'laugh'
            : t > 2.65 && t < 3.12
              ? 'wink'
              : 'grin',
      )
    }
    hero.ground(jump, slide)
    for (let i = 1; i <= 2; i++) {
      const mate = this.players[i],
        s = i === 1 ? -1 : 1
      const arrive = trophy ? 1 : ease(0.55 + i * 0.19, 2.97 + i * 0.2, t)
      const mz = z - (1 - arrive) * (4.3 + i) - 0.68 - 0.094 * i + 0.59 * embrace
      const side = s * ((trophy ? 1.17 : 1.22) + (1 - arrive) * 1.45 - 0.305 * embrace)
      mate.root.position.set(side, 0, mz)
      mate.root.rotation.y = -s * (0.22 + 0.12 * arrive - 0.21 * embrace) - 0.24 * end
      const phase = t * (6 + i * 0.55) + mate.offset
      const hop = arrive * Math.max(0, Math.sin(phase)) * (1 - embrace)
      mate.stride(mz * 3.94 + i * 2.7, 1 - arrive)
      mate.crouch(arrive * 0.37 * Math.max(0, -Math.sin(phase)) * (1 - embrace), hop * 0.48)
      mate.head.rotation.y -= 0.11 * s * arrive
      mate.head.rotation.x += 0.146 * arrive - 0.38 * toss
      mate.head.rotation.z += 0.1 * Math.cos(phase) * arrive + 0.095 * s * embrace
      mate.body.rotation.z += 0.071 * s * embrace
      for (const [j, { s: sign }] of mate.arms.entries()) {
        const wave = Math.sin(phase + 0.59 * sign)
        const goal = new V(
          sign * (0.577 + 0.069 * wave),
          0.653 + 0.139 * wave,
          0.104 + 0.061 * Math.cos(phase),
        )
        if (sign !== s) {
          goal.lerp(new V(sign * 0.31, 0.22, 0.371), trophy ? 0.68 : 0)
          goal.lerp(new V(sign * 0.5, 0.252, -0.258), embrace)
        } else goal.lerp(new V(sign * 0.603, 0.634 + 0.076 * wave, 0.144), embrace)
        mate.reach(j, goal, arrive)
      }
      mate.expression(
        arrive < 0.6
          ? 'smile'
          : Math.sin(phase * 0.47) > 0.38 || (i === 1 && embrace > 0.8)
            ? 'laugh'
            : 'grin',
      )
      mate.ground(hop * 0.61, 0)
    }
    this.backdrop.board.rotation.y = 0.041 * t
    this.paper.update(c, t)
    const cam = this.camera,
      portrait = aspect < 1
    cam.aspect = aspect
    // Follow the run from a low three-quarter angle, arc across the finish, then include the teammates.
    const az = trophy ? 0.44 - 0.69 * ease(0, 5.6, t) : 0.85 - 0.92 * ease(0, 2.47, t) - 0.15 * end
    const radius =
      (trophy
        ? 3.47 + 1.43 * toss - 0.45 * ease(3.86, 5.53, t)
        : 3.94 - 0.51 * slow + 0.45 * end - 0.82 * embrace) * (portrait ? 1.18 : 1)
    const low = slide * (1 - 0.63 * end)
    const y = trophy ? 1.61 + 0.44 * toss : 1.33 - 0.265 * slow + 0.24 * end - 0.154 * low + 0.14 * embrace
    cam.position.set(Math.sin(az) * radius, y, z + Math.cos(az) * radius)
    cam.lookAt(
      0,
      trophy
        ? 1.135 + 0.415 * toss + 0.13 * ease(3.75, 5.5, t)
        : 1.116 - 0.263 * low + 0.32 * jump + 0.085 * end + 0.121 * embrace,
      z,
    )
    cam.fov =
      (trophy ? 34 + toss : 34 + slide - 3 * embrace) +
      jump * 4 +
      (portrait ? 14 + end * 4 + (trophy ? 8 : 0) : 0)
    cam.updateProjectionMatrix()
    this.key.position.set(-6, 6.1, z + 4)
    this.key.target.position.set(0, 0.8, z)
    this.lens.draw(gl, this.scene, cam, hero.head.getWorldPosition(new V()))
  }
}
