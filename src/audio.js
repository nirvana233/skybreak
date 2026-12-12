// SKYBREAK • Original Web Audio score and sound design. All times are in seconds.
let ctx, config, noise, waves, master, music, ambience, effects, melody, activeTrack
let mode = 'menu',
  stage = 0,
  nextStep = 0,
  step = 0,
  ended = false
const last = new Map()
const pitch = midi => 440 * 2 ** ((midi - 69) / 12)
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const connected = (node, dest) => {
  node.connect(dest)
  return node
}
function gain(dest, value = 1) {
  const node = connected(ctx.createGain(), dest)
  node.gain.value = value
  return node
}
function stereo(dest, pan) {
  if (!pan || !ctx.createStereoPanner) return dest
  const node = connected(ctx.createStereoPanner(), dest)
  node.pan.value = clamp(pan, -1, 1)
  return node
}
function filter(dest, type, frequency, Q = 0.67) {
  const node = connected(ctx.createBiquadFilter(), dest)
  node.type = type
  node.frequency.value = frequency
  node.Q.value = Q
  return node
}

// Filtered, asymmetric reflections give the melodic layers depth while keeping
// the attack of hit markers and movement cues dry and distinct.
function space(dest) {
  const input = gain(dest)
  for (const [seconds, pan, send, repeat] of [
    [0.167, -0.69, 0.14, 0.32],
    [0.273, 0.69, 0.115, 0.39]
  ]) {
    const output = gain(stereo(dest, pan), send)
    const damp = filter(filter(output, 'highpass', 205), 'lowpass', 2950)
    const delay = connected(ctx.createDelay(0.5), damp)
    delay.delayTime.value = seconds
    input.connect(delay)
    damp.connect(gain(delay, repeat))
  }
  return input
}
function timbre(harmonics) {
  return ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), Float32Array.of(0, ...harmonics))
}
function configure() {
  const limiter = connected(ctx.createDynamicsCompressor(), ctx.destination)
  limiter.threshold.value = -11
  limiter.ratio.value = 9
  limiter.knee.value = 7
  limiter.attack.value = 0.003
  limiter.release.value = 0.13
  const level = config.muted || document.hidden ? 0 : clamp(config.volume, 0, 100) * 0.011
  master = gain(filter(filter(limiter, 'highpass', 34), 'lowpass', 12300), level)
  effects = gain(master)
  ambience = space(master)
  music = gain(master, 0)
  melody = space(music)
  waves = {
    // Small sets of low harmonics keep the sustained layers soft on headphones.
    veil: timbre([1, 0.24, 0.15, 0.065, 0.041, 0.012]),
    brass: timbre([1, 0.53, 0.32, 0.23, 0.116, 0.048, 0.025]),
    keys: timbre([1, 0.26, 0.088, 0.02, 0.027]),
    bass: timbre([1, 0.38, 0.14, 0.042]),
    reed: timbre([1, 0.12, 0.37, 0.11, 0.093, 0.03, 0.032]),
    pluck: timbre([1, 0.49, 0.22, 0.073, 0.086, 0.03, 0.014, 0.013]),
    glass: timbre([1, 0.02, 0.08, 0, 0.015, 0, 0.026])
  }
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const array = noise.getChannelData(0)
  for (let i = 0; i < array.length; i++) array[i] = Math.random() * 2 - 1
  document.addEventListener('visibilitychange', () => {
    mix()
    if (!document.hidden) schedule()
  })
  setInterval(schedule, 125)
}
export function audio(p) {
  config = p
  try {
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      ctx = new Audio({ latencyHint: 'interactive' })
      configure()
    }
    mix()
    if (ctx.state !== 'running')
      ctx
        .resume()
        .then(schedule)
        .catch(() => {})
    else schedule()
  } catch {
    /* Leave the game playable if Web Audio is unavailable. */
  }
}
export function mix() {
  if (!master) return
  const now = ctx.currentTime
  master.gain.setTargetAtTime(
    config.muted || document.hidden ? 0 : clamp(config.volume, 0, 100) * 0.011,
    now,
    0.018
  )
  music.gain.setTargetAtTime(clamp(config.music, 0, 100) * 0.01, now, 0.065)
}
function fadeTrack(seconds) {
  if (!activeTrack) return
  const track = activeTrack
  activeTrack = null
  const now = ctx.currentTime
  track.gain.cancelScheduledValues(now)
  track.gain.setTargetAtTime(0, now, seconds * 0.23)
  setTimeout(() => track.disconnect(), 1000 * (seconds + 0.1))
}
export function soundtrack(value, map = config?.map) {
  fadeTrack(0.65)
  mode = value
  stage = map === 1 || map === 2 ? map : 0
  ended = false
  nextStep = step = 0
  last.clear()
  schedule()
}

// One gain envelope per voice. An optional sustain gives the orchestral notes
// a body, while short percussive sounds fall away immediately after the peak.
function envelope(dest, start, length, level, attack, hold) {
  const amp = gain(dest, 0)
  const p = amp.gain
  p.setValueAtTime(0, start)
  p.linearRampToValueAtTime(level, start + attack)
  if (hold) p.linearRampToValueAtTime(level * 0.78, start + attack + hold)
  p.exponentialRampToValueAtTime(0.00004, start + length)
  return amp
}
function tone(dest, start, from, to, len, level, type = 'sine', attack = 0.004, hold = 0) {
  const osc = ctx.createOscillator()
  if (waves[type]) osc.setPeriodicWave(waves[type])
  else osc.type = type
  osc.frequency.setValueAtTime(from, start)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + len)
  osc.connect(envelope(dest, start, len, level, attack, hold))
  osc.start(start)
  osc.stop(start + len + 0.004)
}
function air(dest, start, from, to, len, level, attack = 0.004, Q = 0.9, kind = 'bandpass') {
  const node = ctx.createBufferSource()
  node.buffer = noise
  node.loop = true
  const eq = filter(envelope(dest, start, len, level, attack, 0), kind, from, Q)
  eq.frequency.setValueAtTime(from, start)
  eq.frequency.exponentialRampToValueAtTime(to, start + len)
  node.connect(eq)
  node.start(start, Math.random())
  node.stop(start + len + 0.004)
}

// Common voicings and the same ascending fourth connect the two arrangements.
// Each row is bass, inner voices and a high colour note, in MIDI pitches.
const chords = {
  e: [40, 52, 59, 64, 67, 74],
  c: [36, 52, 55, 60, 67, 74],
  g: [31, 50, 55, 59, 62, 69],
  d: [38, 50, 57, 62, 66, 76],
  a: [33, 52, 57, 60, 64, 71],
  b: [35, 50, 54, 59, 62, 69],
  s: [35, 51, 57, 59, 66, 71],
  h: [35, 52, 55, 59, 64, 74]
}
const form = 'ecgdecddebagache' + 'ecgdegcdacgebcds'
// Phrases are eighth-note offset, pitch, and length. Rest bars make room for
// the ostinato, which is passed between the upper keys and viola-like pulse.
const phrases = [
  [
    [0, 64, 2.4],
    [3, 71, 1.3],
    [5, 74, 2.5]
  ],
  [
    [0, 76, 4.6],
    [6, 74, 1.2]
  ],
  [
    [0, 71, 2.3],
    [3, 67, 1.2],
    [5, 69, 2.2]
  ],
  [[0, 66, 4.8]],
  [
    [0, 64, 2],
    [2, 67, 1],
    [3, 71, 2.6],
    [6, 74, 1.6]
  ],
  [
    [0, 72, 2.6],
    [3, 71, 1.4],
    [5, 67, 2.1]
  ],
  [
    [0, 69, 4],
    [5, 66, 1.1],
    [6, 62, 1.3]
  ],
  [],
  [
    [1, 64, 1.5],
    [3, 67, 1.7],
    [5, 71, 2.1]
  ],
  [
    [0, 69, 3.5],
    [4, 66, 2.5]
  ],
  [
    [0, 64, 1.2],
    [2, 69, 2],
    [4, 72, 2],
    [6, 76, 1.7]
  ],
  [[0, 74, 5.5]],
  [
    [0, 72, 3],
    [4, 71, 1.3],
    [6, 69, 1.4]
  ],
  [
    [0, 67, 4],
    [5, 64, 1.9]
  ],
  [
    [0, 59, 2.2],
    [3, 64, 3.8]
  ],
  []
]
const reply = [
  [
    [0, 76, 3],
    [4, 74, 1.6],
    [6, 71, 1.4]
  ],
  [
    [0, 72, 4],
    [5, 67, 2.2]
  ],
  [
    [0, 71, 4.2],
    [6, 69, 1.4]
  ],
  [[0, 66, 4.4]],
  [
    [0, 64, 1.4],
    [2, 67, 1.5],
    [4, 71, 1.6],
    [6, 76, 1.6]
  ],
  [
    [0, 74, 4.3],
    [5, 71, 2]
  ],
  [
    [0, 72, 3.5],
    [4, 67, 2.1]
  ],
  [[0, 69, 4.2]],
  [
    [1, 69, 1.4],
    [3, 72, 2.1],
    [6, 76, 1.3]
  ],
  [
    [0, 79, 3.9],
    [5, 76, 1.8]
  ],
  [
    [0, 74, 4.2],
    [6, 71, 1.4]
  ],
  [
    [0, 67, 3],
    [4, 64, 3]
  ],
  [
    [0, 66, 2.8],
    [4, 62, 2.1]
  ],
  [
    [0, 64, 2.5],
    [3, 67, 1.5],
    [5, 72, 2.2]
  ],
  [
    [0, 69, 2.3],
    [3, 66, 3.1]
  ],
  [
    [0, 63, 4.1],
    [6, 59, 1]
  ]
]
function pad(out, start, chord, tick, menu) {
  const width = tick * 8
  for (let j = 1; j <= 4; j++) {
    const f = pitch(chord[j]),
      dest = stereo(out, j % 2 ? -0.58 : 0.58)
    tone(
      dest,
      start,
      f,
      f * (j % 2 ? 1.001 : 0.999),
      width * 1.48,
      menu ? 0.08 : 0.047,
      'veil',
      width * 0.26,
      width * 0.51
    )
    if (menu)
      tone(
        stereo(out, j % 2 ? 0.42 : -0.42),
        start + 0.026,
        f * 1.004,
        f * 0.997,
        width * 1.6,
        0.04,
        'sine',
        width * 0.31,
        width * 0.49
      )
  }
  if (menu) tone(out, start, pitch(chord[0]), pitch(chord[0]), width * 1.24, 0.19, 'bass', 0.18, width * 0.59)
}
function rhythm(out, start, bar, n, c, tick) {
  const fill = bar % 8 === 7,
    drop = bar === 15 || bar === 31
  if (drop && n > 3) return
  const kick = n === 0 || n === 4 || (n === 3 && bar % 2 === 1) || (n === 7 && bar % 2 === 0)
  if (kick) {
    tone(out, start, 134, 44, 0.32, 0.36, 'sine', 0.002)
    air(out, start, 1700, 540, 0.06, 0.11)
  }
  if (n === 2 || n === 6 || (fill && n === 7)) {
    tone(out, start, 205, 144, 0.16, 0.145, 'triangle')
    air(out, start, 2900, 1100, 0.22, 0.29)
    air(stereo(out, 0.21), start + 0.018, 3500, 1700, 0.18, 0.16)
  }
  if (n % 2 !== 0 || bar % 4 === 3) {
    air(stereo(out, n % 4 === 1 ? -0.4 : 0.34), start, 6400, 4000, n === 7 ? 0.15 : 0.068, 0.081, 0.003, 1.28)
  }
  if (fill && n >= 6) air(out, start + tick * 0.5, 4200, 1850, 0.14, 0.105)
  if (n !== 2 && n !== 6) {
    const f = pitch(c[0] + (n === 5 ? 12 : 0))
    tone(out, start + (kick ? 0.046 : 0), f, f, tick * 1.62, 0.22, 'bass', 0.013, tick * 0.31)
  }
}
// SOLARIS. A half-step and an augmented second announce the E Phrygian
// dominant melody. The second pass shifts the lead from reed to plucked steel.
const sunChords = {
  E: [40, 52, 59, 64, 68, 71],
  F: [41, 53, 57, 60, 65, 69],
  D: [38, 50, 57, 62, 65, 69],
  A: chords.a
}
const sunForm = 'EEFEDFAEAAFEDFEE'
const sunTheme = [
  [
    [0, 64, 1.4],
    [2, 65, 0.68],
    [3, 68, 2],
    [6, 71, 1.7]
  ],
  [
    [0, 76, 3.1],
    [4, 74, 1.35],
    [6, 71, 1.6]
  ],
  [
    [0, 72, 2],
    [3, 69, 2.3],
    [6, 65, 1.5]
  ],
  [
    [0, 68, 3.5],
    [5, 64, 1.9]
  ],
  [],
  [
    [3, 65, 1],
    [5, 69, 1.5],
    [7, 72, 0.85]
  ],
  [
    [0, 76, 3.8],
    [5, 72, 1.1],
    [7, 69, 0.76]
  ],
  [
    [0, 68, 2.3],
    [3, 65, 0.72],
    [4, 64, 2.8]
  ],
  [
    [0, 69, 3.6],
    [5, 71, 1.3],
    [7, 72, 0.77]
  ],
  [
    [0, 76, 2.2],
    [3, 81, 1.7],
    [6, 76, 1.7]
  ],
  [
    [0, 77, 2.4],
    [3, 72, 1.5],
    [6, 69, 1.6]
  ],
  [[0, 71, 4.9]],
  [
    [0, 69, 2.4],
    [3, 65, 1.3],
    [5, 62, 2.4]
  ],
  [
    [0, 60, 3.2],
    [5, 65, 2.4]
  ],
  [
    [0, 68, 2.4],
    [3, 71, 1.6],
    [5, 65, 0.78],
    [6, 64, 1.8]
  ],
  []
]
function solarWind(out, start, tick, bar) {
  const side = bar % 8 === 0 ? -0.62 : 0.62
  const inlet = stereo(out, side),
    exit = stereo(out, -side)
  // Wind passes through two bands. The solar array slowly sweeps into pitch.
  air(inlet, start, 410, 1280, tick * 17, 0.102, tick * 4, 0.67)
  air(exit, start + tick * 2, 1850, 620, tick * 19, 0.067, tick * 6, 1.52)
  const f = pitch(52)
  tone(exit, start, f * 0.855, f, tick * 8, 0.052, 'sine', tick * 1.7, tick * 1.5)
  tone(inlet, start + tick * 4, f * 0.998, f * 1.001, tick * 12, 0.049, 'veil', tick * 1.8, tick * 4)
  // A short pair of motor harmonics suggests the mirrors changing angle.
  for (const offset of [6, 7.5]) {
    tone(exit, start + offset * tick, f * 3.035, f * 3, tick * 2, 0.039, 'glass', 0.034)
  }
}
function solar(out, start, index, tick) {
  const bar = Math.floor(index / 8) % 32,
    n = index % 8
  const section = bar % 16,
    c = sunChords[sunForm[section]],
    reprise = bar >= 16
  if (n === 0) {
    pad(out, start, c, tick, false)
    if (bar % 4 === 0) solarWind(out, start, tick, bar)
  }
  rhythm(out, start, bar, n, c, tick)
  if (section === 15 && n > 3) return
  const accent = n === 0 || n === 3 || n === 6
  if (accent) {
    const f = pitch(c[n === 3 ? 2 : 1])
    tone(stereo(out, -0.26), start, f * 1.3, f, 0.27, 0.109, 'triangle', 0.003)
    air(stereo(out, 0.38), start + tick * 0.51, 4190, 2130, 0.117, 0.084, 0.011, 1.14)
  }
  const place = stereo(out, n % 2 ? -0.4 : 0.39)
  const offset = [1, 2, 3, 2, 4, 3, 2, 5][(n + (reprise ? 3 : 0)) % 8]
  const f = pitch(c[offset])
  tone(place, start + 0.018, f * 1.005, f, tick * 2.2, accent ? 0.109 : 0.065, 'pluck', 0.008)
  for (const [when, note, duration] of sunTheme[section]) {
    if (when !== n) continue
    const lead = pitch(note),
      len = duration * tick
    if (reprise) {
      tone(out, start, lead * 1.008, lead, len + 0.52, 0.134, 'pluck', 0.007, len * 0.17)
      tone(
        stereo(out, 0.31),
        start + 0.015,
        lead * 0.499,
        lead * 0.501,
        len + 0.38,
        0.082,
        'reed',
        0.054,
        len * 0.47
      )
    } else {
      tone(out, start, lead * 0.981, lead * 1.002, len + 0.51, 0.11, 'reed', 0.045, len * 0.58)
      tone(stereo(out, -0.29), start + 0.022, lead * 0.5, lead * 0.5, len + 0.26, 0.079, 'pluck', 0.006)
    }
  }
}
// Map colours are part of the arrangement and follow the music slider.
function scenery(out, start, chord, tick, bar) {
  const left = bar % 8 === 0
  const host = stereo(out, left ? -0.62 : 0.62)
  if (stage) {
    // Interlocking crystal harmonics across a long reflection.
    for (const [j, voice] of [3, 5, 4].entries()) {
      const f = pitch(chord[voice] + 12)
      const at = start + tick * (0.5 + j * 1.5)
      tone(
        j === 1 ? stereo(out, left ? 0.44 : -0.44) : host,
        at,
        f,
        f * 1.001,
        tick * 5,
        0.049,
        'glass',
        0.029
      )
      tone(host, at + 0.032, f * 2.003, f * 1.997, tick * 3, 0.018, 'sine', 0.012)
    }
  } else {
    // Ocean swells and a mellow distant answer to the brass motif.
    air(host, start, 550, 1800, tick * 9, 0.073, tick * 3, 0.7)
    const f = pitch(chord[2])
    tone(host, start + tick, f * 0.984, f, tick * 7, 0.069, 'veil', tick * 1.2, tick * 2.5)
  }
}
function arrange(out, start, index, tick, menu) {
  if (!menu && stage === 2) return solar(out, start, index, tick)
  const bar = Math.floor(index / 8) % 32,
    n = index % 8,
    chord = chords[form[bar]]
  const reprise = Math.floor(index / 256) % 2 === 1
  if (n === 0) {
    pad(out, start, chord, tick, menu)
    if (!menu && bar % 4 === 0) scenery(out, start, chord, tick, bar)
    if (bar % 8 === 0) {
      air(stereo(out, 0.21), start, 5800, 900, tick * 6, 0.089, 0.091)
      tone(out, start, 99, 39, 0.81, menu ? 0.18 : 0.24, 'sine', 0.012)
    }
  }
  if (!menu) rhythm(out, start, bar, n, chord, tick)
  else if (bar >= 8 && n === 0) tone(out, start, 78, 49, 0.68, 0.12, 'sine', 0.018)
  const line = bar < 16 ? phrases[bar] : reply[bar - 16]
  for (const [offset, midi, duration] of line) {
    if (offset !== n) continue
    // In combat use occasional lower fragments, leaving the alert register open.
    if (!menu && (bar % 8 < 4 || n > 4)) continue
    const f = pitch(midi + (menu ? 0 : -12)),
      len = duration * tick
    tone(
      out,
      start,
      f * 0.995,
      f,
      len + 0.55,
      menu ? 0.139 : 0.088,
      'brass',
      menu ? 0.105 : 0.044,
      len * 0.58
    )
    tone(
      stereo(out, -0.22),
      start + 0.026,
      f * 1.004,
      f,
      len + 0.43,
      menu ? 0.062 : 0.042,
      'sine',
      0.08,
      len * 0.5
    )
  }
  const part = menu ? [1, 3, 4, 2, 5, 4, 3, 2] : [1, 2, 3, 2, 1, 4, 3, 5]
  if ((menu && bar < 8 && n % 2 === 1) || (!menu && bar % 8 === 7 && n > 5)) return
  const at = part[(n + (bar % 4 === 3 ? 2 : 0) + (reprise ? 3 : 0)) % 8]
  const f = pitch(chord[at] + (menu ? 12 : 0))
  const place = stereo(out, n % 2 ? 0.34 : -0.38)
  const accent = n % 4 === 0 ? 1.1 : n % 2 === 1 ? 0.77 : 0.94
  const swung = n % 2 === 1 ? start + 0.012 : start
  tone(
    place,
    swung,
    f,
    f,
    tick * (menu ? 4.8 : 1.97),
    (menu ? 0.063 : 0.096) * accent,
    menu ? 'keys' : 'veil',
    0.011
  )
  if (menu && n === 4 && bar % 2 === 1)
    tone(place, start + tick * 0.5, f * 0.5, f * 0.5, tick * 5, 0.052, 'glass', 0.017)
}
function schedule() {
  if (
    !ctx ||
    ctx.state !== 'running' ||
    document.hidden ||
    ended ||
    config.muted ||
    !config.volume ||
    !config.music
  )
    return
  const now = ctx.currentTime,
    menu = mode === 'menu',
    tick = 30 / (menu ? 88 : stage === 2 ? 128 : 132)
  if (!activeTrack) {
    activeTrack = gain(melody, 0)
    activeTrack.gain.setTargetAtTime(menu ? 1.12 : 1.04, now, 0.2)
  }
  // Look ahead far enough to ride out map compilation and slow render frames.
  if (!nextStep) nextStep = now + 0.04
  if (nextStep < now) {
    const skip = Math.ceil((now - nextStep + 0.025) / tick)
    nextStep += skip * tick
    step += skip
  }
  while (nextStep < now + 1.35) {
    arrange(activeTrack, nextStep, step, tick, menu)
    nextStep += tick
    step++
  }
}

// Prevent stacked area ticks, repeated pointer events and coalesced network
// events from becoming a single loud burst. Local actions have their own lane.
const gaps = {
  over: 0.072,
  click: 0.04,
  heal: 0.29,
  hurt: 0.096,
  hit: 0.052,
  crit: 0.06,
  blast: 0.1,
  rain: 0.14,
  frost: 0.13,
  mark: 0.1,
  ultimate: 0.36,
  kill: 0.11,
  foot: 0.12,
  point: 0.3,
  ready: 0.3
}
function limited(key, now, spacing) {
  if (now - (last.get(key) ?? -1) < spacing) return true
  last.set(key, now)
  return false
}
const fanfares = {
  ready: [76, 83],
  point: [69, 74, 78],
  start: [59, 64, 67, 71],
  win: [67, 71, 74, 76, 79, 83],
  lose: [67, 64, 62, 59, 52],
  revive: [64, 71, 76, 79, 83]
}
const spacious = new Set([
  ...Object.keys(fanfares),
  'select',
  'kill',
  'down',
  'ultimate',
  'heal',
  'mark',
  'meteor',
  'shield'
])
export function sound(id, v = 1, pan = 0) {
  if (!ctx || config.muted || !config.volume || ctx.state === 'closed' || document.hidden || !(v > 0)) return
  const start = ctx.currentTime
  const shot = id.startsWith('shot'),
    far = v < 0.6
  if (limited(id + (far ? 'Far' : ''), start, gaps[id] ?? (shot ? 0.058 : 0.042))) return
  if (shot && far && limited('distantFire', start, 0.033)) return
  if (id === 'win' || id === 'lose') {
    ended = true
    fadeTrack(0.42)
  }
  const dest = stereo(spacious.has(id) ? ambience : effects, pan)
  const volume = clamp(v, 0, 1) * (far ? 0.73 : 1)
  const t = (a, b, len, level, type = 'sine', delay = 0, attack = 0.004) =>
    tone(dest, start + delay, a, b, len, level * volume, type, attack)
  const n = (a, b, len, level, delay = 0, attack = 0.003, Q = 0.9) =>
    air(dest, start + delay, a, b, len, level * volume, attack, Q)
  const bell = (f, len, level, delay = 0) => t(f, f, len, level, 'glass', delay, 0.008)
  const glint = (notes, space, len, level) => notes.forEach((m, j) => bell(pitch(m), len, level, j * space))
  if (shot) {
    const r = 0.965 + Math.random() * 0.07
    // Each focus has a different transient and decay envelope.
    switch (id) {
      case 'shot0':
        t(233 * r, 64, 0.138, 0.29, 'bass')
        t(825 * r, 226, 0.088, 0.118, 'triangle')
        n(3800, 550, 0.135, 0.204)
        break
      case 'shot1':
        t(139 * r, 41, 0.48, 0.405, 'bass')
        t(411 * r, 77, 0.196, 0.16, 'brass')
        n(2300, 142, 0.38, 0.43)
        n(1150, 260, 0.42, 0.21, 0.038)
        break
      case 'shot2':
        t(372 * r, 115, 0.198, 0.22, 'veil')
        t(584 * r, 800, 0.18, 0.094)
        n(2400, 1050, 0.107, 0.17)
        break
      case 'shot3':
        t(300 * r, 73, 0.26, 0.28, 'brass')
        n(5800, 480, 0.235, 0.23)
        t(1630 * r, 460, 0.42, 0.126, 'sine', 0.015)
        t(970 * r, 495, 0.31, 0.09, 'glass', 0.038)
        break
      case 'shot4':
        n(1350 * r, 590, 0.185, 0.32)
        n(4950 * r, 1860, 0.23, 0.127)
        t(156 * r, 83, 0.154, 0.174, 'bass')
        break
      case 'shot5':
        t(167 * r, 59, 0.23, 0.32, 'bass')
        t(493 * r, 670, 0.22, 0.115, 'keys', 0.013)
        n(3200, 1960, 0.13, 0.155)
        break
    }
    return
  }
  if (fanfares[id]) {
    const long = ended || id === 'revive'
    fanfares[id].forEach((m, j, notes) => {
      const f = pitch(m),
        at = j * (long ? 0.155 : 0.095),
        len = j === notes.length - 1 ? (long ? 2.2 : 1.22) : 0.73
      bell(f, len, 0.16, at)
      t(f / 2, f / 2, len + 0.19, 0.19, 'veil', at, 0.026)
      if (long) t(f * 0.249, f * 0.25, len + 0.44, 0.22, 'brass', at, 0.054)
    })
    return
  }
  switch (id) {
    case 'over':
      t(645, 705, 0.068, 0.056)
      break
    case 'ping':
      bell(782, 0.2, 0.124)
      bell(1174, 0.28, 0.096, 0.075)
      break
    case 'click':
      n(2400, 680, 0.064, 0.14)
      bell(740, 0.15, 0.109)
      bell(990, 0.19, 0.071, 0.042)
      break
    case 'select':
      n(2700, 330, 0.33, 0.18)
      t(296, 594, 0.335, 0.153, 'keys', 0.02)
      bell(880, 0.42, 0.08, 0.091)
      break
    case 'reload':
      n(2880, 735, 0.15, 0.21)
      n(600, 2700, 0.23, 0.16, 0.112)
      t(207, 312, 0.29, 0.113, 'bass')
      break
    case 'loaded':
      t(723, 550, 0.107, 0.12)
      bell(987, 0.27, 0.113, 0.062)
      break
    case 'hit':
      t(1040, 776, 0.084, 0.125)
      n(1950, 970, 0.097, 0.14)
      break
    case 'crit':
      bell(1250, 0.163, 0.15)
      bell(1666, 0.145, 0.074, 0.024)
      n(2550, 1100, 0.089, 0.161)
      break
    case 'hurt':
      t(166, 59, 0.29, 0.251, 'bass')
      n(1260, 142, 0.26, 0.33)
      break
    case 'kill':
      glint([76, 79, 83], 0.059, 0.4, 0.154)
      t(247, 494, 0.29, 0.163, 'keys')
      break
    case 'down':
      t(349, 44, 1.25, 0.205, 'veil')
      t(104, 44, 1.35, 0.38)
      n(730, 205, 1, 0.24)
      break
    case 'foot': {
      const f = 92 + Math.random() * 35
      n(420, 188, 0.18, 0.33)
      t(f, 59, 0.105, 0.138)
      n(2800, 917, 0.087, 0.071, 0.03)
      break
    }
    case 'jump':
      n(287, 1410, 0.4, 0.26, 0, 0.044)
      t(116, 210, 0.28, 0.097, 'bass')
      break
    case 'heal':
      glint([71, 76], 0.08, 0.42, 0.119)
      n(810, 1830, 0.39, 0.061, 0, 0.029)
      break
    case 'dash':
      n(395, 2490, 0.47, 0.32, 0, 0.071)
      t(402, 69, 0.46, 0.203, 'triangle')
      break
    case 'blast':
      t(149, 36, 0.62, 0.455, 'bass')
      n(2540, 139, 0.84, 0.54)
      t(634, 153, 0.28, 0.125, 'veil')
      break
    case 'frost':
      n(4720, 1445, 0.53, 0.29)
      t(420, 111, 0.44, 0.173, 'keys')
      glint([86, 81, 79], 0.052, 0.42, 0.093)
      break
    case 'mark':
      t(370, 740, 0.26, 0.146, 'keys')
      bell(1108, 0.49, 0.12, 0.071)
      break
    case 'meteor':
      n(401, 1833, 0.69, 0.32, 0, 0.147)
      t(184, 760, 0.67, 0.167, 'veil')
      break
    case 'rain':
      n(2150, 180, 0.51, 0.41)
      t(192, 43, 0.48, 0.292, 'bass')
      bell(659, 0.33, 0.092, 0.041)
      break
    case 'shield':
      t(124, 247, 0.72, 0.26, 'veil')
      bell(370, 0.8, 0.176, 0.042)
      n(1420, 544, 0.52, 0.23)
      break
    case 'speed':
      n(652, 3300, 0.49, 0.21, 0, 0.121)
      glint([64, 71, 76], 0.086, 0.35, 0.136)
      break
    case 'ultimate':
      t(64, 219, 0.89, 0.285, 'brass')
      n(440, 2270, 0.77, 0.33, 0, 0.145)
      t(159, 44, 1.09, 0.38, 'bass', 0.34)
      glint([64, 71, 76], 0.11, 0.88, 0.117)
      break
  }
}
