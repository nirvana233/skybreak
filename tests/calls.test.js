import assert from 'node:assert/strict'
import test from 'node:test'
import { create, step, swapHero } from '../src/sim.js'
import { heroes } from '../src/data.js'

const users = Array.from({ length: 6 }, (_, id) => ({
  name: '玩家' + id,
  hero: id % 3,
  team: Math.floor(id / 3),
  id
}))
function scenario(hero = 2) {
  const s = create({ users })
  const p = s.players[0],
    q = s.players[2]
  q.bot = true
  q.hero = hero
  q.hp = heroes[hero].hp
  p.hp -= 26
  return { s, p, q }
}
for (const hero of [2, 5]) {
  test(heroes[hero].name + ' responds to a healing request above the usual threshold', () => {
    const { s, p, q } = scenario(hero)
    p.signal = { kind: 'heal', until: 4, x: p.x, z: p.z }
    step(s)
    assert.equal(p.hp, heroes[p.hero].hp)
    assert.ok(q.healing >= 25)
  })
  test('Expired calls do not trigger ' + heroes[hero].name, () => {
    const { s, p, q } = scenario(hero)
    p.signal = { kind: 'heal', until: 0, x: p.x, z: p.z }
    step(s)
    assert.equal(q.healing, 0)
    assert.ok(p.hp < heroes[p.hero].hp)
  })
}
test('Bots can regroup off the opening lane, but not after a hero change', () => {
  const { s, p, q } = scenario()
  p.signal = { kind: 'group', until: 4, x: -2, z: 22 }
  step(s)
  assert.ok(q.ai.tx < 1 && q.ai.tz > 20)
  swapHero(s, p, 3)
  assert.equal(p.signal, null)
})
