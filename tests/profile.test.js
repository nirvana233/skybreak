import { test } from 'node:test'
import assert from 'node:assert/strict'
import { playerProfile } from '../src/ui.js'

test('Profile validation keeps sound, visual and selection preferences with legitimate history', () => {
  const record = { hero: 3, map: 2, mode: 1, kills: 5, deaths: 4, best: 3, time: 181, won: true }
  const p = playerProfile({
    name: '  罗盘  ',
    hero: 5,
    map: 2,
    quality: 2,
    shake: 0,
    volume: 70,
    sens: 21,
    stats: [record],
    xp: 230
  })
  assert.equal(p.name, '罗盘')
  assert.deepEqual([p.hero, p.map, p.quality, p.shake, p.volume, p.sens, p.xp], [5, 2, 2, false, 70, 21, 230])
  assert.deepEqual(p.stats, [record])
})
test('Invalid preferences and records recover without discarding usable history', () => {
  const record = { hero: 1, map: 0, kills: 4, deaths: 2, best: 3, time: 149, won: false }
  const p = playerProfile({
    name: null,
    hero: 999,
    map: -1,
    quality: 3.5,
    fov: 0,
    stats: [null, {}, record, { ...record, kills: 'bad' }]
  })
  assert.deepEqual([p.hero, p.map, p.quality, p.fov], [0, 0, 1, 76])
  assert.equal(p.name, '领航员')
  assert.deepEqual(p.stats, [record])
})
