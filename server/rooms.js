import { randomInt, randomUUID } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { create, step, STEP, swapHero, canSwap } from '../src/sim.js'
import { clamp, heroes, levels, maps, modes } from '../src/data.js'

const fieldList = 'clock remaining progress capture owner core point winner overtime unlock'.split(' ')
const playerFields =
  'x y z yaw pitch hp hero vx vy vz moving ammo cool reload cd1 cd2 buff charge shield shieldTime dead killer kills deaths damage healing assists best shots hits streak objective grounded immune dash flash bot speedUp frozen mark slow ice windup stun'.split(
    ' '
  )
const round = n => (typeof n === 'number' ? Math.round(n * 10000) / 10000 : n)
const signals = new Set(['group', 'heal', 'ult'])
const pulse = ['one', 'two', 'ult', 'reload', 'jump']
const LOAD_MS = 24000,
  INPUT_TTL = 600,
  RECONNECT_MS = 15000,
  ROOM_TTL = 30 * 60 * 1000
const SOCKET_BACKLOG = 64000

// Snapshot at 20 Hz. Combat, collision, capture and the clock run at 60 Hz on the server.
export function frame(s) {
  const data = { players: [], events: s.events.splice(0), packs: s.arena.packs.map(k => round(k.timer)) }
  for (const f of fieldList) data[f] = Array.isArray(s[f]) ? [...s[f]] : s[f]
  for (const p of s.players) {
    const player = {}
    for (const k of playerFields) player[k] = round(p[k])
    data.players.push(player)
  }
  return data
}
function send(ws, message) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message))
}
const sendError = (ws, message) => send(ws, { type: 'error', message })
const num = (value, limit) => (Number.isFinite(value) ? clamp(value, -limit, limit) : 0)
const pick = (n, list) => (Number.isInteger(n) && n >= 0 && n < list.length ? n : 0)

function controls(packet, previous = {}) {
  // An empty input explicitly stops all controls (pause, focus loss). It must not
  // reset a red player's heading to zero or replay a skill pressed before pause.
  if (!packet || typeof packet !== 'object' || !Object.keys(packet).length) return {}
  const input = {
    held: packet.fire === true,
    zoom: packet.zoom === true,
    touch: packet.touch === true,
    yaw: Number.isFinite(packet.yaw) ? num(packet.yaw, 1e5) : previous.yaw,
    pitch: Number.isFinite(packet.pitch) ? num(packet.pitch, 1.5) : previous.pitch,
    mx: num(packet.mx, 1),
    mz: num(packet.mz, 1)
  }
  // A down/up pair can arrive between two simulation steps. Keep the rising
  // edge exactly once, even if the button has already been released.
  input.tap = previous.tap || (!previous.held && input.held)
  input.fire = input.held || input.tap
  for (const field of pulse) input[field] = packet[field] === true || !!previous[field]
  return input
}

export function rooms(server) {
  const active = new Map()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false })
  function upgrade(req, socket, head) {
    if (req.url !== '/arena') return
    const origin = req.headers.origin
    if (origin) {
      let host
      try {
        host = new URL(origin).host
      } catch {
        socket.destroy()
        return
      }
      const gateway = req.headers['x-forwarded-host']?.split(',')[0]?.trim()
      if (host !== req.headers.host && host !== gateway) {
        socket.destroy()
        return
      }
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req))
  }
  server.on('upgrade', upgrade)
  function lobby(r) {
    const players = [...r.members].map(m => m.user)
    for (const ws of r.members)
      send(ws, {
        type: 'lobby',
        players,
        code: r.code,
        you: ws.user.id,
        host: players[0]?.id,
        teamSize: r.teamSize,
        map: r.map,
        mode: r.mode,
        difficulty: r.difficulty
      })
  }
  function loading(r) {
    const ready = [...r.members].filter(m => m.ready).length
    const waiting = r.teamSize === 1 && r.offline.size > 0
    if (r.teamSize === 1 && ready === 2) r.loadUntil = 0
    for (const ws of r.members)
      send(ws, { type: 'loading', ready, total: waiting ? 2 : r.members.size, waiting })
  }
  function cancelDuel(r, message) {
    active.delete(r.code)
    for (const ws of r.members) {
      ws.room = null
      send(ws, { type: 'cancelled', message })
      ws.close()
    }
  }
  function leave(ws, grace = true) {
    const r = ws.room
    if (!r) return
    ws.room = null
    r.members.delete(ws)
    if (grace && r.sim && ws.ticket) {
      const now = performance.now()
      r.offline.set(ws.ticket, { user: ws.user, expires: now + RECONNECT_MS })
      if (!r.members.size) r.discardAt = now + RECONNECT_MS
    }
    if (!r.members.size && !r.offline?.size) {
      active.delete(r.code)
      return
    }
    if (!r.members.size && !r.discardAt) r.discardAt = performance.now() + RECONNECT_MS
    if (!r.sim) lobby(r)
    else {
      if (r.teamSize === 1) {
        if (r.final) return
        if (!grace) return cancelDuel(r, '对手已退出，单挑结束')
        // Freeze the simulation and discard queued actions until both players are back.
        r.inputs = {}
        r.loadUntil = Math.min(...Array.from(r.offline.values(), seat => seat.expires))
        loading(r)
        return
      }
      const id = ws.user.id
      r.sim.players[id].bot = true
      delete r.inputs[id]
      if (r.loadUntil) loading(r)
    }
  }
  function begin(r) {
    const options = {
      teamSize: r.teamSize,
      map: r.map,
      mode: r.mode,
      difficulty: r.difficulty,
      users: [...r.members].map(m => m.user)
    }
    r.sim = create(options)
    r.inputs = {}
    r.frames = 0
    r.offline = new Map()
    r.nextPing = []
    r.created = performance.now()
    r.loadUntil = Infinity
    const initial = frame(r.sim)
    for (const m of r.members) {
      // The room number alone never grants control of a disconnected slot.
      m.ticket = randomUUID()
      send(m, { type: 'start', options, initial, id: m.user.id, code: r.code, ticket: m.ticket })
    }
  }
  function available(r, team) {
    const taken = [...r.members].map(m => m.user.id)
    for (let slot = 0; slot < r.teamSize; slot++) {
      const id = team * r.teamSize + slot
      if (!taken.includes(id)) return id
    }
  }
  function resume(ws, msg) {
    const r = active.get(msg.code)
    if (!r?.sim || typeof msg.ticket !== 'string') return sendError(ws, '已无法重新加入本局')
    // A half-open transport may still be waiting for a heartbeat timeout.
    const previous = [...r.members].find(m => m.ticket === msg.ticket)
    if (previous) {
      leave(previous)
      previous.terminate()
    }
    const seat = r.offline.get(msg.ticket)
    if (!seat || seat.expires < performance.now())
      return sendError(ws, r.teamSize === 1 ? '重连时间已过' : '重连时间已过，队友将由 AI 接替')
    r.offline.delete(msg.ticket)
    r.discardAt = 0
    ws.room = r
    ws.ticket = msg.ticket
    ws.user = seat.user
    r.members.add(ws)
    send(ws, { type: 'resumed' })
    if (r.final) send(ws, { type: 'state', data: r.final })
  }
  function enter(ws, msg) {
    let r
    if (msg.type === 'create') {
      if (active.size >= 48) return sendError(ws, '当前房间已满')
      let code
      do {
        code = String(randomInt(100000, 1000000))
      } while (active.has(code))
      r = {
        members: new Set(),
        code,
        teamSize: msg.teamSize === 1 ? 1 : 3,
        map: pick(msg.map, maps),
        mode: pick(msg.mode, modes),
        difficulty: pick(msg.difficulty, levels),
        created: performance.now()
      }
      active.set(code, r)
    } else if (msg.type === 'join') {
      r = active.get(typeof msg.code === 'string' || Number.isInteger(msg.code) ? String(msg.code) : '')
      if (!r) return sendError(ws, '未找到房间，请检查房间号')
      if (r.sim) return sendError(ws, '该房间已开始对战')
      if (r.members.size >= r.teamSize * 2) return sendError(ws, '房间已满')
    } else return
    const blue = [...r.members].filter(m => m.user.team === 0).length
    const team = blue > r.members.size / 2 ? 1 : 0
    const name = typeof msg.name === 'string' ? msg.name.trim().slice(0, 10) : ''
    ws.room = r
    ws.user = { team, id: available(r, team), name: name || '领航员', hero: pick(msg.hero, heroes) }
    r.members.add(ws)
    lobby(r)
  }
  function request(ws, msg) {
    if (!msg || typeof msg !== 'object') return
    const { type } = msg,
      r = ws.room
    if (!r) return type === 'resume' ? resume(ws, msg) : enter(ws, msg)
    if (type === 'quit') {
      leave(ws, false)
      ws.close(1000)
      return
    }
    if (!r.sim) {
      if (type === 'team') {
        if (r.teamSize === 1) return sendError(ws, '1V1 不支持切换队伍')
        const next = 1 - ws.user.team,
          id = available(r, next)
        if (id == null) return sendError(ws, '对方队伍已满')
        ws.user.team = next
        ws.user.id = id
        lobby(r)
      } else if (type === 'begin' && r.members.values().next().value === ws) {
        if (r.teamSize === 1 && r.members.size !== 2) return sendError(ws, '请等待对手加入')
        begin(r)
      } else if (type === 'hero') {
        ws.user.hero = pick(msg.hero, heroes)
        lobby(r)
      }
      return
    }
    const id = ws.user.id,
      p = r.sim.players[id]
    if (type === 'ready' && !ws.ready) {
      ws.ready = true
      p.bot = false
      // Start the wait budget only after the first client has a renderer.
      // On slow computers, shader compilation alone can exceed this budget.
      if (r.loadUntil === Infinity) r.loadUntil = performance.now() + LOAD_MS
      if (r.loadUntil) loading(r)
    }
    if (!ws.ready || r.sim.winner !== null) return
    if (r.teamSize === 1 && r.loadUntil) return
    if (type === 'ping') {
      // Pings are ephemeral and team-private, never part of the shared state.
      const now = performance.now()
      if (
        r.loadUntil ||
        p.dead ||
        p.hp <= 0 ||
        p.bot ||
        !signals.has(msg.kind) ||
        now < (r.nextPing[id] ?? 0)
      )
        return
      r.nextPing[id] = now + 1500
      p.signal = { kind: msg.kind, until: r.sim.clock + 4, x: p.x, z: p.z }
      const packet = { type: 'ping', kind: msg.kind, id, x: p.x, y: p.y, z: p.z, charge: p.charge }
      for (const member of r.members) if (member.ready && member.user.team === p.team) send(member, packet)
      return
    }
    if (type === 'swap') {
      if (!canSwap(r.sim, p)) return sendError(ws, '已离开出生区，等待重生时可以换英雄')
      if (pick(msg.hero, heroes) === msg.hero) swapHero(r.sim, p, msg.hero)
    }
    if (type === 'input') {
      if (Number.isSafeInteger(msg.seq)) {
        if (msg.seq <= ws.seq) return
        ws.seq = msg.seq
      }
      r.inputs[id] = controls(msg.input, r.inputs[id])
      ws.lastInput = performance.now()
    }
  }
  wss.on('connection', ws => {
    ws.alive = true
    ws.joined = performance.now()
    ws.limit = 0
    ws.check = ws.joined
    ws.seq = -1
    ws.on('pong', () => {
      ws.alive = true
    })
    ws.on('close', () => leave(ws))
    ws.on('error', () => ws.terminate())
    ws.on('message', raw => {
      if (performance.now() - ws.check > 1000) {
        ws.check = performance.now()
        ws.limit = 0
      }
      if (++ws.limit > 150) {
        ws.close(1008)
        return
      }
      let msg
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }
      request(ws, msg)
    })
  })

  function publish(r) {
    const data = frame(r.sim)
    if (data.winner !== null) r.final = data
    const ack = []
    for (const ws of r.members) ack[ws.user.id] = ws.seq
    const shared = JSON.stringify({ type: 'state', data, ack })
    for (const ws of r.members) {
      if (ws.readyState !== WebSocket.OPEN) continue
      if (ws.bufferedAmount > SOCKET_BACKLOG && r.sim.winner === null) {
        // Discard transient effects under congestion, but don't lose a death,
        // respawn or hero switch between full state updates.
        const events = data.events.filter(e => ['kill', 'spawn', 'swap', 'point', 'ready'].includes(e.type))
        ws.pending = (ws.pending || []).concat(events).slice(-36)
      } else if (ws.pending?.length) {
        send(ws, { type: 'state', data: { ...data, events: ws.pending.concat(data.events) }, ack })
        ws.pending = null
      } else ws.send(shared)
    }
  }
  function advance(r, now) {
    if (r.discardAt && now >= r.discardAt) {
      active.delete(r.code)
      return
    }
    if (!r.sim || r.sim.winner !== null) return
    if (r.loadUntil) {
      if (!r.members.size) return
      if (r.teamSize === 1) {
        if (now >= r.loadUntil)
          cancelDuel(r, r.offline.size ? '对手重连超时，单挑结束' : '玩家载入超时，单挑结束')
        return
      }
      const unready = [...r.members].filter(m => !m.ready)
      if (now < r.loadUntil && unready.length) return
      for (const m of unready) r.sim.players[m.user.id].bot = true
      r.loadUntil = 0
    }
    for (const m of r.members) if (now - m.lastInput > INPUT_TTL) delete r.inputs[m.user.id]
    step(r.sim, r.inputs)
    r.frames++
    for (const input of Object.values(r.inputs)) {
      for (const k of pulse) input[k] = false
      input.tap = false
      input.fire = input.held
    }
    if (r.frames % 3 === 0 || r.sim.winner !== null) publish(r)
  }
  let last = performance.now(),
    acc = 0
  const interval = setInterval(() => {
    const now = performance.now()
    acc += Math.min(0.15, (now - last) / 1000)
    last = now
    while (acc >= STEP) {
      acc -= STEP
      for (const r of active.values()) advance(r, now)
    }
  }, 10)
  const ping = setInterval(() => {
    const t = performance.now()
    for (const ws of wss.clients) {
      if (!ws.alive || (!ws.room && t - ws.joined > 30000) || (ws.room && t - ws.room.created > ROOM_TTL)) {
        ws.terminate()
        continue
      }
      ws.alive = false
      ws.ping()
    }
  }, 15000)
  interval.unref()
  ping.unref()
  const dispose = () => {
    clearInterval(interval)
    clearInterval(ping)
    server.off('upgrade', upgrade)
    server.off('close', dispose)
    for (const ws of wss.clients) ws.terminate()
    wss.close()
  }
  server.once('close', dispose)
  return dispose
}
