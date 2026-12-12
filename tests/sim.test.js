import test from 'node:test'
import assert from 'node:assert/strict'
import { arena, flow, move, rampHeight, trace, visible } from '../src/arena.js'
import { cast, create, step, swapHero, canSwap, STEP, LENGTH, END, eye, speedFor } from '../src/sim.js'
import { heroes } from '../src/data.js'

const approx = (x, y, e = 1e-6) => assert.ok(Math.abs(x - y) < e, x + ' ≠ ' + y)
const humanTeam = [0, 1, 2, 3, 4, 5].map(id => ({ id, hero: id, team: id > 2 ? 1 : 0, name: 'Player ' + id }))
function match(opts = {}) {
  const s = create({ users: humanTeam, ...opts })
  for (const p of s.players) p.immune = 0
  return s
}
function at(p, x, z, y = 0) {
  Object.assign(p, { x, z, y })
  return p
}
function run(s, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(s, input)
}
function mover(x, z) {
  return { x, z, y: 0, vy: 0, grounded: true }
}

test('both duel objectives can be won by either side with only two human players', () => {
  const users = [0, 1].map(id => ({ id, team: id, hero: id }))
  for (const mode of [0, 1]) {
    for (const team of [0, 1]) {
      const s = match({ users, teamSize: 1, mode })
      assert.deepEqual(
        s.players.map(p => p.bot),
        [false, false]
      )
      for (let i = 0; i < 90 / STEP && s.winner === null; i++) {
        at(s.players[team], 0, s.core)
        step(s)
      }
      assert.equal(s.winner, team)
    }
  }
})

test('Solid barriers stop dashes, jump pads launch, and ramps rise gradually', () => {
  const a = arena()
  const p = mover(0, 9)
  move(a, p, 12, 0, STEP)
  assert.ok(p.x > 1.7 && p.x < 2.08)
  const slope = mover(15, 11.5)
  let last = 0
  for (let i = 0; i < 45; i++) {
    move(a, slope, 0, -0.17, STEP)
    assert.ok(slope.y >= last && slope.y - last < 0.4)
    last = slope.y
  }
  approx(last, 2.65)
  const side = mover(10, 5)
  move(a, side, 3.2, 0, STEP)
  assert.ok(side.y < 0.4, 'cannot step onto the high edge from the ground')
  const s = match()
  at(s.players[0], 9.35, -2.5)
  step(s)
  assert.ok(s.players[0].vy > 12)
  run(s, 0.55)
  assert.ok(s.players[0].y > 4)
})

test('Jumping under an arch does not pass through its ceiling', () => {
  const p = mover(0, 17)
  p.vy = 15
  const a = arena()
  for (let f = 0; f < 100; f++) {
    move(a, p, 0, 0, STEP)
    assert.ok(p.y <= 2.500001)
  }
  approx(p.y, 0)
})

test('Clear visual paths honor cover, ramps and elevated gates', () => {
  const a = arena()
  assert.equal(visible(a, 0, 1.2, 9, 6, 1.2, 9), false)
  assert.equal(visible(a, 0, 3, 9, 6, 3, 9), true)
  assert.equal(visible(a, 0, 1.7, 22, 0, 1.7, 0), true)
  assert.equal(visible(a, 0, 5, 22, 0, 5, 0), false)
  approx(trace(a, 15, 6, 7.8, 0, -1, 0), 6 - rampHeight(a, 15, 7.8))
})

test('Paths around cover lead to moving objectives on every map', () => {
  for (const map of [0, 1, 2]) {
    const a = arena(map),
      nav = flow(a)
    for (const [x, z] of [
      [-16.5, 18],
      [15.4, -23],
      [9.2, 15.1],
      [0.2, 25.5],
      [-5, 1],
      [-16.7, -7]
    ]) {
      for (const end of [-15, 0, 15]) {
        const p = mover(x, z)
        if (
          a.boxes.some(b => b.b < 2 && x > b.x0 - 0.4 && x < b.x1 + 0.4 && z > b.z0 - 0.4 && z < b.z1 + 0.4)
        )
          continue
        p.y = rampHeight(a, x, z)
        for (let f = 0; f < 960 && Math.hypot(p.x, p.z - end) > 0.55; f++) {
          const [dx, dz] = nav(p.x, p.z, 0, end)
          const factor = 0.1 / Math.max(0.1, Math.hypot(dx, dz))
          move(a, p, dx * factor, dz * factor, STEP)
        }
        assert.ok(
          Math.hypot(p.x, p.z - end) < 0.6,
          'map ' + map + ' from ' + [x, z] + ' to ' + end + ' stopped at ' + [p.x, p.z]
        )
      }
    }
  }
})

test('Movement is normalized, zoom slows, dash stops and speed modifiers expire', () => {
  const s = match(),
    p = at(s.players[0], 0, 8)
  const speed = heroes[0].speed
  step(s, { 0: { mx: 1, mz: -1 } })
  approx(Math.hypot(p.x, p.z - 8), speed * STEP)
  approx(speedFor(p, true), speed * 0.68)
  p.slow = 0.3
  p.speedUp = 0.2
  approx(speedFor(p), speed * 0.59 * 1.4)
  run(s, 0.3)
  approx(speedFor(p), speed)
  step(s, { 0: { one: true } })
  assert.ok(p.immune > 0)
  assert.equal(speedFor(p), 0)
  run(s, 0.25)
  assert.ok(p.z > 0 && p.z < 2)
  assert.equal(p.vz, 0)
  const z = p.z
  run(s, 1, { 0: { one: true } })
  approx(p.z, z)
})

test('Health packs heal once, time out, and do not disappear at full health', () => {
  const s = match(),
    p = s.players[0],
    pack = s.arena.packs.find(k => k.y === 0)
  at(p, pack.x, pack.z)
  step(s)
  assert.equal(pack.timer, 0)
  p.hp = 50
  p.recent = 5
  step(s)
  approx(p.hp, 170)
  assert.equal(pack.timer, 10)
  step(s)
  approx(p.hp, 170)
  at(p, 0, 22)
  run(s, 10)
  assert.equal(pack.timer, 0)
  assert.equal(p.hp, heroes[p.hero].hp)
})

test('Hit resolution stops at the first visible foe and supports aim assist', () => {
  const s = match(),
    p = at(s.players[0], 0, 8),
    q = at(s.players[4], 0, 0)
  at(s.players[1], 0, 6)
  at(s.players[3], 0, -4)
  p.pitch = Math.atan2(eye(q) - eye(p), 8)
  const c = cast(s, p, false, 0.08)
  assert.equal(c.target, q)
  assert.ok(c.crit, 'assist must not turn a direct hit into a body hit')
  at(q, 0, -7)
  p.pitch = 0
  assert.equal(cast(s, p).target.id, 3)
  at(p, 3.6, 12)
  at(q, 3.6, 6)
  assert.equal(cast(s, p).target, null, 'closed cover occludes targets')
})

test('Auto refill, interruption by overdrive and unlimited energy', () => {
  const s = match(),
    p = s.players[0]
  p.ammo = 1
  step(s, { 0: { fire: true } })
  assert.equal(p.ammo, 0)
  assert.ok(p.reload > 0)
  run(s, 1.3)
  assert.equal(p.ammo, heroes[0].ammo)
  p.ammo = 4
  step(s, { 0: { reload: true } })
  assert.ok(p.reload > 0)
  p.charge = 100
  step(s, { 0: { ult: true } })
  assert.equal(p.reload, 0)
  run(s, 1, { 0: { fire: true } })
  assert.equal(p.ammo, heroes[0].ammo)
  assert.ok(p.shots >= 15)
  assert.equal(p.charge, 0)
})

test('Abilities respect walls, cooldowns and falloff', () => {
  const s = match(),
    p = at(s.players[0], 0, 8)
  const q = at(s.players[3], 0, 0),
    behind = at(s.players[4], 0, -3.6)
  p.pitch = -0.04
  step(s, { 0: { two: true } })
  const hit = heroes[q.hero].hp - q.hp
  assert.ok(hit > 80 && hit < 108)
  assert.ok(hit > heroes[behind.hero].hp - behind.hp)
  assert.equal(p.cd2, 8)
  run(s, 0.5, { 0: { two: true } })
  approx(heroes[q.hero].hp - q.hp, hit)
  assert.equal(s.events.filter(e => e.type === 'blast').length, 1)
  at(p, 3.6, 12)
  at(q, 3.6, 6)
  p.cd2 = 0
  step(s, { 0: { two: true } })
  approx(heroes[q.hero].hp - q.hp, hit)
})

test('Atlas absorbs damage first, shares shields only in range and pushes enemies', () => {
  const s = match(),
    p = at(s.players[1], 0, 0),
    q = at(s.players[3], 0, -5)
  at(s.players[0], 3, 0)
  p.charge = 100
  step(s, { 1: { one: true } })
  assert.equal(p.shield, 200)
  step(s, { 3: { fire: true } })
  run(s, 0.4)
  assert.ok(p.shield < 200 && p.shield > 0)
  assert.equal(p.hp, heroes[1].hp)
  step(s, { 1: { ult: true, two: true } })
  assert.equal(p.shield, 250)
  assert.equal(s.players[0].shield, 250)
  assert.equal(s.players[2].shield, 0)
  assert.ok(q.vz < 0 && q.stun > 0)
  assert.equal(heroes[q.hero].hp - q.hp, 90)
  run(s, 8)
  assert.equal(p.shield, 0)
})

test('Flora heals hurt allies, passes through healthy allies and heals over time', () => {
  const s = match(),
    p = at(s.players[2], 0, 7),
    ally = at(s.players[0], 0, 4),
    q = at(s.players[3], 0, 1)
  ally.hp -= 60
  ally.recent = 5
  step(s, { 2: { fire: true } })
  assert.equal(p.healing, 32)
  step(s, { 2: { two: true } })
  assert.equal(p.healing, 60)
  run(s, 0.2)
  assert.equal(cast(s, p, true).target, q)
  ally.hp -= 90
  p.charge = 100
  step(s, { 2: { ult: true } })
  run(s, 1 - STEP)
  approx(ally.hp, heroes[0].hp - 15)
  const z = p.z
  step(s, { 2: { one: true } })
  assert.ok(p.z < z && p.vy > 0)
})

test('Luna winds up once on a tap, marks and delivers all five waves', () => {
  const s = match(),
    p = at(s.players[3], 0, -6),
    q = at(s.players[1], 0, 0)
  p.pitch = -0.05
  step(s, { 3: { fire: true, two: true } })
  assert.ok(p.windup > 0 && q.mark > 0)
  assert.equal(p.shots, 0)
  run(s, 0.4)
  assert.equal(p.shots, 1)
  approx(heroes[q.hero].hp - q.hp, heroes[p.hero].power * 1.3)
  p.charge = 100
  step(s, { 3: { ult: true, one: true } })
  assert.ok(p.z < -6 && p.vy > 0)
  run(s, 4.1)
  assert.equal(s.areas.length, 0)
  assert.equal(s.events.filter(e => e.type === 'rain').length, 5)
  assert.ok(q.dead > 0)
})

test('Rime ice shell immediately locks actions and restores 160 health over two seconds', () => {
  const s = match(),
    p = s.players[4],
    z = p.z
  p.hp = 100
  p.recent = 5
  p.charge = 100
  step(s, { 4: { one: true, fire: true, jump: true, two: true, ult: true } })
  assert.equal(p.shots, 0)
  assert.ok(p.ice && p.immune)
  assert.equal(p.charge, 100)
  assert.equal(p.cd2, 0)
  assert.equal(p.vy, 0)
  run(s, 2 - STEP, { 4: { mz: 1, fire: true } })
  approx(p.hp, 260)
  approx(p.z, z)
  assert.equal(p.shots, 0)
  step(s, { 4: { fire: true } })
  assert.equal(p.shots, 1)
  assert.equal(p.ice, 0)
})

test('Rime has limited reach and freeze blocks movement and abilities', () => {
  const s = match(),
    p = at(s.players[4], 0, -10),
    q = at(s.players[0], 0, 9)
  assert.equal(cast(s, p).target, null)
  at(q, 0, -2)
  step(s, { 4: { fire: true, two: true } })
  assert.ok(q.frozen > 0 && q.slow > 0)
  const n = q.shots
  run(s, 0.6, { 0: { fire: true, one: true, mx: 1 } })
  assert.equal(q.x, 0)
  assert.equal(q.shots, n)
  p.charge = 100
  step(s, { 4: { ult: true } })
  assert.ok(q.frozen > 2.2 || q.dead)
})

test('Tempo heals by damage, speeds the team and revives nearby allies without stacking', () => {
  const s = match(),
    p = at(s.players[5], 0, -2),
    q = at(s.players[4], 3, -2),
    far = s.players[3]
  at(s.players[0], 0, 2)
  q.hp -= 150
  q.recent = 5
  step(s, { 5: { one: true, fire: true } })
  assert.equal(q.hp, heroes[4].hp - 141)
  assert.ok(q.speedUp)
  assert.equal(far.speedUp, 0)
  step(s, { 5: { two: true } })
  assert.equal(q.hp, heroes[4].hp - 26)
  q.dead = 4
  far.dead = 4
  p.charge = 100
  step(s, { 5: { ult: true } })
  run(s, 0.2)
  assert.equal(q.dead, 0)
  assert.equal(q.hp, heroes[4].hp)
  assert.ok(q.immune)
  assert.ok(far.dead > 0)
  assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.8)
})

test('Kills count recent assists, death permits swapping and respawn grants immunity', () => {
  const s = match(),
    p = at(s.players[0], 0, 6),
    q = at(s.players[3], 0, 0),
    ally = at(s.players[1], 0, 3)
  assert.equal(canSwap(s, p), false)
  swapHero(s, p, 2)
  assert.equal(p.hero, 0)
  q.hp = 75
  step(s, { 1: { fire: true } })
  run(s, 0.4, { 0: { fire: true } })
  assert.ok(q.dead > 0)
  assert.equal(q.deaths, 1)
  assert.equal(p.kills, 1)
  assert.equal(ally.assists, 1)
  assert.deepEqual(s.events.find(e => e.type === 'kill').assists, [1])
  swapHero(s, q, 5)
  assert.equal(q.hero, 5)
  assert.equal(q.charge, 0)
  run(s, 5)
  assert.equal(q.dead, 0)
  assert.equal(q.z, -22)
  assert.ok(q.immune)
})

test('Training has no timer, moving targets respawn and hero selection keeps full charge', () => {
  const s = create({ training: true, mode: 1, users: [humanTeam[0]] })
  const p = s.players[0],
    q = s.players[3]
  assert.equal(s.mode, 0)
  assert.equal(p.charge, 100)
  run(s, 1.1, { 0: { fire: true } })
  assert.ok(q.dead > 0)
  swapHero(s, p, 3)
  assert.equal(p.hero, 3)
  assert.equal(p.charge, 100)
  const x = s.players[4].x
  run(s, 3)
  assert.equal(q.dead, 0)
  assert.notEqual(s.players[4].x, x)
  s.clock = LENGTH + 50
  step(s)
  assert.equal(s.winner, null)
})

test('Control unlocks, pauses capture under contest, reverses and awards a victory', () => {
  const s = match(),
    blue = at(s.players[0], 0, 0),
    red = s.players[3]
  run(s, 4.7)
  assert.equal(s.owner, -1)
  assert.equal(s.capture, 0)
  run(s, 1.1)
  const partial = s.capture
  assert.ok(partial > 0 && partial < 1)
  at(red, 0, -2)
  run(s, 1)
  approx(s.capture, partial)
  at(red, 0, -15)
  run(s, 2)
  assert.equal(s.owner, 0)
  assert.ok(s.progress[0] > 0)
  at(blue, 0, 15)
  at(red, 0, -2)
  run(s, 5.1)
  assert.equal(s.owner, 1)
  const previous = s.progress[0]
  s.progress[1] = 99.9
  run(s, 0.3)
  assert.equal(s.winner, 1)
  assert.equal(s.progress[1], 100)
  approx(s.progress[0], previous)
  const ended = s.clock
  step(s)
  assert.equal(s.clock, ended)
})

test('A disputed final percent holds through the overtime grace period', () => {
  const s = match()
  s.clock = 120
  s.progress[0] = 99.96
  s.capture = 1
  s.owner = 0
  at(s.players[0], 0, 0)
  at(s.players[3], 0, -2)
  run(s, 1)
  approx(s.progress[0], 99.99)
  assert.ok(s.overtime > 0)
  at(s.players[3], 0, -8)
  run(s, 1)
  assert.equal(s.winner, null)
  run(s, 1)
  assert.equal(s.winner, 0)
})

test('Core travel requires presence, reverses ownership, and preserves distance records', () => {
  const s = match({ mode: 1 })
  const blue = at(s.players[0], 0, 0),
    red = s.players[3]
  s.clock = 6
  run(s, 1)
  const position = s.core,
    record = s.progress[0]
  assert.ok(position < 0)
  approx(record, (-100 * position) / END)
  at(red, 0, -2)
  run(s, 1.5)
  approx(s.core, position)
  assert.equal(s.owner, -1)
  at(blue, 0, 15)
  run(s, 2)
  assert.ok(s.core > 0 && s.progress[1] > 0)
  approx(s.progress[0], record)
  at(red, 0, s.core + 7)
  const before = s.core
  run(s, 0.5)
  approx(s.core, before)
  at(blue, 0, 0)
  s.core = END - 0.1
  at(red, 0, END - 1)
  run(s, 0.2)
  approx(s.core, END)
  assert.equal(s.winner, 1)
})

test('Both modes honor records on timeout and stop even a permanent dispute', () => {
  for (const mode of [0, 1]) {
    const s = match({ mode })
    s.clock = LENGTH - 0.1
    s.progress = [54, 51]
    run(s, 0.2)
    assert.equal(s.winner, 0)
    const tie = match({ mode })
    tie.clock = LENGTH - 0.1
    run(tie, 0.2)
    assert.equal(tie.winner, -1)
    const contested = match({ mode })
    contested.clock = LENGTH - 0.1
    contested.progress = [54, 51]
    at(contested.players[0], 0, 0)
    at(contested.players[3], 0, -1)
    run(contested, 0.2)
    assert.equal(contested.winner, null)
    assert.ok(contested.overtime > 0)
    contested.clock = LENGTH + 45
    step(contested)
    assert.equal(contested.winner, 0)
  }
})

test('AI fills missing roles and the teams in a human-versus-human room have equal difficulty', () => {
  const s = create({ users: [humanTeam[0], humanTeam[3]], difficulty: 2 })
  for (const team of [0, 1]) {
    const players = s.players.filter(p => p.team === team)
    assert.deepEqual(players.map(p => p.hero % 3).sort(), [0, 1, 2])
    assert.ok(players.every(p => p.level === 2))
  }
})

test('Bot matches finish on every map and use side lanes without leaving the playable space', t => {
  let seed = 243
  t.mock.method(Math, 'random', () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646)
  for (const map of [0, 1, 2])
    for (const mode of [0, 1]) {
      const s = create({ map, mode })
      let flank = 0,
        shot = 0,
        frames = 0
      while (s.winner === null && s.clock < LENGTH + 45.5) {
        step(s)
        frames++
        if (frames % 20 === 0) {
          for (const p of s.players) {
            assert.ok(Math.abs(p.x) <= 17.61 && Math.abs(p.z) <= 25.61 && p.y >= 0)
            assert.ok(p.charge >= 0 && p.charge <= 100)
            assert.ok(p.hp >= 0 && p.hp <= heroes[p.hero].hp + 0.0001)
            if (Math.abs(p.x) > 5.1) flank++
          }
        }
        shot += s.events.some(e => e.type === 'shot') ? 1 : 0
        s.events.length = 0
      }
      assert.notEqual(s.winner, null)
      assert.ok(s.progress.some(x => x > 0))
      assert.ok(flank > 0)
      assert.ok(shot > 10)
      for (const p of s.players)
        assert.ok(p.objective > 0, 'all heroes should reach the objective on map ' + map + ' mode ' + mode)
    }
})

test('Raised railings can be bypassed to rejoin the objective from either deck', () => {
  for (const map of [0, 1]) {
    const a = arena(map),
      nav = flow(a)
    for (const sign of [1, -1]) {
      const p = mover(sign * (map ? 12.2 : 14), sign * (map ? 6.9 : 1.9))
      p.y = map ? 3.2 : 2.65
      for (let f = 0; f < 500 && Math.hypot(p.x, p.z) > 1; f++) {
        const [x, z] = nav(p.x, p.z, 0, 0, p.y)
        const f0 = 0.09 / Math.max(0.09, Math.hypot(x, z))
        move(a, p, x * f0, z * f0, STEP)
      }
      assert.ok(Math.hypot(p.x, p.z) <= 1)
      approx(p.y, 0)
    }
  }
})

test('A solo room uses the selected difficulty for opposition on either side', () => {
  for (const id of [0, 3]) {
    const s = create({ users: [humanTeam[id]], difficulty: 0 })
    const p = s.players[id]
    assert.ok(s.players.filter(q => q.team !== p.team).every(q => q.level === 0))
    assert.ok(s.players.filter(q => q.team === p.team).every(q => q.level === 1))
  }
})

test('Fixed-step rounding never accumulates into a slower sustained attack', () => {
  const s = match()
  run(s, 2, { 0: { fire: true, yaw: Math.PI }, 3: { fire: true, yaw: 0 } })
  assert.equal(s.players[0].shots, Math.ceil(2 / heroes[0].interval))
  assert.equal(s.players[3].shots, Math.ceil((2 - 0.28) / heroes[3].interval))
})

test('Solaris gives both teams matching routes, cover and supplies', () => {
  const a = arena(2)
  for (const p of [...a.boxes, ...a.ramps, ...a.packs, ...a.pads]) {
    const candidates = p.type ? a.boxes : p.sign ? a.ramps : p.timer != null ? a.packs : a.pads
    const twin = candidates.find(q => q.type === p.type && q.x === -p.x && q.z === -p.z)
    assert.ok(twin, 'missing symmetric partner at ' + p.x + ',' + p.z)
    for (const k of ['w', 'd', 'h', 'b', 'y']) assert.equal(twin[k], p[k])
    if (p.sign) assert.equal(twin.sign, -p.sign)
  }
  const nav = flow(a)
  for (const direction of [1, -1]) {
    assert.ok(nav.clear(0, 22 * direction, 0, -22 * direction))
    for (const x of [-16.65, 16.65]) {
      assert.ok(nav.clear(x, 24 * direction, x, -24 * direction))
    }
    for (const x of [-5.7, 6.96]) {
      assert.ok(nav.free(x * direction, 10.65 * direction), 'AI flank must be walkable')
    }
    // The upper terrace overlooks the plaza, while the lower terrace offers
    // shelter and a single opening near the rear of the railing.
    assert.ok(visible(a, 10.25 * direction, 5, direction, 0, 1.35, 0))
    assert.ok(visible(a, -10.25 * direction, 3.7, 9.36 * direction, 0, 1.35, 0))
    assert.ok(!visible(a, -12.6 * direction, 3.7, 7.6 * direction, 0, 1.35, 0))
  }
  assert.ok(visible(a, 6.05, 1.58, 11.5, 6.05, 1.58, 3.2))
  assert.ok(!visible(a, 6.05, 4.6, 11.5, 6.05, 4.6, 3.2), 'arcade has a solid canopy')
  assert.ok(!visible(a, 3.6, 1.58, 11.5, 3.6, 1.58, 3.2), 'side pillars block sight')
})

test('Each Solaris ramp leads up to a terrace and back without gaps', () => {
  const a = arena(2)
  assert.equal(a.ramps.length, 4)
  for (const r of a.ramps) {
    const p = mover(r.x, r.z + r.sign * (r.d / 2 + 0.7))
    const steps = Math.ceil((r.d + 1.7) * 10)
    for (let i = 0; i < steps; i++) {
      const height = p.y
      move(a, p, 0, -0.1 * r.sign, STEP)
      assert.ok(p.grounded && p.y >= height && p.y - height < 0.28)
    }
    approx(p.y, r.h)
    for (let i = 0; i < steps; i++) {
      const height = p.y
      move(a, p, 0, 0.1 * r.sign, STEP)
      assert.ok(p.grounded && p.y <= height + 0.001 && height - p.y < 0.28)
    }
    approx(p.y, 0)
  }
})

test('Solaris pads launch toward both terrace heights and permit an exit to the core', () => {
  for (const sign of [1, -1])
    for (const toward of [1, -1]) {
      const s = match({ map: 2 })
      const pad = s.arena.pads.find(o => Math.sign(o.x) === sign)
      const p = at(s.players[0], pad.x, pad.z)
      step(s)
      assert.ok(p.vy > 14)
      run(s, 0.83, { 0: { mz: sign * toward } })
      run(s, 0.42)
      assert.ok(p.grounded)
      approx(p.y, toward > 0 ? 3.45 : 2.15)
      for (let f = 0; f < 400 && Math.hypot(p.x, p.z) > 1; f++) {
        const [x, z] = s.nav(p.x, p.z, 0, 0, p.y)
        const speed = 0.09 / Math.max(0.09, Math.hypot(x, z))
        move(s.arena, p, x * speed, z * speed, STEP)
      }
      assert.ok(Math.hypot(p.x, p.z) <= 1)
      approx(p.y, 0)
    }
})

test('Solaris blocks crossing any arena boundary, including midair and during fast movement', () => {
  const a = arena(2)
  for (const sign of [1, -1]) {
    const p = mover(0, 0)
    p.y = 8
    move(a, p, 30 * sign, 40 * sign, STEP)
    assert.ok(sign * p.x >= 17.3 && sign * p.x <= 17.6)
    assert.ok(sign * p.z >= 25.3 && sign * p.z <= 25.6)
  }
  const practice = arena(2, true)
  assert.deepEqual(practice.boxes, arena(0, true).boxes)
})
