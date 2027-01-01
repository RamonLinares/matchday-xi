import { test, expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { Pad } from '../src/controllers'
import { Match, type Input } from '../src/match'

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
    if (mode === 'Cup') await tap(page, direction)
    await tap(page, 0)
    expect((await snap(page)).mode).toBe(mode)
    await expect(page.locator('[data-act=players-2]')).toHaveCount(0)
    await expect(page.locator('[data-act=players-1]')).toHaveAttribute('aria-pressed', 'true')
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

test('Co-op switching, passes and turnovers preserve two distinct teammates and a CPU opponent', () => {
  const m = new Match([0, 1], 120, false, 1, () => {}, 'coop')
  const still: Input = { x: 0, z: 0, run: false, actions: new Set() }
  const change: Input = { ...still, actions: new Set(['switch']) }
  const dt = 1 / 120
  m.phase = 'playing'
  const [a, b] = m.controlled
  expect(a.side).toBe(0)
  expect(b.side).toBe(0)
  expect(a).not.toBe(b)
  // The supporting player can't shoot the ball for their partner or slide into them.
  m.tick(dt, still, { ...still, actions: new Set(['shoot']) })
  expect(m.owner).toBe(a)
  expect(b.slide).toBe(0)
  m.tick(dt, { ...still, actions: new Set(['pass']) }, still)
  expect(m.receiver).toBe(b)
  for (let i = 0; i < 70; i++) m.tick(dt, still, still)
  expect(m.owner).toBe(b)
  expect(m.controlled[0]).toBe(a)
  expect(m.controlled[1]).toBe(b)
  // A directed pass to a third player moves only the passer's marker.
  const third = m.sides[0][9]
  Object.assign(third, { x: b.x - 12, z: b.z })
  m.tick(dt, still, { ...still, x: -1, actions: new Set(['pass']) })
  expect(m.receiver).toBe(third)
  expect(m.controlled[0]).toBe(a)
  expect(m.controlled[1]).toBe(third)
  m.kickoff(1)
  m.phase = 'playing'
  const cpu = m.owner!
  const startX = cpu.x
  for (let i = 0; i < 55; i++) {
    m.tick(dt, i % 10 === 0 ? change : still, i % 10 === 0 ? change : still)
    expect(m.controlled[0]).not.toBe(m.controlled[1])
    expect(m.controlled.map((p) => p.side)).toEqual([0, 0])
  }
  expect(cpu.x).toBeLessThan(startX - 1)
  expect(m.owner).toBe(cpu)
  m.give(m.sides[0][0])
  for (let i = 0; i < 110; i++) m.tick(dt, still, still)
  expect(m.controlled.every((p) => p.i !== 0)).toBe(true)
  expect(m.controlled[0]).not.toBe(m.controlled[1])
})
const action = (page: Page, id: string) => page.locator('[data-act="' + id + '"]').click({ timeout: 5000 })
const picture = (page: Page, name: string) =>
  page.screenshot({ path: 'artifacts/coop-' + name + '.png', animations: 'disabled' })
test('Offline Friendly co-op supports a controller cross and a keyboard bicycle kick by P2', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page, true)
  await attach(page, 0, 'Stadia Controller')
  await tap(page, 0)
  await tap(page, 15)
  await tap(page, 15)
  expect((await snap(page)).style).toBe('coop')
  await picture(page, 'friendly')
  await tap(page, 9)
  await step(page, 1430)
  const start = await snap(page)
  expect(start.devices).toEqual(['Stadia 1', 'Keyboard'])
  expect(start.controlled.map((p: any) => p.side)).toEqual([0, 0])
  await page.keyboard.down('w')
  await page.evaluate(() => {
    ;(window as any).pads[0].axes[1] = 1
  })
  await step(page, 500)
  await page.keyboard.up('w')
  const running = await snap(page)
  expect(running.controlled[0].z).toBeGreaterThan(start.controlled[0].z + 1)
  expect(running.controlled[1].z).toBeLessThan(start.controlled[1].z - 1)
  await expect(page.locator('.tag')).toHaveCount(2)
  await expect(page.locator('.tag.away')).toContainText(running.controlled[1].name)
  await picture(page, 'match')
  await page.evaluate(() => {
    const w = window as any
    w.pads[0].axes[1] = 0
    const m = w.qaMatch as Match
    m.kickoff(0)
    m.phase = 'playing'
    m.all.forEach((v, i) => {
      if (v.i) Object.assign(v, { x: -25 + i * 1.6, z: 24 })
    })
    Object.assign(m.sides[1][0], { x: 45.7, z: -3, stun: 4 })
    Object.assign(m.controlled[0], { x: 37, z: 18 })
    Object.assign(m.controlled[1], { x: 34, z: 0, vx: -2 })
    m.give(m.controlled[0])
    Math.random = () => 0.5
  })
  await tap(page, 2)
  expect((await snap(page)).receiver).toBe(start.controlled[1].name)
  await step(page, 150)
  await page.keyboard.down('a')
  await page.keyboard.press('v')
  await step(page, 80)
  await page.keyboard.up('a')
  await expect(page.locator('.playcall')).toContainText('Bicycle kick')
  await step(page, 2100)
  const goal = await snap(page)
  expect(goal.score).toEqual([1, 0])
  expect(goal.celebration.hero).toBe(start.controlled[1].name)
  await tap(page, 2)
  expect((await snap(page)).replay.move).toBe('Bicycle kick')
  await tap(page, 0)
  await step(page, 1530)
  expect((await snap(page)).side).toBe(1)
  expect((await snap(page)).controlled.map((p: any) => p.side)).toEqual([0, 0])
  await tap(page, 9)
  await expect(page.locator('dialog')).toContainText('Our squad')
  expect(errors).toEqual([])
})

async function finish(page: Page, score = [1, 0]) {
  await page.evaluate((result) => {
    const m = (window as any).qaMatch as Match
    m.score = result
    m.phase = 'playing'
    m.elapsed = m.duration
    ;(window as any).advanceTime(25)
  }, score)
}
test('An existing League can switch to co-op, reload and return to solo without losing a fixture', async ({
  page,
}) => {
  await open(page)
  await action(page, 'mode-1')
  await action(page, 'start')
  await action(page, 'play')
  await finish(page)
  await action(page, 'hub')
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('mx-League')!))
  const old = await save()
  expect(old.round).toBe(1)
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('mx-League')!)
    delete data.coop
    localStorage.setItem('mx-League', JSON.stringify(data))
  })
  await page.reload()
  await action(page, 'mode-1')
  expect((await snap(page)).style).toBe('solo')
  await action(page, 'players-coop')
  await page.reload()
  await action(page, 'mode-1')
  expect((await snap(page)).style).toBe('coop')
  await attach(page, 0, 'Stadia Controller')
  await attach(page, 1, 'DualSense Wireless Controller')
  await picture(page, 'league')
  expect((await save()).rounds).toEqual(old.rounds)
  await action(page, 'play')
  await step(page, 1420)
  await tap(page, 0)
  await step(page, 600)
  await tap(page, 0, 1)
  expect(await page.evaluate(() => (window as any).qaMatch.passes)).toEqual([2, 0])
  await finish(page, [2, 0])
  await expect(page.locator('h2')).toHaveText('Victory')
  await expect(page.locator('[data-act=teams]')).toHaveCount(0)
  await action(page, 'hub')
  const second = await save()
  expect(second.round).toBe(2)
  expect(second.rounds[1][0].x).toBe(2)
  await action(page, 'players-1')
  expect((await save()).rounds).toEqual(second.rounds)
  await action(page, 'play')
  expect((await snap(page)).controlled).toHaveLength(1)
})

test('Co-op Cup rotates shootout duties and advances to a shared trophy', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page)
  await action(page, 'mode-2')
  await action(page, 'players-coop')
  await picture(page, 'cup')
  await page.setViewportSize({ width: 390, height: 844 })
  await picture(page, 'phone')
  await page.setViewportSize({ width: 1366, height: 768 })
  await action(page, 'start')
  await action(page, 'play')
  await page.evaluate(() => {
    Math.random = () => 0.5
  })
  await finish(page, [0, 0])
  await picture(page, 'penalty')
  for (const [i, player] of [1, 2, 2, 1, 1, 2].entries()) {
    expect((await snap(page)).penaltyPlayer).toBe(player)
    await page.keyboard.press(player === 1 ? 'ArrowLeft' : 'a')
    expect((await snap(page)).phase).toBe('penalty')
    const key = i % 2 ? (player === 1 ? 'Space' : 'k') : player === 1 ? 'a' : 'ArrowLeft'
    await page.keyboard.press(key)
    await step(page, 1840)
  }
  expect((await snap(page)).penalties).toEqual([3, 0])
  expect((await snap(page)).celebration.kind).toBe('shootout')
  await action(page, 'skip')
  await step(page, 50)
  await action(page, 'hub')
  await page.reload()
  await action(page, 'mode-2')
  for (const round of [1, 2]) {
    expect((await snap(page)).round).toBe(round)
    await action(page, 'play')
    expect((await snap(page)).style).toBe('coop')
    await finish(page)
    if (round === 2) {
      expect((await snap(page)).celebration.kind).toBe('trophy')
      await action(page, 'skip')
      await step(page, 50)
    }
    await action(page, 'hub')
  }
  await expect(page.locator('h2')).toHaveText('Champions!')
  expect(errors).toEqual([])
})

test('Co-op controller menus and penalties only accept a decision from the active gamepad', async ({
  page,
}) => {
  await open(page)
  await attach(page, 0, 'Stadia Controller')
  await attach(page, 1, 'DualSense Wireless Controller')
  await tap(page, 12)
  await tap(page, 12)
  await tap(page, 0)
  await tap(page, 15)
  expect((await snap(page)).style).toBe('coop')
  await tap(page, 0)
  await tap(page, 0)
  expect((await snap(page)).screen).toBe('hub')
  await tap(page, 0, 1)
  await finish(page, [0, 0])
  await expect(page.locator('.broadcast')).toContainText('P1 · Shoot')
  await tap(page, 0, 1)
  expect((await snap(page)).phase).toBe('penalty')
  await tap(page, 0)
  await step(page, 1800)
  await expect(page.locator('.broadcast')).toContainText('P2 · Dive')
  await expect(page.locator('.broadcast')).toContainText('× to confirm')
  await picture(page, 'keeper')
  await tap(page, 0)
  expect((await snap(page)).phase).toBe('penalty')
  await tap(page, 0, 1)
  expect((await snap(page)).phase).toBe('penaltyFlight')
})

test('A Stadia controller can start a career, browse the club and change formation', async ({ page }) => {
  await open(page, true)
  await attach(page, 0, 'Stadia Controller')
  await tap(page, 12)
  await tap(page, 0)
  expect((await snap(page)).mode).toBe('Manager')
  await tap(page, 9)
  await tap(page, 5)
  await expect(page.locator('.scout-table')).toBeVisible()
  await tap(page, 5)
  await expect(page.getByText('Standings')).toBeVisible()
  await tap(page, 4)
  await tap(page, 4)
  for (let n = 0; n < 4; n++) await tap(page, 13)
  await expect(page.getByLabel('Formation', { exact: true })).toBeFocused()
  await tap(page, 15)
  expect((await snap(page)).career.formation).toBe('4-4-2')
  await tap(page, 9)
  expect((await snap(page)).phase).toBe('ready')
})
