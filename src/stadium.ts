import * as T from 'three'
import { H, W, GOAL } from './match'
export function texture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  paint(cv.getContext('2d')!)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
function grass() {
  return texture(3072, 2048, (c) => {
    const w = 3072,
      h = 2048
    let seed = 812
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const img = c.createImageData(w, h)
    for (let i = 0; i < w; i++) {
      const x = (i / w - 0.5) * 108
      const light =
        (Math.floor(x / (H / 8)) % 2 === 0 ? 1 : 0.913) +
        Math.sin(x * 0.81) * 0.006 +
        Math.cos(x * 13) * 0.005
      for (let j = 0; j < h; j++) {
        const z = (j / h - 0.5) * 72
        const stripe = Math.floor(z / 6) % 2 === 0 ? 1 : 0.98
        const v = light * stripe * (1 - 0.12 * ((x * x) / 2700 + (z * z) / 1260)) * (0.84 + 0.32 * rnd())
        const k = (i + j * w) * 4
        img.data[k] = 69 * v
        img.data[k + 1] = 156 * v
        img.data[k + 2] = 72 * v
        img.data[k + 3] = 255
      }
    }
    c.putImageData(img, 0, 0)
    for (let i = 0; i < 33000; i++) {
      c.fillStyle = rnd() > 0.5 ? '#bfd97e10' : '#073a2416'
      c.fillRect(rnd() * w, rnd() * h, rnd() * 10, rnd() * 5)
    }
    c.translate(w / 2, h / 2)
    c.scale(w / 108, h / 72)
    c.strokeStyle = '#f6fff1e0'
    c.fillStyle = '#fff'
    c.lineWidth = 0.14
    const arc = (x: number, z: number, r: number, a = 0, b = Math.PI * 2) => {
      c.beginPath()
      c.arc(x, z, r, a, b)
      c.stroke()
    }
    c.strokeRect(-H, -W, H * 2, W * 2)
    c.fillRect(-0.065, -W, 0.13, W * 2)
    arc(0, 0, 8.5)
    arc(0, 0, 0.15)
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      c.strokeRect(H, -18, -15, 36)
      c.strokeRect(H, -8.6, -5.3, 17.2)
      arc(H - 10.5, 0, 0.14)
      arc(H - 10.5, 0, 8.5, Math.PI - 0.999, Math.PI + 0.999)
      arc(H, W, 0.94, Math.PI, Math.PI * 1.5)
      arc(H, -W, 0.94, Math.PI / 2, Math.PI)
      const patch = c.createRadialGradient(H, 0, 0, H, 0, 7)
      patch.addColorStop(0, '#a9844855')
      patch.addColorStop(1, '#a9844800')
      c.fillStyle = patch
      c.fillRect(H - 7, -7, 7, 14)
      c.restore()
    }
    c.strokeStyle = '#fff5'
    c.lineWidth = 0.06
    c.strokeRect(-22, W + 1, 17, 3)
    c.strokeRect(5, W + 1, 17, 3)
  })
}
function terrace() {
  return texture(2048, 768, (c) => {
    c.fillStyle = '#101c30'
    c.fillRect(0, 0, 2048, 768)
    for (let j = 0; j < 20; j++) {
      const y = j * 38
      c.fillStyle = '#ffffff22'
      c.fillRect(0, y + 29, 2048, 3)
      for (let i = 0; i < 88; i++) {
        const x = i * 23.3 + Math.random() * 5
        if (i % 22 < 3) {
          c.fillStyle = '#697282'
          c.fillRect(x, y + 21, 26, 6)
          continue
        }
        c.fillStyle = [
          '#253555',
          '#0b1c42',
          '#e2e8fc',
          '#2861c4',
          '#3873d6',
          '#616a87',
          '#e93548',
          '#121a2a',
          '#244fa2',
        ][Math.floor(Math.random() * 9)]
        const dy = Math.random() * 13 - 5
        c.beginPath()
        c.roundRect(x, y + dy, 21, 32, 8)
        c.fill()
        c.fillStyle = ['#bc865e', '#ecc19b', '#8b5136', '#966244'][i % 4]
        c.beginPath()
        c.arc(x + 10, y - 4 + dy, 6, 0, 7)
        c.fill()
        c.fillStyle = '#18141f'
        c.fillRect(x + 4, y - 10 + dy, 12, 4)
        c.fillStyle = '#06132a85'
        c.fillRect(x + 2, y + 22 + dy, 17, 10)
        c.fillStyle = '#ffffff38'
        c.fillRect(x + 2, y + 4 + dy, 15, 2)
        if (Math.random() < 0.14) {
          c.strokeStyle = '#c79067'
          c.lineWidth = 3
          c.beginPath()
          c.moveTo(x + 2, y + 8 + dy)
          c.lineTo(x - 3, y - 14 + dy)
          c.moveTo(x + 19, y + 8 + dy)
          c.lineTo(x + 23, y - 14 + dy)
          c.stroke()
          c.fillStyle = Math.random() > 0.5 ? '#dee5fc' : '#3267ea'
          c.fillRect(x - 4, y - 18 + dy, 30, 6)
        }
      }
    }
    const shade = c.createLinearGradient(0, 0, 0, 768)
    shade.addColorStop(0, '#030914bf')
    shade.addColorStop(1, '#06162b40')
    c.fillStyle = shade
    c.fillRect(0, 0, 2048, 768)
  })
}
function ads() {
  return texture(4096, 128, (c) => {
    const titles = [
      'MATCHDAY  XI',
      'VOLT   //   SPORT',
      'NORTHSTAR',
      'PLAY  THE  GAME',
      'MATCHDAY  XI',
      'AERIS',
      'VOLT   //   SPORT',
      'NORTHSTAR',
    ]
    for (let i = 0; i < 8; i++) {
      const x = i * 512
      c.fillStyle = ['#004658', '#ffda46', '#ff7045', '#fff8df'][i % 4]
      c.fillRect(x, 0, 512, 128)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = ['#fff8df', '#00394c', '#002c39', '#004658'][i % 4]
      c.font = 'italic 900 60px Arial'
      c.fillText(titles[i], x + 256, 67, 446)
    }
    c.fillStyle = '#08152622'
    for (let i = 0; i < 128; i += 4) c.fillRect(0, i, 4096, 1)
  })
}
export function buildStadium(scene: T.Scene) {
  scene.background = new T.Color('#102344')
  scene.fog = new T.FogExp2('#9cb7d2', 0.0036)
  scene.add(new T.HemisphereLight('#f0f7ff', '#b5cbbb', 1.72))
  const sun = new T.DirectionalLight('#fff8e9', 2.24)
  sun.position.set(-5, 12, 6)
  scene.add(sun)
  const rim = new T.DirectionalLight('#e0eeff', 1.4)
  rim.position.set(6, 5, -12)
  scene.add(rim)
  const solid = (color: string) => new T.MeshBasicMaterial({ color })
  const plane = new T.PlaneGeometry(),
    cube = new T.BoxGeometry()
  function panel(
    parent: T.Object3D,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rx = 0,
  ) {
    const o = new T.Mesh(plane, mat)
    o.position.set(x, y, z)
    o.rotation.x = rx
    o.scale.set(w, h, 1)
    parent.add(o)
    return o
  }
  function box(
    parent: T.Object3D,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = new T.Mesh(cube, mat)
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    parent.add(o)
    return o
  }
  panel(scene, new T.MeshBasicMaterial({ map: grass() }), 0, 0, 0, 108, 72, -Math.PI / 2)
  const ad = ads(),
    people = terrace()
  // Lower rows sit under the camera on the near side.
  const near = texture(2048, 768, (c) => {
    c.fillStyle = '#0a1c35'
    c.fillRect(0, 0, 2048, 768)
    for (let j = 0; j < 20; j++) {
      const y = j * 38
      c.fillStyle = '#283957'
      c.fillRect(0, y + 1, 2048, 3)
      for (let i = 0; i < 80; i++) {
        const x = i * 25.6 + Math.random() * 4
        if (i % 20 < 2) {
          c.fillStyle = '#5e6a7c'
          c.fillRect(x, y + 3, 26, 34)
          continue
        }
        c.fillStyle = ['#132d52', '#284486', '#99abc6', '#183db1', '#a82742', '#21314d'][
          Math.floor(Math.random() * 6)
        ]
        c.beginPath()
        c.roundRect(x, y + 7, 24, 24, 8)
        c.fill()
        c.fillStyle = '#ffffff25'
        c.fillRect(x + 4, y + 12, 16, 2)
        c.fillStyle = ['#0f1422', '#3b2825', '#2a2228', '#60493e'][i % 4]
        c.beginPath()
        c.arc(x + 12, y + 6 + Math.random() * 6, 7, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = '#14274d'
        c.fillRect(x, y + 29, 24, 8)
      }
    }
  })
  near.wrapS = near.wrapT = T.RepeatWrapping
  near.repeat.set(3.2, 2)
  panel(scene, new T.MeshBasicMaterial({ map: near }), 0, 3.8, 53, 128, 31, -Math.PI / 2 - 0.18)

  ad.wrapS = people.wrapS = T.RepeatWrapping
  ad.repeat.x = 1.5
  people.repeat.x = 2.5
  const bill = new T.MeshBasicMaterial({ map: ad }),
    stands = new T.MeshBasicMaterial({ map: people })
  const steel = solid('#566b82'),
    navy = solid('#101d35'),
    white = solid('#ffffff'),
    rail = solid('#adbbd1')
  for (let i = 0; i < 4; i++) {
    const wall = new T.Group()
    scene.add(wall)
    wall.rotation.y = (i * Math.PI) / 2
    const len = i % 2 ? 74 : 109,
      edge = (i % 2 ? H : W) + 4.2
    // Keep the near touch line open to the television gantry.
    const facing = i === 2
    if (!facing) {
      panel(wall, bill, 0, 0.6, -edge, len, 1.2)
      box(wall, navy, 0, 0.53, -edge - 0.18, len, 1.17, 0.23)
      box(wall, rail, 0, 1.22, -edge, len, 0.055, 0.08)
      for (let tier = 0; tier < 3; tier++) {
        const y = tier * 9.6,
          z = -edge - 2 - tier * 11.2
        panel(wall, stands, 0, y + 5.32, z - 5.8, len + 12 + tier * 23, 14.05, -0.96)
        box(wall, navy, 0, y + 0.87, z, len + 12 + tier * 23, 1.7, 0.76)
        box(wall, steel, 0, y + 1.54, z + 0.42, len + 12 + tier * 23, 0.15, 0.13)
        box(wall, rail, 0, y + 2.04, z + 0.42, len + 12 + tier * 23, 0.065, 0.09)
        if (tier === 1) panel(wall, bill, 0, y + 0.73, z + 0.5, len + 13 + tier * 23, 1)
      }
    } else {
      box(wall, navy, 0, 0, -edge - 6, len + 12, 0.05, 12)
      box(scene, navy, 0, 0.52, 37, 110, 1.04, 0.4)
      box(scene, rail, 0, 1.12, 37, 110, 0.07, 0.07)
      box(scene, steel, 0, 0.24, 36.69, 110, 0.06, 0.12)
      for (const side of [-1, 1]) {
        box(wall, navy, side * 36, 0.55, -edge, 30, 1.1, 0.24)
        box(wall, rail, side * 36, 1.11, -edge, 30, 0.04, 0.3)
      }
      for (const x of [-14, 14]) {
        box(wall, steel, x, 0.32, -edge, 12, 0.62, 0.65)
        box(wall, navy, x, 1.6, -edge - 0.62, 12.4, 0.15, 1.8)
        box(wall, rail, x, 1.69, -edge - 0.62, 12.4, 0.04, 0.12)
        for (const s of [-1, 1]) box(wall, steel, x + s * 6, 0.83, -edge - 0.62, 0.13, 1.64, 1.76)
        for (let j = -5; j <= 5; j++) box(wall, navy, x + j, 0.7, -edge, 0.8, 0.82, 0.6)
      }
    }
  }
  for (const s of [-1, 1]) {
    const x = H * s,
      depth = 2.1,
      h = 2.6
    const lines: number[] = []
    for (const side of [-1, 1]) {
      const z = GOAL * side
      box(scene, white, x, h / 2, z, 0.135, h, 0.135)
      box(scene, rail, x + depth * s, h / 2, z, 0.055, h, 0.055)
      box(scene, white, x + (depth * s) / 2, h, z, depth, 0.065, 0.08)
      box(scene, white, x, 0.76, side * W, 0.055, 1.52, 0.055)
      box(scene, solid('#ffe427'), x - 0.21 * s, 1.39, side * W, 0.46, 0.32, 0.045)
      for (let y = 0; y <= h; y += 0.19) lines.push(x, y, z, x + s * depth, y, z)
      for (let k = 0; k <= depth; k += 0.2)
        lines.push(x + k * s, 0, z, x + k * s, h, z, x + k * s, h, -GOAL, x + k * s, h, GOAL)
    }
    box(scene, white, x, h, 0, 0.14, 0.14, GOAL * 2 + 0.14)
    box(scene, rail, x + depth * s, h, 0, 0.07, 0.07, GOAL * 2)
    for (let z = -GOAL; z < GOAL; z += 0.18)
      lines.push(x + depth * s, 0, z, x + depth * s, h, z, x + depth * s, h, z, x, h, z)
    for (let y = 0; y <= h; y += 0.19) lines.push(x + depth * s, y, -GOAL, x + depth * s, y, GOAL)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
    scene.add(
      new T.LineSegments(geo, new T.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.48 })),
    )
  }
}
