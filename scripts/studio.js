import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Figure } from '../src/figure'
import { Player } from '../src/match'
import { clubs, numbers } from '../src/clubs'
import { texture } from '../src/stadium'
import { football } from '../src/football'
import { attributes } from '../src/skills'

const el = (s) => document.querySelector(s)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.01, 80)
const gl = new T.WebGLRenderer({ antialias: true, alpha: true })
gl.setPixelRatio(Math.min(2, devicePixelRatio))
document.body.prepend(gl.domElement)
const sky = new T.HemisphereLight('#fff8f4', '#ffdfd3', 1.62)
const key = new T.DirectionalLight('#fff1dd', 2.22),
  rim = new T.DirectionalLight('#a3cdff', 3.3)
key.position.set(-3, 5, 4)
rim.position.set(2, 3, -4)
scene.add(sky, key, rim)
const actor = new Figure()
const ball = football()
ball.scale.setScalar(0.81)
actor.root.add(ball)
scene.add(actor.root)
const pad = new T.Mesh(
  new T.CylinderGeometry(1.09, 1.12, 0.105, 80),
  new T.MeshStandardMaterial({ color: '#244466' }),
)
pad.position.y = -0.054
const edge = new T.Mesh(
  new T.TorusGeometry(1.09, 0.009, 8, 90),
  new T.MeshBasicMaterial({ color: '#c7ff40' }),
)
edge.rotation.x = Math.PI / 2
const shade = new T.Mesh(
  new T.PlaneGeometry(1.55, 1.15),
  new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 3, 64, 64, 64)
      g.addColorStop(0, '#000320e6')
      g.addColorStop(1, '#00032000')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    }),
  }),
)
shade.rotation.x = -Math.PI / 2
shade.position.y = 0.006
scene.add(pad, edge, shade)
const orbit = new OrbitControls(camera, gl.domElement)
orbit.enablePan = false
orbit.minDistance = 2
orbit.maxDistance = 8
orbit.maxPolarAngle = Math.PI * 0.5
orbit.minPolarAngle = 0.48
function reset() {
  camera.position.set(0, 1.74, 5.08)
  orbit.target.set(0, 1.12, 0)
  orbit.update()
}
reset()
const teams = el('#team'),
  players = el('#player'),
  motion = el('#motion')
clubs.forEach((c, i) => teams.add(new Option(c.name, String(i))))
teams.value = '1'
function dress() {
  const id = +teams.value,
    i = +players.value
  const player = new Player(1, i, id)
  actor.dress(player, id)
  el('#stats').innerHTML = attributes
    .map((k) => '<span><b>' + player.skills[k] + '</b>' + k[0].toUpperCase() + k.slice(1) + '</span>')
    .join('')
  el('#name').textContent = clubs[id].players[i]
  el('#number').textContent = String(numbers[i])
}
function team() {
  const selected = players.value || '6'
  players.replaceChildren()
  clubs[+teams.value].players.forEach((name, i) =>
    players.add(new Option(numbers[i] + '  ' + name, String(i))),
  )
  players.value = selected
  dress()
}
teams.onchange = team
players.onchange = dress
team()
el('#reset').onclick = reset
let play = true,
  last = performance.now(),
  time = 0
el('#play').onclick = () => {
  play = !play
  el('#play').textContent = play ? 'Pause' : 'Play'
}
window.onresize = () => {
  gl.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.fov = Math.max(
    innerWidth < 840 && innerHeight > 575 ? 43 : 35,
    (2 * Math.atan(0.24 / camera.aspect) * 180) / Math.PI,
  )
  camera.updateProjectionMatrix()
}
window.onresize()
const finishes = ['Header', 'Flying header', 'Scorpion', 'Volley', 'Rabona', 'Bicycle kick']
motion.onchange = () => {
  actor.root.rotation.y =
    motion.value === 'Rabona'
      ? -0.62
      : motion.value === 'Bicycle kick'
        ? -1.24
        : finishes.includes(motion.value)
          ? 1.05
          : 0
  time = play ? 0 : 0.82
}
// Locate the point of contact on the actual articulated player, then preview
// the incoming and outgoing ball around that point at reduced speed.
const contacts = {}
for (const name of finishes) {
  actor.stride(0, 0)
  actor.finish(name, name === 'Bicycle kick' ? 0.08 : 0.09)
  const head = name === 'Header' || name === 'Flying header'
  const body = head ? actor.head : actor.legs[1].foot
  const contact = body.getWorldPosition(new T.Vector3())
  if (head) contact.z += 0.525
  else if (name === 'Bicycle kick') {
    contact.y += 0.277
    contact.z -= 0.085
  } else if (name === 'Scorpion') contact.y += 0.24
  else contact.z += 0.306
  contacts[name] = contact
}
function pose(clip, t) {
  const run = clip === 'Run',
    cheer = clip === 'Celebrate',
    wave = clip === 'Wave'
  const beat = Math.sin(t * 7)
  const hop = cheer ? 0.217 * Math.max(0, beat) : 0
  actor.stride(t * 12, run ? 1 : 0)
  actor.hips.position.y += hop
  actor.head.rotation.z += 0.063 * Math.sin(t * 3)
  ball.visible = finishes.includes(clip)
  if (ball.visible) {
    const time = ((t % 2.6) - 0.82) * 0.36
    const overhead = clip === 'Bicycle kick'
    actor.finish(clip, time + (overhead ? 0.08 : 0.09))
    const z = time > 0 ? time * (overhead ? -7 : 7) : time * -4.6
    const path = new T.Vector3(
      Math.min(0, time) * 4.5,
      (time < 0 ? -2.8 : 1.55) * time - 4.9 * time * time,
      z,
    )
    ball.position.copy(contacts[clip]).add(path)
    ball.position.y = Math.max(0.185, ball.position.y)
    ball.rotation.x = time * 12
    ball.visible = time < 0.29
  }
  if (cheer || wave) {
    for (const [i, { s }] of actor.arms.entries()) {
      if (cheer || s === 1)
        actor.reach(i, new T.Vector3((0.549 + 0.061 * Math.cos(t * 7)) * s, 0.683 + beat * 0.086, 0.154))
    }
  }
  actor.expression(
    cheer && beat > 0.26
      ? 'laugh'
      : wave && beat > 0.24
        ? 'wink'
        : cheer || wave
          ? 'grin'
          : t % 3.2 > 3.1
            ? 'blink'
            : 'smile',
  )
  shade.material.opacity = 1 - hop * 2
  gl.render(scene, camera)
}
window.pose = ([clip, t, angle]) => {
  play = false
  motion.value = clip
  time = t
  actor.root.rotation.y = angle
  pose(clip, t)
}
function frame(t) {
  if (play) time += Math.max(0, Math.min(0.08, (t - last) * 0.001))
  last = t
  pose(motion.value, time)
  requestAnimationFrame(frame)
}
frame(0)
