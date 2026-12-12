import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('release', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1536, height: 864 } })
const errors = []
page.on('pageerror', e => {
  console.log(e)
  errors.push(String(e))
})
page.on('console', m => {
  if (m.type() === 'error') {
    console.log(m.text())
    errors.push(m.text())
  }
})
await page.addInitScript(() => {
  localStorage.setItem('skybreak-v1', JSON.stringify({ quality: 2, muted: true }))
  let seed = 7436
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
})
try {
  await page.goto(process.env.BASE_URL || 'http://localhost:3000/', { waitUntil: 'networkidle' })
  await page.screenshot({ path: 'release/lobby.jpg', quality: 96 })
  const scenes = [
    { map: 0, hero: 0, mode: 0, at: 3.4, z: 9.3, pitch: -0.071, yaw: 0.03, x: 0, name: 'harbor' },
    { map: 1, hero: 4, mode: 1, at: 4.5, z: 11.5, pitch: -0.008, yaw: 0.13, x: 1.8, name: 'aurora' },
    { map: 2, hero: 5, mode: 0, at: 3.7, z: 8.9, pitch: 0.018, yaw: 0.11, x: 1, name: 'solaris' },
    { map: 0, hero: 3, training: true, at: 10, z: 10, pitch: -0.034, yaw: 0, x: 0, name: 'training' }
  ]
  for (const options of scenes) {
    if (process.argv.length > 2 && !process.argv.includes(options.name)) continue
    await page.evaluate(async o => {
      const { Renderer } = await import('/src/render.js')
      const { Hud } = await import('/src/hud.js')
      const { create, step } = await import('/src/sim.js')
      document.querySelector('#game').hidden = false
      document.querySelector('#lobby').hidden = true
      const s = create({ ...o, users: [{ id: 0, name: '领航员', hero: o.hero, team: 0 }] })
      const p = s.players[0]
      const r = new Renderer(document.querySelector('#world'), s)
      const hud = new Hud(s, p, false)
      await r.ready()
      for (let i = 0; i < o.at * 60; i++) {
        step(s, { 0: { yaw: o.yaw, pitch: o.pitch, mz: p.z > o.z ? -1 : 0, mx: p.x < o.x ? 0.19 : 0 } })
        if (i < o.at * 60 - 6) s.events.length = 0
      }
      r.camera.position.set(p.x, p.y + 1.58, p.z)
      r.camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
      for (const e of s.events) {
        hud.event(e, s, p)
        if (e.id != null) r.event(e, s.players[['kill', 'heal'].includes(e.type) ? e.to : e.id], p)
      }
      r.render(s, p, 0.06, false, 0)
      hud.update(s, p, r.camera, 0.06, false, false)
      window.renderer = r
      if (!r.post) throw new Error('Quality not high')
    }, options)
    await page.screenshot({ path: 'release/' + options.name + '.jpg', quality: 96, timeout: 80000 })
    console.log(options.name, 'rendered')
    await page.evaluate(() => window.renderer.dispose())
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
