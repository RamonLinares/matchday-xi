import { test, expect } from '@playwright/test'
import { Match, type Input } from '../src/match'
import { pathToFileURL } from 'node:url'

const dt = 1 / 120
const still: Input = { x: 0, z: 0, run: false, actions: new Set() }
const fantasy: Input = { ...still, actions: new Set(['fantasy']) }

function setup(x: number, z: number, side = 0) {
  const events: string[] = []
  const m = new Match([0, 1], 120, false, 1, (s) => events.push(s))
  m.phase = 'playing'
  m.all.forEach((v, i) => Object.assign(v, { x: -20 + i * 1.6, z: 24, stun: 3 }))
  const p = m.sides[side][7],
    q = m.sides[side][8]
  Object.assign(p, { x, z, stun: 0 })
  Object.assign(q, { x: x + (side ? -9 : 9), z: z + 4, stun: 0 })
  m.give(p)
  return { m, p, q, events }
}
function advance(m: Match, time: number) {
  for (let i = 0; i < Math.round(time / dt); i++) m.tick(dt, still)
}

test('Fantasy chooses a pass, redirection, spin, cross, self-volley or rabona from play', () => {
  const { m, p, q } = setup(-9, 0)
  expect(m.fantasyAction).toBe('No-look pass')
  m.tick(dt, fantasy)
  expect(p.moveType).toBe('No-look pass')
  expect(m.receiver).toBe(q)
  expect(m.fantasyAction).toBe('Heel flick')
  m.tick(dt, fantasy)
  expect(m.fantasyQueued).toBeTruthy()
  advance(m, 0.6)
  expect(q.moveType).toBe('Heel flick')
  expect(m.passes[0]).toBe(2)
  expect(m.fantasyQueued).toBeFalsy()
  const spin = setup(5, 1)
  Object.assign(spin.m.sides[1][3], { x: 7, z: 1, stun: 0 })
  spin.m.tick(dt, fantasy)
  expect(spin.p.moveType).toBe('Roulette')
  expect(spin.m.owner).toBe(spin.p)
  expect(spin.m.fantasyAction).toBe('')
  expect(spin.p.energy).toBeLessThan(1)
  advance(spin.m, 0.32)
  expect(spin.p.z).toBeLessThan(0.7)
  const wide = setup(33, 16)
  Object.assign(wide.q, { x: 34, z: 0 })
  wide.m.tick(dt, fantasy)
  expect(wide.p.moveType).toBe('Rabona cross')
  expect(wide.m.meeting?.lob).toBe(true)
  const inside = setup(32, 0)
  inside.m.tick(dt, fantasy)
  expect(inside.p.moveType).toBe('Flick up')
  expect(inside.m.shots[0]).toBe(0)
  expect(inside.m.receiver).toBe(inside.p)
  advance(inside.m, 0.52)
  expect(inside.p.moveType).toBe('Volley')
  expect(inside.m.passes[0]).toBe(0)
  expect(inside.m.shots[0]).toBe(1)
  const close = setup(38, 1)
  close.m.tick(dt, fantasy)
  expect(close.p.moveType).toBe('Rabona')
  expect(close.m.shots[0]).toBe(1)
})

test('Goals at both ends replay automatically without changing the live game or its clock', () => {
  for (const side of [0, 1]) {
    const dir = side ? -1 : 1
    const { m, p, events } = setup(dir * 32, 0, side)
    // Let the rolling buffer wrap before the strike.
    for (const v of m.all) v.stun = 12
    p.stun = 0
    if (!side) advance(m, 5)
    else advance(m, 0.33)
    m.give(p)
    m.kick(p, { x: dir * 47, z: 1 }, 29, 3, true)
    advance(m, 0.85)
    expect(m.phase).toBe('goal')
    expect(m.replay?.active).toBe(false)
    expect(m.replay?.cuts.map((c) => c.name)).toEqual(['Chase cam', 'Goal line'])
    const snapshot = () =>
      JSON.stringify([m.elapsed, m.score, m.goals, m.saved, m.shots, m.passes, m.ball, m.all, events])
    const before = snapshot()
    advance(m, 5)
    const r = m.replay!
    expect(r.active).toBe(true)
    const original = r.sample().ball.x
    const t = m.time
    advance(m, 0.24)
    expect(m.time).toBe(t)
    r.select(0)
    const f = r.sample()
    f.ball.x = 999
    f.players[0].z = -900
    expect(r.sample().ball.x).not.toBe(999)
    expect(r.sample().players[0].z).not.toBe(-900)
    expect(Number.isFinite(original)).toBe(true)
    expect(snapshot()).toBe(before)
    advance(m, 3.2)
    expect(r.cut.name).toBe('Goal line')
    expect(snapshot()).toBe(before)
    advance(m, 2.1)
    expect(m.phase).toBe('ready')
    expect(m.owner?.side).toBe(1 - side)
    expect(m.goals).toHaveLength(1)
    expect(events.filter((e) => e === 'goal')).toHaveLength(1)
    expect(m.score[side]).toBe(1)
  }
})

test('Build-up uses the final pass within three live seconds, including a controlled first touch', () => {
  for (const delay of [0.7, 3, 3 + dt]) {
    const { m, p, q } = setup(26, -4)
    m.all.forEach((v) => (v.stun = 20))
    // Wrap the recorder and keep the receiver stationary until the pass.
    advance(m, 6.5)
    const release = m.time
    q.stun = 0
    m.pass(p, 1, 0)
    expect(m.receiver).toBe(q)
    advance(m, delay)
    expect(m.owner).toBe(q)
    m.kick(q, { x: 47, z: 1 }, 29, 3, true)
    advance(m, 0.6)
    expect(m.phase).toBe('goal')
    const r = m.replay!
    if (delay > 3) {
      expect(r.pass).toBeUndefined()
      expect(r.cuts[0].name).toBe('Chase cam')
      continue
    }
    expect(r.pass).toMatchObject({ time: release, index: p.i })
    expect(r.cuts.map((c) => c.name)).toEqual(['Build-up', 'Chase cam', 'Goal line'])
    const frozen = [m.elapsed, m.clock, m.shots[0], m.passes[0], m.score[0]]
    advance(m, 5.1)
    expect(r.cut.name).toBe('Build-up')
    expect(r.sourceTime).toBeLessThan(release)
    expect(Math.abs(r.sample().ball.x - p.x)).toBeLessThan(1)
    advance(m, (r.contact - r.sourceTime) / r.cut.rate + dt)
    expect(r.cut.name).toBe('Chase cam')
    expect(r.contact - r.cut.from).toBeCloseTo(0.18)
    expect([m.elapsed, m.clock, m.shots[0], m.passes[0], m.score[0]]).toEqual(frozen)
  }
})

test('A quick long ball qualifies and a one-touch layoff replaces the earlier pass', () => {
  for (const layoff of [false, true]) {
    const { m, p, q } = setup(-8, -8)
    const striker = m.sides[0][10]
    m.all.forEach((v) => (v.stun = 10))
    Object.assign(q, { x: 30, z: 0 })
    Object.assign(striker, { x: 35, z: 1 })
    advance(m, 0.4)
    const release = m.time
    m.kick(p, q, 30, 6, false)
    advance(m, 1.3)
    const redirect = m.time
    if (layoff) {
      m.kick(q, striker, 16, 0.6, false)
      advance(m, 0.3)
    }
    m.kick(layoff ? striker : q, { x: 47, z: 1 }, 29, 3, true)
    advance(m, 0.75)
    expect(m.replay?.pass).toMatchObject(
      layoff ? { time: redirect, index: q.i } : { time: release, index: p.i },
    )
  }
})

test('Only a teammate delivery can lead a goal replay, never an interception or rebound', () => {
  for (const event of ['pass', 'intercepted', 'rebound', 'restart']) {
    const { m, p, q } = setup(-34, 8, 1)
    advance(m, 0.35)
    m.kick(p, q, 20, 1, event === 'rebound')
    advance(m, 0.1)
    if (event === 'intercepted') m.give(m.sides[0][3])
    if (event === 'restart') {
      m.restart(1, 'Goal kick', -35, 0)
      m.phase = 'playing'
    }
    m.give(q)
    advance(m, 0.1)
    m.kick(q, { x: -47, z: 1 }, 29, 3, true)
    m.goal(1)
    expect(m.replay!.pass?.index).toBe(event === 'pass' ? 11 + p.i : undefined)
  }
})

test('Touch Fantasy, queued finish, pause, replay angles, restart and skip work offline', async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  })
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa')
  const tap = (name: string) => page.locator('[data-act="' + name + '"]').tap({ timeout: 4000 })
  const step = (ms: number) => page.evaluate((n) => (window as any).advanceTime(n), ms)
  const snap = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()))
  await tap('mode-0')
  await tap('start')
  await step(1400)
  await page.keyboard.press('c')
  const cam = (await snap()).camera
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    m.kickoff(0)
    m.phase = 'playing'
    m.all.forEach((p, i) => {
      if (p.i) Object.assign(p, { x: -25 + i * 1.6, z: 24 })
    })
    Object.assign(m.sides[1][0], { x: 45.7, z: -3, stun: 4 })
    Object.assign(m.all[7], { x: 39, z: 18 })
    Object.assign(m.all[8], { x: 29, z: 0 })
    m.give(m.all[7])
    Math.random = () => 0.5
  })
  await step(10)
  const button = page.getByRole('button', { name: 'Fantasy', exact: true })
  await expect(button).toContainText('Rabona cross')
  await page.screenshot({ path: 'artifacts/fantasy-touch.png' })
  await button.tap()
  await step(65)
  expect((await snap()).finish).toBe('Rabona cross')
  await page.keyboard.press('v')
  await step(60)
  expect((await snap()).fantasyQueued).toBe(true)
  await step(2060)
  const goal = await snap()
  expect(goal.score).toEqual([1, 0])
  await page.setViewportSize({ width: 390, height: 844 })
  await step(50)
  await page.screenshot({ path: 'artifacts/replay-start.png' })
  await tap('replay')
  const setup = (await snap()).replay
  expect(setup).toMatchObject({ angle: 'Build-up', rate: 0.8, count: 4, move: 'Scorpion' })
  expect(setup.sourceTime).toBeLessThan(setup.pass)
  await expect(page.locator('.reel strong')).toHaveText('Boyd → Silva')
  await step(480)
  const cross = (await snap()).replay
  expect(cross.sourceTime).toBeGreaterThan(cross.pass)
  expect(cross.ball[2]).toBeLessThan(setup.ball[2])
  await page.screenshot({ path: 'artifacts/replay-pass-phone.png' })
  await step(((cross.contact - cross.sourceTime) / cross.rate) * 1000 + 10)
  await step(1450)
  const first = await snap()
  expect(first.replay).toMatchObject({ angle: 'Skill cam', rate: 0.2, count: 4, move: 'Scorpion' })
  expect(first.replay.sourceTime).toBeCloseTo(first.replay.contact, 2)
  await page.screenshot({ path: 'artifacts/replay-phone.png' })
  await page.keyboard.press('p')
  await step(700)
  expect((await snap()).replay.progress).toBe(first.replay.progress)
  await tap('resume')
  await tap('angle')
  await step(900)
  const second = await snap()
  expect(second.replay.angle).toBe('Chase cam')
  expect(second.replay.camera).not.toEqual(first.replay.camera)
  await page.keyboard.press('c')
  await step(1740)
  const third = await snap()
  expect(third.replay.angle).toBe('Goal line')
  expect(third.clock).toBe(goal.clock)
  expect(third.score).toEqual(goal.score)
  await page.setViewportSize({ width: 844, height: 390 })
  await step(40)
  await page.screenshot({ path: 'artifacts/replay-landscape.png' })
  await page.keyboard.press('r')
  await step(50)
  expect((await snap()).replay.angle).toBe('Build-up')
  await tap('skip')
  await step(100)
  const back = await snap()
  expect(back.replay).toBeUndefined()
  expect(back.camera).toBe(cam)
  expect(back.phase).toBe('ready')
  expect(back.score).toEqual(goal.score)
  // This time Silva drops away from goal to meet the cross without a manual turn.
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    m.phase = 'playing'
    m.all.forEach((v, i) => {
      if (v.i) Object.assign(v, { x: -25 + i * 1.6, z: 24 })
    })
    Object.assign(m.sides[1][0], { x: 45.7, z: -3, stun: 4 })
    Object.assign(m.all[7], { x: 37, z: 18 })
    Object.assign(m.all[8], { x: 34, z: 0, vx: -2 })
    m.give(m.all[7])
  })
  await step(10)
  await page.locator('[data-key="lob"]').tap()
  await step(200)
  await expect(button).toContainText('Bicycle kick')
  await button.tap()
  await step(80)
  await expect(page.locator('.playcall')).toHaveText('Fantasy · Bicycle kick')
  await step(1880)
  expect((await snap()).score).toEqual([2, 0])
  await tap('replay')
  await page.setViewportSize({ width: 390, height: 844 })
  expect((await snap()).replay.angle).toBe('Build-up')
  await tap('angle')
  await step(1450)
  expect((await snap()).replay).toMatchObject({ move: 'Bicycle kick', angle: 'Skill cam', rate: 0.2 })
  await page.screenshot({ path: 'artifacts/bicycle-phone.png' })
  expect(errors).toEqual([])
  await page.close()
})

test('A converted shootout kick can replay once or be left to advance normally', () => {
  const { m, events } = setup(2, 0)
  const prev = Math.random
  try {
    Math.random = () => 0.5
    m.penalty()
    m.choose(1)
    advance(m, 0.6)
    expect(m.replay?.active).toBe(false)
    expect(m.pens).toEqual([1, 0])
    advance(m, 1.3)
    expect(m.phase).toBe('penalty')
    expect(m.replay).toBeUndefined()
    m.choose(-1)
    advance(m, 0.7)
    const replay = m.replay!
    expect(replay.scorer).toBeGreaterThan(10)
    expect(replay.destination.x).toBe(47)
    replay.select(0)
    advance(m, 2)
    expect(replay.cut.name).toBe('Goal line')
    expect(m.taken).toEqual([1, 1])
    advance(m, 2)
    expect(m.phase).toBe('penalty')
    expect(m.replay).toBeUndefined()
    expect(m.pens).toEqual([1, 1])
    expect(events.filter((e) => e === 'goal')).toHaveLength(2)
    m.choose(0)
    advance(m, 0.7)
    expect(m.label).toBe('Saved!')
    expect(m.replay).toBeUndefined()
  } finally {
    Math.random = prev
  }
})

test('Fantasy shots reach the close-up and the shootout replay returns to the next kicker', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  await page.goto('/?qa')
  const click = (name: string) => page.locator('[data-act="' + name + '"]').click({ timeout: 3000 })
  const step = (ms: number) => page.evaluate((n) => (window as any).advanceTime(n), ms)
  const snap = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()))
  await click('mode-0')
  await click('start')
  await step(1400)
  for (const x of [30, 39]) {
    await page.evaluate((x) => {
      const m = (window as any).qaMatch as Match
      m.kickoff(0)
      m.phase = 'playing'
      m.all.forEach((v, i) => {
        if (v.i) Object.assign(v, { x: -25 + i * 1.6, z: 24 })
      })
      Object.assign(m.sides[1][0], { x: 45.7, z: -3, stun: 4 })
      Object.assign(m.all[8], { x, z: 0 })
      m.give(m.all[8])
      Math.random = () => 0.5
    }, x)
    await step(380)
    await page.locator('.fantasy').click()
    await step(1850)
    expect((await snap()).phase).toBe('goal')
    await page.keyboard.press('r')
    await step(1450)
    const info = (await snap()).replay
    expect(info.move).toBe(x === 30 ? 'Volley' : 'Rabona')
    await page.screenshot({ path: 'artifacts/replay-' + info.move.toLowerCase() + '.png' })
    await page.keyboard.press('Space')
    await step(90)
    expect((await snap()).phase).toBe('ready')
  }
  await page.evaluate(() => ((window as any).qaMatch as Match).penalty())
  await step(50)
  await click('pen-0')
  await step(670)
  const replay = page.getByRole('button', { name: 'Replay', exact: true })
  await expect(replay).toBeVisible()
  await replay.click()
  await step(400)
  expect((await snap()).replay.count).toBe(2)
  await click('angle')
  await step(1070)
  await page.screenshot({ path: 'artifacts/replay-penalty.png' })
  await page.keyboard.press('Enter')
  await step(90)
  expect((await snap()).phase).toBe('penalty')
  expect((await snap()).penalties).toEqual([1, 0])
  await expect(replay).toBeHidden()
  expect(errors).toEqual([])
})

test('A last-kick equaliser replays before the shootout and a winner goes to full time', () => {
  for (const tied of [true, false]) {
    const { m, p, events } = setup(35, 0)
    m.cup = true
    m.score[1] = Number(tied)
    advance(m, 0.6)
    m.elapsed = m.duration - 0.03
    m.kick(p, { x: 47, z: 1 }, 29, 3, true)
    advance(m, 6.1)
    expect(m.replay?.active).toBe(true)
    expect(m.goals).toHaveLength(1)
    expect(m.clock).toBe('90:00')
    expect(events).not.toContain('end')
    advance(m, 7)
    expect(m.phase).toBe(tied ? 'penalty' : 'over')
    expect(events.filter((e) => e === 'end')).toHaveLength(1)
    expect(m.replay).toBeUndefined()
    expect(m.score).toEqual([1, Number(tied)])
  }
})
