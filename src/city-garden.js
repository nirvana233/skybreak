import * as T from 'three'
import { PI, TAU, mesh, texture, rng } from './mesh.js'

// Foliage cards share a single atlas and cutout material. Small leaf silhouettes
// remain readable on the skyline without a separate mesh for each plant.
function paintPlants(snow) {
  const random = rng(517)
  return texture(1024, 1024, g => {
    const oval = (x, y, w, h, color, tilt = 0) => {
      g.fillStyle = color
      g.beginPath()
      g.ellipse(x, y, w, h, tilt, 0, TAU)
      g.fill()
    }
    const sprig = (x, y, r, angle, palette) => {
      for (let j = 0; j < 5; j++) {
        const a = angle + 0.84 * (j - 2),
          u = Math.cos(a),
          v = Math.sin(a)
        oval(x + u * r, y + v * r, r * (1 + random() * 0.42), r * 0.37, palette[j % palette.length], a)
      }
    }
    // Two conifer profiles, a narrow cypress and the snow-laden polar pine.
    for (let i = 0; i < 2; i++) {
      g.save()
      g.translate(128 + i * 256, 0)
      g.fillStyle = snow ? '#3e465d' : '#633c29'
      g.fillRect(-10, 618, 20, 400)
      g.fillStyle = snow ? '#616682' : '#9c704e'
      g.fillRect(-9, 754, 4, 258)
      if (!snow) {
        for (let j = 0; j < 230; j++) {
          const t = j / 230,
            y = 887 - t * 846
          const w = Math.pow(Math.sin(t * PI), 0.42) * (1.4 - t * 0.74) * 68
          const x = (random() * 2 - 1) * w * 0.9 + Math.sin(t * 7 + i) * 7
          const edge = x < 0 && x < -w * 0.36
          const h = (32 + random() * 70) * (1 - t * 0.55)
          const c =
            'hsl(' +
            (155 - 42 * t + random() * 20) +
            ',' +
            (58 - t * 17) +
            '%,' +
            (14 + t * 16 + random() * 5 + (edge ? 7 : 0)) +
            '%)'
          oval(x, y, h * 0.4, h, c, x * 0.006)
          const palette = edge ? ['#3b995d', '#8cab44', '#6eb964'] : ['#246249', '#25764a', '#5b9d49']
          if (random() < 0.6) sprig(x, y - h * 0.7, 6 + random() * 7, -PI * 0.5, palette)
        }
        for (let j = 0; j < 7; j++)
          oval(Math.sin(j) * 9, 103 - j * 9, 11, 32, j % 2 ? '#5f9c4f' : '#80b651', Math.sin(j) * 0.4)
      } else {
        for (let b = 0; b < 13; b++) {
          const t = b / 13,
            w = 103 * (1 - 0.9 * t),
            y = 814 - t * 751
          for (const side of [-1, 1]) {
            for (let k = 0; k < 6; k++) {
              const span = (0.4 + random() * 0.64) * w
              const tip = y + (random() - 0.5) * 101
              for (let j = 10; j >= 0; j--) {
                const f = j / 10,
                  x = side * span * f,
                  H = tip * f + (y - 112) * (1 - f)
                const dark = ['#133e59', '#196482', '#145976']
                sprig(x, H + 45, 8 + random() * 6, PI * 0.5, dark)
                oval(x, H + 20, 13, 43, '#336897', side * -0.32)
                oval(x, H, 13, 38, '#88c0ec', side * -0.48)
                if (random() > 0.11)
                  oval(x - 3, H - 9, 12, 28, side === 1 ? '#b8d5ff' : '#f6ffff', side * -0.49)
              }
            }
          }
        }
      }
      g.restore()
    }
    // The two flower beds have different bloom density. The night variant has
    // pale frost on the outer leaves, avoiding bright silhouettes near enemies.
    for (let b = 0; b < 2; b++) {
      g.save()
      g.translate(512, b * 512)
      g.beginPath()
      g.rect(3, 3, 506, 506)
      g.clip()
      g.fillStyle = snow ? '#184664' : '#155944'
      g.beginPath()
      g.moveTo(67, 512)
      g.quadraticCurveTo(208, 19, 436, 512)
      g.fill()
      const tones = snow
        ? [
            ['#08254d', '#1c3b69', '#25577e'],
            ['#226388', '#4778aa', '#749ec1'],
            ['#6eafd2', '#a0d2ef', '#e6f5ff']
          ]
        : [
            ['#124937', '#205738', '#356d30'],
            ['#588b31', '#3b7c30', '#5c9635'],
            ['#7fa936', '#97bc46', '#bfd759']
          ]
      for (let j = 0; j < 280; j++) {
        const x = 54 + random() * 402
        const y = 156 + Math.pow(Math.abs((x - 256) / 205), 2) * 116 + random() * 245
        const a = (x - 256) / 240 - PI * 0.5
        sprig(x, y, 14 + random() * 14, a, tones[0])
      }
      for (let j = 0; j < 235; j++) {
        const x = 63 + random() * 383
        const y = 112 + Math.pow(Math.abs((x - 256) / 205), 2) * 135 + random() * 350
        const a = (x - 256) / 162 - PI * 0.5
        const light = y < 240 ? 2 : y < 355 || random() > 0.7 ? 1 : 0
        sprig(x, y, 8 + random() * 18, a, tones[light])
        if (snow && light === 2) {
          oval(x, y - 19, 28, 15, '#abd5ed')
          oval(x - 2, y - 29, 22, 10, '#ecf9ff')
        }
      }
      if (!snow) {
        const palette = b ? ['#fff6d3', '#ffc078', '#fc9126'] : ['#ffb889', '#ff6d82', '#d92870']
        for (let j = 0; j < 10; j++) {
          const x = 96 + random() * 295,
            y = 70 + Math.abs(x - 256) * 0.55 + random() * 144
          g.lineWidth = 4
          g.strokeStyle = '#5f9423'
          g.beginPath()
          g.moveTo(x + 8, y + 100)
          g.lineTo(x, y)
          g.stroke()
          for (let k = 0; k < 3; k++) {
            const a = x + random() * 44 - 22,
              h = y + random() * 51,
              r = 8 + random() * 12
            for (let f = 0; f < 5; f++) {
              const u = (TAU * f) / 5
              oval(
                a + Math.cos(u) * r,
                h + Math.sin(u) * r,
                r * 1.14,
                r * 0.76,
                palette[f === 0 ? 0 : f < 3 ? 2 : 1],
                u
              )
            }
            oval(a, h, r * 0.51, r * 0.55, '#ffe683')
          }
        }
      }
      g.restore()
    }
  })
}

export function garden(parent, B, night) {
  const random = rng(7874),
    positions = [],
    uv = [],
    indices = []
  // Pairs of crossed cards give volume from every approach. Varying their tilt
  // also keeps the vegetation dimensional when seen from the side ramps.
  function card(x, y, z, w, h, angle, u, v, du, dv, lean = 0) {
    const start = positions.length / 3
    const a = Math.cos(angle) * w * 0.5,
      b = Math.sin(angle) * w * 0.5
    const dx = -Math.sin(angle) * lean,
      dz = Math.cos(angle) * lean
    positions.push(
      x - a,
      y,
      z - b,
      x + a,
      y,
      z + b,
      x + a + dx,
      y + h,
      z + b + dz,
      x - a + dx,
      y + h,
      z - b + dz
    )
    const edge = 0.004
    uv.push(
      u + edge,
      v + edge,
      u + du - edge,
      v + edge,
      u + du - edge,
      v + dv - edge,
      u + edge,
      v + dv - edge
    )
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  function tree(x, y, z, h) {
    const w = h * (night ? 0.58 : 0.272) * (0.88 + 0.22 * random())
    const angle = random() * PI
    B.cyl(night ? 0x515470 : 0x8a5b4c, x, y + h * 0.16, z, w * 0.052, h * 0.32, w * 0.037, 6)
    for (let j = 0; j < 3; j++) card(x, y, z, w, h, angle + (j * PI) / 3, (j % 2) * 0.25, 0, 0.25, 1)
  }
  function shrub(x, y, z, r) {
    const count = Math.max(3, Math.ceil(r * 4.1))
    for (let j = 0; j < count; j++) {
      const px = x + r * ((2 * (j + 0.5)) / count - 1),
        pz = z + (random() - 0.5) * 0.56
      const height = night ? 0.28 + random() * 0.15 : 0.42 + random() * 0.14
      const angle = random() * PI
      for (let k = 0; k < 3; k++) {
        card(
          px,
          y - 0.04,
          pz,
          0.8 + 0.18 * random(),
          height,
          angle + (k * TAU) / 3,
          0.5,
          random() < 0.78 ? 0.5 : 0,
          0.5,
          0.5,
          0.15
        )
      }
    }
  }
  function bed(x, y, z, w, d) {
    B.box(night ? 0xe3f4ff : 0x2c4c39, x, y + 0.008, z, w - 0.16, 0.03, d - 0.16)
    for (let j = -1; j <= 1; j++) shrub(x, y, z + j * (d / 2 - 0.34), w / 2 - 0.2)
  }
  function finish() {
    const foliage = new T.BufferGeometry()
    foliage.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    foliage.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    foliage.setIndex(indices)
    const mat = new T.MeshBasicMaterial({
      map: paintPlants(night),
      alphaTest: 0.43,
      side: T.DoubleSide,
      alphaToCoverage: true,
      color: night ? 0x9eb8ff : 0xfff9ea
    })
    const plants = mesh(parent, foliage, mat)
    plants.castShadow = !B.fast
  }
  return { tree, shrub, bed, finish }
}
