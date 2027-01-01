import { test, expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { Highlight, featuredGoal, plays, rememberGoal } from '../src/highlights'
import type { Match } from '../src/match'

const moves = ['Bicycle kick', 'Rabona', 'Scorpion', 'Flying header', 'Volley']

test('Each featured goal has a pass, a hold at contact, a finish and a celebration', () => {
  expect(plays).toHaveLength(moves.length)
  for (const [i, move] of moves.entries()) {
    const m = featuredGoal(i)!
    expect(m.score).toEqual([1, 0])
    const r = m.replay
    expect(r.move).toBe(move)
    expect(r.scorer).toBe(plays[i].receiver)
    const clip = new Highlight(m, !!(i % 2), false)
    clip.seek(clip.passAt!)
    expect(r.cut.name).toBe('Build-up')
    expect(r.sourceTime).toBeCloseTo(r.pass!.time)
    for (const time of [0, 0.21]) {
      clip.seek(clip.impactAt + time)
      expect(r.cut.name).toBe('Skill cam')
      expect(r.sourceTime).toBeCloseTo(r.contact)
    }
    clip.seek(clip.goalAt)
    expect(r.cut.name).toBe(i % 2 ? 'Goal line' : 'Chase cam')
    expect(r.sourceTime).toBeCloseTo(r.end)
    clip.seek(clip.duration - 1)
    expect(r.active).toBe(false)
    expect(m.time).toBeGreaterThan(m.celebration.start)
  }
})

test('A remembered goal survives reuse of the original match recorder', () => {
  const match: Match = featuredGoal(0)!
  const scene = rememberGoal(match)!
  const clip = new Highlight(scene, true, false)
  const contact = () => {
    clip.seek(clip.impactAt)
    return JSON.stringify(scene.replay.sample())
  }
  const before = contact()
  expect(scene.celebration.players[0]).not.toBe(match.celebration!.players[0])
  match.kickoff(0)
  match.phase = 'playing'
  for (let i = 0; i < 850; i++) match.tick(1 / 120, { x: 0, z: 0, run: false, actions: new Set() })
  expect(contact()).toEqual(before)
  expect(rememberGoal(match)).toBeUndefined()
})

async function title(page: Page) {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa')
  const step = (ms: number) => page.evaluate((n) => (window as any).advanceTime(n), ms)
  const state = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()))
  const click = (name: string) => page.locator('[data-act="' + name + '"]').click({ timeout: 3000 })
  return { step, state, click }
}

test('The idle reel keeps the menu selection and audio, then hands back control without selecting', async ({
  page,
}) => {
  const { step, state, click } = await title(page)
  const saves = () => page.evaluate(() => JSON.stringify(localStorage))
  const before = await saves()
  await step(14000)
  await page.keyboard.press('ArrowDown')
  await step(14900)
  expect((await state()).showcase).toBeUndefined()
  await step(150)
  expect((await state()).showcase).toMatchObject({ index: 0, count: 5, move: moves[0] })
  await step(720)
  await expect(page.locator('.showcase')).toBeVisible()
  expect(await page.evaluate(() => !!(window as any).qaMatch)).toBe(false)
  await expect.poll(async () => (await state()).audio.music).toBe(true)
  await page.keyboard.press('Enter')
  await expect(page.locator('.mode.on')).toHaveAttribute('data-act', 'mode-1')
  await expect(page.locator('.showcase')).toHaveCount(0)
  await click('highlights')
  for (const i of [1, 2, 3, 4, 0]) {
    const clip = (await state()).showcase
    expect(clip.move).toBe(moves[i])
    await step((clip.duration - clip.elapsed) * 1000 + 1)
  }
  expect((await state()).showcase).toBeUndefined()
  expect(await saves()).toBe(before)
  const box = (await page.locator('.mode.on').boundingBox())!
  await step(16000)
  await expect(page.locator('.showcase')).toBeVisible()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('.showcase')).toHaveCount(0)
  expect((await state()).screen).toBe('home')
  await click('mode-0')
  await step(20000)
  expect((await state()).screen).toBe('setup')
  expect((await state()).showcase).toBeUndefined()
  await click('start')
  await step(1400)
  expect((await state()).score).toEqual([0, 0])
})

test('Settings, the stadium sound preview and reduced motion suppress autoplay', async ({ page }) => {
  const { step, state, click } = await title(page)
  await click('settings')
  await step(16000)
  expect((await state()).showcase).toBeUndefined()
  await page.keyboard.press('Escape')
  await click('preview')
  await step(16000)
  expect((await state()).audio.mode).toBe('preview')
  expect((await state()).showcase).toBeUndefined()
  await click('preview')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await step(20000)
  expect((await state()).showcase).toBeUndefined()
  await click('highlights')
  await step((await state()).showcase.impact * 1000)
  await expect(page.locator('.show-burst')).toHaveCSS('opacity', '0')
  await page.locator('.show-return').click({ timeout: 3000 })
  expect((await state()).screen).toBe('home')
  expect((await state()).showcase).toBeUndefined()
})

test('A tap over a menu item dismisses the reel without activating it', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    const { step, state } = await title(page)
    const box = (await page.locator('.mode.on').boundingBox())!
    await step(16000)
    await step(2500)
    await expect(page.locator('.showcase')).toBeVisible()
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    expect((await state()).screen).toBe('home')
    expect((await state()).showcase).toBeUndefined()
  } finally {
    await page.close()
  }
})

test('Controller View starts the reel and either seat can wake the menu', async ({ page }) => {
  const { step, state } = await title(page)
  await page.evaluate(() => {
    const pads = [0, 1].map((index) => ({
      id: 'Stadia Controller',
      index,
      connected: true,
      mapping: 'standard',
      axes: [0.05, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    }))
    Object.defineProperty(navigator, 'getGamepads', { value: () => pads })
  })
  const press = async (side: number, index: number, down: boolean) => {
    await page.evaluate(
      ({ side, index, down }) => {
        ;(navigator.getGamepads()[side]!.buttons[index] as any).pressed = down
      },
      { side, index, down },
    )
    await step(16)
  }
  await press(0, 8, true)
  await step(500)
  expect((await state()).showcase.move).toBe(moves[0])
  await press(0, 8, false)
  await press(1, 0, true)
  expect((await state()).showcase).toBeUndefined()
  await step(16000)
  expect((await state()).showcase).toBeUndefined()
  await press(1, 0, false)
  await step(16000)
  expect((await state()).showcase.move).toBe(moves[1])
  await press(0, 0, true)
  await step(380)
  expect((await state()).screen).toBe('home')
  await press(0, 0, false)
  await press(0, 0, true)
  expect((await state()).screen).toBe('setup')
})

test('A live Fantasy goal leads the next reel until the game is reloaded', async ({ page }) => {
  const { step, state, click } = await title(page)
  await click('mode-0')
  await click('start')
  await step(1400)
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    m.kickoff(0)
    m.phase = 'playing'
    m.all.forEach((v, i) => {
      if (v.i) Object.assign(v, { x: -25 + i * 1.6, z: 24 })
    })
    Object.assign(m.sides[1][0], { x: 45.7, z: -3, stun: 4 })
    Object.assign(m.all[8], { x: 39, z: 0 })
    m.give(m.all[8])
    m.random = () => 0.5
  })
  await step(380)
  await page.locator('.fantasy').click()
  await step(1850)
  const result = await state()
  expect(result.phase).toBe('goal')
  await page.keyboard.press('Space')
  await step(1500)
  await page.keyboard.press('Escape')
  await click('quit')
  await click('leave')
  await page.keyboard.press('h')
  await step(500)
  expect((await state()).showcase).toMatchObject({
    index: 0,
    count: 6,
    personal: true,
    move: 'Rabona',
    player: result.celebration.hero,
  })
  await page.reload()
  await click('highlights')
  expect((await state()).showcase).toMatchObject({ count: 5, personal: false })
})
