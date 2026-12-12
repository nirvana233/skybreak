import { test } from 'node:test'
import assert from 'node:assert/strict'
import { create, step } from '../src/sim.js'
import { Highlights, Playback } from '../src/replay.js'

test('highlight is bounded, prioritizes the player, replays each event once and preserves original state', () => {
  const s = create({ training: true, users: [{ id: 0, team: 0, hero: 0, name: 'Test' }] })
  const h = new Highlights(0)
  for (let i = 0; i < 900; i++) {
    step(s, { 0: { fire: i > 390 && i < 495 } })
    h.record(s)
    s.events.length = 0
  }
  assert.ok(h.clip)
  assert.ok(h.buffer.length <= 200)
  assert.equal(h.clip.id, 0)
  assert.ok(h.clip.frames.length < 160)
  const player = new Playback(h.clip, s.arena)
  const events = []
  for (let i = 0; i < 1000; i++) events.push(...player.sample(1 / 120))
  assert.equal(events.filter(e => e.type === 'kill').length, 1)
  assert.ok(player.stopped)
  assert.equal(player.progress, 1)
  player.jump(0.2)
  player.sample(0.1)
  assert.ok(Math.abs(player.progress - 0.2) < 0.001)
  player.state.arena.packs[0].timer = 1000
  assert.notEqual(s.arena.packs[0].timer, 1000)
  for (const p of player.state.players) assert.ok([p.yaw, p.x, p.y, p.z, p.pitch].every(Number.isFinite))
})
