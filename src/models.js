import * as T from 'three'
import { barrierMaterial } from './holograms.js'
import { PI, TAU, group, Parts, mesh, texture, radial, sprite, basic, vec } from './mesh.js'
import { heroes } from './data.js'
import { ground } from './arena.js'
const pearl = 0xf4f6ff,
  ivory = 0xfffdf5,
  slate = 0x455373,
  iron = 0x657793,
  carbon = 0x121c32,
  black = 0x080d1b,
  chrome = 0xa6c1d3,
  red = 0xfb5a18
const palette = [
  [0xff641c, pearl, 0x32edff],
  [0xffb516, 0x32416a, 0xffad32],
  [0x00a785, 0xebfff9, 0x46ffd2],
  [0x9446d2, 0x332657, 0xff73ff],
  [0x1675d2, 0xedfaff, 0x67ecff],
  [0xff206c, 0xede8eb, 0xff63ba]
]
function buildSuit(scene, mats, hero, foe) {
  const root = group(scene),
    body = group(root)
  const heavy = hero % 3 === 1,
    med = hero % 3 === 2
  const team = foe ? 0xff2446 : 0x00bbff,
    light = foe ? 0xff5c64 : 0x46eeff
  const [color, shell, glow] = palette[hero]
  const chest = group(body, 0, 1.06, 0)
  const length = group(chest, 0, -1.06, 0)
  const wrists = group(length, 0, 1.23, -0.078)
  const focus = group(wrists, 0, -1.23, 0.078)
  const projector = new Parts(focus, mats, 0.25)
  const torso = new Parts(length, mats, 0.27)
  torso.orb(carbon, 0, 1.13, 0, 0.33, 0.44, 0.22)
  torso.orb(shell, 0, 1.29, 0.005, 0.404, 0.285, 0.251)
  torso.box(slate, 0, 1.01, 0, 0.48, 0.26, 0.42, 0.08)
  for (const side of [-1, 1]) {
    torso.box(team, 0.16 * side, 1.295, -0.212, 0.32, 0.18, 0.126, 0.05, 0, side * -0.29, 0.23 * side)
    torso.box(chrome, 0.29 * side, 0.93, 0.038, 0.14, 0.22, 0.33, 0.045, 0, 0, 0.24 * side)
    torso.box(carbon, 0.31 * side, 0.895, 0.029, 0.12, 0.1, 0.33, 0.028)
    torso.box(shell, 0.25 * side, 1.28, 0.176, 0.16, 0.32, 0.16, 0.05)
    torso.box(light, 0.25 * side, 1.29, 0.27, 0.046, 0.215, 0.02, 0, 0, 0, 0, 'lit')
    torso.box(
      shell,
      0.44 * side,
      1.33,
      0.018,
      heavy ? 0.47 : 0.238,
      heavy ? 0.4 : 0.223,
      0.41,
      0.083,
      0,
      0,
      side * -0.34
    )
    torso.box(
      team,
      0.49 * side,
      1.37,
      -0.12,
      heavy ? 0.42 : 0.21,
      heavy ? 0.29 : 0.15,
      0.2,
      0.057,
      0,
      0,
      side * -0.34
    )
    torso.box(light, 0.51 * side, 1.38, -0.23, 0.138, 0.03, 0.04, 0, 0, 0, side * -0.34, 'lit')
    torso.orb(carbon, 0.42 * side, 1.19, -0.05, 0.121, 0.218, 0.13, 10, 0.2)
    torso.orb(iron, 0.415 * side, 1.065, -0.09, 0.118, 0.11, 0.126, 8)
    const armX = side > 0 ? 0.32 : -0.21
    projector.box(
      shell,
      armX,
      1.175,
      side > 0 ? -0.29 : -0.38,
      0.207,
      0.217,
      side > 0 ? 0.43 : 0.62,
      0.076,
      0.44,
      side > 0 ? 0.34 : -0.67
    )
    projector.orb(carbon, side > 0 ? 0.26 : -0.031, 1.235, side > 0 ? -0.485 : -0.593, 0.103, 0.11, 0.13, 8)
    if (hero === 0) {
      torso.box(shell, side * 0.33, 1.51, 0.25, 0.145, 0.75, 0.27, 0.046, 0.43, 0.14 * side, -0.65 * side)
      torso.box(color, side * 0.435, 1.69, 0.325, 0.132, 0.23, 0.26, 0.025, 0.43, 0.14 * side, -0.65 * side)
      torso.cyl(iron, side * 0.21, 1.16, 0.34, 0.12, 0.37, 0.158, 10, 0.43)
      torso.cyl(glow, side * 0.21, 1.005, 0.264, 0.13, 0.064, 0.125, 10, 0.43, 0, 'lit')
    }
    if (heavy) {
      torso.box(color, side * 0.56, 1.46, 0.06, 0.33, 0.36, 0.51, 0.08, 0, 0, side * -0.2)
      torso.box(carbon, side * 0.46, 1.39, 0.27, 0.32, 0.41, 0.24, 0.061, -0.23)
      torso.box(team, side * 0.44, 1.44, 0.39, 0.253, 0.25, 0.06, 0.028)
    }
  }
  torso.box(carbon, 0, 0.92, 0, 0.56, 0.138, 0.434, 0.052)
  torso.box(chrome, 0, 0.945, -0.226, 0.2, 0.122, 0.06, 0.02)
  torso.orb(light, 0, 1.31, -0.262, 0.081, 0.083, 0.022, 9, 0, 0, 'lit')
  torso.ring(iron, 0, 1.31, -0.268, 0.078, 0.017)
  projector.box(slate, 0.15, 1.295, -0.56, 0.171, 0.186, 0.58, 0.048)
  projector.box(color, 0.15, 1.34, -0.629, 0.2, 0.132, 0.43, 0.038)
  projector.cyl(carbon, 0.15, 1.304, -0.864, 0.107, 0.16, 0.114, 12, PI / 2)
  projector.cyl(glow, 0.15, 1.304, -0.949, 0.075, 0.018, 0.075, 12, PI / 2, 0, 'lit')
  if (!mats.fast) {
    for (const side of [-1, 1]) {
      // Inset strips, ceramic joint guards, and power bands.
      torso.box(iron, side * 0.201, 1.135, -0.19, 0.112, 0.082, 0.08, 0.02, 0, -side * 0.28, -side * 0.22)
      torso.box(
        glow,
        side * 0.241,
        1.324,
        -0.278,
        0.084,
        0.019,
        0.015,
        0,
        0,
        -side * 0.22,
        side * 0.26,
        'lit'
      )
      torso.cyl(color, 0.535 * side, 1.336, -0.064, 0.132, 0.065, 0.132, 14, 0, PI / 2)
      torso.cyl(carbon, 0.572 * side, 1.336, -0.064, 0.098, 0.035, 0.098, 12, 0, PI / 2)
      torso.cyl(light, 0.594 * side, 1.336, -0.064, 0.066, 0.015, 0.066, 12, 0, PI / 2, 'lit')
      const x = side > 0 ? 0.319 : -0.19,
        z = side > 0 ? -0.332 : -0.444
      projector.box(color, x, 1.19, z, 0.22, 0.225, 0.092, 0.016, 0.44, side > 0 ? 0.34 : -0.67)
      projector.box(glow, 0.15 + side * 0.101, 1.357, -0.649, 0.019, 0.028, 0.26, 0.005, 0, 0, 0, 'lit')
      for (let j = 0; j < 3; j++)
        projector.box(carbon, 0.15 + side * 0.097, 1.303, -0.549 - j * 0.044, 0.023, 0.048, 0.019, 0, 0.29)
    }
  }
  if (heavy) {
    projector.cyl(color, 0.15, 1.313, -0.785, 0.16, 0.195, 0.163, 12, PI / 2)
    projector.cyl(slate, 0.15, 1.313, -0.903, 0.139, 0.094, 0.135, 12, PI / 2)
    projector.ring(glow, 0.15, 1.313, -0.953, 0.119, 0.012, 0, 0, 0, 'lit', 18)
  } else if (hero === 3) {
    for (const s of [-1, 1]) {
      projector.box(color, 0.15 + 0.075 * s, 1.29 + 0.23 * s, -0.791, 0.084, 0.44, 0.103, 0.022, 0, 0, -0.3)
      projector.box(glow, 0.15 + 0.075 * s, 1.29 + 0.23 * s, -0.857, 0.05, 0.44, 0.02, 0, 0, 0, -0.3, 'lit')
    }
  }
  projector.finish(false)
  torso.box(carbon, 0, 1.29, 0.29, 0.4, 0.53, 0.16, 0.061)
  torso.box(team, 0, 1.32, 0.345, 0.32, 0.38, 0.106, 0.034)
  torso.box(light, 0, 1.32, 0.41, 0.076, 0.21, 0.034, 0, 0, 0, 0, 'lit')
  if (hero === 3) {
    torso.cyl(0x402470, 0, 1.475, 0.01, 0.31, 0.18, 0.32, 12, 0.12)
    torso.box(0x512c89, 0, 1.06, 0.339, 0.59, 0.94, 0.143, 0.06, 0.16)
    torso.ring(0xf461ff, 0, 1.3, 0.422, 0.145, 0.023, 0, 0, -0.92, 'lit', 24, 4.67)
    for (const l of [-1, 1]) {
      torso.box(0x604a99, l * 0.284, 1.39, 0.47, 0.081, 1.37, 0.093, 0.027, 0, 0, l * 0.62)
      torso.box(0xf296ff, l * 0.284, 1.4, 0.49, 0.03, 1.37, 0.096, 0, 0, 0, l * 0.62, 'lit')
    }
  } else if (hero === 4) {
    for (const l of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = l * (0.29 + j * 0.1)
        torso.cyl(
          j % 2 ? 0x8bdfff : 0x4cbaff,
          x,
          1.56,
          0.366,
          0.159,
          0.99 - j * 0.154,
          0.004,
          5,
          0.34,
          -l * (0.39 + 0.14 * j),
          'glass'
        )
      }
    torso.ring(glow, 0, 1.31, -0.284, 0.12, 0.022, 0, 0, 0, 'lit')
  } else if (hero === 5) {
    for (const l of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const x = l * (0.52 - j * 0.071),
          y = 1.59 - j * 0.28
        torso.cyl(color, x, y, 0.294, 0.186, 0.171, 0.17, 14, PI / 2)
        torso.cyl(carbon, x, y, 0.294, 0.149, 0.204, 0.153, 14, PI / 2)
        torso.ring(glow, x, y, 0.403, 0.134, 0.018, 0, 0, 0, 'lit', 16)
        torso.ring(glow, x, y, 0.182, 0.127, 0.016, 0, 0, 0, 'lit', 16)
      }
    }
    torso.box(light, 0, 1.32, 0.411, 0.21, 0.076, 0.034, 0, 0, 0, 0, 'lit')
  } else if (med) {
    torso.ring(0x64ffce, 0, 1.64, 0.32, 0.375, 0.025, -0.44, 0, 0, 'lit')
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3
      torso.orb(color, Math.sin(a) * 0.406, 1.59 + Math.cos(a) * 0.375, 0.32, 0.048, 0.12, 0.08, 8, 0, -a)
    }
    torso.box(light, 0, 1.32, 0.411, 0.21, 0.076, 0.034, 0, 0, 0, 0, 'lit')
  } else if (heavy) torso.ring(color, 0, 1.31, -0.29, 0.113, 0.03)
  else {
    torso.cyl(red, 0, 1.475, 0.01, 0.304, 0.141, 0.32, 12, 0.12)
    torso.box(red, -0.16, 1.37, 0.52, 0.157, 0.045, 0.76, 0.015, 0.29, -0.32, 0.19)
    torso.box(0xff8126, -0.21, 1.32, 0.45, 0.11, 0.035, 0.58, 0.015, 0.41, -0.49, 0.11)
  }
  if (!mats.fast) {
    // Layered abdominal shell and shoulder insignia are part of the same mesh.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        torso.box(
          j === 2 ? iron : shell,
          0.134 * side,
          1.086 - j * 0.053,
          -0.226,
          0.208,
          0.046,
          0.04,
          0.014,
          0,
          -side * 0.27,
          0.09 * side
        )
        torso.box(
          color,
          0.532 * side,
          1.43 - j * 0.057,
          -0.232,
          0.09,
          0.029,
          0.026,
          0.008,
          0,
          -side * 0.24,
          side * -0.27
        )
      }
      torso.box(iron, 0.381 * side, 1.286, 0.243, 0.094, 0.22, 0.11, 0.024)
      if (hero === 0) {
        torso.box(shell, side * 0.41, 1.6, 0.38, 0.095, 0.8, 0.16, 0.025, 0.29, 0.23 * side, -0.95 * side)
        torso.box(color, side * 0.61, 1.74, 0.439, 0.07, 0.23, 0.145, 0.013, 0.29, 0.18 * side, -0.95 * side)
        torso.box(
          glow,
          side * 0.375,
          1.59,
          0.49,
          0.039,
          0.38,
          0.038,
          0.014,
          0.31,
          0.19 * side,
          -0.9 * side,
          'lit'
        )
      }
      if (hero === 1) {
        torso.cyl(iron, 0.715 * side, 1.465, 0.1, 0.163, 0.054, 0.163, 15, 0, PI / 2)
        torso.cyl(color, 0.752 * side, 1.465, 0.1, 0.123, 0.04, 0.123, 15, 0, PI / 2)
        torso.cyl(carbon, 0.784 * side, 1.465, 0.1, 0.091, 0.04, 0.091, 12, 0, PI / 2)
        torso.ring(glow, 0.805 * side, 1.465, 0.1, 0.069, 0.012, 0, PI / 2, 0, 'lit', 15)
      }
    }
  }
  torso.finish(false)
  const head = group(length, 0, 1.676, 0),
    helm = new Parts(head, mats)
  if (hero === 4) {
    helm.orb(0xfff6e8, 0, 0.04, -0.035, 0.319, 0.283, 0.297, 15)
    for (const s of [-1, 1]) {
      helm.orb(pearl, s * 0.228, 0.254, 0.015, 0.102, 0.109, 0.069, 10)
      helm.orb(slate, s * 0.228, 0.254, -0.041, 0.067, 0.071, 0.037, 10)
      helm.orb(carbon, s * 0.122, 0.079, -0.31, 0.066, 0.039, 0.022, 10, 0, 0.34 * s)
      helm.orb(0x65edff, s * 0.122, 0.078, -0.329, 0.023, 0.021, 0.01, 9, 0, 0, 'lit')
      helm.box(iron, s * 0.124, 0.15, -0.293, 0.168, 0.039, 0.044, 0.016, 0, 0, 0.35 * s)
      helm.cyl(color, s * 0.286, 0, 0.022, 0.16, 0.088, 0.16, 14, 0, PI / 2)
      helm.cyl(glow, s * 0.334, 0, 0.022, 0.092, 0.02, 0.092, 14, 0, PI / 2, 'lit')
    }
    helm.orb(0xe6f3ff, 0, -0.037, -0.27, 0.164, 0.106, 0.133)
    helm.orb(carbon, 0, -0.01, -0.393, 0.077, 0.05, 0.034)
    helm.box(color, 0, 0.256, -0.076, 0.115, 0.075, 0.281, 0.022, 0.31)
  } else {
    if (hero === 3) {
      helm.orb(0x482470, 0, 0.055, 0.051, 0.291, 0.267, 0.26)
      helm.cyl(0x553093, 0, 0.118, 0.02, 0.287, 0.398, 0.08, 9, -0.27)
    }
    if (hero === 5) {
      for (let j = 0; j < 4; j++)
        helm.orb(
          j % 2 ? 0x422230 : 0xef2369,
          0,
          0.214 + 0.013 * j,
          -0.143 + 0.097 * j,
          0.193 - j * 0.018,
          0.078,
          0.155,
          10,
          0.19
        )
    }
    helm.orb(shell, 0, 0, 0.023, 0.243, 0.258, 0.241, 14)
    helm.orb(black, 0, -0.036, -0.056, 0.236, 0.214, 0.243, 14, -0.06, 0, 'glass')
    helm.orb(team, 0, 0.005, -0.115, 0.226, 0.102, 0.204, 14, 0.06, 0, 'glass')
    helm.orb(light, 0, -0.011, -0.126, 0.219, 0.042, 0.204, 14, 0.06, 0, 'lit')
    helm.box(shell, 0, -0.138, -0.187, 0.21, 0.124, 0.17, 0.045, -0.2)
    helm.box(iron, 0, -0.159, -0.276, 0.093, 0.05, 0.022, 0.01)
    helm.box(color, 0, 0.187, -0.074, 0.094, 0.12, 0.27, 0.035, 0.22)
    for (const l of [-1, 1]) {
      helm.cyl(color, 0.235 * l, 0, 0.022, 0.126, 0.049, 0.126, 12, 0, PI / 2)
      helm.cyl(carbon, 0.259 * l, 0, 0.022, 0.078, 0.067, 0.078, 12, 0, PI / 2)
      helm.cyl(light, 0.294 * l, 0, 0.022, 0.047, 0.018, 0.047, 10, 0, PI / 2, 'lit')
      if (!heavy) helm.box(shell, 0.217 * l, 0.105, 0.141, 0.055, 0.14, 0.32, 0.021, -0.58, 0, 0.24 * l)
    }
  }
  if (!mats.fast && hero !== 4) {
    for (const l of [-1, 1]) {
      helm.box(iron, 0.15 * l, -0.063, -0.215, 0.083, 0.165, 0.095, 0.021, 0.12, -l * 0.43, l * -0.42)
      helm.box(shell, 0.15 * l, -0.078, -0.241, 0.075, 0.137, 0.092, 0.021, -0.08, -l * 0.42, l * -0.5)
      helm.box(team, 0.156 * l, 0.114, -0.193, 0.134, 0.053, 0.118, 0.019, 0.09, -l * 0.5, 0.31 * l)
      helm.box(light, 0.095 * l, 0.139, -0.251, 0.054, 0.023, 0.012, 0.004, 0.03, -l * 0.49, 0.12 * l, 'lit')
      if (hero === 1)
        helm.box(color, l * 0.152, 0.186, -0.089, 0.063, 0.218, 0.161, 0.022, 0.34, 0, -l * 0.41)
    }
  }
  helm.finish(false)
  const legs = []
  for (const side of [-1, 1]) {
    const hip = group(body, 0.154 * side, 0.91, 0),
      thigh = new Parts(hip, mats)
    thigh.orb(carbon, 0, -0.223, 0.012, 0.146, 0.282, 0.155)
    thigh.box(shell, 0.025 * side, -0.224, -0.044, 0.24, 0.302, 0.26, 0.083, -0.12, 0, -0.07 * side)
    thigh.box(team, side * 0.136, -0.199, -0.083, 0.038, 0.186, 0.11, 0.015)
    if (!mats.fast) {
      thigh.box(iron, side * 0.12, -0.197, 0.037, 0.09, 0.19, 0.184, 0.036, -0.11)
      thigh.box(carbon, side * 0.136, -0.2, 0.04, 0.089, 0.13, 0.13, 0.023)
    }
    thigh.finish(false)
    const knee = group(hip, 0, -0.425, 0),
      shin = new Parts(knee, mats)
    shin.orb(carbon, 0, -0.215, 0, 0.116, 0.266, 0.118)
    shin.orb(iron, 0, 0, -0.095, 0.139, 0.136, 0.107, 10)
    shin.box(shell, 0.012 * side, -0.213, -0.03, 0.231, 0.322, 0.246, 0.07, -0.08)
    shin.box(color, 0, -0.266, -0.149, 0.109, 0.175, 0.038, 0.016, -0.08)
    shin.box(carbon, 0, -0.413, -0.058, 0.25, 0.15, 0.395, 0.045)
    shin.box(iron, 0, -0.395, -0.134, 0.245, 0.127, 0.258, 0.046)
    shin.box(team, 0, -0.449, -0.075, 0.249, 0.04, 0.35)
    if (!mats.fast) {
      shin.box(shell, 0, -0.008, -0.158, 0.185, 0.173, 0.091, 0.041, 0.09)
      shin.box(iron, 0, -0.097, -0.15, 0.164, 0.034, 0.053, 0.014)
      shin.box(carbon, 0, -0.219, 0.11, 0.159, 0.195, 0.045, 0.018, -0.17)
      shin.box(light, 0, -0.225, 0.138, 0.044, 0.118, 0.022, 0.007, -0.17, 0, 0, 'lit')
      shin.box(shell, 0, -0.354, -0.15, 0.206, 0.096, 0.161, 0.037, 0.19)
    }
    shin.finish(false)
    legs.push({ hip, knee, side })
  }
  const muzzle = sprite(
    focus,
    new T.SpriteMaterial({
      map: radial(),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      color: glow
    }),
    0.15,
    1.3,
    -0.965,
    0.7
  )
  const barrier = mesh(
    body,
    new T.SphereGeometry(1, mats.fast ? 16 : 32, mats.fast ? 10 : 22),
    mats.fast ? basic(light, { transparent: true, opacity: 0.14, depthWrite: false }) : barrierMaterial(),
    0,
    1.03,
    0
  )
  barrier.scale.set(0.88, 1.27, 0.88)
  const shadow = mesh(
    root,
    new T.PlaneGeometry(2.4, 1.6),
    basic(0x020729, { map: radial(), transparent: true, opacity: 0.75, depthWrite: false })
  )
  shadow.rotation.x = -PI / 2
  body.scale.setScalar(heavy ? 1.086 : med ? 0.97 : 1)
  root.traverse(o => {
    if (o.isMesh && o.material !== mats.lit && !o.material.transparent) {
      o.receiveShadow = !mats.fast
      o.castShadow = !mats.fast && mats.dynamicShadows
    }
  })
  return { root, body, legs, head, muzzle, shadow, barrier, chest, wrists }
}
export class Suits {
  constructor(scene, mats) {
    this.scene = scene
    this.mats = mats
    this.units = []
  }
  update(s, local, t, dt) {
    for (const p of s.players) {
      const foe = local.team !== p.team
      if (local.id === p.id) {
        if (this.units[p.id]) this.units[p.id].root.visible = false
        continue
      }
      let obj = this.units[p.id]
      if (!obj || obj.hero !== p.hero || obj.foe !== foe) {
        if (obj) obj.root.visible = false
        const name = p.id + ':' + p.hero + ':' + foe
        this.cache ??= {}
        obj = this.units[p.id] = this.cache[name] ??= buildSuit(this.scene, this.mats, p.hero, foe)
        obj.hero = p.hero
        obj.foe = foe
        obj.phase = 0
        obj.root.position.set(p.x, p.y, p.z)
      }
      const { root, body, legs, head, muzzle, barrier, shadow, chest, wrists } = obj
      root.visible = !p.dead
      if (p.dead) continue
      const smooth = root.position.distanceToSquared(vec(p.x, p.y, p.z)) > 5 ? 1 : 1 - Math.exp(-dt * 29)
      const mx = p.x - root.position.x,
        mz = p.z - root.position.z
      const direction = Math.hypot(mx, mz) || 1
      const advance = -(mx * Math.sin(p.yaw) + mz * Math.cos(p.yaw)) / direction
      const strafe = (mx * Math.cos(p.yaw) - mz * Math.sin(p.yaw)) / direction
      root.position.lerp(vec(p.x, p.y, p.z), smooth)
      root.rotation.y = p.yaw
      const run = Math.min(1, p.moving / 5)
      obj.phase += dt * p.moving * 1.97
      const cycle = Math.sin(obj.phase)
      const charge = p.reload ? Math.sin((PI * p.reload) / heroes[p.hero].reload) : 0
      const recoil = Math.max(p.flash / 0.11, 0)
      const alive = p.frozen || p.ice ? 0 : 1
      const stride = p.grounded ? run * alive : 0
      const air = p.grounded ? 0 : 1
      body.position.y = 0.011 * Math.sin(3 * t + p.id) * alive - cycle * cycle * 0.081 * stride
      body.rotation.z = (cycle * 0.021 - strafe * 0.07) * stride
      body.rotation.x = p.dash ? -0.29 : -0.076 * stride
      chest.rotation.x = p.pitch * 0.36 + recoil * 0.032
      chest.rotation.y = -cycle * 0.132 * stride
      head.rotation.x = p.pitch * 0.56 + charge * -0.18
      head.rotation.y = -chest.rotation.y * 0.82
      wrists.rotation.x = 0.07 + p.pitch * 0.51 + recoil * 0.11 + charge * 0.47
      wrists.rotation.z = -charge * 0.45
      wrists.position.z = -0.078 + recoil * 0.07
      for (const { hip, knee, side } of legs) {
        const lift = Math.max(0, Math.cos(obj.phase) * side)
        hip.rotation.x =
          side * cycle * 0.6 * advance * stride + lift * 0.55 * stride + 0.064 + air * (0.43 + side * 0.41)
        hip.rotation.z = side * 0.115 + 0.37 * strafe * side * cycle * stride
        knee.rotation.x = -lift * 0.98 * stride - 0.115 - air * 0.71
      }
      muzzle.visible = p.flash > 0.037
      barrier.visible = p.shield > 0 || p.immune > 0 || p.buff > 0 || p.frozen > 0 || p.mark > 0 || p.ice > 0
      if (barrier.visible) {
        const ice = p.ice || p.frozen
        const c = p.mark
          ? 0xc440ff
          : ice
            ? 0x34ddff
            : p.shield
              ? foe
                ? 0xff4667
                : 0x3dceff
              : p.buff
                ? heroes[p.hero].color
                : 0xe6f3ff
        if (barrier.material.uniforms) {
          const u = barrier.material.uniforms
          u.frost.value = ice ? 1 : 0
          u.phase.value = t
          u.tint.value.set(c)
        } else {
          barrier.material.opacity = ice ? 0.43 : 0.15
          barrier.material.wireframe = !!p.frozen
          barrier.material.color.set(c)
        }
      }
      shadow.position.y = ground(s.arena, p.x, p.z, p.y) - p.y + 0.028
      shadow.material.opacity = 0.76 / (1 + Math.abs(shadow.position.y))
    }
  }
}
function hand(B, hero) {
  const [color, shell] = palette[hero]
  B.box(carbon, -0.112, -0.151, -0.62, 0.19, 0.14, 0.238, 0.044, 0.1, -0.2, -0.36)
  B.box(shell, -0.164, -0.183, -0.586, 0.158, 0.14, 0.216, 0.039, 0.16, -0.28, -0.63)
  B.box(color, -0.203, -0.174, -0.598, 0.122, 0.086, 0.178, 0.028, 0.17, -0.28, -0.63)
  for (let i = 0; i < 4; i++) {
    const z = -0.714 + i * 0.05
    B.box(carbon, -0.032, -0.148, z, 0.14, 0.059, 0.047, 0.02, 0, 0, 0.2)
    B.box(iron, 0.009, -0.131, z, 0.066, 0.05, 0.043, 0.014, 0, 0, 0.25)
    B.box(black, 0.045, -0.106, z, 0.041, 0.062, 0.042, 0.012, 0, 0, -0.2)
  }
  B.box(carbon, -0.126, -0.074, -0.626, 0.065, 0.079, 0.17, 0.024, -0.18, 0, -0.2)
  B.box(slate, -0.128, -0.06, -0.669, 0.067, 0.061, 0.076, 0.016, 0, 0, 0)
  B.box(chrome, -0.152, -0.057, -0.641, 0.02, 0.032, 0.064, 0.006)
  B.box(carbon, -0.28, -0.26, -0.465, 0.17, 0.163, 0.33, 0.047, -0.4, -0.67, -0.27)
  B.box(shell, -0.365, -0.31, -0.38, 0.212, 0.202, 0.381, 0.05, -0.4, -0.78, -0.27)
  B.box(color, -0.316, -0.284, -0.426, 0.223, 0.21, 0.056, 0.025, -0.4, -0.78, -0.27)
  B.box(slate, -0.414, -0.282, -0.357, 0.185, 0.168, 0.172, 0.032, -0.4, -0.78, -0.27)
  B.box(shell, 0.02, -0.228, -0.208, 0.22, 0.204, 0.444, 0.048, -0.45, 0.14, 0.1)
}
// A series of beveled extrusions and interlocking shells make up each first person focus.
function instrument(scene, mats, hero) {
  const heavy = hero === 1,
    med = hero === 2
  const [paint, shell, glow] = palette[hero]
  const root = group(scene),
    body = group(root),
    spin = group(body, 0, 0, -0.819)
  const B = new Parts(body, mats, 0.22),
    rotor = new Parts(spin, mats)
  const strip = (x, y, z, w, h, d, c = glow, rx = 0, ry = 0, rz = 0) =>
    B.box(c, x, y, z, w, h, d, 0, rx, ry, rz, 'lit')
  const drum = (z, r, d, c, m = 'base', n = 24) => B.cyl(c, 0, 0, z, r, d, r, n, PI / 2, 0, m)
  const disk = (x, y, z, r, d, c, m = 'base') => B.cyl(c, x, y, z, r, d, r, 16, 0, PI / 2, m)
  hand(B, hero)
  B.shell(carbon, [
    [-0.84, 0.125, 0.155],
    [-0.7, 0.175, 0.192],
    [-0.39, 0.195, 0.236],
    [-0.08, 0.204, 0.24],
    [-0.008, 0.14, 0.146]
  ])
  B.shell(slate, [
    [-0.537, 0.202, 0.227],
    [-0.462, 0.228, 0.257],
    [-0.14, 0.22, 0.25],
    [-0.06, 0.189, 0.18]
  ])
  B.shell(shell, [
    [-0.488, 0.238, 0.242],
    [-0.443, 0.257, 0.26],
    [-0.295, 0.262, 0.27],
    [-0.182, 0.246, 0.267],
    [-0.105, 0.2, 0.21]
  ])
  B.shell(paint, [
    [-0.313, 0.266, 0.277],
    [-0.276, 0.263, 0.277]
  ])
  B.shell(chrome, [
    [-0.273, 0.261, 0.276],
    [-0.266, 0.261, 0.276]
  ])
  B.shell(carbon, [
    [-0.19, 0.248, 0.272],
    [-0.17, 0.24, 0.27],
    [-0.136, 0.239, 0.255]
  ])
  B.shell(shell, [
    [-0.156, 0.252, 0.267],
    [-0.102, 0.246, 0.256],
    [-0.032, 0.222, 0.218]
  ])
  for (const l of [-1, 1]) {
    B.box(slate, l * 0.123, 0.008, -0.387, 0.02, 0.147, 0.124, 0.009, 0.04)
    disk(l * 0.14, 0.01, -0.389, 0.058, 0.025, iron)
    disk(l * 0.155, 0.01, -0.389, 0.043, 0.017, carbon)
    disk(l * 0.165, 0.01, -0.389, 0.034, 0.008, glow, 'lit')
    disk(l * 0.171, 0.01, -0.389, 0.022, 0.011, chrome)
    B.box(carbon, l * 0.117, 0.002, -0.231, 0.018, 0.102, 0.067, 0.008)
    for (let j = 0; j < 3; j++) strip(l * 0.13, 0.032 - j * 0.031, -0.23, 0.008, 0.014, 0.044)
    B.box(carbon, l * 0.072, 0.112, -0.36, 0.044, 0.025, 0.16, 0.007, 0.02, -l * 0.045, l * -0.53)
    strip(l * 0.072, 0.125, -0.36, 0.026, 0.007, 0.14, glow, 0.02, -l * 0.045, l * -0.53)
    B.box(iron, l * 0.111, -0.061, -0.566, 0.038, 0.074, 0.222, 0.015)
    B.box(paint, l * 0.126, -0.047, -0.58, 0.018, 0.039, 0.132, 0.009)
    B.box(shell, l * 0.103, 0.009, -0.541, 0.04, 0.098, 0.104, 0.014)
    for (let k = 0; k < 3; k++) {
      B.box(carbon, l * 0.123, 0.016, -0.568 + k * 0.023, 0.013, 0.061, 0.011, 0, 0.22)
    }
    for (const z of [-0.46, -0.323, -0.125]) {
      disk(l * (z === -0.125 ? 0.12 : 0.131), 0.064, z, 0.011, 0.01, iron)
      disk(l * (z === -0.125 ? 0.126 : 0.137), 0.064, z, 0.005, 0.005, carbon)
    }
  }
  B.box(carbon, 0, 0.134, -0.358, 0.105, 0.043, 0.253, 0.012)
  B.box(0x697894, 0, 0.156, -0.358, 0.093, 0.01, 0.21, 0.002)
  for (let j = 0; j < 6; j++) B.box(black, 0, 0.16, -0.437 + j * 0.029, 0.093, 0.014, 0.012, 0.002)
  B.box(carbon, 0, 0.098, -0.533, 0.12, 0.05, 0.133, 0.016)
  B.box(paint, 0, 0.123, -0.552, 0.098, 0.038, 0.063, 0.007)
  strip(0, 0.132, -0.518, 0.035, 0.008, 0.012)
  drum(-0.692, 0.093, 0.249, black)
  drum(-0.683, 0.095, 0.152, glow, 'lit')
  for (let j = 0; j < 4; j++) drum(-0.752 + j * 0.046, 0.101, 0.024, slate)
  drum(-0.759, 0.12, 0.06, shell)
  drum(-0.78, 0.124, 0.024, paint)
  drum(-0.821, 0.084, 0.068, glow, 'lit')
  drum(-0.9, 0.091, 0.116, iron)
  drum(-0.956, 0.088, 0.046, carbon)
  drum(-0.963, 0.095, 0.014, glow, 'lit')
  drum(-0.986, 0.096, 0.025, paint)
  if (hero === 3) {
    // Crescent prongs fold toward the center while energy is gathered.
    for (const l of [-1, 1]) {
      rotor.box(0x272039, 0.047 * l, l * 0.182, 0, 0.077, 0.33, 0.113, 0.025, 0.06, 0.04, -0.34)
      rotor.box(paint, 0.078 * l, l * 0.226, -0.039, 0.087, 0.225, 0.112, 0.014, 0.25 * l, 0.04, -0.46)
      rotor.box(glow, 0.067 * l, l * 0.221, 0.033, 0.04, 0.192, 0.031, 0.011, 0.12 * l, 0.04, -0.35, 'lit')
      rotor.box(0x928fbf, 0.148 * l, l * 0.399, 0.003, 0.062, 0.199, 0.092, 0.021, 0.24 * l, 0.04, -0.16)
      rotor.box(glow, 0.174 * l, l * 0.461, 0.057, 0.027, 0.149, 0.044, 0.011, 0.23 * l, 0.04, -0.06, 'lit')
    }
    rotor.ring(paint, 0, 0, 0, 0.142, 0.018)
    rotor.ring(glow, 0, 0, 0.01, 0.123, 0.009, 0, 0, 0, 'lit')
    strip(0, 0.121, -0.628, 0.023, 0.024, 0.28)
  } else if (hero === 4) {
    for (let j = 0; j < 7; j++) {
      const a = (j * TAU) / 7,
        x = Math.sin(a),
        y = Math.cos(a)
      rotor.cyl(
        j % 2 ? 0x8cefff : 0x44b7ff,
        x * 0.127,
        y * 0.127,
        -0.09,
        0.071,
        0.33,
        0.005,
        5,
        -PI / 2,
        0,
        'glass'
      )
      rotor.box(shell, x * 0.13, y * 0.13, 0.062, 0.075, 0.087, 0.127, 0.017, 0.08, 0, -a)
      rotor.box(glow, x * 0.176, y * 0.176, 0.062, 0.042, 0.018, 0.104, 0.007, 0, 0, -a, 'lit')
    }
    B.ring(iron, 0, 0, -0.689, 0.164, 0.022)
    B.ring(glow, 0, 0, -0.71, 0.165, 0.008, 0, 0, 0, 'lit')
  } else if (hero === 5) {
    for (let j = 0; j < 4; j++) {
      const a = j * PI * 0.5,
        x = Math.sin(a),
        y = Math.cos(a)
      rotor.cyl(paint, x * 0.118, y * 0.118, 0, 0.084, 0.222, 0.106, 12, PI / 2)
      rotor.cyl(carbon, x * 0.118, y * 0.118, 0.1, 0.071, 0.112, 0.086, 12, PI / 2)
      rotor.ring(glow, x * 0.118, y * 0.118, 0.16, 0.058, 0.013, 0, 0, 0, 'lit', 18)
    }
    B.ring(slate, 0, 0, -0.64, 0.139, 0.024)
    for (let j = 0; j < 9; j++) {
      const h = 0.046 + 0.03 * Math.cos(j * 2)
      strip(-0.142, 0.005, -0.543 - 0.014 * j, 0.013, h, 0.009, glow)
    }
  } else if (heavy) {
    for (let j = 0; j < 6; j++) {
      const angle = (j * PI) / 3,
        x = Math.cos(angle) * 0.144,
        y = Math.sin(angle) * 0.144
      rotor.box(paint, x, y, 0, 0.086, 0.121, 0.268, 0.024, 0, 0, angle)
      rotor.box(carbon, x * 1.24, y * 1.24, 0.016, 0.036, 0.077, 0.188, 0.012, 0, 0, angle)
      rotor.box(glow, x * 1.38, y * 1.38, 0.016, 0.01, 0.039, 0.116, 0, 0, 0, angle, 'lit')
    }
    B.box(paint, 0, 0.081, -0.605, 0.282, 0.133, 0.22, 0.031)
    B.box(iron, 0, 0.133, -0.616, 0.185, 0.072, 0.19, 0.014)
    B.box(black, 0, 0.16, -0.611, 0.124, 0.035, 0.149, 0.011)
    for (const s of [-1, 1]) B.box(paint, s * 0.13, -0.016, -0.23, 0.036, 0.091, 0.205, 0.017, -0.09)
  } else if (med) {
    for (let j = 0; j < 4; j++) {
      const angle = j * PI * 0.5
      rotor.orb(
        pearl,
        0.165 * Math.cos(angle),
        0.165 * Math.sin(angle),
        -0.04,
        0.055,
        0.045,
        0.197,
        12,
        0,
        angle
      )
      rotor.orb(
        glow,
        0.182 * Math.cos(angle),
        0.182 * Math.sin(angle),
        -0.04,
        0.042,
        0.028,
        0.145,
        12,
        0,
        angle,
        'lit'
      )
    }
    rotor.ring(glow, 0, 0, 0.022, 0.164, 0.012, 0, 0, 0, 'lit')
    B.ring(paint, 0, 0.038, -0.618, 0.137, 0.017)
    B.ring(glow, 0, 0.038, -0.618, 0.118, 0.006, 0, 0, 0, 'lit')
  } else {
    for (let j = 0; j < 3; j++) {
      const a = (j * TAU) / 3
      rotor.box(pearl, Math.sin(a) * 0.119, Math.cos(a) * 0.119, 0, 0.087, 0.064, 0.137, 0.014, 0, 0, -a)
      rotor.box(paint, Math.sin(a) * 0.122, Math.cos(a) * 0.122, -0.061, 0.09, 0.066, 0.024, 0.008, 0, 0, -a)
    }
    for (const l of [-1, 1]) {
      B.box(shell, l * 0.091, 0.063, -0.648, 0.057, 0.078, 0.216, 0.015, 0.03, 0, l * -0.18)
      strip(l * 0.121, 0.069, -0.647, 0.006, 0.018, 0.168)
      B.box(iron, l * 0.09, 0.099, -0.65, 0.036, 0.022, 0.166, 0.005)
      B.box(carbon, l * 0.067, 0.12, -0.684, 0.035, 0.074, 0.04, 0.008, 0.25, 0, l * 0.19)
      strip(l * 0.066, 0.142, -0.66, 0.02, 0.018, 0.008)
    }
  }
  if (!mats.fast) {
    for (const l of [-1, 1]) {
      B.box(paint, l * 0.068, 0.12, -0.292, 0.024, 0.013, 0.086, 0.005, 0, 0.1 * l, -0.5 * l)
      B.box(black, l * 0.115, 0.047, -0.197, 0.033, 0.092, 0.054, 0.009)
      for (let j = 0; j < 3; j++) {
        B.box(iron, l * 0.135, 0.063 - j * 0.022, -0.198, 0.008, 0.009, 0.044, 0.002)
        B.box(slate, l * 0.119, 0.071, -0.432 + j * 0.015, 0.015, 0.049, 0.006, 0.001, 0.13)
      }
      for (const z of [-0.507, -0.462, -0.34, -0.267]) {
        B.cyl(carbon, l * 0.079, 0.117, z, 0.008, 0.012, 0.008, 8, 0, -l * 0.65)
        B.cyl(chrome, l * 0.083, 0.123, z, 0.004, 0.006, 0.004, 8, 0, -l * 0.65)
      }
      B.ring(iron, l * 0.159, 0.01, -0.389, 0.04, 0.005, 0, PI / 2, 0, 'base', 26)
    }
    B.box(iron, 0, 0.125, -0.477, 0.086, 0.022, 0.067, 0.006)
    B.box(slate, 0, 0.139, -0.467, 0.066, 0.01, 0.043, 0.004)
    strip(0, 0.147, -0.469, 0.04, 0.003, 0.009)
  }
  B.finish(false)
  rotor.finish(false)
  const flare = sprite(
    body,
    new T.SpriteMaterial({
      map: radial(),
      color: glow,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true
    }),
    0,
    0,
    -1.046,
    0.84
  )
  // A small illuminated flight computer with a ceramic bezel.
  const readout = texture(256, 132, () => {})
  const screen = mesh(
    body,
    new T.PlaneGeometry(0.124, 0.065),
    basic(0xffffff, { map: readout }),
    0,
    0.156,
    -0.212
  )
  screen.rotation.x = -0.66
  B.box(carbon, 0, 0.142, -0.226, 0.142, 0.084, 0.027, 0.008, -0.66)
  for (const side of [-1, 1]) {
    B.box(iron, side * 0.068, 0.152, -0.218, 0.008, 0.077, 0.012, 0.003, -0.66)
    strip(side * 0.059, 0.164, -0.219, 0.003, 0.027, 0.008, glow, -0.66)
  }
  B.finish(false)
  return { root, body, spin, flare, readout }
}
export class Viewmodel {
  constructor(scene, mats) {
    this.scene = scene
    this.mats = mats
    this.models = []
    this.phase = 0
    this.lean = 0
    this.kick = 0
    this.zoom = 0
  }
  update(p, dt, t, zoom, turn, shake) {
    this.models[p.hero] ??= instrument(this.scene, this.mats, p.hero)
    this.models.forEach((m, j) => (m.root.visible = j === p.hero && !p.dead))
    const { root, body, spin, flare, readout } = this.models[p.hero]
    this.zoom += ((zoom ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 16))
    const focus = this.zoom,
      em = p.flash / 0.11
    const run = p.grounded ? Math.min(1, p.moving / 6) : 0
    const reload = p.reload ? Math.sin((PI * p.reload) / heroes[p.hero].reload) : 0
    this.phase += p.moving * dt * 1.9
    this.lean += (Math.max(-1, Math.min(1, turn * 5)) - this.lean) * (1 - Math.exp(-dt * 8))
    this.kick += (em - this.kick) * (1 - Math.exp(-dt * 42))
    const bounce = shake ? run * (1 - focus * 0.87) : 0
    const x =
      0.364 -
      (p.hero === 3 ? 0.177 : 0.341) * focus +
      0.012 * Math.cos(this.phase) * bounce +
      this.lean * 0.022
    const y =
      -0.364 +
      (p.hero === 3 ? -0.013 : 0.023) * focus +
      Math.sin(t * 2) * 0.0025 +
      Math.sin(this.phase * 2) * 0.008 * bounce -
      reload * 0.092 -
      Math.min(0.04, Math.max(-0.03, p.vy * 0.003))
    root.position.set(x, y, -0.37 + focus * 0.09 + this.kick * 0.042 + reload * 0.12)
    root.rotation.set(
      0.071 + 0.066 * this.kick + reload * 0.43 + 0.004 * Math.cos(t * 1.5),
      0.181 * (1 - focus) + this.lean * 0.05 - reload * 0.07,
      -0.055 * (1 - focus) + reload * 0.91 + this.lean * 0.11,
      'YXZ'
    )
    body.rotation.x = -(p.dash ? 0.34 : 0)
    if (p.hero === 3) {
      spin.rotation.z = 0.06 * Math.cos(t * 0.8) - focus * 0.6
      spin.scale.y = 1 - (p.windup ? 0.22 : 0) + em * 0.12
      spin.position.z = -0.819 + (p.windup ? 0.065 : 0)
    } else spin.rotation.z += dt * (p.hero === 2 ? 1.4 : 0.12) + em * dt * 15
    flare.visible = em > 0.26
    flare.material.opacity = em
    const count = p.buff && p.hero === 0 ? '∞' : p.ammo
    if (readout.userData.count !== count) {
      const c = readout.image.getContext('2d')
      c.fillStyle = '#061927'
      c.fillRect(0, 0, 256, 132)
      c.fillStyle = p.ammo <= 4 ? '#ff803a' : '#75faff'
      c.font = 'bold 96px Rajdhani,Arial'
      c.textAlign = 'center'
      c.fillText(String(count).padStart(2, '0'), 128, 97)
      for (let j = 0; j < 14; j++) {
        c.fillStyle = j / 14 < p.ammo / heroes[p.hero].ammo ? (p.ammo < 5 ? '#fa6726' : '#21dfff') : '#16364f'
        c.fillRect(17 + j * 16, 108, 13, 9)
      }
      c.fillStyle = '#418ab5'
      c.fillRect(16, 20, 26, 4)
      c.fillRect(214, 20, 26, 4)
      for (let j = 0; j < 4; j++) {
        c.fillRect(13, 32 + 14 * j, 6, 9)
        c.fillRect(237, 32 + 14 * j, 6, 9)
      }
      readout.userData.count = count
      readout.needsUpdate = true
    }
  }
}
