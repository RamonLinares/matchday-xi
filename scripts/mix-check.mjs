import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1100, height: 670 } })
try {
  await page.addInitScript(() => {
    const make = AudioContext.prototype.createDynamicsCompressor
    AudioContext.prototype.createDynamicsCompressor = function () {
      const node = make.call(this),
        stream = this.createMediaStreamDestination()
      node.connect(stream)
      const media = new MediaRecorder(stream.stream)
      window.begin = () => media.start()
      window.finish = () =>
        new Promise((resolve) => {
          media.ondataavailable = async (e) => {
            const file = new FileReader()
            file.onload = () => resolve(file.result.split(',')[1])
            file.readAsDataURL(e.data)
          }
          media.stop()
        })
      return node
    }
  })
  await page.goto(pathToFileURL('Matchday-XI.html').href + '?qa')
  await page.locator('[data-act="mode-0"]').click()
  await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.audio.loaded === 10)
  await page.evaluate(() => window.begin())
  await page.waitForTimeout(3000)
  await page.locator('[data-act="start"]').click()
  await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.phase === 'playing')
  await page.keyboard.down('ArrowDown')
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('Shift')
  await page.waitForTimeout(1400)
  await page.keyboard.up('ArrowDown')
  await page.waitForTimeout(1200)
  await page.keyboard.press('x')
  await page.waitForTimeout(1800)
  await page.keyboard.press('Space')
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('Shift')
  await page.waitForTimeout(2300)
  const data = await page.evaluate(() => window.finish())
  writeFileSync('/private/tmp/matchday-mix.webm', Buffer.from(data, 'base64'))
  console.log(await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.audio))
} finally {
  await browser.close()
}
