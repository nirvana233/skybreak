import { R, W, D } from './arena.js'
import { heroes } from './data.js'

// The scoreboard map is always oriented with home at the bottom. It shows the
// team's position, the objective, and the same pickup timers as the 3D scene.
export function drawTeamMap(canvas, s, player, signals) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width,
    h = canvas.height
  ctx.save()
  ctx.setTransform(w / (W * 2), 0, 0, h / (D * 2), w / 2, h / 2)
  if (player.team) ctx.rotate(Math.PI)
  const rect = (x, z, dx, dz, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x - dx * 0.5, z - dz * 0.5, dx, dz)
  }
  const ring = (x, z, r, color, width = 0) => {
    ctx.beginPath()
    ctx.arc(x, z, r, 0, 2 * Math.PI)
    if (width) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  rect(0, 0, W * 2, D * 2, '#112445')
  for (let n = -5; n <= 5; n++) {
    rect(n * 5, 0, 0.075, D * 2, '#1c3356')
    rect(0, n * 5, W * 2, 0.075, '#1c3356')
  }
  const dir = player.team ? -1 : 1
  if (!s.training) {
    rect(0, dir * 22.5, 36, 7, '#1b4e73')
    rect(0, -dir * 22.5, 36, 7, '#4d2842')
    if (s.mode) rect(0, 0, 0.46, 33.2, '#4ba9c7')
  }
  for (const b of s.arena.boxes) {
    if (b.b > 0 && b.type === 'arch') continue
    const deck = b.type === 'deck'
    rect(b.x, b.z, b.w, b.d, deck ? '#51749b' : b.h > 2.3 ? '#97aac7' : '#7186a5')
    rect(b.x, b.z, b.w - 0.21, b.d - 0.21, deck ? '#294565' : b.h > 2.3 ? '#607ca2' : '#3f5d85')
  }
  for (const r of s.arena.ramps) {
    rect(r.x, r.z, r.w, r.d, '#243d5d')
    for (let j = 1; j < 6; j++) rect(r.x, r.z + (j / 6 - 0.5) * r.d, r.w * 0.8, 0.12, '#7186a5')
  }
  for (const pad of s.arena.pads) ring(pad.x, pad.z, 0.86, '#6df8ff', 0.22)
  for (const item of s.arena.packs) {
    const tint = item.timer ? '#69889a' : '#6dffc5'
    rect(item.x, item.z, 0.54, 1.9, tint)
    rect(item.x, item.z, 1.9, 0.54, tint)
  }
  if (!s.training) {
    const tint = s.owner === -1 ? '#ffbf66' : s.owner === player.team ? '#48dcff' : '#ff6078'
    ring(0, s.core, R, tint + '25')
    ring(0, s.core, R, tint, 0.22)
    ctx.save()
    ctx.translate(0, s.core)
    if (player.team) ctx.rotate(Math.PI)
    ctx.fillStyle = tint
    ctx.font = '900 2.65px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(s.mode ? '◆' : 'A', 0, 0.97)
    ctx.restore()
  }
  for (const e of signals) {
    if (e.kind === 'group') ring(e.x, e.z, 1.9 + 0.48 * Math.sin(s.clock * 7), '#ffb844', 0.32)
  }
  for (const q of s.players) {
    if (q.team !== player.team) continue
    ctx.save()
    ctx.translate(q.x, q.z)
    ctx.rotate(-q.yaw)
    const color = q === player ? '#ffe388' : q.hp < 0.34 * heroes[q.hero].hp ? '#69ffb5' : '#48e4ff'
    if (q.dead) {
      ring(0, 0, 0.88, '#879cbc', 0.24)
    } else {
      ring(0, 0, 1.24, '#071b34')
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, -1.85)
      ctx.lineTo(1.04, 0.88)
      ctx.lineTo(0, 0.42)
      ctx.lineTo(-1.04, 0.88)
      ctx.closePath()
      ctx.fill()
      if (q === player) ring(0, 0, 1.76, color, 0.16)
    }
    ctx.restore()
  }
  ctx.restore()
}
