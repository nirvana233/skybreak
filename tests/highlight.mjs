import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1000, height: 620 } })
const errors = []
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => {
  if (m.type() === 'error') errors.push(m.text())
})
page.setDefaultTimeout(30000)
try {
  await page.goto(process.env.BASE_URL || 'http://localhost:3000/', { waitUntil: 'networkidle' })
  const click = k =>
    page
      .locator(':is(#lobby:not([inert]),#layer) button[data-action="' + k + '"]:visible')
      .first()
      .click()
  const shot = async n => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: '/tmp/match-' + n + '.jpg', quality: 94 })
  }
  await click('settings')
  await click('quality:0')
  await click('close')
  await click('play')
  await click('map:1')
  await click('hero:4')
  await click('mode:1')
  await click('difficulty:1')
  await click('solo')
  await page.waitForSelector('#timer')
  await page.keyboard.down('w')
  await page.waitForTimeout(3900)
  await page.keyboard.up('w')
  await page.mouse.down()
  await page.keyboard.press('e')
  await page.waitForTimeout(2000)
  await page.mouse.up()
  await shot('opening')
  let last = ''
  for (let k = 0; k < 140; k++) {
    if (await page.locator('.results').isVisible()) break
    const now = await page.locator('#timer').textContent()
    if (last !== now && k % 6 === 0) {
      console.log(now)
      last = now
    }
    await page.waitForTimeout(5000)
  }
  await page.waitForSelector('.results')
  await shot('end')
  console.log('Ended', await page.locator('.results h2').innerText())
  await click('replay')
  await page.waitForFunction(() => +document.querySelector('#timeline')?.value > 70)
  await click('toggleReplay')
  await click('rate')
  assert.equal(await page.locator('#speed').innerText(), '0.5×')
  await page.locator('#timeline').evaluate(t => {
    t.value = 645
    t.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await shot('replay')
  await click('toggleReplay')
  await page.waitForFunction(() => document.querySelector('#replayToggle')?.textContent === '重播')
  await page.keyboard.press('Escape')
  await click('home')
  await click('career')
  assert.equal(await page.locator('.record').count(), 1)
  console.log('Full replay test passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  console.log(errors)
}
