import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1152, height: 648 } })
const errors = []
page.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text())
  }
})
const shot = async (n) => {
  await page.waitForTimeout(70)
  await page.screenshot({ path: 'artifacts/' + n + '.png' })
}
const click = (a) => page.locator('[data-act="' + a + '"]').click({ timeout: 4000 })
const snap = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
const step = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
// Find each goal dynamically as the tuning of the player profiles changes.
const nextGoal = async (kind, at) => {
  for (let i = 0; i < 100; i++) {
    const s = await snap()
    if (s.celebration?.kind === kind) {
      await step(1000 * (at - s.celebration.time))
      return
    }
    if (s.screen !== 'match') break
    await step(1000)
  }
  throw Error('No goal scene for ' + kind)
}
const key = (k) => page.keyboard.press(k)
try {
  await page.addInitScript(() => {
    // Drive simulation time explicitly while retaining the browser's usual render callbacks.
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf(() => cb(0))
  })
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa', { waitUntil: 'networkidle' })
  await click('mode-0')
  await click('start')
  await page.evaluate(() => {
    Math.random = () => 0.9
  })
  const film = process.argv.includes('--frames')
  if (!film) await key('c')
  if (film) await step(23900)
  else await nextGoal('slide', 0.55)
  if (!film) assert.equal((await snap()).camera, 'Cinematic')
  if (process.argv.includes('--frames')) {
    const dir = '.assets/goal'
    mkdirSync(dir, { recursive: true })
    for (let i = 0; i < 196; i++) {
      await page.screenshot({ path: dir + '/' + String(i).padStart(3, '0') + '.jpg', quality: 94 })
      await step(1000 / 24)
    }
  } else {
    await shot('runout')
    const before = await snap()
    await key('Escape')
    await step(600)
    assert.equal((await snap()).celebration.time, before.celebration.time)
    await click('resume')
    await step(1430)
    await shot('slide')
    const after = await snap()
    assert.notDeepEqual(before.celebration.cameraPosition, after.celebration.cameraPosition)
    assert.equal(before.clock, after.clock)
    assert.deepEqual(before.score, after.score)
    console.log(after.celebration, after.renderer)
    await step(1880)
    await shot('teammates')
    await step(1100)
    assert.ok((await snap()).replay)
    await click('skip')
    await step(80)
    assert.equal((await snap()).camera, 'Wide')
    await nextGoal('leap', 1.64)
    assert.equal((await snap()).celebration.kind, 'leap')
    await shot('jump')
    await nextGoal('wings', 1.78)
    assert.equal((await snap()).celebration.kind, 'wings')
    await shot('wing')
    await page.setViewportSize({ width: 390, height: 844 })
    await step(50)
    await shot('cheer-mobile')
    await page.setViewportSize({ width: 844, height: 390 })
    await step(80)
    await shot('cheer-landscape')
    await page.setViewportSize({ width: 1152, height: 648 })
    await step(1950)
    await shot('embrace')
    await click('skip')
    await step(100)
    assert.equal((await snap()).phase, 'ready')
    await page.setViewportSize({ width: 1152, height: 648 })
    await page.evaluate(() => {
      localStorage.setItem(
        'mx-Cup',
        JSON.stringify({
          mode: 'Cup',
          user: 1,
          rounds: [[], [], [{ a: 1, b: 0 }]],
          round: 2,
          finished: false,
        }),
      )
      localStorage.setItem(
        'mx-options',
        JSON.stringify({ duration: 60, muted: false, level: 1, camera: 0, effects: 90, crowd: 83 }),
      )
    })
    await page.reload()
    await click('mode-2')
    await click('play')
    await page.evaluate(() => {
      window.qaMatch.elapsed = window.qaMatch.duration - 0.5
      Math.random = () => 0.5
    })
    await step(135000)
    for (let i = 0; i < 6; i++) {
      await click('pen-' + (i % 2))
      await step(1800)
    }
    console.log((await snap()).celebration)
    assert.equal((await snap()).celebration.kind, 'trophy')
    if (process.argv.includes('--cup-video')) {
      mkdirSync('.assets/cup', { recursive: true })
      for (let i = 0; i < 128; i++) {
        await page.screenshot({ path: '.assets/cup/' + String(i).padStart(3, '0') + '.jpg', quality: 94 })
        await step(1000 / 24)
      }
      assert.equal(errors.length, 0)
      await key('Space')
      await step(100)
      assert.equal((await snap()).screen, 'result')
      console.log('captured final')
    } else {
      await step(200)
      await shot('trophy-ready')
      await step(2400)
      await shot('trophy')
      await step(1800)
      await shot('captain')
      await page.setViewportSize({ width: 390, height: 844 })
      await step(850)
      await shot('cup-phone')
      await key('Space')
      await step(100)
      assert.equal((await snap()).screen, 'result')
      console.log('offline checks passed')
    }
  }
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
