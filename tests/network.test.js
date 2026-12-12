import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { WebSocket } from 'ws'
import { frame, rooms } from '../server/rooms.js'
import { Room } from '../src/network.js'
import { create, STEP } from '../src/sim.js'
import { heroes } from '../src/data.js'

// Exercise the actual wire protocol on an ephemeral loopback port.
// Nothing contacts a hosted room or the user's active development server.
async function setup(t) {
  const server = createServer()
  const dispose = rooms(server)
  const sockets = []
  t.after(async () => {
    for (const ws of sockets) ws.terminate()
    dispose()
    if (server.listening) await new Promise(resolve => server.close(resolve))
  })
  server.listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
  } catch (error) {
    if (error.code !== 'EPERM' && error.code !== 'EACCES') throw error
    t.skip('This sandbox forbids binding a loopback socket')
    return {}
  }
  const host = '127.0.0.1:' + server.address().port
  async function connect() {
    const ws = new WebSocket('ws://' + host + '/arena', { origin: 'http://' + host })
    sockets.push(ws)
    const messages = []
    ws.on('message', raw => {
      messages.push(JSON.parse(raw.toString()))
      ws.emit('packet')
    })
    const send = (type, fields) => ws.send(JSON.stringify({ type, ...fields }))
    function take(type, predicate = () => true) {
      return new Promise((resolve, reject) => {
        const cleanup = () => {
          clearTimeout(timer)
          ws.off('packet', check)
        }
        const check = () => {
          const index = messages.findIndex(m => m.type === type && predicate(m))
          if (index < 0) return
          cleanup()
          resolve(messages.splice(index, 1)[0])
        }
        const timer = setTimeout(() => {
          cleanup()
          reject(new Error('No ' + type + ' matching the expected state'))
        }, 5000)
        ws.on('packet', check)
        check()
      })
    }
    await once(ws, 'open')
    return { ws, send, take, messages }
  }
  return { host, connect }
}

test('snapshots copy match state and drain events once', () => {
  const s = create({ map: 1, mode: 1 })
  s.players[3].frozen = 0.4
  s.progress[0] = 44
  s.core = 2.4
  s.events.push({ type: 'point', team: 0 })
  const view = frame(s)
  s.progress[0] = 100
  assert.equal(view.progress[0], 44)
  assert.equal(view.core, 2.4)
  assert.equal(view.players[3].frozen, 0.4)
  assert.equal(view.events.length, 1)
  assert.equal(frame(s).events.length, 0)
  assert.equal(view.players[0].ai, undefined)
})

test('duels require two opponents, freeze on disconnect and never fill seats with bots', async t => {
  const { connect } = await setup(t)
  if (!connect) return
  const a = await connect()
  a.send('create', { teamSize: 1, hero: 4, map: 2, mode: 1 })
  const { code, teamSize } = await a.take('lobby')
  assert.equal(teamSize, 1)
  a.send('begin')
  assert.match((await a.take('error')).message, /等待对手/)
  const b = await connect()
  b.send('join', { code, hero: 5, teamSize: 3 })
  const lobby = await b.take('lobby')
  assert.deepEqual(
    lobby.players.map(p => [p.id, p.team]),
    [
      [0, 0],
      [1, 1]
    ]
  )
  b.send('team')
  assert.match((await b.take('error')).message, /切换队伍/)
  const extra = await connect()
  extra.send('join', { code })
  assert.match((await extra.take('error')).message, /已满/)
  a.send('begin')
  const start = await a.take('start')
  const peer = await b.take('start')
  assert.equal(peer.id, 1)
  assert.equal(start.options.teamSize, 1)
  assert.deepEqual(
    start.initial.players.map(p => [p.hero, p.bot, p.x, p.z]),
    [
      [4, false, 0, 22],
      [5, false, 0, -22]
    ]
  )
  a.send('ready')
  assert.equal((await a.take('loading')).total, 2)
  b.send('ready')
  const state = await a.take('state')
  assert.deepEqual(state, await b.take('state'))
  b.ws.terminate()
  await a.take('loading', m => m.waiting)
  a.messages.length = 0
  await new Promise(resolve => setTimeout(resolve, 160))
  assert.equal(a.messages.length, 0)
  extra.send('resume', { code, ticket: peer.ticket })
  await extra.take('resumed')
  extra.send('ready')
  extra.send('input', { seq: 1, input: { mz: 1 } })
  const restored = await a.take('state', m => m.ack[1] === 1)
  assert.deepEqual(
    restored.data.players.map(p => p.bot),
    [false, false]
  )
  assert.ok(restored.data.players[1].z > -22)
  extra.send('quit')
  assert.match((await a.take('cancelled')).message, /退出/)
})

test('room limit, invalid room, hero changes and transfer of ownership', async t => {
  const { connect } = await setup(t)
  if (!connect) return
  const host = await connect()
  host.send('create', { name: '星河', hero: 4, map: 1, mode: 1, difficulty: 2 })
  const first = await host.take('lobby')
  assert.match(first.code, /^[0-9]{6}$/)
  assert.deepEqual([first.host, first.you, first.map, first.mode, first.difficulty], [0, 0, 1, 1, 2])
  const members = [host]
  for (let hero = 1; hero < 6; hero++) {
    const peer = await connect()
    members.push(peer)
    peer.send('join', { name: '访客' + hero, code: first.code, hero })
    const joined = await peer.take('lobby')
    assert.equal(joined.players.find(q => q.id === joined.you).hero, hero)
  }
  const full = await host.take('lobby', m => m.players.length === 6)
  assert.equal(new Set(full.players.map(q => q.id)).size, 6)
  host.send('team')
  assert.match((await host.take('error')).message, /满/)
  const extra = await connect()
  extra.send('join', { code: '000000' })
  assert.match((await extra.take('error')).message, /未找到/)
  extra.send('join', { code: first.code })
  assert.match((await extra.take('error')).message, /已满/)
  host.ws.close()
  const peer = members[1]
  const migrated = await peer.take('lobby', m => m.players.length === 5 && m.you === m.host)
  peer.send('team')
  const changed = await peer.take('lobby', m => m.you !== migrated.you)
  assert.equal(changed.host, changed.you)
  peer.send('hero', { hero: 5 })
  const selected = await peer.take('lobby', m => m.players[0].hero === 5)
  assert.equal(selected.players[0].team, 0)
})

test('two clients synchronize, wait for ready, preserve taps and hand disconnected slots to bots', async t => {
  const { connect } = await setup(t)
  if (!connect) return
  const a = await connect(),
    b = await connect()
  a.send('create', { name: '海风', hero: 1, map: 0, mode: 1 })
  const { code } = await a.take('lobby')
  b.send('join', { name: '月光', hero: 3, code })
  const lobby = await b.take('lobby')
  assert.equal(lobby.you, 3)
  b.send('begin')
  b.send('hero', { hero: 5 })
  await a.take('lobby', m => m.players.some(q => q.hero === 5))
  a.send('begin')
  const A = await a.take('start'),
    B = await b.take('start')
  assert.deepEqual(A.initial, B.initial)
  assert.equal(A.initial.players[3].hero, 5)
  assert.equal(A.options.mode, 1)
  a.send('ready')
  const wait = await a.take('loading')
  assert.deepEqual([wait.ready, wait.total], [1, 2])
  const late = await connect()
  late.send('join', { code })
  assert.match((await late.take('error')).message, /已开始/)
  assert.equal(
    a.messages.some(m => m.type === 'state'),
    false
  )
  b.send('ready')
  const first = await a.take('state')
  assert.equal(first.data.clock, STEP * 3)
  assert.deepEqual(first, await b.take('state'))
  // A quick tap, a new heading, and then a stale duplicate.
  a.send('input', { seq: 1, input: { fire: true, one: true, yaw: 1, mz: -1 } })
  a.send('input', { seq: 2, input: { fire: false, yaw: 1, mz: -1 } })
  a.send('input', { seq: 1, input: { fire: true, yaw: -1, mz: 1 } })
  const moved = await a.take('state', m => m.ack[0] === 2)
  assert.equal(moved.data.players[0].shots, 1)
  assert.ok(moved.data.players[0].shield > 0)
  assert.ok(moved.data.players[0].z < 22)
  assert.equal(moved.data.players[0].yaw, 1)
  const same = await b.take('state', m => m.data.clock === moved.data.clock)
  assert.deepEqual(moved.data, same.data)
  // Lost key-up expires automatically. Pausing a red player keeps its view.
  b.send('input', { input: { yaw: Math.PI, pitch: 0.38 } })
  await b.take('state', m => m.data.players[3].pitch === 0.38)
  b.send('input', { input: {} })
  const stopped = await a.take('state', m => m.data.clock > 0.9)
  assert.equal(stopped.data.players[0].moving, 0)
  assert.equal(stopped.data.players[0].shots, 1)
  assert.equal(stopped.data.players[3].pitch, 0.38)
  b.send('swap', { hero: 4 })
  await a.take('state', m => m.data.players[3].hero === 4)
  b.ws.close()
  const bot = await a.take('state', m => m.data.players[3].bot)
  assert.equal(bot.data.players[0].bot, false)
  assert.ok(bot.data.clock > stopped.data.clock)
})

test('client interpolation is bounded, events are consumed once and terminal state is exact', () => {
  const options = { users: [{ name: 'A', id: 0, team: 0, hero: 0 }] }
  const client = Object.assign(Object.create(Room.prototype), {
    id: 0,
    pending: [],
    queue: [],
    rtt: 0,
    game: { input: {} }
  })
  const server = create(options),
    local = create(options)
  server.clock = 10
  server.players[1].yaw = 3.12
  client.receive({ data: frame(server) })
  server.clock += 0.05
  server.players[1].x += 0.4
  server.players[1].yaw = -3.12
  server.events.push({ type: 'spawn', id: 0 })
  client.receive({ data: frame(server) })
  client.received = performance.now() - 25
  client.consume(local)
  assert.ok(local.players[1].x >= server.players[1].x - 0.4 && local.players[1].x <= server.players[1].x)
  assert.ok(Math.abs(local.players[1].yaw) > 3)
  assert.equal(local.events.length, 1)
  assert.equal(client.game.input.yaw, server.players[0].yaw)
  local.events.length = 0
  client.consume(local)
  assert.equal(local.events.length, 0)
  server.winner = 1
  server.clock += STEP
  client.receive({ data: frame(server) })
  client.consume(local)
  assert.equal(local.winner, 1)
  assert.equal(local.clock, server.clock)
  assert.equal(local.players[0].hp, heroes[0].hp)
})

test('short connection loss rejoins the same player while quitting frees it permanently', async t => {
  const { connect, host } = await setup(t)
  if (!connect) return
  const previous = globalThis.location,
    ws = globalThis.WebSocket
  globalThis.location = { host, protocol: 'http:' }
  globalThis.WebSocket = WebSocket
  const errors = [],
    signals = []
  const client = new Room(
    { name: '伴飞', hero: 5, map: 1, mode: 0, difficulty: 2 },
    '',
    () => {},
    room => {
      room.run({ s: create(room.options), input: { clear() {} }, handle: e => signals.push(e) })
    },
    message => errors.push(message)
  )
  t.after(() => {
    client.close()
    if (previous === undefined) delete globalThis.location
    else globalThis.location = previous
    globalThis.WebSocket = ws
  })
  const waitUntil = async predicate => {
    const until = Date.now() + 4500
    while (!predicate()) {
      if (Date.now() > until) assert.fail('Room failed to reach expected state')
      await new Promise(resolve => setTimeout(resolve, 20))
    }
  }
  await waitUntil(() => client.lobby)
  const other = await connect()
  other.send('join', { code: client.code, hero: 3 })
  await other.take('lobby')
  client.send('begin')
  await other.take('start')
  other.send('ready')
  await waitUntil(() => client.latest)
  const { ticket, code, id } = client
  client.ping('group')
  await waitUntil(() => signals.length)
  assert.equal(signals[0].type, 'ping')
  assert.equal(signals[0].id, id)
  assert.equal(signals[0].kind, 'group')
  assert.ok(!client.queue.some(e => e.type === 'ping'))
  const observer = await connect()
  observer.send('resume', { code })
  await observer.take('error')
  const old = client.socket
  old.terminate()
  const bot = await other.take('state', m => m.data.players[id].bot)
  const restored = await other.take('state', m => m.data.clock > bot.data.clock && !m.data.players[id].bot)
  assert.equal(restored.data.players[id].hero, 5)
  assert.equal(client.id, id)
  assert.notEqual(client.socket, old)
  client.input({ mx: 1, mz: 0, fire: true, yaw: 0, pitch: 0 })
  await other.take('state', m => m.data.clock > restored.data.clock && m.ack[id] >= 1)
  assert.deepEqual(errors, [])
  client.close()
  await other.take('state', m => m.data.clock > restored.data.clock && m.data.players[id].bot)
  observer.send('resume', { code, ticket })
  await observer.take('error')
})

test('team signals use authoritative data, stay private and have a shared per-player cooldown', async t => {
  const { connect } = await setup(t)
  if (!connect) return
  const host = await connect(),
    enemy = await connect(),
    ally = await connect()
  host.send('create', { hero: 1 })
  const { code } = await host.take('lobby')
  for (const peer of [enemy, ally]) {
    peer.send('join', { code, hero: 5 })
    await peer.take('lobby')
  }
  host.send('begin')
  const players = [host, enemy, ally]
  for (const peer of players) {
    await peer.take('start')
    peer.send('ping', { kind: 'heal' }) // before ready
    peer.send('ready')
  }
  const start = await host.take('state')
  host.send('ping', { kind: 'unrecognized' })
  host.send('ping', { kind: 'group', x: 99, y: 99, z: 99, charge: 999, id: 3 })
  host.send('ping', { kind: 'heal' })
  const group = await host.take('ping')
  assert.equal(group.kind, 'group')
  assert.equal(group.id, 0)
  assert.deepEqual([group.x, group.y, group.z], [0, 0, 22])
  assert.ok(group.charge >= 0 && group.charge <= 100)
  assert.deepEqual(await ally.take('ping'), group)
  ally.send('ping', { kind: 'heal' })
  const heal = await host.take('ping')
  assert.equal(heal.kind, 'heal')
  assert.equal(heal.id, 1)
  assert.deepEqual(await ally.take('ping'), heal)
  await host.take('state', m => m.data.clock >= start.data.clock + 1.65)
  host.send('ping', { kind: 'ult' })
  const ult = await host.take('ping')
  assert.equal(ult.kind, 'ult')
  assert.ok(ult.charge > group.charge)
  assert.deepEqual(await ally.take('ping'), ult)
  await enemy.take('state', m => m.data.clock >= start.data.clock + 1.8)
  for (const peer of players) {
    assert.equal(
      peer.messages.some(m => m.type === 'ping'),
      false
    )
    assert.equal(
      peer.messages.some(m => m.type === 'state' && m.data.players.some(p => Object.hasOwn(p, 'signal'))),
      false
    )
    assert.equal(
      peer.messages.some(m => m.type === 'state' && m.data.events.some(e => e.type === 'ping')),
      false
    )
  }
})
