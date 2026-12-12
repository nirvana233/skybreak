import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const errors = []
async function session(touch = false) {
  const name = touch ? 'touch' : 'desktop'
  const page = await browser.newPage({
    viewport: touch ? { width: 800, height: 412 } : { width: 1240, height: 700 },
    hasTouch: touch,
    isMobile: touch
  })
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', e => errors.push(String(e)))
  page.setDefaultTimeout(30000)
  await page.addInitScript(() =>
    localStorage.setItem('skybreak-v1', JSON.stringify({ quality: 0, muted: true, map: 2 }))
  )
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:3000/', { waitUntil: 'networkidle' })
  await page.locator('[data-action=train]').click()
  await page.waitForSelector('#train-kills')
  const call = async (key, kind) => {
    if (touch) {
      await page.locator('.touch-radio').tap()
      await page.locator('[data-press=ping-' + kind + ']').tap()
      assert.equal(await page.isVisible('#calls-pad'), false)
    } else await page.keyboard.press(key)
    await page.waitForSelector('#calls-log .' + kind)
  }
  await call('g', 'group')
  if (!touch) {
    await page.keyboard.press('z')
    assert.equal(await page.isVisible('#calls-log .ult'), false)
    await page.keyboard.down('Tab')
    await page.waitForSelector('.score-map canvas')
    await page.waitForSelector('#score-table .cols.self')
    assert.equal(await page.locator('#score-table .cols').count(), 7)
    assert.ok(
      await page
        .locator('.score-map canvas')
        .evaluate(el => el.getContext('2d').getImageData(100, 100, 2, 2).data[3] > 0)
    )
    await page.screenshot({ path: '/tmp/sky-team-map.jpg', quality: 93 })
    await page.keyboard.up('Tab')
    await page.waitForSelector('#scores', { state: 'hidden' })
  }
  await page.waitForSelector('#calls-log .group', { state: 'hidden' })
  await call('x', 'heal')
  await page.screenshot({ path: '/tmp/sky-heal-' + name + '.jpg', quality: 93 })
  await page.waitForSelector('#calls-log .heal', { state: 'hidden' })
  await call('z', 'ult')
  await page.waitForSelector('#calls-log .ult')
  assert.match(await page.locator('#calls-log').innerText(), /终极技能就绪/)
  if (touch) await page.locator('.touch-menu').tap()
  else await page.keyboard.press('Escape')
  await page.locator('[data-action=home]').click()
  await page.close()
  console.log(name + ' team calls and cooldowns passed')
}
try {
  await session()
  await session(true)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (errors.length) console.error(errors)
}
