import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clubs } from './clubs'
import { emblem } from './art'
import { kit } from './kit'
import type { Player } from './match'
import type { SkillMove } from './skills'
import { texture } from './stadium'

const pi = Math.PI
const V = T.Vector3
const down = new V(0, -1, 0)
const smooth = T.MathUtils.smoothstep
const sides = [-1, 1]
const navy = '#18223b'

function joint(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  o.position.set(x, y, z)
  parent.add(o)
  return o
}

// Rounded vinyl shapes. Latitude controls the cheeks, the sleeves and the curved jersey hem.
function rounded(detail: boolean, power: number, seam = 0, cap = false) {
  const small = power === 3.8
  const w = small ? (detail ? 20 : 10) : detail ? 48 : 16,
    h = small ? (detail ? 14 : 8) : detail ? 28 : 10
  // The cut hairline ends on a ring, so it needs both triangles in every final quad.
  const mesh = new T.SphereGeometry(1, w, h, 0, 2 * pi, 0, cap ? pi / 2 : pi)
  const { position, uv } = mesh.attributes
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      const k = j * (w + 1) + i
      const a = pi * ((i * 2) / w - 1) + seam,
        x = Math.sin(a),
        z = Math.cos(a)
      const hairline = -0.64 + 1.05 * smooth(z, -0.28, 0.81) + 0.032 * Math.sin(5 * a)
      const v = cap ? Math.cos(Math.min(1, j / (h - 1)) * Math.acos(hairline)) : Math.cos((pi * j) / h)
      const r = Math.pow(Math.max(0, 1 - Math.abs(v) ** power), 1 / power)
      const f = r / (Math.abs(x) ** 2.32 + Math.abs(z) ** 2.32) ** (1 / 2.32)
      const edge = cap && j === h
      position.setXYZ(k, x * f, v, z * f)
      if (edge) position.setXYZ(k, x * f * 0.85, v - 0.045, z * f * 0.85)
      uv.setXY(k, i / w, 0.5 + 0.5 * v)
    }
  mesh.computeVertexNormals()
  // Match normals at the wrap and poles.
  const normals = mesh.attributes.normal
  for (let j = 0; j <= h; j++) {
    const a = j * (w + 1),
      b = a + w
    const n = new V().fromBufferAttribute(normals, a).add(new V().fromBufferAttribute(normals, b)).normalize()
    normals.setXYZ(a, n.x, n.y, n.z)
    normals.setXYZ(b, n.x, n.y, n.z)
    if (!j || (!cap && j === h)) for (let i = a; i <= b; i++) normals.setXYZ(i, 0, j ? -1 : 1, 0)
  }
  return mesh
}
function haircut(detail: boolean, style: number) {
  const parts = [rounded(detail, 2.55, 0, true).scale(0.419, 0.385, 0.389).translate(0, 0.01, -0.014)]
  const lock = (x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0, turn = 0) => {
    parts.push(
      new T.SphereGeometry(1, detail ? 20 : 8, detail ? 12 : 6)
        .scale(w, h, d)
        .rotateZ(tilt)
        .rotateY(turn)
        .translate(x, y, z),
    )
  }
  for (const s of sides) lock(0.365 * s, 0.076, 0.076, 0.048, 0.155, 0.132, 0.11 * s, 0.14 * s)
  if (style === 0) {
    // Wide, side-swept fringe.
    lock(-0.09, 0.257, 0.244, 0.269, 0.126, 0.13, 0.37, -0.24)
    lock(0.161, 0.236, 0.26, 0.189, 0.099, 0.098, -0.48, 0.37)
    lock(-0.235, 0.163, 0.202, 0.149, 0.084, 0.114, 0.74, -0.45)
    lock(0.005, 0.365, 0.039, 0.206, 0.085, 0.173, 0.19)
    lock(0.059, 0.4, -0.01, 0.167, 0.046, 0.078, 0.49)
  } else if (style === 1) {
    for (let i = -1; i <= 1; i++)
      lock(i * 0.14, 0.292 - 0.032 * Math.abs(i), 0.226 - 0.038 * i * i, 0.147, 0.147, 0.174, 0.47, 0.3 * i)
    lock(-0.017, 0.354, 0.114, 0.234, 0.123, 0.165, 0.29)
    lock(0.12, 0.394, 0.166, 0.133, 0.082, 0.115, 0.56)
  } else if (style === 2) {
    // Soft curls around the crown.
    for (let i = 0; i < 14; i++) {
      const a = (i / 7) * pi
      lock(
        0.33 * Math.sin(a),
        0.177 + 0.044 * Math.cos(a) + 0.022 * Math.cos(i * 13.9),
        0.306 * Math.cos(a),
        0.132,
        0.144,
        0.132,
      )
    }
    for (let i = 0; i < 8; i++)
      lock(
        0.213 * Math.sin((i * pi) / 4),
        0.334 + 0.025 * Math.cos(i * 5),
        0.18 * Math.cos((i * pi) / 4),
        0.145,
        0.128,
        0.145,
      )
    lock(0.01, 0.384, 0, 0.18, 0.121, 0.19)
  } else {
    for (let i = -2; i <= 2; i++) {
      lock(
        i * 0.126,
        0.222 - 0.018 * Math.abs(i),
        0.288 - 0.028 * i * i,
        0.102,
        0.127 - 0.016 * (i % 2),
        0.092,
        0.42,
        i * 0.33,
      )
    }
    lock(0.067, 0.353, 0.128, 0.205, 0.08, 0.157, -0.2)
    lock(-0.089, 0.363, 0.07, 0.131, 0.058, 0.103, -0.55)
  }
  return mergeGeometries(parts)
}

function shapes(detail: boolean) {
  return {
    ball: new T.SphereGeometry(1, detail ? 22 : 10, detail ? 16 : 7),
    round: rounded(detail, 3.8),
    head: rounded(detail, 2.48),
    top: rounded(detail, 4.1, pi / 2),
    hair: [0, 1, 2, 3].map((i) => haircut(detail, i)),
  }
}
const sets = new Map<boolean, ReturnType<typeof shapes>>()
const tint = (color: string) => new T.MeshStandardMaterial({ color, roughness: 0.72 })
type Paint = ReturnType<typeof tint>
function shape(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: Paint,
  x: number,
  y: number,
  z: number,
  w = 1,
  h = 1,
  d = 1,
) {
  const piece = new T.Mesh(geo, mat)
  piece.position.set(x, y, z)
  piece.scale.set(w, h, d)
  piece.castShadow = true
  parent.add(piece)
  return piece
}

type Mood = 'smile' | 'grin' | 'laugh' | 'blink' | 'wink'
const faces = new Map<string, T.CanvasTexture>()
function face(skin: string, mood: Mood, detail: boolean) {
  const key = skin + mood + detail
  if (!faces.has(key)) {
    const s = detail ? 1 : 0.25
    faces.set(
      key,
      texture(1536 * s, 512 * s, (c) => {
        c.scale(s, s)
        c.fillStyle = skin
        c.fillRect(0, 0, 1536, 512)
        c.translate(768, 256)
        const oval = (x: number, y: number, w: number, h: number, color: string) => {
          c.fillStyle = color
          c.beginPath()
          c.ellipse(x, y, w, h, 0, 0, 2 * pi)
          c.fill()
        }
        const ink = '#291a29'
        c.lineCap = 'round'
        c.strokeStyle = ink
        for (const side of sides) {
          const x = side * 102
          const glow = c.createRadialGradient(x * 1.35, 89, 6, x * 1.35, 89, 52)
          glow.addColorStop(0, '#ff778791')
          glow.addColorStop(1, '#ff677500')
          c.fillStyle = glow
          c.fillRect(x * 1.35 - 54, 35, 108, 108)
          oval(x * 1.38, 88, 30, 14, '#ff879283')
          if (mood === 'laugh' || mood === 'blink' || (mood === 'wink' && side === 1)) {
            c.lineWidth = 12
            c.beginPath()
            c.moveTo(x - 25, 48)
            c.quadraticCurveTo(x, 10, x + 25, 48)
            c.stroke()
          } else {
            oval(x, 38, 23, 32, ink)
            oval(x - 6, 26, 8.5, 9.5, '#fffaf3')
            oval(x + 7, 51, 4, 4, '#ffdcba')
          }
          // Short, gently curved brows sit well above the eyes.
          c.lineWidth = 8
          c.strokeStyle = '#46212aaf'
          c.beginPath()
          c.moveTo(x - 18, -20)
          c.quadraticCurveTo(x, -34, x + 18, -20)
          c.stroke()
          c.strokeStyle = ink
        }
        c.lineWidth = 11
        c.beginPath()
        if (mood === 'smile' || mood === 'blink') {
          c.moveTo(-32, 85)
          c.bezierCurveTo(-16, 113, 16, 113, 32, 85)
          c.stroke()
        } else {
          const w = mood === 'laugh' ? 57 : 48
          c.moveTo(-w, 78)
          c.bezierCurveTo(-w, 69, -32, 81, 0, 81)
          c.bezierCurveTo(32, 81, w, 69, w, 78)
          c.bezierCurveTo(w - 7, 158, 7 - w, 158, -w, 78)
          c.fillStyle = '#481f32'
          c.fill()
          c.clip()
          oval(1, 145, 45, 33, '#ff7283')
        }
      }),
    )
  }
  return faces.get(key)!
}

function jersey(c: CanvasRenderingContext2D, p: Player, id: number, shirt: string, trim: string) {
  const scale = c.canvas.width / 1024
  c.save()
  c.scale(scale, scale)
  c.fillStyle = shirt
  c.fillRect(0, 0, 1024, 384)
  // Place the seam under the sleeve. The front and back are a half-turn apart.
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (const x of [256, 768]) {
    c.fillStyle = trim
    c.globalAlpha = 0.085
    for (let i = -3; i <= 3; i++) c.fillRect(x + 48 * i - 12, 0, 24, 384)
    c.globalAlpha = 1
    c.beginPath()
    c.moveTo(x - 96, 0)
    c.lineTo(x, 86)
    c.lineTo(x + 96, 0)
    c.lineTo(x + 64, 0)
    c.lineTo(x, 52)
    c.lineTo(x - 64, 0)
    c.fill()
    c.font = '900 ' + (x === 256 ? '136' : '166') + 'px Arial'
    c.fillText(String(p.number), x, x === 256 ? 238 : 224, 145)
    c.fillRect(x - 256, 342, 512, 10)
  }
  c.translate(335, 121)
  c.scale(0.69, 0.69)
  c.fillStyle = trim
  c.beginPath()
  c.arc(0, 0, 50, 0, 2 * pi)
  c.fill()
  c.translate(-50, -50)
  c.fillStyle = shirt
  c.fill(new Path2D(emblem[clubs[id].mark]), 'evenodd')
  c.restore()
}

export class Figure {
  root = new T.Group()
  hips = joint(this.root, 0, 0.65)
  body = joint(this.hips)
  head = joint(this.body, 0, 0.86, 0.021)
  legs: { upper: T.Group; knee: T.Group; foot: T.Group; s: number }[] = []
  arms: { arm: T.Group; elbow: T.Group; hand: T.Group; s: number }[] = []
  skin = tint('#ffcc9b')
  hair = tint('#3e252a')
  shirt = tint('#fff')
  trim = tint('#fff')
  shorts = tint('#fff')
  hem = tint('#fff')
  shoe = tint('#fff')
  mitt = tint('#fff')
  face = tint('#fff')
  jersey = tint('#fff')
  style: T.Mesh
  forms: ReturnType<typeof shapes>
  complexion = ''
  offset = 0
  constructor(public detail = true) {
    if (!sets.has(detail)) sets.set(detail, shapes(detail))
    const g = (this.forms = sets.get(detail)!)
    const ink = tint(navy),
      white = tint('#fff7e6')
    this.face.roughness = 0.91
    this.hair.roughness = 0.55
    this.jersey.map = texture(detail ? 1024 : 256, detail ? 384 : 96, () => {})
    shape(this.body, g.top, this.jersey, 0, 0.245, 0, 0.291, 0.275, 0.208)
    shape(this.hips, g.round, this.shorts, 0, -0.015, 0, 0.264, 0.105, 0.154)
    shape(this.head, g.head, this.face, 0, 0, 0, 0.396, 0.351, 0.359)
    this.style = shape(this.head, g.hair[0], this.hair, 0, 0, 0)
    for (const s of sides) {
      shape(this.head, g.ball, this.skin, 0.387 * s, -0.056, 0.002, 0.071, 0.085, 0.064)
      const arm = joint(this.body, s * 0.264, 0.367)
      const elbow = joint(arm, 0, -0.224)
      const hand = joint(elbow, 0, -0.229)
      shape(arm, g.ball, this.skin, 0, -0.165, 0, 0.084, 0.155, 0.086)
      shape(arm, g.round, this.shirt, 0, -0.065, 0, 0.116, 0.131, 0.129)
      shape(arm, g.round, this.trim, 0, -0.169, 0, 0.115, 0.027, 0.125)
      shape(elbow, g.ball, this.skin, 0, -0.097, 0, 0.085, 0.166, 0.085)
      shape(hand, g.ball, this.mitt, 0, 0, 0, 0.107, 0.116, 0.105)
      if (detail) shape(hand, g.ball, this.mitt, 0, 0.035, 0.077, 0.064, 0.071, 0.058)
      this.arms.push({ arm, elbow, hand, s })
      const upper = joint(this.hips, 0.137 * s, 0)
      const knee = joint(upper, 0, -0.27)
      const foot = joint(knee, 0, -0.262)
      shape(upper, g.ball, this.skin, 0, -0.19, 0, 0.105, 0.165, 0.107)
      shape(upper, g.round, this.shorts, 0, -0.078, 0, 0.144, 0.129, 0.171)
      shape(upper, g.round, this.hem, 0, -0.17, 0, 0.141, 0.017, 0.164)
      shape(knee, g.round, this.shirt, 0, -0.148, 0, 0.104, 0.152, 0.108)
      shape(knee, g.round, this.trim, 0, -0.053, 0, 0.111, 0.038, 0.113)
      if (detail) shape(knee, g.round, this.trim, 0, -0.112, 0, 0.106, 0.011, 0.109)
      shape(foot, g.round, this.shoe, 0, 0.004, 0.053, 0.13, 0.111, 0.189)
      shape(foot, g.round, ink, 0, -0.077, 0.053, 0.13, 0.039, 0.19)
      if (detail)
        for (let k = 0; k < 2; k++)
          shape(foot, g.ball, white, 0, 0.11 - k * 0.008, 0.08 + k * 0.047, 0.068, 0.015, 0.017)
      this.legs.push({ upper, knee, foot, s })
    }
  }
  dress(p: Player, id: number) {
    const n = p.appearance ?? p.side * 11 + p.i
    const { hair, skin, boot, style } = kit(n)
    this.offset = 0.53 * n
    this.complexion = skin
    this.style.geometry = this.forms.hair[style]
    this.hair.color.set(hair)
    this.skin.color.set(skin)
    this.mitt.color.set(p.i ? skin : '#fff')
    this.shoe.color.set(boot)
    const club = clubs[id]
    const shirt = p.i ? club.shirt : p.side ? '#a1f654' : '#ff793d',
      trim = p.i ? club.trim : navy
    this.shirt.color.set(shirt)
    this.trim.color.set(trim)
    this.shorts.color.set(p.i ? (p.side && trim === '#ffffff' ? trim : shirt) : navy)
    this.hem.color.copy(this.shorts.color.equals(this.trim.color) ? this.shirt.color : this.trim.color)
    this.expression('smile')
    const map = this.jersey.map!
    jersey((map.image as HTMLCanvasElement).getContext('2d')!, p, id, shirt, trim)
    map.needsUpdate = true
  }
  expression(mood: Mood) {
    this.face.map = face(this.complexion, mood, this.detail)
  }
  // Point each section of the rounded arm at a wrist target, with an outward elbow bend.
  reach(index: number, target: T.Vector3, amount = 1) {
    if (!amount) return
    const { arm, elbow, s } = this.arms[index]
    const line = target.clone().sub(arm.position)
    const length = T.MathUtils.clamp(line.length(), 0.073, 0.452)
    line.normalize()
    const bend = new V(s * 0.84, -1, -0.28)
    bend.addScaledVector(line, -bend.dot(line)).normalize()
    const d = (0.224 ** 2 - 0.229 ** 2 + length ** 2) / (2 * length)
    const upper = line
      .clone()
      .multiplyScalar(d)
      .addScaledVector(bend, Math.sqrt(Math.max(0, 0.224 ** 2 - d * d)))
    const lower = line.multiplyScalar(length).sub(upper)
    const q1 = new T.Quaternion().setFromUnitVectors(down, upper.normalize())
    const q2 = new T.Quaternion().setFromUnitVectors(down, lower.normalize())
    arm.quaternion.slerp(q1, amount)
    elbow.quaternion.slerp(q1.invert().multiply(q2), amount)
  }
  // Layer a brief wind-up, contact pose and recovery over the normal stride.
  // Time is relative to contact. The player faces away from the shot.
  private bicycle(t: number) {
    const weight = smooth(t, -0.29, -0.2) * (1 - smooth(t, 0.41, 0.55))
    const mix = (from: number, to: number) => T.MathUtils.lerp(from, to, weight)
    const jump = smooth(t, -0.21, 0)
    const fall = smooth(t, 0, 0.275)
    const roll = smooth(t, 0.24, 0.445)
    const swing = smooth(t, -0.123, 0.028)
    const follow = smooth(t, 0.028, 0.185)
    const tuck = smooth(t, 0.145, 0.388)
    const tilt = 0.12 - 1.68 * jump - 0.13 * fall + 1.72 * roll
    this.hips.position.y = mix(this.hips.position.y, 0.51 + 0.63 * jump - 0.78 * fall + 0.14 * roll)
    this.hips.rotation.x = mix(this.hips.rotation.x, tilt)
    this.hips.rotation.z = mix(this.hips.rotation.z, 0.11 * jump - 0.31 * fall + 0.2 * roll)
    this.body.rotation.x = mix(this.body.rotation.x, 0.17 - 0.12 * jump + 0.31 * fall - 0.16 * roll)
    this.body.rotation.y = mix(this.body.rotation.y, 0.21 * jump - 0.32 * swing)
    this.head.rotation.x = mix(this.head.rotation.x, -0.57 + 1.02 * jump - 0.49 * roll)
    for (const { upper, knee, foot, s } of this.legs) {
      // The leading knee rises first, then drops as the other boot sweeps overhead.
      const kick = s === 1
      const pedal = smooth(t, -0.22, -0.1) - smooth(t, -0.086, 0.046)
      const thigh = kick ? -0.55 - 1.43 * swing + 0.84 * follow : -0.46 - 1.36 * pedal
      const bend = kick ? 1.08 - 0.96 * swing + 0.52 * follow : 1.04 + 0.48 * swing
      upper.rotation.x = mix(upper.rotation.x, T.MathUtils.lerp(thigh, -1.12, tuck))
      upper.rotation.z = mix(upper.rotation.z, 0.13 * s)
      knee.rotation.x = mix(knee.rotation.x, T.MathUtils.lerp(bend, 1.62, tuck))
      foot.rotation.x = mix(foot.rotation.x, kick ? -0.09 - 0.28 * swing : -0.33)
    }
    for (const { arm, elbow, s } of this.arms) {
      arm.rotation.z = mix(arm.rotation.z, s * (0.82 + 0.36 * jump - 0.55 * roll))
      arm.rotation.x = mix(arm.rotation.x, -0.55 + 1.37 * jump + 0.36 * fall - 1.36 * roll)
      elbow.rotation.x = mix(elbow.rotation.x, -0.57 + 0.36 * fall)
    }
  }
  finish(move: SkillMove, elapsed: number, side = 1) {
    if (move === 'Bicycle kick') return this.bicycle(elapsed - 0.08)
    const hit = smooth(elapsed, -0.11, 0.055) * (1 - smooth(elapsed, 0.13, 0.55))
    if (move === 'Roulette') {
      const progress = T.MathUtils.clamp(elapsed / 0.55, 0, 1)
      this.hips.rotation.y = side * progress * 2 * pi
      this.body.rotation.z += 0.25 * side * hit
      this.head.rotation.y += 0.39 * side * hit
      for (const { arm, s } of this.arms) arm.rotation.z += s * 0.78 * hit
      return
    }
    if (move === 'No-look pass' || move === 'Heel flick' || move === 'Flick up') {
      const heel = move === 'Heel flick'
      this.hips.rotation.y = heel ? pi * hit : 0.18 * hit
      this.head.rotation.y += move === 'No-look pass' ? 1.29 * hit : 0
      this.head.rotation.x += move === 'Flick up' ? -0.27 * hit : 0.07 * hit
      this.legs[1].upper.rotation.x += (heel ? 0.61 : -1.18) * hit
      this.legs[1].knee.rotation.x += (heel ? 0.84 : 0.19) * hit
      this.legs[1].foot.rotation.x -= 0.36 * hit
      for (const { arm, s } of this.arms) arm.rotation.z += s * 0.72 * hit
      return
    }
    const air = Math.sin(pi * T.MathUtils.clamp((elapsed + 0.1) / 0.61, 0, 1))
    const aerial = move === 'Header' || move === 'Flying header' || move === 'Scorpion'
    const flying = move === 'Flying header'
    const heel = move === 'Scorpion'
    const cross = move === 'Rabona' || move === 'Rabona cross'
    this.hips.position.y += (heel ? 0.47 : flying ? 0.39 : aerial ? 0.27 : cross ? 0.015 : 0.15) * air
    this.hips.rotation.x += (heel ? 1.39 : flying ? 1.22 : aerial ? 0.29 : 0) * hit
    this.hips.rotation.z += (cross ? -0.39 : move === 'Volley' ? 0.48 : 0) * hit
    this.body.rotation.y += (cross ? -0.65 : move === 'Volley' ? 0.55 : 0) * hit
    this.head.rotation.x += (flying ? -0.75 : heel ? -0.32 : aerial ? 0.41 : 0) * hit
    for (const { upper, knee, foot, s } of this.legs) {
      if (aerial) {
        upper.rotation.x += (heel ? 0.83 : flying ? 0.1 : s * 0.59) * hit
        knee.rotation.x += (heel ? 1.42 : flying ? 0.63 : 1.04) * hit
        foot.rotation.x -= 0.46 * hit
      } else if (s === 1) {
        upper.rotation.x -= (cross ? 0.82 : 1.72) * hit
        upper.rotation.z -= (cross ? 1.03 : 0.31) * hit
        upper.rotation.y -= (cross ? 0.94 : 0.14) * hit
        knee.rotation.x += (cross ? 0.79 : 0.06) * hit
      } else {
        upper.rotation.z += (cross ? 0.26 : -0.43) * hit
        knee.rotation.x += 0.25 * hit
      }
    }
    for (const { arm, elbow, s } of this.arms) {
      arm.rotation.z += s * (flying ? 0.78 : 1.21) * hit
      arm.rotation.x -= (flying ? 1.42 : heel ? 0.88 : s * 0.39) * hit
      elbow.rotation.x -= 0.21 * hit
    }
  }
  stride(phase: number, run: number) {
    const swing = Math.sin(phase) * run
    this.hips.position.set(0, 0.649 + (0.062 * Math.abs(swing) - 0.028) * run, 0)
    this.hips.rotation.set(0, 0, 0.045 * swing)
    this.body.rotation.set(0.13 * run, 0.17 * swing, 0)
    this.head.rotation.set(-0.11 * run, -0.095 * swing, 0.045 * swing)
    for (const { upper, knee, foot, s } of this.legs) {
      upper.rotation.set(-0.07 + s * swing * 0.89, 0, 0.052 * s)
      knee.rotation.set(0.14 + Math.max(0, Math.sin(phase - 0.65) * s) * run * 1.24, 0, 0)
      foot.rotation.set(-0.07 + 0.24 * swing * s, 0, 0)
    }
    for (const { arm, elbow, s } of this.arms) {
      arm.rotation.set(-swing * s * 1.14 + 0.24 * run, 0, s * (0.36 + 0.14 * run))
      elbow.rotation.set(-0.18 - 0.96 * run, 0, 0)
    }
  }
}
