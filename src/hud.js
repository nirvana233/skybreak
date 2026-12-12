import './hud.css'
import { vec } from './mesh.js'
import { heroes, maps, modes, ruleText, timeText, clamp } from './data.js'
import { icon as i } from './icons.js'
import { eye } from './sim.js'
import { visible } from './arena.js'
import { drawTeamMap } from './tactical.js'
import { $, portrait, key, profile, escapeHTML as esc, panel, act, primary, secondary } from './ui.js'
const num = n => Math.ceil(n)
const hp = q => (100 * q.hp) / heroes[q.hero].hp + '%'
const color = (q, p) => (q.team === p.team ? 'blue' : 'red')
const text = (el, t) => {
  if (el.textContent !== String(t)) el.textContent = t
}
export function board(s, p) {
  return `<div class="scores"><div class="cols"><span>玩家</span><span>消灭</span><span>助攻</span><span>阵亡</span><span>伤害</span><span>治疗</span><span>占点</span></div>${[
    p.team,
    1 - p.team
  ]
    .map(
      team =>
        `<div class="squad ${team === p.team ? 'friends' : 'foes'}">${s.players
          .filter(q => q.team === team)
          .sort((a, b) => b.kills - a.kills)
          .map(
            q =>
              `<div class="cols ${q === p ? 'self' : ''}"><div>${portrait(q.hero)}<b>${esc(q.name)}</b>${q.bot ? '<small>AI</small>' : ''}</div><span>${q.kills}</span><span>${q.assists}</span><span>${q.deaths}</span><span>${Math.round(q.damage)}</span><span>${Math.round(q.healing)}</span><span>${timeText(q.objective)}</span></div>`
          )
          .join('')}</div>`
    )
    .join('')}</div>`
}
export function summary(s, p, xp, online, highlight) {
  const draw = s.winner === -1,
    won = s.winner === p.team
  return panel(
    draw ? '平局' : won ? '胜利' : '战败',
    draw ? 'DRAW' : won ? 'VICTORY' : 'DEFEAT',
    `
  <div class="end-info"><b>${maps[s.map].name}　·　${modes[s.mode]}</b><span class="blue">${Math.floor(s.progress[p.team])}%</span> / <span class="red">${Math.floor(s.progress[1 - p.team])}%</span><span>${timeText(s.clock)}</span></div>
  ${board(s, p)}
  <div class="metrics">${[
    ['消灭', p.kills],
    ['最高连击', p.best],
    ['命中率', Math.round((p.hits * 100) / (p.shots || 1)) + '%'],
    ['经验', '+' + xp]
  ]
    .map(([k, v]) => `<div><strong>${v}</strong><small>${k}</small></div>`)
    .join('')}</div>
  <footer>${secondary('home', '返回大厅')}${highlight ? act('replay', i('play') + '精彩回放', 'secondary replay-cta') : ''}${primary(online ? 'room' : 'again', online ? '好友房间' : '再来一局')}</footer>`,
    'wide results ' + (won ? 'win' : '')
  )
}
const touchButton = (k, t, cls = '') => `<button class="touch-btn ${cls}" data-press="${k}">${t}</button>`
export class Hud {
  constructor(s, p, touch) {
    this.root = $('#hud')
    this.root.className = touch ? 'touch' : ''
    this.root.innerHTML = `
   <div class="vignette"></div><div id="velocity" hidden></div><div id="injury"></div><div id="treat"></div><div id="damage-direction"><b></b></div>
   <div id="markers"></div><div id="pointerA"></div><div id="numbers"></div><div id="announcement"></div>
   <div id="objective"><strong>${s.mode ? '◆' : 'A'}</strong><b></b></div>
   <div id="top-hud">
   ${
     s.training
       ? `<div class="training-top"><b>训练靶场</b><span>消灭 <em id="train-kills">0</em></span><span>命中率 <em id="accuracy">0%</em></span></div>`
       : `
     <div class="team-score">
       <div class="score-left"><strong>0%</strong><div><b></b></div></div>
       <div class="score-right"><strong>0%</strong><div><b></b></div></div>
       <div id="point"><b>${s.mode ? '◆' : 'A'}</b></div>
     </div>
     <div class="point-line"><em id="timer">03:00</em><b id="point-info">争夺据点</b></div>
   `
   }
   </div>
   <div id="roster"></div><div id="feed"></div>
   <div id="calls-log" role="status"></div><div id="rally" hidden></div>
   <div id="reticle"><div class="aim"></div><div class="hitmark"></div></div>
   <div id="warning"></div><div id="elims"></div><div id="buff"></div><div id="reload-progress" hidden><b></b></div>
   <div id="health"></div><div id="ult" data-press="ult"></div><div id="equipment"></div>
   <div id="info"></div><div id="cheat-sheet" hidden></div><div id="death"></div>
   <div id="scores" hidden>
     <div class="score-map"><strong>${maps[s.map].name}</strong><canvas width="360" height="520" aria-label="队伍位置和补给点"></canvas>
     <small><em>▲ 自己</em>　▲ 队友　+ 补给</small></div>
     <div><div id="score-table"></div><div id="team-keys">
       <span>${key('G')} 集合</span><span>${key('X')} 请求治疗</span><span>${key('Z')} 终极进度</span>
     </div></div>
   </div>
   <div id="touch-controls"><div id="stick"><b></b></div>
   ${touchButton('fire', i('target'), 'touch-fire')}${touchButton('jump', i('leap'), 'touch-jump')}
   ${touchButton('reload', i('refresh'), 'touch-reload')}${touchButton('zoom', i('target'), 'touch-zoom')}
   ${act('pause', i('gear'), 'touch-btn touch-menu', '暂停')}${touchButton('board', i('trophy'), 'touch-board')}
   ${touchButton('radio', i('people'), 'touch-radio')}
   <div id="calls-pad" hidden>
    <button data-press="ping-group">${i('map')}集合</button>
    <button data-press="ping-heal">${i('heal')}治疗</button>
    <button data-press="ping-ult">${i('nova')}终极</button>
   </div></div>`
    this.feed = []
    this.elims = []
    this.nextBoard = 0
    this.signals = []
    this.hurt = 0
    this.treat = 0
    this.mark = 0
    this.crit = false
    this.angle = 0
    this.players = []
    this.numbers = []
    this.notice = 0
    for (const q of s.players) {
      if (q === p) continue
      const tag = document.createElement('div')
      tag.className = 'tag ' + color(q, p)
      tag.innerHTML = '<span></span><div><b></b></div>'
      $('#markers').append(tag)
      this.players.push({ tag, id: q.id })
    }
    this.rebuild(s, p)
  }
  rebuild(s, p) {
    this.hero = p.hero
    const h = heroes[p.hero]
    $('#cheat-sheet').innerHTML = `<aside><h2>${h.name}</h2><b>${h.role}　/　${h.en}</b>
    ${h.skills.map(([symbol, name, details, cool], j) => `<div class="skill">${i(symbol)}<div><b>${name}</b>${key(['左键', 'SHIFT', 'E', 'Q'][j])}${cool ? '<small>' + cool + ' 秒</small>' : ''}<p>${details}</p></div></div>`).join('')}
    <p>${s.training ? '训练靶场 · H 更换英雄，Esc 打开菜单。' : ruleText[s.mode]}</p></aside>`
    $('#health').innerHTML =
      `<div class="portrait selected">${portrait(p.hero)}</div><div class="vitals"><div class="hp-top"><strong></strong><span>/ ${h.hp}</span><b></b></div><div class="hp-bar"><b></b></div><small>${h.name}</small></div>`
    $('#equipment').innerHTML =
      `<div class="charges">${[1, 2].map(j => `<div class="skill-hud" data-press="${j === 1 ? 'one' : 'two'}" id="cd${j}"><div>${i(h.skills[j][0])}<b></b></div>${key(j === 1 ? 'SHIFT' : 'E')}</div>`).join('')}</div><div class="energy"><div><strong></strong><span> / ${h.ammo}</span></div><b>${h.skills[0][1]}</b></div>`
    $('#ult').innerHTML = `<div>${i(h.skills[3][0])}<b></b></div>${key('Q')}`
    this.rosterKey = ''
  }
  event(e, s, p) {
    if (e.type === 'ping') {
      const q = s.players[e.id],
        me = q === p
      const label =
        e.kind === 'group'
          ? '在这里集合'
          : e.kind === 'heal'
            ? '需要治疗'
            : e.charge >= 100
              ? '终极技能就绪'
              : '终极充能 ' + Math.floor(e.charge) + '%'
      const icon = e.kind === 'group' ? 'map' : e.kind === 'heal' ? 'heal' : heroes[q.hero].skills[3][0]
      const html = `<div class="${e.kind}">${i(icon)}<b>${me ? '你' : esc(q.name)}</b><em>${label}</em></div>`
      this.signals = this.signals.filter(v => v.id !== e.id)
      this.signals.push({ ...e, html, end: s.clock + 4 })
      return
    }
    if ((e.type === 'hit' || e.type === 'heal') && e.id === p.id && e.to !== p.id) {
      const target = s.players[e.to]
      const last = this.numbers.find(n => n.id === target.id && s.clock - n.last < 0.28)
      if (last) {
        last.last = s.clock
        last.total += e.amount
        last.crit ||= e.crit
      } else {
        const el = document.createElement('b')
        $('#numbers').append(el)
        this.numbers.push({
          id: target.id,
          pos: vec(target.x, target.y + 1.54, target.z),
          total: e.amount,
          last: s.clock,
          start: s.clock,
          el,
          crit: e.crit,
          heal: e.type === 'heal'
        })
      }
    }
    if (e.type === 'point' || (e.type === 'ready' && e.id === p.id)) {
      const el = $('#announcement')
      text(
        el,
        e.type === 'point'
          ? e.team === p.team
            ? '已占领据点'
            : '据点被夺取'
          : heroes[p.hero].skills[3][1] + ' · 就绪'
      )
      el.classList.toggle('hostile', e.type === 'point' && e.team !== p.team)
      this.notice = s.clock + 1.8
    }
    if (e.type === 'hit') {
      if (e.to === p.id) {
        this.hurt = 0.48
        const q = s.players[e.id]
        this.angle = Math.atan2(q.x - p.x, p.z - q.z)
      }
      if (e.id === p.id) {
        this.mark = 0.18
        this.crit = e.crit
      }
    }
    if (e.type === 'heal' && e.to === p.id) this.treat = 0.48
    if (e.type === 'kill') {
      const source = s.players[e.id],
        victim = s.players[e.to]
      this.feed.push({
        end: s.clock + 5,
        html: `<div><b class="${color(source, p)}">${esc(source.name)}</b>${i(e.crit ? 'target' : 'pulse')}<b class="${color(victim, p)}">${esc(victim.name)}</b></div>`
      })
      if (e.id === p.id || e.assists.includes(p.id)) {
        this.elims.push({
          end: s.clock + 2.1,
          html: `<div>${i('skull')}${e.id === p.id ? '消灭' : '助攻'} <b>${esc(victim.name)}</b> ${e.id === p.id && p.streak > 1 ? '<em>' + p.streak + ' 连击</em>' : ''}</div>`
        })
      }
    }
  }
  update(s, p, camera, dt, showBoard, unlocked, guide = false) {
    const h = heroes[p.hero],
      t = s.clock
    if (this.signals.length) {
      this.signals = this.signals.filter(e => e.end > t)
      const calls = this.signals.map(e => e.html).join('')
      if (calls !== this.callsHTML) {
        $('#calls-log').innerHTML = calls
        this.callsHTML = calls
      }
      const rally = this.signals.findLast(e => e.kind === 'group')
      const pin = $('#rally')
      pin.hidden = true
      if (rally && !p.dead) {
        const d = Math.hypot(rally.x - p.x, rally.z - p.z)
        const v = vec(rally.x, rally.y + 1.05, rally.z).project(camera)
        if (d > 3 && v.z > 0 && v.z < 1 && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.8) {
          pin.hidden = false
          pin.style.left = 50 * (1 + v.x) + '%'
          pin.style.top = 50 * (1 - v.y) + '%'
          const m = Math.round(d)
          if (pin.dataset.distance !== String(m)) {
            pin.dataset.distance = m
            pin.innerHTML = i('map') + '集合 ' + m + ' m'
          }
        }
      }
    }
    if (this.hero !== p.hero) this.rebuild(s, p)
    $('#cheat-sheet').hidden = !guide
    $('#announcement').hidden = this.notice <= t || !!p.dead
    this.numbers = this.numbers.filter(n => {
      const age = t - n.last
      if (age > 0.54 || p.dead) {
        n.el.remove()
        return false
      }
      const v = n.pos.clone().project(camera)
      n.el.hidden = v.z > 1 || v.z < 0
      n.el.style.left = 50 * (1 + v.x) + '%'
      n.el.style.top = 50 * (1 - v.y) + '%'
      n.el.style.opacity = clamp((0.54 - age) * 4, 0, 1)
      n.el.style.transform =
        'translate(1.15rem,' + (-1.65 - age * 3) + 'rem) scale(' + (1 + 0.26 * Math.max(0, 1 - age * 6)) + ')'
      n.el.style.color = n.heal ? '#5bffb0' : n.crit ? '#ffcb49' : 'white'
      text(n.el, (n.heal ? '+' : '') + Math.round(n.total))
      return true
    })
    this.hurt = Math.max(0, this.hurt - dt)
    this.treat = Math.max(0, this.treat - dt)
    this.mark = Math.max(0, this.mark - dt)
    $('#injury').style.opacity = clamp(this.hurt * 2 + (p.hp < h.hp * 0.28 ? 0.38 : 0), 0, 1)
    $('#treat').style.opacity = this.treat * 1.6
    $('#damage-direction').style.opacity = this.hurt > 0 ? 1 : 0
    $('#damage-direction').style.transform = 'rotate(' + (this.angle + p.yaw) + 'rad)'
    $('.hitmark').style.opacity = this.mark > 0 ? 1 : 0
    $('.hitmark').style.color = this.crit ? '#ffbd29' : 'white'
    $('#reticle').hidden = !!p.dead
    $('#reticle').style.setProperty('--spread', p.flash * 21 + 'px')
    text($('.hp-top strong'), num(p.hp))
    text($('.hp-top b'), p.shield ? '+' + num(p.shield) : '')
    $('.hp-bar b').style.width = hp(p)
    $('.hp-bar b').style.backgroundColor = p.hp < h.hp * 0.28 ? '#ff5364' : p.shield ? '#66eeff' : 'white'
    text($('.energy strong'), p.buff && p.hero === 0 ? '∞' : p.ammo)
    $('.energy strong').style.color = p.ammo < 5 ? '#ffac43' : 'white'
    for (const k of [1, 2]) {
      const sec = num(p['cd' + k]),
        el = $('#cd' + k)
      el.classList.toggle('off', !!sec)
      text(el.querySelector('b'), sec || '')
    }
    $('#ult').style.setProperty('--amount', p.charge + '%')
    $('#ult').classList.toggle('charged', p.charge >= 100)
    text($('#ult b'), Math.floor(p.charge) + '%')
    $('#reload-progress').hidden = !p.reload
    if (p.reload) $('#reload-progress b').style.width = 100 * (1 - p.reload / h.reload) + '%'
    text(
      $('#warning'),
      p.reload
        ? '能量补充中'
        : p.ammo < 5
          ? this.root.classList.contains('touch')
            ? '补充能量'
            : 'R  补充能量'
          : ''
    )
    const status = p.frozen
      ? '被冻结'
      : p.ice
        ? '冰壳'
        : p.mark
          ? '月印 · 易伤'
          : p.buff
            ? h.skills[3][1]
            : p.speedUp
              ? '加速'
              : p.slow
                ? '减速'
                : p.shield
                  ? '护盾'
                  : ''
    const time = p.frozen || p.ice || p.mark || p.buff || p.speedUp || p.slow || p.shieldTime
    text($('#buff'), status ? status + '  ' + num(time) + 's' : '')
    $('#velocity').hidden = !profile.shake || !!p.dead || !(p.dash || p.speedUp || (p.hero === 0 && p.buff))
    this.root.classList.toggle('iced', !!(p.frozen || p.ice))
    this.root.classList.toggle('marked', !!p.mark)
    $('#reticle').classList.toggle('windup', !!p.windup)
    const roster = s.players.filter(q => q !== p && q.team === p.team)
    const rKey = roster.map(q => q.name + q.hero + num(q.hp) + num(q.dead)).join(':')
    if (this.rosterKey !== rKey) {
      this.rosterKey = rKey
      $('#roster').innerHTML = roster
        .map(
          q =>
            `<div class="${q.dead ? 'faint' : ''}">${portrait(q.hero)}<div><b>${esc(q.name)}</b>${q.dead ? ' ' + num(q.dead) + 's' : ''}<div class="mini-bar"><b style="width:${hp(q)}"></b></div></div></div>`
        )
        .join('')
    }
    const placed = []
    for (const entry of this.players) {
      const q = s.players[entry.id],
        tag = entry.tag
      const v = vec(q.x, eye(q) + 0.63, q.z).project(camera)

      const hidden =
        q.dead ||
        p.dead ||
        v.z > 1 ||
        v.z < 0 ||
        Math.abs(v.x) > 1.08 ||
        Math.abs(v.y) > 1.12 ||
        !visible(s.arena, p.x, eye(p), p.z, q.x, eye(q) - 0.18, q.z)
      tag.hidden = !!hidden
      if (!hidden) {
        const left = (v.x + 1) * 50
        let top = (1 - v.y) * 50
        for (
          let n = 0;
          n < 5 &&
          placed.some(point => Math.abs(point.left - left) < 5.75 && Math.abs(point.top - top) < 3.3);
          n++
        )
          top -= 3.52
        placed.push({ top, left })
        tag.style.left = left + '%'
        tag.style.top = top + '%'
        tag.style.transform =
          'translate(-50%,-100%) scale(' +
          clamp(1.25 - Math.hypot(p.x - q.x, p.z - q.z) * 0.024, 0.66, 1.1) +
          ')'
        text(tag.querySelector('span'), (q.frozen ? '❄ ' : q.mark ? '◎ ' : q.speedUp ? '» ' : '') + q.name)
        tag.querySelector('b').style.width = hp(q)
      }
    }
    if (s.training) {
      $('#objective').hidden = true
      text($('#train-kills'), p.kills)
      text($('#accuracy'), Math.round((p.hits * 100) / (p.shots || 1)) + '%')
    } else {
      for (const [j, n] of ['.score-left', '.score-right'].entries()) {
        const score = s.progress[j === 0 ? p.team : 1 - p.team]
        text($(n + ' strong'), Math.floor(score) + '%')
        $(n + ' b').style.width = score + '%'
      }
      text($('#timer'), s.overtime ? '加时' : timeText(num(s.remaining)))
      const own = s.owner === p.team,
        contest = s.point[0] && s.point[1]
      const state = s.unlock
        ? '解锁倒计时 ' + num(s.unlock)
        : contest
          ? '争夺中'
          : s.mode
            ? s.owner === p.team
              ? '正在推进'
              : s.owner === -1
                ? '争夺核心'
                : '拦截核心'
            : s.point[p.team] && !own
              ? '正在占领'
              : own
                ? '守住据点'
                : '进攻据点'
      text($('#point-info'), state)
      $('#point').style.setProperty('--capture', Math.abs(s.capture) * 100 + '%')
      const c = s.capture === 0 ? '#ffae31' : (s.capture > 0 ? 0 : 1) === p.team ? '#24ceff' : '#ff4463'
      $('#point').style.setProperty('--team', c)
      const obj = $('#objective'),
        d = Math.hypot(p.x, p.z - s.core),
        v = vec(0, 3.42, s.core).project(camera)
      obj.hidden =
        d < 7 || v.z > 1 || v.z < 0 || v.y > 0.58 || v.y < -0.91 || Math.abs(v.x) > 0.94 || !!p.dead
      obj.style.left = (1 + v.x) * 50 + '%'
      obj.style.top = (1 - v.y) * 50 + '%'
      obj.style.color = c
      text($('#objective b'), Math.round(d) + ' m')
      const arrow = $('#pointerA')
      arrow.hidden = !obj.hidden || p.dead || d < 7
      if (!arrow.hidden) {
        const theta = p.yaw + Math.atan2(-p.x, p.z - s.core)
        const right = Math.sin(theta) > 0
        arrow.style.left = right ? '92%' : '8%'
        arrow.style.color = c
        text(
          arrow,
          (right ? '' : '◀ ') + (s.mode ? '◆' : 'A') + ' ' + Math.round(d) + ' m' + (right ? ' ▶' : '')
        )
      }
    }
    for (const name of ['feed', 'elims']) {
      this[name] = this[name].filter(x => x.end > t).slice(-4)
      const html = this[name].map(x => x.html).join('')
      if (this[name + 'HTML'] !== html) {
        $('#' + name).innerHTML = html
        this[name + 'HTML'] = html
      }
    }
    const dead = $('#death')
    dead.hidden = !p.dead
    if (p.dead && this.lastDeath !== num(p.dead)) {
      dead.innerHTML = `<b>被 <em>${esc(s.players[p.killer]?.name || '场外')}</em> 消灭</b><div><strong>${num(p.dead)}</strong> 秒后重生</div>${act('change', key('H') + ' 切换英雄', 'hint')}`
    }
    this.lastDeath = num(p.dead)
    const info = $('#info')
    text(
      info,
      p.dead || guide || status || p.recent > 0 || p.reload
        ? ''
        : unlocked
          ? '拖动转向 · 点击战场锁定鼠标'
          : t < 8
            ? s.training
              ? '训练机将自动重生　·　F1 技能　·　H 换英雄　·　Esc 菜单'
              : (s.mode ? '靠近核心' : '前往 A 点') + '　·　H 切换英雄　·　Esc 菜单'
            : ''
    )
    $('#scores').hidden = !showBoard
    if (showBoard && this.nextBoard <= t) {
      $('#score-table').innerHTML = board(s, p)
      drawTeamMap($('.score-map canvas'), s, p, this.signals)
      this.nextBoard = t + 0.17
    }
  }
}
