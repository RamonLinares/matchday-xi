import { chromium } from '@playwright/test'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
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
  await page.waitForTimeout(330)
  await page.screenshot({ path: 'artifacts/' + n + '.png' })
}
const click = (a) => page.locator('[data-act="' + a + '"]').click({ timeout: 3000 })
const snap = () => page.evaluate(() => JSON.parse(window.render_game_to_text()))
const step = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms)
const key = (k) => page.keyboard.press(k)
try {
  await page.goto(
    process.argv.includes('file')
      ? pathToFileURL('Matchday-XI.html').href + '?qa'
      : 'http://127.0.0.1:4188/?qa',
    { waitUntil: 'networkidle' },
  )
  await shot('home')
  await click('preview')
  await page.waitForTimeout(300)
  console.log((await snap()).audio)
  await click('preview')
  await click('mode-0')
  await shot('setup')
  await click('start')
  await step(1600)
  await shot('game')
  console.log((await snap()).renderer)
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('Shift')
  await step(1700)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('Shift')
  await shot('run')
  await key('x')
  await step(650)
  await key('c')
  await shot('wide')
  await key('c')
  await shot('close')
  await key('c')
  await shot('tactical')
  await key('c')
  await key('Escape')
  await shot('pause')
  console.log('paused', await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.audio.state))
  await click('resume')
  await page.waitForTimeout(500)
  console.log('resume', await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.audio.state))
  await key('Space')
  await step(2000)
  console.log((await snap()).audio)
  await step(260000)
  await shot('result')
  await click('home')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('phone')
  await click('mode-0')
  await shot('phone-teams')
  await click('start')
  await step(1600)
  await shot('phone-play')
  await page.setViewportSize({ width: 844, height: 390 })
  await shot('landscape')
  console.log('errors', errors.length)
} finally {
  await browser.close()
}
