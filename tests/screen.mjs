import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-background-timer-throttling'
  ]
})
const page = await browser.newPage({
  viewport: { width: +process.env.W || 1440, height: +process.env.H || 900 }
})
page.on('console', m => {
  if (['error', 'warning'].includes(m.type())) console.log(m.text())
})
page.on('pageerror', e => console.error(e))
try {
  await page.goto(process.env.BASE_URL || 'http://localhost:3000/', {
    waitUntil: 'networkidle',
    timeout: 15000
  })
  const shot = async name => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: '/tmp/' + name + '.jpg', quality: 92, timeout: 30000 })
  }
  const click = async act =>
    page
      .locator(':is(#lobby:not([inert]),#game:not([inert]),#layer) [data-action="' + act + '"]:visible')
      .first()
      .click({ timeout: 5000 })
  for (let item of process.argv.slice(2)) {
    if (item.startsWith('@')) await shot(item.slice(1))
    else if (item.startsWith('~')) await page.waitForTimeout(+item.slice(1))
    else if (item.startsWith('!')) await page.keyboard.press(item.slice(1))
    else if (item.startsWith('#')) {
      const [width, height] = item.slice(1).split('x').map(Number)
      await page.setViewportSize({ width, height })
    } else if (item.startsWith('=')) console.log(await page.evaluate(item.slice(1)))
    else await click(item)
  }
} finally {
  await browser.close()
}
