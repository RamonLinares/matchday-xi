import { test, expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { Match, H, type Input } from '../src/match'
import { advance, generate, standings } from '../src/clubs'
const still: Input = { x: 0, z: 0, run: false, actions: new Set() }
test('Round robin and cup advancement', () => {
  for (let id = 0; id < 8; id++) {
    const c = generate('League', id)
    const fixtures = c.rounds.flat().map((g) => [g.a, g.b].sort().join())
    expect(new Set(fixtures).size).toBe(28)
    for (let i = 0; i < 7; i++) advance(c, 2, 0)
    expect(standings(c)[0]).toMatchObject({ id, pts: 21, gf: 14, ga: 0 })
    expect(c.champion).toBe(id)
    const cup = generate('Cup', id)
    advance(cup, 0, 0, [4, 3])
    advance(cup, 3, 2)
    advance(cup, 1, 1, [3, 2])
    expect(cup.champion).toBe(id)
    expect(cup.rounds.flat().length).toBe(7)
    const loss = generate('Cup', id)
    advance(loss, 0, 1)
    expect(loss.finished).toBeTruthy()
    expect(loss.champion).not.toBe(id)
  }
})
test('Goal crossing, ball out, shot save, keeper clearance and penalty shootout', () => {
  const sounds: string[] = []
  const m = new Match([0, 2], 60, true, 1, (s) => sounds.push(s))
  m.phase = 'playing'
  m.owner = null
  Object.assign(m.ball, { x: H - 0.01, vx: 32, z: 0, h: 1 })
  m.tick(1 / 120, still)
  expect(m.score).toEqual([1, 0])
  expect(sounds).toContain('goal')
  m.phase = 'playing'
  m.score = [0, 0]
  Object.assign(m.ball, { x: H - 0.01, vx: 32, z: 0, h: 3 })
  m.tick(1 / 120, still)
  expect(m.label).toBe('Goal kick')
  m.phase = 'playing'
  Object.assign(m.ball, { x: 10, z: 29.98, vz: 28 })
  m.tick(1 / 120, still)
  expect(m.label).toBe('Throw-in')
  const k = m.sides[1][0]
  m.phase = 'playing'
  m.shot = true
  Object.assign(m.ball, { x: k.x - 0.2, z: k.z, h: 1, vx: 28, vz: 0 })
  m.tick(1 / 120, still)
  expect(m.owner).toBe(k)
  expect(sounds).toContain('catch')
  expect(sounds).toContain('miss')
  Object.assign(m.all[10], { x: k.x - 0.6, z: k.z })
  m.pass(k)
  m.tick(1 / 120, still)
  expect(m.owner).toBeNull()
  m.elapsed = 60
  m.tick(1 / 120, still)
  expect(m.phase).toBe('penalty')
  for (let i = 0; i < 30 && m.phase.startsWith('penalty'); i++) {
    m.choose((i % 3) - 1)
    // Force only the keeper choice for this isolated rules test.
    m.penKeep = m.penSide ? m.penAim : m.penAim === 0 ? 1 : 0
    for (let tick = 0; tick < 215; tick++) m.tick(1 / 120, still)
  }
  expect(m.pens).toEqual([3, 0])
  expect(m.phase).toBe('over')
})
const ui = (page: Page) => ({
  click: (a: string) => page.locator('[data-act="' + a + '"]').click(),
  state: () => page.evaluate(() => JSON.parse((window as any).render_game_to_text())),
  step: (ms: number) => page.evaluate((n) => (window as any).advanceTime(n), ms),
  shot: async (name: string) => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'artifacts/' + name + '.png' })
  },
})
test('Campaigns, reload and complete the league', async ({ page }) => {
  const { click, step, state, shot } = ui(page)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/?qa')
  await click('mode-1')
  await click('user-next')
  await page.getByLabel('Match length').selectOption('60')
  await click('start')
  await shot('league')
  for (let i = 0; i < 7; i++) {
    expect((await state()).round).toBe(i)
    await click('play')
    await step(140000)
    expect((await state()).screen).toBe('result')
    await click('hub')
    if (i === 0) {
      await page.reload()
      await click('mode-1')
      await click('fixtures')
      await click('prev')
      await shot('fixtures')
    }
  }
  await expect(page.locator('tbody tr')).toHaveCount(8)
  await shot('league-finish')
  await click('home')
  await click('mode-2')
  await click('start')
  await shot('cup')
  await click('play')
  await page.evaluate(() => {
    // Exercise the final seconds of a tied cup match with any pair of clubs.
    const m = (window as any).qaMatch
    m.elapsed = m.duration - 0.5
    Math.random = () => 0.5
  })
  await step(140000)
  expect((await state()).phase).toBe('penalty')
  await shot('penalties')
  for (let i = 0; i < 40 && (await state()).phase === 'penalty'; i++) {
    await click('pen-' + (i % 2))
    await step(2000)
  }
  expect((await state()).celebration.kind).toBe('shootout')
  await step(1350)
  await shot('shootout-victory')
  await click('skip')
  await expect.poll(async () => (await state()).screen).toBe('result')
  expect((await state()).penalties).toEqual([3, 0])
  await click('hub')
  await shot('cup-round')
  expect(errors).toEqual([])
})
test('Offline cover and resumed club fit the Sol menu in both orientations', async ({ page }) => {
  await page.addInitScript(
    (league) => localStorage.setItem('mx-League', league),
    JSON.stringify(generate('League', 7)),
  )
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa')
  await expect(page.locator('[data-act="mode-1"] small')).toHaveText('Resume · Easton Rovers')
  // The standalone file embeds the cover in a CSS URL. A colour alone can hide a missing image.
  await page.evaluate(async () => {
    await document.fonts.ready
    const url = getComputedStyle(document.body, '::before').backgroundImage
    const cover = new Image()
    cover.src = url.slice(5, -2)
    await cover.decode()
  })
  for (const [width, height] of [
    [1440, 810],
    [720, 720],
    [390, 844],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    const fits = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('.mode'))
      const top = document.querySelector('header')!.getBoundingClientRect().bottom
      const bottom = document.querySelector('footer')!.getBoundingClientRect().top
      return (
        buttons.length === 4 &&
        buttons.every((button) => {
          const box = button.getBoundingClientRect()
          return (
            box.top >= top &&
            box.bottom <= bottom &&
            box.left >= 0 &&
            box.right <= innerWidth &&
            Array.from(button.querySelectorAll('.pict,strong,small')).every((el) => {
              const child = el.getBoundingClientRect()
              return (
                child.top >= box.top && child.bottom <= box.bottom && el.scrollWidth <= el.clientWidth + 1
              )
            })
          )
        })
      )
    })
    expect(fits, `Menu at ${width} × ${height}`).toBe(true)
  }
})

test('Title music, older saves, volume, mute and kickoff', async ({ page }) => {
  const { click, state, shot } = ui(page)
  // Seed the older save before the first menu reads the preferences.
  await page.addInitScript(() => {
    if (localStorage.getItem('mx-options')) return
    localStorage.setItem(
      'mx-options',
      JSON.stringify({
        muted: false,
        crowd: 72,
        effects: 81,
        camera: 1,
        duration: 60,
        level: 1,
      }),
    )
  })
  await page.goto('/?qa')
  await expect(page.locator('[data-act="music"]')).toBeVisible()
  await expect.poll(async () => (await state()).audio.loaded).toBe(10)
  if (!(await state()).audio.music) await click('music')
  await expect.poll(async () => (await state()).audio.musicGain).toBeCloseTo(0.45, 2)
  await expect(page.getByRole('button', { name: 'Stop music' })).toBeVisible()
  await shot('title-music')
  await click('music')
  expect((await state()).audio.music).toBe(false)
  await click('music')
  await click('settings')
  await expect(page.getByLabel('Crowd')).toHaveValue('72')
  await expect(page.getByLabel('Effects')).toHaveValue('81')
  await page.getByLabel('Music', { exact: true }).fill('27')
  await expect.poll(async () => (await state()).audio.musicGain).toBeCloseTo(0.27, 2)
  await shot('music-settings')
  await page.getByRole('button', { name: 'Done' }).click()
  await page.reload()
  await expect(page.locator('[data-act="music"]')).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await expect.poll(async () => (await state()).audio.music).toBe(true)
  await expect.poll(async () => (await state()).audio.musicGain).toBeCloseTo(0.27, 2)
  await page.keyboard.press('m')
  expect((await state()).audio.music).toBe(false)
  await page.keyboard.press('m')
  await click('mode-0')
  expect((await state()).audio.music).toBe(true)
  await click('start')
  expect((await state()).audio.music).toBe(false)
  expect((await state()).audio.mode).toBe('match')
})
test('Touch play, sound, pause, clean restart', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 1,
  })
  const { click, state, step, shot } = ui(page)
  await page.goto('http://127.0.0.1:4188/?qa')
  await click('preview')
  await expect.poll(async () => (await state()).audio.loaded).toBe(10)
  expect((await state()).audio.music).toBe(false)
  expect((await state()).audio.active).toBe(2)
  await click('sound')
  await expect.poll(async () => (await state()).audio.gain).toBeLessThan(0.01)
  await click('sound')
  await click('preview')
  expect((await state()).audio.active).toBe(0)
  expect((await state()).audio.music).toBe(true)
  await click('mode-0')
  await click('start')
  await step(1420)
  const pad = (await page.locator('.stick').boundingBox())!
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: pad.x + pad.width * 0.85, y: pad.y + pad.height * 0.2 }],
  })
  await step(350)
  expect((await state()).selected.z).toBeLessThan(-1)
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.locator('[data-key="pass"]').tap()
  await step(160)
  expect((await state()).audio.events.pass).toBeGreaterThan(0)
  await shot('touch')
  await click('pause')
  await expect.poll(async () => (await state()).audio.state).toBe('suspended')
  await click('settings')
  await page.getByLabel('Camera', { exact: true }).selectOption('2')
  await page.getByRole('button', { name: 'Done' }).click()
  await click('resume')
  await expect.poll(async () => (await state()).audio.state).toBe('running')
  expect((await state()).camera).toBe('Pitchside')
  await click('pause')
  await click('retry')
  expect((await state()).audio.active).toBe(2)
  await click('pause')
  await click('quit')
  await click('leave')
  expect((await state()).audio.active).toBe(0)
  await expect.poll(async () => (await state()).audio.music).toBe(true)
  await page.close()
})

test('Celebrations belong to the scoring side and preserve the clock and result', () => {
  const audio: string[] = []
  const m = new Match([0, 1], 60, false, 1, (s) => audio.push(s))
  m.elapsed = 16
  const scenarios = ['slide', 'leap', 'wings']
  for (let i = 0; i < 3; i++) {
    const side = i % 2
    m.last = m.sides[side][10]
    m.goal(side)
    expect(m.celebration?.kind).toBe(scenarios[i])
    expect(m.celebration?.players[0]).toBe(m.last)
    expect(m.celebration?.players.every((p) => p.side === side)).toBe(true)
    const goals = m.score.slice()
    for (let n = 0; n < 640; n++) m.tick(1 / 120, still)
    expect(m.elapsed).toBe(16)
    expect(m.score).toEqual(goals)
    expect(m.celebration).toBeUndefined()
    expect(m.owner?.side).toBe(1 - side)
  }
  m.last = m.sides[1][8]
  m.goal(0)
  expect(m.celebration?.players[0].side).toBe(0)
  expect(m.celebration?.detail).toContain('Own goal')
  m.skipCelebration()
  expect(m.phase).toBe('ready')
  expect(audio.filter((s) => s === 'goal')).toHaveLength(4)
  m.victory(0, 'League')
  expect(m.celebration?.kind).toBe('trophy')
  m.skipCelebration()
  expect(m.phase).toBe('over')
})
