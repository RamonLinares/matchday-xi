type Point = { x: number; z: number }
type Runner = Point & { vx: number; vz: number }
const limit = (v: number, edge: number) => Math.max(-edge, Math.min(edge, v))
export const launchOffset = 0.68
export const drag = (height: number, dt: number) => 1 - (height > 0.21 ? 0.075 : 0.68) * dt

// Horizontal travel per unit of launch speed. Roll and bounce have different drag,
// so use the same height integration as free play, once per type of service.
const tick = 1 / 120
export function bounce(h: number, vy: number, dt: number) {
  h += vy * dt
  vy -= 9.81 * dt
  if (h <= 0.2) return { h: 0.2, vy: vy < -1.65 ? -vy * 0.45 : 0 }
  return { h, vy }
}
function travel(lift: number) {
  let h = 0.22,
    vy = lift,
    v = 1
  const path = [0]
  for (let i = 0; i < 360; i++) {
    path.push(path[i] + v * tick)
    const next = bounce(h, vy, tick)
    h = next.h
    vy = next.vy
    v *= drag(h, tick)
  }
  return path
}
const ground = travel(0.6),
  driven = travel(4),
  airborne = travel(20)

export function leadPass(p: Point, runner: Runner, lob: boolean, halfLength: number, halfWidth: number) {
  let x = runner.x,
    z = runner.z
  const vx = runner.vx,
    vz = runner.vz
  let steps = 0
  // Iterate travel time and position together. Leading diagonally or away from
  // the ball changes how far the pass travels and therefore its arrival time.
  for (let i = 0; i < 6; i++) {
    const d = Math.hypot(x - p.x, z - p.z)
    const t = lob ? Math.max(0.79, 0.54 + d / 32) : Math.max(0.14, d / Math.min(30, 13 + 0.46 * d))
    steps = Math.min(360, Math.round(t / tick))
    x = limit(runner.x + vx * steps * tick, halfLength - 0.91)
    z = limit(runner.z + vz * steps * tick, halfWidth - 0.91)
  }
  const time = steps * tick,
    distance = Math.hypot(x - p.x, z - p.z)
  const long = distance > 24
  const path = lob ? airborne : long ? driven : ground
  const speed = Math.max(lob ? 1 : 6, (distance - launchOffset) / path[steps])
  // A short chip arrives at boot or waist height. A longer cross reaches the head.
  const height = Math.min(1.69, Math.max(0.59, 0.105 * distance - 0.32))
  const lift = lob ? (height - 0.22) / time + 4.905 * (time - tick) : long ? 4 : 0.6
  return { x, z, time, distance, speed, lift }
}
