// Rendering checks require a Vite development server (the public build has no module routes).
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1120, height: 630 } })
const errors = []
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => {
  if (m.type() === 'error') errors.push(m.text())
})
await page.addInitScript(() =>
  localStorage.setItem('skybreak-v1', JSON.stringify({ quality: 2, muted: true }))
)
try {
  await page.goto(process.env.BASE_URL || 'http://localhost:3000/', { waitUntil: 'networkidle' })
  await page.evaluate(async () => {
    const { Renderer } = await import('/src/render.js')
    const { create, step, swapHero } = await import('/src/sim.js')
    const { Hud } = await import('/src/hud.js')
    document.querySelector('#game').hidden = false
    document.querySelector('#lobby').hidden = true
    const s = create({ training: true, map: 1, users: [{ id: 0, hero: 2, team: 0, name: '领航员' }] })
    const p = s.players[0]
    const r = new Renderer(document.querySelector('#world'), s)
    const hud = new Hud(s, p, false)
    await r.ready()
    window.renderAbility = hero => {
      r.clearEffects()
      swapHero(s, p, hero)
      p.charge = 100
      Object.assign(p, { z: 8.5, x: 0.5, hero, pitch: -0.092, yaw: 0 })
      Object.assign(s.players[1], { x: -2.2, z: 4, bot: false, hero: 1, shield: 150, shieldTime: 5 })
      Object.assign(s.players[2], { x: 2.7, z: 3, bot: false, hero: 4, ice: 2 })
      for (let k = 0; k < 34; k++) {
        step(s, { 0: { ult: k === 0, pitch: -0.092, yaw: 0 } })
        for (const e of s.events) {
          hud.event(e, s, p)
          if (e.id != null) r.event(e, s.players[['kill', 'heal'].includes(e.type) ? e.to : e.id], p)
        }
        if (k === 33) {
          r.render(s, p, 1 / 60, false, 0)
          hud.update(s, p, r.camera, 1 / 60, false, false)
        } else r.fx.update(s, 1 / 60)
        s.events.length = 0
      }
      return r.gl.getContext().getError()
    }
    window.releaseEffects = () => r.dispose()
  })
  for (const hero of [2, 0, 1, 3, 4, 5]) {
    assert.equal(await page.evaluate(id => window.renderAbility(id), hero), 0)
    await page.screenshot({ path: '/tmp/ability-' + hero + '.jpg', quality: 95, timeout: 60000 })
    console.log('Rendered ability', hero)
    assert.deepEqual(errors, [])
  }
  await page.evaluate(() => window.releaseEffects())
} finally {
  await browser.close()
  if (errors.length) console.error(errors)
}
