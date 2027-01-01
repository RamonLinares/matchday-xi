import type { Action, Input } from './match'

// Physical positions follow the browser's standard Gamepad layout.
const gameActions: [number, Action][] = [
  [0, 'pass'],
  [1, 'shoot'],
  [2, 'lob'],
  [3, 'fantasy'],
  [4, 'switch'],
]
const stadia = /stadia|18d1.*9400/i
function padName(id: string) {
  if (stadia.test(id)) return 'Stadia'
  if (/xbox|xinput|045e/i.test(id)) return 'Xbox'
  if (/nintendo|joy-con|switch|057e|pro controller/i.test(id)) return 'Nintendo'
  if (/dualsense|dualshock|playstation|054c|^wireless controller/i.test(id)) return 'PlayStation'
  return 'Gamepad'
}

export type Direction = 'up' | 'down' | 'left' | 'right'
export class Pad {
  name: string
  index: number
  id: string
  x = 0
  z = 0
  run = false
  private held = 0
  private edges = 0
  private lastDirection?: Direction
  active = false
  private repeatAt = 0
  direction?: Direction
  constructor(device: Pick<Gamepad, 'index' | 'id'>) {
    this.name = padName(device.id)
    this.index = device.index
    this.id = device.id
  }
  get label() {
    return this.name + ' ' + (this.index + 1)
  }
  get glyphs() {
    return this.name === 'PlayStation'
      ? ['×', '○', '□', '△']
      : this.name === 'Nintendo'
        ? ['B', 'A', 'Y', 'X']
        : ['A', 'B', 'X', 'Y']
  }
  pressed(button: number) {
    return !!(this.edges & (1 << button))
  }
  read(device: Pick<Gamepad, 'buttons' | 'axes' | 'mapping'>, now: number) {
    const { buttons, axes } = device
    const down = (i: number) => buttons[i]?.pressed || buttons[i]?.value > 0.52
    let x = axes[0] || 0,
      z = axes[1] || 0
    const magnitude = Math.hypot(x, z)
    const scale = magnitude > 0.18 ? Math.min(1, (magnitude - 0.18) / 0.82) / magnitude : 0
    x *= scale
    z *= scale
    let bits = 0
    const rawStadia = device.mapping !== 'standard' && this.name === 'Stadia'
    if (rawStadia && axes.length >= 10) {
      // Raw Stadia HID on macOS and Windows uses a hat and sparse button numbers.
      const hat = axes[9]
      if (hat >= -1.01 && hat <= 1.01) {
        const angle = (Math.round((hat + 1) * 3.5) * Math.PI) / 4
        x = Math.round(Math.sin(angle))
        z = -Math.round(Math.cos(angle))
      }
      const rt = /win/i.test(navigator.platform) ? 3 : 4
      const layout = [0, 1, 3, 4, 6, 7, -1, -1, 10, 11]
      layout.forEach((v, i) => {
        if (v >= 0 && down(v)) bits |= 1 << i
      })
      if (axes[rt] > 0.1) bits |= 1 << 7
    } else if (rawStadia && axes.length === 8 && buttons.length < 17) {
      // Linux exposes the two D-pad axes and both analog triggers separately.
      if (axes[6] || axes[7]) {
        x = axes[6]
        z = axes[7]
      }
      for (let i = 0; i < 6; i++) if (down(i)) bits |= 1 << i
      if (axes[4] > 0.1) bits |= 1 << 7
      if (down(6)) bits |= 1 << 8
      if (down(7)) bits |= 1 << 9
    } else {
      for (let i = 0; i < 10; i++) if (down(i)) bits |= 1 << i
      const dx = Number(!!down(15)) - Number(!!down(14)),
        dz = Number(!!down(13)) - Number(!!down(12))
      if (dx || dz) {
        x = dx
        z = dz
      }
    }
    this.x = x
    this.z = z
    this.active =
      bits !== 0 ||
      Math.hypot(x, z) > 0.25 ||
      buttons.some((_, i) => down(i)) ||
      (device.mapping === 'standard' && Math.hypot(axes[2] || 0, axes[3] || 0) > 0.5)
    this.run = !!(bits & ((1 << 5) | (1 << 7)))
    this.edges = bits & ~this.held
    this.held = bits
    const dir =
      Math.max(Math.abs(x), Math.abs(z)) < 0.5
        ? undefined
        : Math.abs(x) > Math.abs(z)
          ? x > 0
            ? 'right'
            : 'left'
          : z > 0
            ? 'down'
            : 'up'
    this.direction = dir !== this.lastDirection || now >= this.repeatAt ? dir : undefined
    if (this.direction) this.repeatAt = now + (dir === this.lastDirection ? 155 : 385)
    this.lastDirection = dir
  }
  queue(input: Input) {
    for (const [index, action] of gameActions) if (this.pressed(index)) input.actions.add(action)
  }
}

export class Controllers {
  private seats: (Pad | undefined)[] = [undefined, undefined]
  private lastDevice: (string | undefined)[] = [undefined, undefined]
  unavailable = false
  get count() {
    return Number(!!this.seats[0]) + Number(!!this.seats[1])
  }
  get first() {
    return this.seats[0] ?? this.seats[1]
  }
  get active() {
    return this.seats.some((pad) => pad?.active)
  }
  forSide(s: number, local: boolean) {
    return local ? this.seats[s] : s === 0 ? this.first : undefined
  }
  swap() {
    this.seats.reverse()
    this.lastDevice.reverse()
  }
  poll() {
    let devices: (Gamepad | null)[]
    try {
      this.unavailable = typeof navigator.getGamepads !== 'function'
      devices = this.unavailable ? [] : navigator.getGamepads()
    } catch {
      this.unavailable = true
      devices = []
    }
    const now = performance.now()
    const active = devices.filter((p): p is Gamepad => !!p && p.connected !== false && p.buttons.length >= 4)
    let added = false,
      lost = false
    // Keep a surviving pad on its side even when the lower browser index disappears.
    for (const [i, pad] of this.seats.entries()) {
      if (pad && !active.some((d) => d.index === pad.index && d.id === pad.id)) {
        this.seats[i] = undefined
        lost = true
      }
    }
    for (const device of active) {
      let pad = this.seats.find((p) => p?.index === device.index)
      if (!pad) {
        // A single controller may have been swapped to P2 before losing its connection.
        const returning = this.lastDevice.findIndex((id, i) => !this.seats[i] && id === device.id)
        const i = returning < 0 ? this.seats.indexOf(undefined) : returning
        if (i === -1) continue
        this.seats[i] = pad = new Pad(device)
        this.lastDevice[i] = device.id
        added = true
      }
      pad.read(device, now)
    }
    return { added, lost }
  }
}

const primaryKeys: Record<string, Action> = {
  Space: 'shoot',
  KeyX: 'pass',
  KeyZ: 'lob',
  KeyQ: 'switch',
  KeyE: 'tackle',
  KeyV: 'fantasy',
}
const secondaryKeys: Record<string, Action> = {
  KeyJ: 'pass',
  KeyK: 'shoot',
  KeyU: 'lob',
  KeyI: 'fantasy',
  KeyO: 'switch',
}
export function keyboardAction(key: string, local: boolean, keyboardSide: number) {
  const second = local && secondaryKeys[key]
  const action = second || primaryKeys[key]
  if (!action) return
  return { side: keyboardSide >= 0 ? keyboardSide : second ? 1 : 0, action }
}
export function keyboardMotion(keys: Set<string>, side: number, keyboardSide: number, local: boolean) {
  const both = keyboardSide === side
  const wasd = both || (keyboardSide < 0 && side === 0),
    arrows = both || (keyboardSide < 0 && side === 1)
  const axis = (key: string, arrow: string) => Number((wasd && keys.has(key)) || (arrows && keys.has(arrow)))
  return {
    x: axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft'),
    z: axis('KeyS', 'ArrowDown') - axis('KeyW', 'ArrowUp'),
    run:
      (wasd && keys.has('ShiftLeft')) || (arrows && (keys.has('ShiftRight') || (local && keys.has('KeyL')))),
  }
}
