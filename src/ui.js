import { art, offline } from './assets.js'
import { heroes, maps, levels, modes, ruleText, controls, timeText } from './data.js'
import { icon as i } from './icons.js'
export const $ = s => document.querySelector(s)
const defaults = {
  name: '领航员',
  hero: 0,
  map: 0,
  mode: 0,
  difficulty: 1,
  quality: 1,
  sens: 38,
  volume: 48,
  music: 24,
  fov: 76,
  muted: false,
  shake: true,
  stats: [],
  xp: 0
}
export function playerProfile(saved) {
  const out = { ...defaults, stats: [] }
  if (!saved || typeof saved !== 'object') return out
  if (typeof saved.name === 'string') out.name = saved.name.trim().slice(0, 10) || defaults.name
  const bounds = {
    hero: heroes.length - 1,
    map: maps.length - 1,
    mode: modes.length - 1,
    difficulty: levels.length - 1,
    quality: 2,
    volume: 100,
    music: 100,
    xp: Number.MAX_SAFE_INTEGER,
    sens: 100,
    fov: 95
  }
  for (const [key, max] of Object.entries(bounds)) {
    const min = key === 'fov' ? 60 : key === 'sens' ? 1 : 0
    const v = saved[key]
    if (Number.isInteger(v) && v >= min && v <= max) out[key] = v
  }
  if (typeof saved.muted === 'boolean') out.muted = saved.muted
  if (typeof saved.shake === 'boolean' || [0, 1].includes(saved.shake)) out.shake = !!saved.shake
  if (Array.isArray(saved.stats))
    out.stats = saved.stats.filter(
      r =>
        r &&
        Number.isInteger(r.hero) &&
        heroes[r.hero] &&
        Number.isInteger(r.map) &&
        maps[r.map] &&
        Number.isInteger(r.mode ?? 0) &&
        modes[r.mode ?? 0] &&
        Number.isFinite(r.time) &&
        r.time >= 0 &&
        ['kills', 'deaths', 'best'].every(k => Number.isInteger(r[k]) && r[k] >= 0) &&
        typeof r.won === 'boolean'
    )
  return out
}
const load = () => {
  try {
    return JSON.parse(localStorage.getItem('skybreak-v1'))
  } catch {
    return null
  }
}
export const profile = playerProfile(load())
export const save = () => {
  try {
    localStorage.setItem('skybreak-v1', JSON.stringify(profile))
  } catch {}
}
export const portrait = hero =>
  `<span class="face face-${heroes[hero].id}" style="background-image:url('${art(heroes[hero].id)}')"></span>`
export const key = t => `<kbd>${t}</kbd>`
export const act = (action, txt, cls = '', title = '') => {
  const pressed =
    action.includes(':') && !action.startsWith('cycle:')
      ? 'aria-pressed="' + cls.includes('selected') + '"'
      : ''
  return `<button type="button" data-action="${action}" class="${cls}" ${pressed} ${title ? 'title="' + title + '" aria-label="' + title + '"' : ''}>${txt}</button>`
}
export const tool = (action, symbol, title) => act(action, i(symbol), 'tool', title)
export const primary = (a, t) => act(a, `<span>${t}</span>${i('go')}`, 'primary')
export const secondary = (a, t) => act(a, t, 'secondary')
export const escapeHTML = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
export const role = h => `<span class="role">${i(h.icon)} ${h.role}</span>`
export const mapImg = id =>
  `<span class="map-img map-${maps[id].id}" style="background-image:url(${art(maps[id].id)})"></span>`
export const heroRow = (index, action = 'hero') =>
  `<div class="portraits" role="group" aria-label="选择英雄">${heroes.map((h, j) => act(action + ':' + j, portrait(j), 'portrait' + (j === index ? ' selected' : ''), h.name + ' · ' + h.role)).join('')}</div>`
export function title(text, en = '') {
  return `<div class="heading"><h2>${text}</h2><small>${en}</small></div>`
}
export function panel(text, en, body, cls = '', back = 'close') {
  return `<section class="panel ${cls}" role="dialog" aria-modal="true" aria-label="${text}" tabindex="-1"><header>${title(text, en)}${tool(back, 'close', '关闭')}</header>${body}</section>`
}
// Rebuilding a dialog when a selection changes should preserve focus and scroll.
function focusKey(scope) {
  const active = document.activeElement
  if (!scope.contains(active)) return null
  if (active.id) return '#' + active.id
  const action = active.dataset.action
  if (!action) return null
  const region = active.closest('.foot,.main-nav,.topbar,.featured,header,footer')
  const prefix = region ? (region.className ? '.' + region.className : region.localName) + ' ' : ''
  return prefix + '[data-action="' + action + '"]'
}
let returnTo
function syncScrollRegions() {
  for (const el of document.querySelectorAll('#layer :is(.catalog,.skills,.history)')) {
    if (el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto') el.tabIndex = 0
    else el.removeAttribute('tabindex')
  }
}
export function modal(html) {
  const layer = $('#layer'),
    lobby = $('#lobby'),
    game = $('#game')
  const prev = layer.querySelector('.panel'),
    key = focusKey(layer),
    scroll = prev?.scrollTop
  if (layer.hidden && html) returnTo = focusKey(lobby)
  lobby.inert = game.inert = !!html
  layer.hidden = !html
  layer.innerHTML = html || ''
  if (!html) {
    if (returnTo && !lobby.hidden) lobby.querySelector(returnTo)?.focus({ preventScroll: true })
    returnTo = null
    return
  }
  const box = layer.querySelector('.panel')
  if (!box) return
  syncScrollRegions()
  const same = prev && prev.getAttribute('aria-label') === box.getAttribute('aria-label')
  if (same) {
    box.classList.add('updated')
    box.scrollTop = scroll
  }
  const target = (same && key && box.querySelector(key)) || box
  target.focus({ preventScroll: true })
}
function menuKeys(e) {
  const current = e.target,
    box = current.closest('.panel')
  if (e.key === 'Tab' && box) {
    const items = [
      ...box.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')
    ].filter(b => b.offsetWidth)
    const first = items[0],
      last = items.at(-1)
    if (e.shiftKey ? current === box || current === first : current === last) {
      e.preventDefault()
      const target = e.shiftKey ? last : first
      target?.focus()
    }
  }
  if (e.key.startsWith('Arrow') && !e.altKey && !e.ctrlKey && !e.metaKey) {
    const group = current.closest('.options,.maps,.portraits')
    const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown'
    if (!group || (vertical && !group.matches('.maps'))) return
    e.preventDefault()
    e.stopPropagation()
    const all = [...group.querySelectorAll('button')]
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1
    const next = all[(all.indexOf(current) + step + all.length) % all.length]
    next.focus()
    // A selection in the standalone map picker closes it, so wait for Enter there.
    if (!group.matches('.maps') || box?.matches('.battle')) next.click()
  }
}
let toastId
export function notify(msg) {
  $('#toasts').textContent = msg
  $('#toasts').classList.add('shown')
  clearTimeout(toastId)
  toastId = setTimeout(() => $('#toasts').classList.remove('shown'), 2800)
}
export function background() {
  window.addEventListener('resize', syncScrollRegions)
  $('#home').addEventListener('keydown', menuKeys)
  $('#layer').addEventListener('keydown', menuKeys)
  $('#wall').innerHTML = heroes
    .map(
      (h, j) =>
        `<div class="scene ${j === profile.hero ? 'active' : ''}" style="background-image:url(${art(h.id)})"></div>`
    )
    .join('')
  $('#embers').innerHTML = Array.from(
    { length: 36 },
    () =>
      `<b style="left:${Math.random() * 98}%;width:${2 + Math.random() * 6}px;animation-delay:-${Math.random() * 14}s;animation-duration:${7 + Math.random() * 9}s"></b>`
  ).join('')
}
export function home() {
  const focus = focusKey($('#home'))
  const { hero, map, xp, muted, name } = profile,
    h = heroes[hero],
    m = maps[map]
  document.querySelectorAll('.scene').forEach((el, j) => el.classList.toggle('active', j === hero))
  $('#home').innerHTML = `
 <div class="brand"><img src="/mark.svg" alt=""><div><strong>破空</strong><div>SKYBREAK</div></div></div>
 <div class="topbar">
 ${act('career', `<span class="avatar">${portrait(hero)}</span><span class="card-name"><b>${escapeHTML(name)}</b><em>LV. ${String(1 + Math.floor(xp / 1000)).padStart(2, '0')} <span class="xp"><span style="width:${(xp % 1000) / 10}%"></span></span></em></span>`, 'profile', '生涯战绩')}
 ${tool('sound', muted ? 'mute' : 'sound', muted ? '开启声音' : '静音')}${tool('full', 'full', '全屏 · F')}${tool('settings', 'gear', '设置')}
 <div class="foot">${act('help', i('help') + '<span>' + key('F1') + '操作指南</span>', 'hint', '操作指南')}${act('settings', key('ESC') + '设置', 'hint')}</div>
 </div>
 <nav class="main-nav">
 ${act('play', `${i('play')}<strong>开始游戏</strong>${i('go')}`, 'launch')}
 ${[
   ['archive', 'people', '英雄档案'],
   ['train', 'target', '训练靶场'],
   ['career', 'trophy', '生涯战绩']
 ]
   .map(([a, s, t]) => act(a, i(s) + t, 'nav-item'))
   .join('')}
 </nav>
 <div class="map-select">
 ${act('maps', mapImg(map) + `<span class="map-label"><small>${i('map')} 当前地图</small><strong>${m.name}</strong></span>`, 'map-link', '选择地图 · ' + m.name)}
 <div>${act('cycle:-1', i('prev'), '', '上一张地图')}${act('cycle:1', i('next'), '', '下一张地图')}</div>
 </div>
 <div class="featured">
 ${act('archive', `<div class="hero-name">${role(h)}<strong>${h.name}</strong></div><div class="code-name">${h.en}</div>`, 'signature', '查看英雄档案 · ' + h.name)}
 ${heroRow(hero)}
 </div>
 `
  if (focus) $('#home').querySelector(focus)?.focus({ preventScroll: true })
}
export function archive(hero, swap = false) {
  const h = heroes[hero]
  return panel(
    swap ? '切换英雄' : '英雄档案',
    swap ? 'SELECT' : 'HEROES',
    `
 <div class="catalog"><div class="hero-art hero-${h.id}" style="background-image:url(${art(h.id)})"><div><strong>${h.name}</strong>${role(h)}<p>“${h.line}”</p></div></div>
 <div class="skills">
 <div class="detail">${i('heal')}${h.hp} 生命值　 ${i('pulse')}${h.ammo} 能量</div>
 <p>${h.bio}</p>
 ${h.skills.map(([s, n, t, d], j) => `<div class="skill">${i(s)}<div><b>${n}</b>${key(['左键', 'SHIFT', 'E', 'Q'][j])}${d ? `<small>${d} 秒</small>` : ''}<p>${t}</p></div></div>`).join('')}
 </div></div>
 <footer>${heroRow(hero, swap ? 'swap' : 'hero')}${primary(swap ? 'confirmSwap' : 'play', swap ? '确认切换' : '开始游戏')}</footer>`,
    'wide archive'
  )
}
export function mapList(map) {
  const cards = maps.map((m, j) => {
    const desc = m.desc.replace(' · ', '<span class="map-dot"> · </span>')
    const info = `<span class="map-info"><b>${m.name}</b><small>${desc}</small></span>`
    return act('map:' + j, mapImg(j) + info + (j === map ? i('check') : ''), j === map ? 'selected' : '')
  })
  return `<div class="maps" role="group" aria-label="选择地图">${cards.join('')}</div>`
}
export const options = (label, name, list, value) =>
  `<div class="option"><b>${label}</b><div class="options" role="group" aria-label="${label}">${list.map((t, j) => act(name + ':' + j, t, j === value ? 'selected' : '')).join('')}</div></div>`
export function play() {
  const { hero, map, difficulty } = profile
  return panel(
    '选择对战',
    offline ? '3 V 3' : '3V3 / 1V1',
    `
 ${options('对战模式', 'mode', modes, profile.mode)}<p class="rules">${ruleText[profile.mode]}</p>
 ${mapList(map)}
 ${options('人机难度', 'difficulty', levels, difficulty)}
 <div class="hero-pick">${heroRow(hero)}<div class="picked"><strong>${heroes[hero].name}</strong>${role(heroes[hero])}</div></div>
 <footer>${offline ? '<small>离线版 · 人机对战</small>' : act('room', i('people') + '好友房间', 'secondary')}${primary('solo', '开始对战')}</footer>`,
    'match battle'
  )
}
export function loading(map, mode, training) {
  const m = maps[map]
  const label = training ? '训练靶场' : modes[mode]
  return `<div class="loading" role="status" style="background-image:linear-gradient(0deg,#051737f5,#05173755 39%,transparent 70%),url('${art(m.id)}')">
   <div class="stage"><div><h2>${m.name}</h2><small>${m.en}</small></div><strong>${label}</strong></div>
   <div class="entering"><img src="/mark.svg" alt="">正在进入战场</div>
   </div>`
}
export function settings(locked = false) {
  const p = profile
  const slider = (n, t, min, max, unit = '%') =>
    `<label class="option"><b>${t}</b><input type="range" data-setting="${n}" min="${min}" max="${max}" value="${p[n]}"><output>${p[n]}${unit}</output></label>`
  return panel(
    '设置',
    'SETTINGS',
    `
 ${!locked ? `<label class="option"><b>玩家名称</b><input type="text" maxlength="10" id="name" autocomplete="off" value="${escapeHTML(p.name)}"></label>` : ''}
 ${slider('sens', '视角灵敏度', 1, 100)}
 ${slider('fov', '视野范围', 60, 95, '°')}
 ${options('渲染画质', 'quality', ['流畅', '均衡', '精细'], p.quality)}
 ${options('镜头震动', 'shake', ['关', '开'], +p.shake)}
 ${slider('volume', '主音量', 0, 100)}
 ${slider('music', '音乐音量', 0, 100)}
 <footer>${secondary('help', '操作指南')}${primary('close', '完成')}</footer>`,
    'settings'
  )
}
export function help() {
  return panel(
    '操作指南',
    'CONTROLS',
    `<div class="controls">${controls.map(([k, t]) => `<div>${key(k)}${t}</div>`).join('')}</div>
 <p>战场中按住 ${key('F1')} 查看技能。移动鼠标转向，无法锁定鼠标时按住拖动。手机横屏时用左侧摇杆移动，滑动右侧转向。</p>
 <p>按住 Tab 查看队伍地图。G 标记集合位置，X 请求治疗，Z 报告终极技能进度。手机上点队伍图标发送信号。</p>
 <p>脱离伤害 5 秒后自动恢复生命。攻击、治疗和占点都能加速终极技能充能。仅可在出生区或等待重生时换英雄，切换会重置充能。</p>
 <footer>${primary('close', '明白了')}</footer>`,
    'help'
  )
}
export function career() {
  let { stats, xp } = profile
  const sum = n => stats.reduce((s, r) => s + (r[n] || 0), 0)
  return panel(
    '生涯战绩',
    'CAREER',
    `
 <div class="metrics">${[
   ['等级', 1 + Math.floor(xp / 1000)],
   ['对局', stats.length],
   ['胜场', sum('won')],
   ['消灭', sum('kills')],
   ['最高连击', Math.max(0, ...stats.map(r => r.best))]
 ]
   .map(([t, v]) => `<div><strong>${v}</strong><small>${t}</small></div>`)
   .join('')}</div>
 <div class="history"><h3>近期对局</h3>${
   stats.length
     ? stats
         .slice(0, 6)
         .map(
           r =>
             `<div class="record">${portrait(r.hero)}<b class="${r.won ? 'blue' : 'red'}">${r.won ? '胜利' : r.draw ? '平局' : '战败'}</b><span>${maps[r.map].name}<small>${modes[r.mode ?? 0]}</small></span><span>${r.kills} 消灭 / ${r.deaths} 阵亡</span><em>${timeText(r.time)}</em></div>`
         )
         .join('')
     : '<p>暂无战绩。完成一场对战，记录你的首次出击。</p>'
 }</div>
 <footer><small>本机保存 · 训练不计入战绩</small>${primary('play', '开始游戏')}</footer>`,
    'match career'
  )
}
