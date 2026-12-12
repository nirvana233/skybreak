import './style.css'
import * as ui from './ui.js'
import { profile as p, $, modal, notify, home, panel, save } from './ui.js'
import { audio, mix, sound, soundtrack } from './audio.js'
import { heroes, maps, modes } from './data.js'

let view = '',
  game,
  connecting = false,
  swap = 0,
  previous = ''
ui.background()
home()
function open(to) {
  previous = view
  view = to
  switch (view) {
    case 'settings':
      modal(ui.settings(!!game))
      break
    case 'help':
      modal(ui.help())
      break
    case 'archive':
      modal(ui.archive(p.hero))
      break
    case 'swap':
      modal(ui.archive(swap, true))
      break
    case 'maps':
      modal(panel('选择地图', 'MAPS', ui.mapList(p.map), 'match'))
      break
    case 'career':
      modal(ui.career())
      break
    case 'play':
      modal(ui.play())
      break
    case 'pause':
      modal(game.pausePanel())
      break
    case 'room':
      roomPanel()
      break
    default:
      modal('')
  }
}
function goHome() {
  game?.dispose()
  game = null
  $('#game').hidden = true
  $('#lobby').hidden = false
  open('')
  home()
  soundtrack('menu')
}
function close() {
  if (view === 'help' && previous === 'settings') return open('settings')
  if (view === 'room') {
    leaveRoom()
    return open('play')
  }
  if (game) {
    if (view === 'replay') {
      view = 'result'
      game.stopReplay()
      $('#layer').classList.remove('replaying')
      modal(game.result)
      return
    }
    if (view === 'result') return goHome()
    if (view === 'pause') {
      open('')
      game.resume()
      return
    }
    if (view === 'swap') {
      open('')
      game.resume()
      return
    }
    return open('pause')
  }
  open('')
}
function showSwap() {
  if (!game.canSwap()) return notify('请在出生区或等待重生时切换英雄')
  swap = game.player.hero
  open('swap')
  game.pause()
}
function pause() {
  if (!game || view) return
  open('pause')
  game.pause()
}
async function launch(training, network = null) {
  if (connecting) return
  connecting = true
  view = 'loading'
  modal(ui.loading(network?.options.map ?? p.map, network?.options.mode ?? p.mode, training))
  try {
    const { Game } = await import('./game.js')
    const done = result => {
      if (view === 'result') return
      view = 'result'
      modal(result)
      home()
    }
    game = new Game({ training, network, pause, showSwap, done, exit: goHome })
    await game.ready()
    if (network?.closed) return goHome()
    $('#game').hidden = false
    $('#lobby').hidden = true
    open('')
    game.start()
    soundtrack('battle', game.s.map)
  } catch (e) {
    console.error(e)
    network?.close()
    goHome()
    notify(
      e.message.includes('WebGL') ? '浏览器无法创建 WebGL 2，请开启硬件加速' : '无法进入战场，请刷新页面重试'
    )
  } finally {
    connecting = false
  }
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
    else notify('当前浏览器不支持全屏')
  } catch {
    notify('当前窗口限制了全屏，请使用浏览器全屏功能')
  }
}
function action(a) {
  if (connecting) return
  audio(p)
  sound('click')
  const [cmd, arg] = a.split(':'),
    n = Number(arg)
  switch (cmd) {
    case 'full':
      fullscreen()
      return
    case 'sound':
      p.muted = !p.muted
      mix()
      home()
      break
    case 'close':
      close()
      break
    case 'cycle':
      p.map = (p.map + n + maps.length) % maps.length
      home()
      break
    case 'map':
      p.map = n
      home()
      if (view === 'maps') close()
      else open(view)
      break
    case 'hero':
      p.hero = n
      home()
      sound('select')
      if (view) open(view)
      break
    case 'swap':
      swap = n
      open('swap')
      break
    case 'confirmSwap':
      game.switchHero(swap)
      close()
      break
    case 'change':
      showSwap()
      break
    case 'mode':
    case 'quality':
    case 'shake':
    case 'difficulty':
      p[cmd] = n
      open(view)
      game?.configure()
      break
    case 'solo':
      launch(false)
      break
    case 'train':
      launch(true)
      break
    case 'replay': {
      const clip = game.highlights.clip,
        who = game.s.players[clip.id]
      view = 'replay'
      $('#layer').classList.add('replaying')
      modal(`<div class="replay-heading"><h2>精彩回放</h2><small>PLAY OF THE MATCH</small></div>
      <div class="replay-user">${ui.portrait(clip.hero)}<div><strong>${ui.escapeHTML(who.name)}</strong><b>${heroes[clip.hero].name}　·　${clip.chain > 1 ? clip.chain + ' 连击' : '关键消灭'}</b></div></div>
      <div class="replay-dot"></div>
      <div class="replay-controls"><button data-action="toggleReplay" id="replayToggle">暂停</button>
      <input type="range" id="timeline" min="0" max="1000" value="0" aria-label="回放进度">
      <button data-action="rate" id="speed">1×</button>${ui.act('close', '返回结算')}</div>`)
      game.replay()
      break
    }
    case 'toggleReplay': {
      const rb = game.playback
      if (rb.progress >= 1) {
        game.seek(0)
        rb.stopped = false
      } else rb.stopped = !rb.stopped
      $('#replayToggle').textContent = rb.stopped ? '继续' : '暂停'
      break
    }
    case 'rate': {
      const rb = game.playback
      rb.rate = rb.rate === 1 ? 0.5 : rb.rate === 0.5 ? 0.25 : 1
      $('#speed').textContent = rb.rate + '×'
      break
    }
    case 'again': {
      const train = game.training
      goHome()
      launch(train)
      break
    }
    case 'home':
      goHome()
      break
    case 'pause':
      pause()
      break
    case 'resume':
      open('')
      game.resume()
      break
    case 'roomHero':
      p.hero = n
      home()
      room?.send('hero', { hero: n })
      break
    case 'room':
      if (game) goHome()
      teamSize = 3
      open('room')
      break
    case 'format': {
      const code = $('#code').value
      teamSize = n === 1 ? 1 : 3
      roomPanel()
      $('#code').value = code
      break
    }
    case 'create':
    case 'join':
    case 'begin':
    case 'team':
    case 'leave':
    case 'copy':
      roomAction(cmd)
      break
    default:
      open(cmd)
  }
  save()
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]')
  if (b && !b.disabled) action(b.dataset.action)
  else if (e.target === $('#layer') && !['result', 'replay'].includes(view) && !connecting) close()
})
document.addEventListener('pointerover', e => {
  const b = e.target.closest('button')
  if (b && !b.contains(e.relatedTarget)) sound('over')
})
document.addEventListener('input', e => {
  const t = e.target,
    k = t.dataset.setting
  if (t.id === 'timeline') game.seek(+t.value / 1000)
  if (k) {
    p[k] = +t.value
    t.nextElementSibling.textContent = t.value + (k === 'fov' ? '°' : '%')
    if (k === 'volume' && p[k] > 0) p.muted = false
    mix()
    game?.configure()
    home()
    save()
  }
})
document.addEventListener('change', e => {
  if (e.target.id === 'name') {
    p.name = e.target.value.trim().slice(0, 10) || '领航员'
    e.target.value = p.name
    home()
    save()
  }
})
document.addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.altKey || e.ctrlKey || connecting) return
  if (view === 'replay' && e.code === 'Space') {
    e.preventDefault()
    action('toggleReplay')
    return
  }
  if (e.target.tagName === 'INPUT' && e.key !== 'Escape') {
    if (e.key === 'Enter') {
      if (e.target.id === 'code') action('join')
      else e.target.blur()
    }
    return
  }
  if (e.code === 'KeyF') {
    fullscreen()
    return
  }
  if (game && !view) return
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    action(view ? 'close' : 'settings')
  }
  if (e.key === 'F1' && (!game || view === 'pause')) {
    e.preventDefault()
    open('help')
  }
  if (e.key === 'Enter' && !view && e.target.tagName !== 'BUTTON') action('play')
  if (!view && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    action('hero:' + ((p.hero + (e.key === 'ArrowLeft' ? heroes.length - 1 : 1)) % heroes.length))
  }
})
window.addEventListener('pointermove', e => {
  if (game || e.pointerType !== 'mouse') return
  const wall = $('#wall')
  wall.style.setProperty('--x', (e.clientX / innerWidth - 0.5) * -9 + 'px')
  wall.style.setProperty('--y', (e.clientY / innerHeight - 0.5) * -7 + 'px')
})

import { Room } from './network.js'
let room,
  teamSize = 3
function roomPanel() {
  const lobby = room?.lobby
  const size = lobby?.teamSize ?? teamSize
  const duel = size === 1
  const list = team =>
    `<div class="room-list"><b class="${team ? 'red' : 'blue'}">${team ? '红队' : '蓝队'}</b>${Array.from(
      { length: size },
      (_, j) => {
        const q = lobby.players.find(m => m.id === size * team + j)
        return q
          ? `<div>${ui.portrait(q.hero)}<b>${ui.escapeHTML(q.name)}</b><small>${q.id === lobby.you ? '你 ' : ''}${lobby.host === q.id ? '房主' : ''}</small></div>`
          : duel
            ? '<div><em>等待对手加入</em></div>'
            : '<div><em>空位 · AI 补位</em></div>'
      }
    ).join('')}</div>`
  const start = () => {
    if (lobby.host !== lobby.you) return '<b>等待房主开始对战</b>'
    if (duel && lobby.players.length < 2) return '<b>1 / 2 人</b>'
    return ui.primary('begin', '开始对战')
  }
  modal(
    panel(
      '好友房间',
      'PRIVATE MATCH',
      lobby
        ? `<div class="room-head"><b>${size}V${size} · ${maps[lobby.map].name} · ${modes[lobby.mode]}</b>${ui.act('copy', '房间号 <strong>' + lobby.code + '</strong> 复制', 'copy')}</div>
 <p>${duel ? '两人到齐即可单挑。断线时最多暂停 15 秒，主动退出则结束对局。' : '让好友在同一服务器输入房间号。空位自动补入机器人，离开对局后由机器人接替。'}</p>
 <div class="teams">${list(0)}${list(1)}</div>
 <div class="hero-pick">${ui.heroRow(p.hero, 'roomHero')}${duel ? '' : ui.secondary('team', '切换队伍')}</div>
 <footer>${ui.secondary('leave', '离开房间')}${start()}</footer>`
        : room
          ? '<p>正在连接房间服务…</p>'
          : `
 <div class="room-join"><input id="code" autocomplete="off" type="text" maxlength="6" inputmode="numeric" placeholder="输入六位房间号">${ui.secondary('join', '加入房间')}</div>
 ${ui.options('创建模式', 'format', ['3V3', '1V1'], duel ? 1 : 0)}
 <p>${duel ? '两名真人单挑，双方各一人，不补 AI。' : '每队最多三人，空位按所选难度补入 AI。'}</p>
 <footer><b>${maps[p.map].name} · ${modes[p.mode]}</b>${ui.primary('create', '创建房间')}</footer>`,
      'match room'
    )
  )
}
function leaveRoom() {
  room?.close()
  room = null
}
function roomAction(cmd) {
  if (cmd === 'leave') {
    leaveRoom()
    roomPanel()
    return
  }
  if (cmd === 'team' || cmd === 'begin') {
    room?.send(cmd)
    return
  }
  if (cmd === 'copy') {
    try {
      navigator.clipboard
        .writeText(room.code)
        .then(() => notify('房间号已复制'))
        .catch(() => notify('房间号 ' + room.code))
    } catch {
      notify('房间号 ' + room.code)
    }
    return
  }
  let code = cmd === 'join' ? $('#code').value.trim() : ''
  if (cmd === 'join' && !/^\d{6}$/.test(code)) return notify('请输入六位房间号')
  const failed = (message, keep) => {
    if (!keep) {
      leaveRoom()
      if (game && !connecting) goHome()
      if (view === 'room') roomPanel()
    }
    notify(message)
  }
  try {
    room = new Room(
      p,
      code,
      roomPanel,
      conn => {
        room = null
        launch(false, conn)
      },
      failed,
      teamSize
    )
    roomPanel()
  } catch {
    failed('当前浏览器无法连接到房间服务')
  }
}
