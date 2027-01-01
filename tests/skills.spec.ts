import { test, expect } from '@playwright/test'
import { H, W, Match, type Input } from '../src/match'
import { ratings, attributes } from '../src/skills'
import { leadPass } from '../src/passing'
const dt = 1 / 120
const still: Input = { x: 0, z: 0, run: false, actions: new Set() }
function match() {
  const m = new Match([0, 1], 120, false, 1, () => {})
  m.phase = 'playing'
  return m
}
function lane(side = 0) {
  const m = match()
  for (const [i, v] of m.all.entries()) {
    v.x = (side ? 1 : -1) * (38 - i * 0.8)
    v.z = 23
  }
  const p = m.sides[side][7],
    q = m.sides[side][8]
  Object.assign(p, { x: side ? -19 : 19, z: 14 })
  Object.assign(q, { x: side ? -27 : 27, z: 0 })
  m.give(p)
  return { m, p, q }
}
function withRoll(roll: number, run: () => void) {
  const saved = Math.random
  try {
    Math.random = () => roll
    run()
  } finally {
    Math.random = saved
  }
}
test('Both keepers turn upfield immediately, secure the ball and clear forward', () => {
  for (const s of [0, 1]) {
    const m = match(),
      k = m.sides[s][0],
      dir = s ? -1 : 1
    m.last = m.sides[1 - s][10]
    m.owner = null
    m.shot = true
    Object.assign(k, { angle: (-dir * Math.PI) / 2, vx: -2 * dir, vz: 3, z: -2 })
    Object.assign(m.ball, { x: k.x + dir * 0.6, h: 1.55, vx: -dir * 27, z: -2 })
    m.tick(dt, still)
    expect(m.owner).toBe(k)
    expect(m.saved[s]).toBe(1)
    for (let i = 0; i < 93; i++) {
      expect(Math.sin(k.angle) * dir).toBeGreaterThan(0.97)
      expect((m.ball.x - k.x) * dir).toBeGreaterThan(0.35)
      m.tick(dt, still)
    }
    expect(m.owner).toBe(k)
    expect(m.ball.h).toBeGreaterThan(0.8)
    for (let i = 0; i < 8; i++) m.tick(dt, still)
    expect(m.owner).toBeNull()
    expect(m.ball.vx * dir).toBeGreaterThan(0)
  }
})
test('Runner and ball reach their planned crossing on both sides, including a long diagonal', () => {
  withRoll(0.5, () => {
    for (const s of [0, 1])
      for (const lob of [false, true])
        for (const distance of [12, 26]) {
          const { m, p, q } = lane(s),
            dir = s ? -1 : 1
          // Use midfield so both teams take a touch instead of shooting on arrival.
          p.x = 0
          Object.assign(q, { x: dir * 7, z: -2, vx: dir * 4.3, vz: -3.1 })
          p.z = distance - 2
          const { x, z } = q
          m.pass(p, q.x - p.x, q.z - p.z, lob)
          expect(m.receiver).toBe(q)
          const point = m.meeting!
          expect(point.x).toBeCloseTo(x + q.vx * point.time, 5)
          expect(point.z).toBeCloseTo(z + q.vz * point.time, 5)
          if (distance > 20) expect(point.time).toBeGreaterThan(1)
          for (let j = 0; j < 250 && !m.owner; j++) {
            m.tick(dt, { ...still, x: 0.45, z: -1 })
            if (!m.owner) expect(q.vx * dir).toBeGreaterThan(0)
          }
          expect(m.owner).toBe(q)
          expect(Math.hypot(q.x - point.x, q.z - point.z)).toBeLessThan(0.88)
          expect(m.meeting).toBeNull()
        }
  })
  const edge = leadPass({ x: 20, z: 18 }, { x: H - 2, z: W - 1.1, vx: 8, vz: 2 }, false, H, W)
  expect(edge.x).toBeLessThan(H)
  expect(edge.z).toBeLessThan(W)
})
test('A CPU runner can meet a leading cross in the box with a first-time header', () => {
  withRoll(0.5, () => {
    const { m, p, q } = lane(1)
    Object.assign(q, { x: -26, z: -2, vx: -4.3, vz: -3.1 })
    m.pass(p, q.x - p.x, q.z - p.z, true)
    const point = m.meeting!
    expect(m.firstTime).toBe(0)
    for (let i = 0; i < 200 && !m.shot; i++) m.tick(dt, still)
    expect(m.shots[1]).toBe(1)
    expect(m.last).toBe(q)
    expect(q.moveType).toBe('Header')
    expect(Math.hypot(q.x - point.x, q.z - point.z)).toBeLessThan(0.88)
    expect(m.ball.vx).toBeLessThan(0)
  })
})
test('Eighty-eight stable profiles affect pace, energy cost, recovery, passing and shot error', () => {
  const roster = Array.from({ length: 88 }, (_, n) => ratings(Math.floor(n / 11), n % 11))
  expect(new Set(roster.map((row) => JSON.stringify(row))).size).toBe(88)
  for (const a of attributes) expect(roster.every((p) => p[a] >= 1 && p[a] <= 99)).toBe(true)
  expect(match().sides[0][7].skills).toEqual(new Match([3, 0], 120, false, 1, () => {}).sides[1][7].skills)
  const m = match(),
    fast = m.all[8],
    slow = m.all[2],
    fresh = m.all[5],
    tired = m.all[7]
  for (const p of [slow, fast, fresh, tired]) for (let i = 0; i < 480; i++) m.move(p, 1, 0, 9.25, dt, true)
  expect(fast.vx).toBeGreaterThan(slow.vx + 1)
  expect(fresh.energy).toBeGreaterThan(tired.energy + 0.1)
  const low = tired.energy
  for (let i = 0; i < 360; i++) m.move(tired, 0, 0, 0, dt)
  expect(tired.energy).toBeGreaterThan(low)
  withRoll(0.88, () => {
    const error = (index: number, shot: boolean) => {
      const { m, q } = lane()
      const p = m.sides[0][index]
      Object.assign(p, { x: 22, z: 0 })
      m.give(p)
      if (shot) {
        m.shoot(p, 1)
        return Math.abs(((H - p.x) * m.ball.vz) / m.ball.vx - 2.83)
      }
      q.x = 38
      m.pass(p, 1, 0)
      return Math.abs(m.ball.vz / m.ball.vx)
    }
    expect(error(10, true)).toBeLessThan(error(1, true))
    expect(error(7, false)).toBeLessThan(error(10, false))
  })
})
test('Queued shots use actual height, service direction and Fantasy, and interception cancels a finish', () => {
  for (const [d, back, lob, roll, move] of [
    [14, false, true, 0.2, 'Header'],
    [8, false, true, 0.25, 'Flying header'],
    [8, false, true, 0.95, 'Volley'],
    [18, true, true, 0.2, 'Scorpion'],
    [18, false, false, 0.2, 'Rabona'],
  ] as const) {
    withRoll(roll, () => {
      const { m, p, q } = lane()
      Object.assign(p, { x: back ? 39 : 19, z: d })
      m.pass(p, q.x - p.x, -d, lob)
      expect(m.selected).toBe(q)
      m.tick(dt, { ...still, actions: new Set(['shoot']) })
      expect(m.firstTime).toBe(0)
      for (let j = 0; j < 200 && !m.shot; j++) m.tick(dt, still)
      expect(m.shots[0]).toBe(1)
      expect(m.last).toBe(q)
      expect(q.slide).toBe(0)
      expect(q.moveType).toBe(move)
      expect(m.firstTime).toBeNull()
      if (lob) expect(m.ball.h).toBeGreaterThan(0.5)
    })
  }
  const { m, p, q } = lane()
  m.pass(p, q.x - p.x, q.z - p.z)
  m.tick(dt, { ...still, actions: new Set(['shoot']) })
  const defender = m.sides[1][2]
  Object.assign(defender, { x: m.ball.x, z: m.ball.z })
  m.tick(dt, still)
  expect(m.owner).toBe(defender)
  expect(m.firstTime).toBeNull()
  expect(m.meeting).toBeNull()
  expect(m.shots).toEqual([0, 0])
})
test('High crosses reward a back-to-goal run, and pulling back turns a forward-facing receiver', () => {
  withRoll(0.3, () => {
    for (const [side, retreat, pull, expected] of [
      [0, true, false, 'Bicycle kick'],
      [1, true, false, 'Bicycle kick'],
      [0, false, false, 'Scorpion'],
      [0, false, true, 'Bicycle kick'],
    ] as const) {
      const { m, p, q } = lane(side)
      const dir = side ? -1 : 1
      Object.assign(p, { x: 37 * dir, z: 18 })
      Object.assign(q, { x: 34 * dir, z: 0, vx: retreat ? -2 * dir : 0 })
      m.pass(p, q.x - p.x, -18, true)
      for (let i = 0; i < 22; i++) m.tick(dt, still)
      expect(m.receiver).toBe(q)
      if (!side) {
        if (retreat) expect(m.fantasyAction).toBe('Bicycle kick')
        m.tick(dt, { ...still, x: pull ? -1 : 0, z: -1, actions: new Set(['fantasy']) })
        expect(m.meeting?.overhead).toBe(retreat || pull)
      }
      for (let i = 0; i < 200 && !m.shot; i++) m.tick(dt, still)
      expect(q.moveType).toBe(expected)
      expect(m.last).toBe(q)
      expect(m.shots[side]).toBe(1)
      expect(m.ball.vx * dir).toBeGreaterThan(20)
      if (expected === 'Bicycle kick') {
        expect(Math.sin(q.angle) * dir).toBeLessThan(-0.8)
        expect(m.ball.h).toBeGreaterThan(1.44)
        expect(q.stun).toBeGreaterThan(0)
      }
      expect(m.fantasyQueued).toBe(false)
      expect(m.meeting).toBeNull()
    }
  })
})
test('Low service, an interception or a switch cancels an overhead attempt', () => {
  withRoll(0.5, () => {
    for (const cancel of ['low', 'intercept', 'switch', 'shoot']) {
      const { m, p, q } = lane()
      Object.assign(p, { x: 22, z: 17 })
      Object.assign(q, { x: 34, z: 0 })
      m.pass(p, 12, -17, true)
      m.tick(dt, { ...still, x: -1, actions: new Set(['fantasy']) })
      expect(m.meeting?.overhead).toBe(true)
      if (cancel === 'intercept') {
        const defender = m.sides[1][2]
        Object.assign(defender, { x: m.ball.x, z: m.ball.z })
        m.tick(dt, still)
        expect(m.owner).toBe(defender)
      } else if (cancel === 'low') {
        Object.assign(m.ball, { x: q.x, z: q.z, h: 0.67, vy: 0 })
        m.tick(dt, still)
        expect(q.moveType).toBe('Volley')
      } else m.tick(dt, { ...still, actions: new Set([cancel === 'switch' ? 'switch' : 'shoot']) })
      expect(m.fantasyQueued).toBe(false)
      expect(m.meeting?.overhead).toBeFalsy()
      expect(m.shots[0]).toBe(cancel === 'low' ? 1 : 0)
    }
  })
})
test('Squad, stamina, touch lob and first-time shot work in the match UI', async ({ browser }) => {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  })
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  await page.goto('http://127.0.0.1:4188/?qa')
  const click = (key: string) => page.locator('[data-act="' + key + '"]').click()
  const step = (ms: number) => page.evaluate((n) => (window as any).advanceTime(n), ms)
  const snap = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()))
  await click('mode-0')
  await click('squad-0')
  await expect(page.locator('.roster tbody tr')).toHaveCount(11)
  await expect(page.locator('.roster tbody tr:last-child')).toContainText('Costa')
  await page.screenshot({ path: 'artifacts/skills-phone.png' })
  await click('close')
  await click('start')
  await step(1400)
  await page.keyboard.down('Shift')
  await page.keyboard.down('ArrowRight')
  await step(1300)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('Shift')
  expect(+(await page.locator('.energy').getAttribute('aria-valuenow'))!).toBeLessThan(95)
  await page.screenshot({ path: 'artifacts/energy-phone.png' })
  await page.setViewportSize({ width: 1152, height: 720 })
  await click('pause')
  await click('squad-0')
  await expect(page.locator('dialog meter')).toHaveCount(11)
  await page.screenshot({ path: 'artifacts/skills.png' })
  await click('close')
  await click('resume')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    const p = m.all[7],
      q = m.all[8]
    m.all.forEach((v, i) => Object.assign(v, { x: -38 + i * 0.8, z: 23, vx: 0, vz: 0 }))
    Object.assign(p, { x: 19, z: 16 })
    Object.assign(q, { x: 27, z: 0, vx: 3 })
    m.give(p)
    Math.random = () => 0.5
  })
  await step(10)
  await page.locator('[data-key="lob"]').tap()
  await step(70)
  expect((await snap()).meeting.lob).toBe(true)
  const time = (await snap()).meeting.time
  await page.locator('[data-key="shoot"]').tap()
  await step(100)
  await expect(page.locator('.playcall')).toHaveText('First time')
  await step(time * 1000 - 40)
  expect((await snap()).finish).toBe('Header')
  await page.screenshot({ path: 'artifacts/first-time.png' })
  expect(errors).toEqual([])
  await page.close()
})

test('Offline keyboard play shows an upfield catch, a pass into space, a cross and a scorpion kick', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  const { pathToFileURL } = await import('node:url')
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa')
  await page.locator('[data-act="mode-0"]').click()
  await page.locator('[data-act="start"]').click()
  const step = (ms: number) => page.evaluate((n) => (window as any).advanceTime(n), ms)
  const snap = () => page.evaluate(() => JSON.parse((window as any).render_game_to_text()))
  await step(1400)
  await page.keyboard.press('c')
  await page.keyboard.press('c')
  await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    const k = m.sides[0][0]
    m.owner = null
    m.last = m.sides[1][10]
    m.shot = true
    Object.assign(k, { x: -44, z: 1.5, vx: -2, vz: 3, angle: -Math.PI / 2 })
    Object.assign(m.ball, { x: -42.7, z: 1.6, vx: -26, vz: 0, h: 1.25 })
  })
  await step(480)
  expect((await snap()).side).toBe(0)
  expect((await snap()).selected.angle).toBeGreaterThan(1.4)
  await page.screenshot({ path: 'artifacts/keeper.png' })
  await step(480)
  expect((await snap()).ball.vx).toBeGreaterThan(0)
  const setup = async (back: boolean) => {
    await page.evaluate((back) => {
      const m = (window as any).qaMatch as Match
      m.kickoff(0)
      m.phase = 'playing'
      const p = m.all[7],
        q = m.all[8]
      m.all.forEach((v, i) => {
        if (v.i) Object.assign(v, { x: -21 + i * 1.6, z: 24 })
      })
      Object.assign(p, { x: back ? 39 : 10, z: 18 })
      Object.assign(q, { x: back ? 29 : 19, z: 0 })
      m.give(p)
      Math.random = () => 0.24
    }, back)
    await step(10)
    return page.evaluate((back) => {
      const m = (window as any).qaMatch as Match
      m.all[8].vx = back ? 0 : 5
      return m.all[8].x
    }, back)
  }
  const startX = await setup(false)
  await page.keyboard.press('x')
  await step(65)
  const pass = await snap()
  expect(pass.receiver).toBe('Silva')
  expect(pass.meeting.x).toBeCloseTo(startX + 5 * pass.meeting.time, 5)
  await step(1000 * pass.meeting.time)
  expect((await snap()).side).toBe(0)
  expect((await snap()).selected.x).toBeGreaterThan(23)
  await setup(true)
  await page.keyboard.press('z')
  await step(75)
  const lob = await snap()
  expect(lob.meeting.lob).toBe(true)
  await page.keyboard.press('Space')
  await step(lob.meeting.time * 1000 - 35)
  expect((await snap()).finish).toBe('Scorpion')
  await page.screenshot({ path: 'artifacts/scorpion.png' })
  expect(errors).toEqual([])
})
