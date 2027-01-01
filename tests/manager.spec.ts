import { test, expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import {
  newCareer,
  autoPick,
  finishFixture,
  fee,
  sale,
  swapPlayers,
  trade,
  lineup,
  shapes,
  isCareer,
  overall,
  blocked,
  nextSeason,
  positions,
  type Career,
} from '../src/career'
import { Match, type Input } from '../src/match'
import { clubs } from '../src/clubs'

test('Transfer pricing, lineup limits, season income and window enforcement', () => {
  const c = newCareer(0, 35)
  const sorted = c.market.slice().sort((a, b) => overall(a) - overall(b))
  sorted.forEach((p, i) => {
    if (i > 0) expect(fee(p)).toBeGreaterThanOrEqual(fee(sorted[i - 1]))
  })
  const star = sorted.at(-1)!
  expect(trade(c, true, star.id)).toBe(false)
  const start = c.credits
  const p = sorted[0]
  expect(trade(c, true, p.id)).toBeTruthy()
  expect(trade(c, true, p.id)).toBeFalsy()
  expect(c.credits).toBe(start - fee(p))
  expect(trade(c, false, p.id)).toBeTruthy()
  expect(c.credits).toBe(start - fee(p) + sale(p))
  expect(trade(c, false, p.id)).toBeFalsy()
  // Reserves come in automatically. A coach can never sell the last eligible starter.
  expect(trade(c, false, c.squad[0].id)).toBeTruthy()
  expect(c.squad[0].group).toBe('GK')
  expect(blocked(c, false, c.squad[0].id)).toBe('Need a keeper')
  for (let n = 0; n < 3; n++) expect(trade(c, false, c.squad[1].id)).toBeTruthy()
  expect(c.squad.length).toBe(11)
  expect(trade(c, false, c.squad[1].id)).toBe(false)
  expect(swapPlayers(c, 0, 1)).toBe(false)
  const opening = c.credits
  finishFixture(c, 1, 1)
  expect(trade(c, true, sorted[1].id)).toBeFalsy()
  expect(trade(c, false, c.squad[4].id)).toBeFalsy()
  finishFixture(c, 0, 2)
  finishFixture(c, 2, 1)
  expect(c.credits).toBe(opening + 6)
  expect(trade(c, true, sorted[1].id)).toBeTruthy()
  for (let i = 3; i < 7; i++) finishFixture(c, 3, 1)
  expect(c.history).toHaveLength(1)
  expect(isCareer(c)).toBeTruthy()
  expect(trade(c, true, sorted[2].id)).toBeFalsy()
  const balance = c.credits
  nextSeason(c)
  expect(c.credits).toBe(balance + 20)
  expect(c.league.round).toBe(0)
  expect(c.season).toBe(2)
  expect(isCareer(c)).toBeTruthy()
})
test('Every formation keeps a valid XI through real movement and does not change standard teams', () => {
  const still: Input = { x: 0, z: 0, run: false, actions: new Set() }
  const original = JSON.stringify(clubs)
  for (const [idx, shape] of shapes.entries()) {
    const c = newCareer(idx, 100)
    autoPick(c, shape)
    const { starters, positions: slots } = lineup(c)
    expect(new Set(starters.map((p) => p.id)).size).toBe(11)
    expect(slots.filter((s) => s.group === 'DEF')).toHaveLength(Number(shape[0]))
    const m = new Match([idx, 7], 60, false, 1, () => {}, 'solo', lineup(c))
    expect(m.owner!.z).toBe(0)
    for (let i = 0; i < 10; i++) expect([m.all[i].x, m.all[i].z]).toEqual([slots[i].x, slots[i].z])
    m.kickoff(1)
    for (let i = 0; i < 560; i++) m.tick(1 / 120, still)
    expect(m.all.every((p) => Number.isFinite(p.x + p.z))).toBeTruthy()
    expect(m.sides[1].map((p) => p.name)).toEqual(clubs[7].players)
    expect(isCareer(c)).toBeTruthy()
  }
  expect(JSON.stringify(clubs)).toBe(original)
})
function ui(page: Page) {
  return {
    click: (id: string) => page.locator('[data-act="' + id + '"]').click({ timeout: 4000 }),
    shot: (name: string) =>
      page.screenshot({ path: 'artifacts/manager-' + name + '.png', animations: 'disabled' }),
    load: () => page.evaluate(() => JSON.parse(localStorage.getItem('mx-Manager')!) as Career),
    state: () => page.evaluate(() => JSON.parse((window as any).render_game_to_text())),
    step: (ms: number) => page.evaluate((n) => (window as any).advanceTime(n), ms),
  }
}
test('Offline career signs, sells, saves tactics, plays co-op and reaches season two independently', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  const { click, shot, load, state, step } = ui(page)
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa')
  await shot('home')
  await click('mode-1')
  await click('start')
  const solo = await page.evaluate(() => localStorage.getItem('mx-League'))
  await click('home')
  await click('mode-3')
  await shot('setup')
  await page.getByLabel('Starting budget').selectOption('100')
  await page.getByLabel('Match length').selectOption('60')
  await click('start')
  const original = await load()
  expect(original.credits).toBe(100)
  expect(original.squad.length).toBe(15)
  await shot('club')
  await click('office-1')
  await shot('market')
  const star = original.market.filter((p) => p.group === 'FWD').sort((a, b) => overall(b) - overall(a))[0]
  await click('offer-' + star.id)
  await shot('deal')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  expect(await load()).toEqual(original)
  await click('offer-' + star.id)
  await click('confirm')
  expect((await load()).credits).toBe(100 - fee(star))
  await click('market-1')
  const academy = original.squad[12]
  await click('sell-' + academy.id)
  await click('confirm')
  const afterSale = await load()
  expect(afterSale.credits).toBe(100 - fee(star) + sale(academy))
  expect(afterSale.squad.some((p) => p.id === academy.id)).toBeFalsy()
  await click('office-0')
  await page.getByLabel('Formation', { exact: true }).selectOption('3-4-2-1')
  await click('slot-1')
  await click('slot-2')
  await click('players-coop')
  const played = await load()
  expect(played.formation).toBe('3-4-2-1')
  expect(played.squad[10].id).toBe(star.id)
  expect(played.league.coop).toBeTruthy()
  await page.reload()
  await click('mode-3')
  expect((await state()).career).toEqual(played)
  await shot('tactics')
  await click('play')
  expect((await state()).controlled).toHaveLength(2)
  const active = await page.evaluate(() => {
    const m = (window as any).qaMatch as Match
    return m.sides[0].map((p) => ({ name: p.name, number: p.number, skills: p.skills, x: p.x, z: p.z }))
  })
  for (const [i, p] of lineup(played).starters.entries()) {
    expect(active[i]).toMatchObject({ name: p.name, skills: p.skills, number: p.number })
  }
  expect(active[4].x).toBe(positions(played.formation)[4].x)
  await step(1580)
  await shot('play')
  await click('pause')
  await click('squad-0')
  await expect(page.locator('.roster')).toContainText(star.name)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await click('resume')
  await step(155000)
  expect((await state()).screen).toBe('result')
  await click('hub')
  expect((await load()).league.round).toBe(1)
  await click('office-1')
  await expect(page.locator('.deal-btn:enabled')).toHaveCount(0)
  await click('office-0')
  for (let j = 1; j <= 2; j++) {
    await click('simulate')
    await click('confirm')
  }
  await click('office-1')
  const mid = await load()
  expect(mid.league.round).toBe(3)
  expect(mid.market.length).toBe(afterSale.market.length + 4)
  const target = mid.market.slice().sort((a, b) => fee(a) - fee(b))[0]
  await click('offer-' + target.id)
  await click('confirm')
  expect((await load()).credits).toBe(mid.credits - fee(target))
  await click('office-2')
  await shot('league')
  await click('office-0')
  for (let j = 3; j < 7; j++) {
    await click('simulate')
    await click('confirm')
  }
  const done = await load()
  expect(done.history.length).toBe(1)
  await shot('complete')
  await click('season')
  await page.reload()
  await click('mode-3')
  const season2 = await load()
  expect(season2.season).toBe(2)
  expect(season2.squad).toEqual(done.squad)
  expect(season2.formation).toBe(played.formation)
  expect(season2.credits).toBe(done.credits + 20)
  await click('office-3')
  await shot('records')
  await click('reset')
  await click('start')
  await expect(page.locator('dialog')).toContainText('Replace career')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  expect(await load()).toEqual(season2)
  expect(await page.evaluate(() => localStorage.getItem('mx-League'))).toBe(solo)
  expect(errors).toEqual([])
})
test('Phone layout and storage failures are handled without losing in-memory transfers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('Storage full')
    }
  })
  await page.goto('/?qa')
  const { click, shot, state } = ui(page)
  await shot('mobile-home')
  await click('mode-3')
  await click('start')
  await expect(page.locator('.unsaved')).toBeVisible()
  await page.getByLabel('Formation', { exact: true }).selectOption('4-4-2')
  await shot('mobile')
  await click('office-1')
  await shot('mobile-market')
  await page.locator('.deal-btn:enabled').first().click()
  await click('confirm')
  expect((await state()).career.squad).toHaveLength(16)
  await click('home')
  await click('mode-3')
  expect((await state()).career.squad).toHaveLength(16)
  expect(await page.evaluate(() => document.querySelector('#app')!.scrollWidth)).toBeLessThanOrEqual(391)
})

test('A damaged career is preserved until the user explicitly confirms replacement', async ({ page }) => {
  await page.goto('/?qa')
  await page.evaluate(() => localStorage.setItem('mx-Manager', '{incomplete'))
  await page.reload()
  const { click, load } = ui(page)
  await click('mode-3')
  await expect(page.getByText('Your previous career could not be loaded.')).toBeVisible()
  await click('start')
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => localStorage.getItem('mx-Manager'))).toBe('{incomplete')
  await click('start')
  await click('confirm')
  expect(isCareer(await load())).toBeTruthy()
})
