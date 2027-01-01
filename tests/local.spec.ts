import { test, expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { Pad } from '../src/controllers'
import type { Match } from '../src/match'

function device(id: string, index = 0) {
  return {
    id,
    index,
    connected: true,
    mapping: 'standard' as GamepadMappingType,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  }
}

test('Analog stick dead zone, sprint, button edges and raw Stadia layouts', () => {
  const d = device('Stadia Controller')
  const pad = new Pad(d)
  const read = () => pad.read(d, 0)
  d.axes[0] = 0.1
  d.buttons[0].pressed = true
  read()
  expect(pad.x).toBe(0)
  expect(pad.pressed(0)).toBe(true)
  d.axes[0] = 0.59
  d.buttons[7].value = 0.8
  read()
  expect(pad.x).toBeCloseTo(0.5)
  expect(pad.run).toBe(true)
  expect(pad.pressed(0)).toBe(false)
  d.axes[0] = 0
  read()
  d.mapping = ''
  d.axes = Array(10).fill(0)
  d.axes[9] = -3 / 7
  d.buttons[4].pressed = true
  d.buttons[11].pressed = true
  read()
  expect(pad.direction).toBe('right')
  expect(pad.pressed(3)).toBe(true)
  expect(pad.pressed(9)).toBe(true)
  d.axes = [0, 0, 0, 0, 1, 0, -1, 0]
  d.buttons = d.buttons.slice(0, 12)
  read()
  expect(pad.direction).toBe('left')
  expect(pad.run).toBe(true)
  expect(pad.pressed(4)).toBe(true)
})

async function open(page: Page, offline = false) {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
    const w = window as any
    w.pads = []
    Object.defineProperty(navigator, 'getGamepads', { value: () => w.pads })
  })
  await page.goto(offline ? pathToFileURL('Matchday-XI.html').href + '?qa' : '/?qa')
  await page.waitForFunction(() => !!(window as any).advanceTime)
}
const step = (page: Page, ms: number) => page.evaluate((t) => (window as any).advanceTime(t), ms)
const snap = (page: Page) => page.evaluate(() => JSON.parse((window as any).render_game_to_text()))
async function attach(page: Page, index: number, name?: string) {
  await page.evaluate(
    ({ index, pad }) => {
      const w = window as any
      w.pads[index] = pad
      w.advanceTime(20)
    },
    { index, pad: name ? device(name, index) : null },
  )
}
async function tap(page: Page, button: number, index = 0) {
  await page.evaluate(
    ([i, b]) => {
      const w = window as any
      const btn = w.pads[i].buttons[b]
      btn.pressed = true
      w.advanceTime(25)
      btn.pressed = false
      w.advanceTime(25)
    },
    [index, button],
  )
}
test('Stadia + keyboard, two pads, swap, disconnect and resume offline', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page, true)
  const stadia = 'Stadia Controller (STANDARD GAMEPAD Vendor: 18d1 Product: 9400)'
  await attach(page, 0, stadia)
  await tap(page, 0)
  await tap(page, 15)
  expect((await snap(page)).devices).toEqual(['Stadia 1', 'Keyboard'])
  await page.screenshot({ path: 'artifacts/local-setup.png', animations: 'disabled' })
  await page.locator('[data-act=swap]').click()
  expect((await snap(page)).devices).toEqual(['Keyboard', 'Stadia 1'])
  await attach(page, 0)
  await attach(page, 0, stadia)
  expect((await snap(page)).devices).toEqual(['Keyboard', 'Stadia 1'])
  await tap(page, 9)
  await step(page, 1430)
  const start = await snap(page)
  expect(start.local).toBe(true)
  expect(start.phase).toBe('playing')
  await page.keyboard.down('s')
  await page.evaluate(() => {
    const pad = (window as any).pads[0]
    pad.axes[1] = -1
    pad.buttons[7].pressed = true
  })
  await step(page, 340)
  await page.keyboard.up('s')
  const run = await snap(page)
  expect(run.controlled[0].z).toBeGreaterThan(start.controlled[0].z + 0.6)
  expect(run.controlled[1].z).toBeLessThan(start.controlled[1].z - 0.6)
  expect(run.controlled[1].energy).toBeLessThan(1)
  await page.screenshot({ path: 'artifacts/local-game.png' })
  await tap(page, 8)
  expect((await snap(page)).camera).not.toBe(run.camera)
  await attach(page, 1, 'Xbox Wireless Controller')
  expect((await snap(page)).paused).toBe(true)
  expect((await snap(page)).devices).toEqual(['Xbox 2', 'Stadia 1'])
  await tap(page, 9, 1)
  expect((await snap(page)).paused).toBe(false)
  await page.evaluate(() => {
    const w = window as any
    w.pads[1].buttons[0].pressed = true
    w.pads[0].buttons[1].pressed = true
    w.advanceTime(20)
  })
  expect(
    await page.evaluate(() => {
      const m = (window as any).qaMatch as Match
      return [m.passes[0], m.controlled[1].slide > 0]
    }),
  ).toEqual([1, true])
  await attach(page, 0)
  const lost = await snap(page)
  expect(lost.paused).toBe(true)
  expect(lost.devices).toEqual(['Xbox 2', 'Keyboard'])
  await expect(page.locator('.pause-devices')).toContainText('disconnected')
  await page.screenshot({ path: 'artifacts/controller-pause.png' })
  await attach(page, 0, 'DualSense Wireless Controller')
  expect((await snap(page)).devices).toEqual(['Xbox 2', 'PlayStation 1'])
  expect((await snap(page)).paused).toBe(true)
  await tap(page, 9)
  expect((await snap(page)).paused).toBe(false)
  expect(errors).toEqual([])
})

test('Shared keyboard supports a P2 bicycle kick, replay, result and rematch', async ({ page }) => {
  await open(page)
  const click = (name: string) => page.locator('[data-act="' + name + '"]').click()
  await click('mode-0')
  await click('players-2')
  expect((await snap(page)).devices).toEqual(['WASD', 'Arrow keys'])
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: 'artifacts/local-phone.png', animations: 'disabled' })
  await page.setViewportSize({ width: 1366, height: 768 })
  await click('start')
  await step(page, 1420)
  await page.keyboard.down('w')
  await page.keyboard.down('ArrowDown')
  await step(page, 360)
  const run = await snap(page)
  expect(run.controlled[0].z).toBeLessThan(-0.7)
  expect(run.controlled[1].z).toBeGreaterThan(0.7)
  await page.keyboard.up('w')
  await page.keyboard.up('ArrowDown')
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    m.kickoff(1)
    m.phase = 'playing'
    m.all.forEach((v, i) => {
      if (v.i) Object.assign(v, { x: 25 - i * 1.6, z: 24 })
    })
    Object.assign(m.sides[0][0], { x: -45.7, z: -3, stun: 4 })
    Object.assign(m.sides[1][7], { x: -37, z: 18 })
    Object.assign(m.sides[1][8], { x: -34, z: 0, vx: 2 })
    m.give(m.sides[1][7])
    Math.random = () => 0.5
  })
  await step(page, 10)
  await page.keyboard.press('u')
  await step(page, 200)
  await page.keyboard.down('ArrowRight')
  await page.keyboard.press('i')
  await step(page, 80)
  await page.keyboard.up('ArrowRight')
  expect((await snap(page)).fantasyQueued).toBe(true)
  await step(page, 2100)
  expect((await snap(page)).score).toEqual([0, 1])
  await page.keyboard.press('r')
  await step(page, 650)
  expect((await snap(page)).replay.move).toBe('Bicycle kick')
  await click('skip')
  await step(page, 1500)
  expect(await page.evaluate(() => (window as any).qaMatch.owner.side)).toBe(0)
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    m.elapsed = m.duration
  })
  await step(page, 20)
  await expect(page.locator('h2')).toHaveText('Player 2 wins')
  await click('retry')
  expect((await snap(page)).score).toEqual([0, 0])
  expect((await snap(page)).controlled).toHaveLength(2)
})

for (const [mode, direction] of [
  ['League', 13],
  ['Cup', 12],
] as const) {
  test(mode + ' supports controller-only navigation and retains the CPU side', async ({ page }) => {
    await open(page)
    await attach(page, 0, 'Xbox Wireless Controller')
    await tap(page, direction)
    await tap(page, 0)
    expect((await snap(page)).mode).toBe(mode)
    await expect(page.locator('.players')).toHaveCount(0)
    await tap(page, 3)
    await expect(page.locator('dialog.controls')).toBeVisible()
    await tap(page, 1)
    await tap(page, 5)
    await tap(page, 9)
    expect((await snap(page)).screen).toBe('hub')
    await tap(page, 0)
    await step(page, 1500)
    const game = await snap(page)
    expect(game.controlled).toHaveLength(1)
    expect(game.local).toBe(false)
    await tap(page, 3)
    expect(await page.evaluate(() => (window as any).qaMatch.passes[0])).toBe(1)
    await tap(page, 9)
    expect((await snap(page)).paused).toBe(true)
    await tap(page, 0)
    expect((await snap(page)).paused).toBe(false)
  })
}

test('All four shared cameras keep both players and the ball in frame', async ({ page }) => {
  await open(page)
  for (const cmd of ['mode-0', 'players-2', 'start']) await page.locator('[data-act="' + cmd + '"]').click()
  // Keep the kickoff clock frozen, including during the resize and the switch of camera.
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    Object.assign(m.controlled[0], { x: -43, z: -23 })
    Object.assign(m.controlled[1], { x: 41, z: 25 })
    Object.assign(m.ball, { x: 15, z: -24, h: 4 })
  })
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport)
    const views = new Set()
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('c')
      await step(page, 25)
      const state = await snap(page)
      views.add(state.camera)
      expect(state.renderer.framing).toHaveLength(5)
      for (const [x, y, z] of state.renderer.framing) {
        expect(Math.abs(x)).toBeLessThan(0.88)
        expect(Math.abs(y)).toBeLessThan(0.76)
        expect(Math.abs(z)).toBeLessThan(1)
      }
    }
    expect(views.size).toBe(4)
  }
})
