import * as T from 'three'
import { texture, mesh, rng, PI, TAU } from './mesh.js'

// A single architectural trim sheet contains the glass, cargo markings, access
// panels and lit directory faces. The glass has a separate baked night state.
function trims(night, push) {
  const random = rng(982)
  return texture(1536, 1536, c => {
    function tile(i, fn) {
      c.save()
      c.translate((i % 3) * 512, Math.floor(i / 3) * 512)
      c.beginPath()
      c.rect(0, 0, 512, 512)
      c.clip()
      fn()
      c.restore()
    }
    const gradient = (y, h, stops) => {
      const grad = c.createLinearGradient(0, y, 0, y + h)
      stops.forEach(([t, col]) => grad.addColorStop(t, col))
      return grad
    }
    function box(x, y, w, h, fill, r = 0) {
      c.fillStyle = fill
      if (r) {
        c.beginPath()
        c.roundRect(x, y, w, h, r)
        c.fill()
      } else c.fillRect(x, y, w, h)
    }
    function letter(t, x, y, sz, col, italic = false) {
      c.font = (italic ? 'italic ' : '') + '900 ' + sz + 'px Orbitron,Arial'
      c.fillStyle = col
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(t, x, y)
    }
    function bolt(x, y, r) {
      for (const [dy, scale, col] of [
        [2, 1, '#ffffff91'],
        [0, 1, '#21374c'],
        [0, 0.8, '#718399'],
        [-1, 0.35, '#172638']
      ]) {
        c.fillStyle = col
        c.beginPath()
        c.arc(x, y + dy, r * scale, 0, TAU)
        c.fill()
      }
    }
    function edge(col) {
      c.strokeStyle = col
      c.lineWidth = 8
      c.strokeRect(5, 5, 502, 502)
    }
    function vents(x, y, n, w, dy) {
      for (let i = 0; i < n; i++) {
        box(x, y + i * dy, w, dy * 0.6, '#f5f8fe99', 2)
        box(x, y + i * dy, w, dy * 0.4, '#192e42cc', 2)
      }
    }
    function glass(i) {
      const amber = night && i === 1
      const sky = night
        ? amber
          ? ['#452451', '#935980', '#ffbc78', '#d79073', '#643660']
          : ['#0d173a', '#244778', '#4b85b7', '#403f8e', '#1c2257']
        : i === 1
          ? ['#113554', '#2378a8', '#72c6ed', '#2e6c9a', '#0b3f69']
          : ['#0b294e', '#10557a', '#4596ce', '#295f8a', '#143855']
      box(
        0,
        0,
        512,
        512,
        gradient(
          0,
          512,
          sky.map((col, j) => [j * 0.25, col])
        )
      )
      // Hazy reflections of nearby spires.
      for (let j = 0; j < 34; j++) {
        const x = random() * 512,
          h = 90 + random() * 190,
          w = 8 + random() * 33
        box(x, 512 - h, w, h, night ? '#0e1a482a' : '#1434522b')
        box(x, 507 - h, w * 0.92, 5, '#e9f8ff18')
        if (j % 4 === 0) box(x + w / 2, 484 - h, 2, 32, '#1c30525c')
      }
      for (let j = 0; j < 6; j++) {
        const x = 24 + j * 82
        box(x + 4, 86, 68, 4, amber ? '#ffe8ab' : '#9ce5ff8c')
        box(
          x,
          90,
          76,
          125,
          gradient(90, 125, [
            [0, amber ? '#ffd5a079' : '#afeaff45'],
            [1, '#ffe6ae00']
          ])
        )
        for (let k = 0; k < 4; k++) box(x, 109 + k * 11, 69, 2, '#fffff727')
        box(x, 382, 58, 98, '#0b1c3528')
        box(x + 6, 376, 53, 4, amber ? '#fdc989' : '#9ed5e958')
      }
      for (const [x, w] of [
        [44, 15],
        [65, 5],
        [270, 44],
        [320, 13],
        [490, 54]
      ]) {
        c.beginPath()
        c.moveTo(x, 4)
        c.lineTo(x + w, 4)
        c.lineTo(x + w - 133, 512)
        c.lineTo(x - 133, 512)
        c.fillStyle = '#ffffff14'
        c.fill()
      }
      box(
        0,
        0,
        512,
        62,
        gradient(0, 62, [
          [0, '#10182fc4'],
          [1, '#10182f00']
        ])
      )
      box(
        0,
        415,
        512,
        97,
        gradient(415, 97, [
          [0, '#08194200'],
          [1, '#0819429c']
        ])
      )
      for (const y of [173, 464]) {
        box(0, y, 512, 8, '#08223d70')
        box(0, y, 512, 2, '#f1f9ff75')
      }
      edge('#062b41a6')
    }
    tile(0, () => glass(0))
    tile(1, () => glass(1))
    tile(2, () => {
      box(
        0,
        0,
        512,
        512,
        gradient(0, 512, [
          [0, '#2d364e'],
          [0.13, '#4b6178'],
          [0.7, '#364963'],
          [1, '#1d2c44']
        ])
      )
      box(12, 14, 488, 484, '#273951', 23)
      box(
        17,
        19,
        478,
        474,
        gradient(0, 512, [
          [0, '#344b67'],
          [0.35, '#6f88a0'],
          [0.69, '#536a82'],
          [1, '#394b62']
        ]),
        18
      )
      box(84, 91, 344, 129, '#1b2b47', 14)
      box(88, 97, 336, 122, '#0c1b36', 10)
      const light = night ? '#66e6ff' : '#81ffff'
      box(114, 137, 284, 26, light, 8)
      box(126, 137, 260, 9, '#e8ffff')
      box(43, 263, 426, 3, '#42516a')
      box(43, 266, 426, 3, '#dcebf644')
      box(57, 320, 139, 73, '#2c4259')
      letter('C-07', 128, 358, 36, '#d3e4f1')
      for (let i = 0; i < 30; i++) box(58 + 4 * i, 401, 1 + random() * 2, 22, '#e5e9efe3')
      vents(292, 331, 5, 146, 16)
      for (const x of [46, 466]) for (const y of [55, 456]) bolt(x, y, 10)
    })
    tile(3, () => {
      const color = night ? '#a0b6c6' : '#e0ded3'
      box(
        0,
        0,
        512,
        512,
        gradient(0, 512, [
          [0, '#677689'],
          [0.15, color],
          [0.79, night ? '#a9bbcf' : '#fffaec'],
          [1, '#8795a1']
        ])
      )
      for (const x of [11, 495]) {
        box(x, 0, 3, 512, '#677991')
        box(x + 3, 0, 3, 512, '#ffffff66')
      }
      for (const x of [31, 481]) for (const y of [42, 466]) bolt(x, y, 6)
      box(35, 235, 50, 51, '#334656', 3)
      box(41, 240, 37, 40, '#83909b', 2)
      box(39, 262, 43, 10, '#2c3947')
      vents(350, 327, 6, 98, 13)
      for (let i = 0; i < 500; i++) {
        const x = random() * 512,
          y = 512 - random() ** 2 * 512
        box(x, y, random() * 6, 1 + random() * 2, '#1a293d1a')
      }
    })
    tile(4, () => {
      box(
        0,
        0,
        512,
        512,
        gradient(0, 512, [
          [0, '#273752'],
          [0.5, '#536980'],
          [1, '#2b3957']
        ])
      )
      box(40, 35, 432, 442, '#1f3248', 17)
      box(49, 44, 414, 424, '#11253b', 11)
      vents(64, 60, 16, 384, 24)
      for (const x of [17, 495]) for (const y of [23, 487]) bolt(x, y, 7)
    })
    tile(5, () => {
      box(
        0,
        0,
        512,
        512,
        gradient(0, 512, [
          [0, '#172540'],
          [0.69, '#455a78'],
          [1, '#10233b']
        ])
      )
      box(43, 28, 426, 455, '#0b263c', 13)
      box(53, 36, 406, 433, '#264567', 9)
      const accent = night ? '#97e8ff' : '#ffb128'
      const dark = '#102944'
      box(69, 50, 374, 97, accent)
      letter(night ? 'OBSERVATORY' : 'SKYPORT', 256, 103, 32, dark)
      box(69, 151, 374, 248, '#0e243c')
      for (let j = 0; j < 8; j++) {
        const w = 55 + random() * 220
        box(98, 188 + 25 * j, w, 6, '#537ca2')
        box(369, 187 + 25 * j, 41, 9, j % 3 === 0 ? accent : '#b9d6e8')
      }
      for (let i = 0; i < 6; i++) box(71 + i * 64, 421, 48, 9, accent)
    })
    for (let i = 0; i < 2; i++)
      tile(6 + i, () => {
        const color = i ? '#f5643a' : '#1168b0'
        box(
          0,
          0,
          512,
          512,
          gradient(0, 512, [
            [0, '#142c4e'],
            [0.3, color],
            [0.63, color],
            [1, '#223e62']
          ])
        )
        box(30, 23, 452, 461, '#1931493d', 36)
        letter(i ? '02' : '01', 247, 205, 211, '#e8fbff', true)
        for (let j = 0; j < 3; j++) {
          const x = j * 78 + 130
          c.beginPath()
          c.moveTo(x, 387)
          c.lineTo(x + 50, 335)
          c.lineTo(x + 98, 387)
          c.lineTo(x + 75, 387)
          c.lineTo(x + 50, 362)
          c.lineTo(x + 27, 387)
          c.fillStyle = '#dbf8ff'
          c.fill()
        }
        letter('TRANSIT GATE', 256, 436, 19, '#daecff')
      })
    tile(8, () => {
      box(
        0,
        0,
        512,
        512,
        gradient(0, 512, [
          [0, '#152c47'],
          [0.7, '#283f6a'],
          [1, '#152c47']
        ])
      )
      const line = night ? '#94ecff' : '#ffb538'
      box(24, 22, 11, 468, line)
      box(477, 22, 11, 468, line)
      box(60, 61, 392, 68, '#456189')
      letter(night ? 'ARCTIC LABS' : 'AIR TERMINAL', 256, 98, 32, '#e9f7ff')
      if (!night && push) {
        c.save()
        c.translate(256, 299)
        c.rotate(PI / 4)
        box(-98, -98, 196, 196, '#ffad33', 12)
        box(-74, -74, 148, 148, '#263853', 9)
        box(-51, -51, 102, 102, '#ffc35a', 6)
        c.restore()
      } else if (!night) letter('A', 242, 295, 256, '#ffb346', true)
      else {
        c.translate(256, 286)
        c.lineWidth = 15
        c.strokeStyle = line
        for (let k = 0; k < 6; k++) {
          c.beginPath()
          c.moveTo(0, 0)
          c.lineTo(0, -125)
          c.moveTo(-35, -97)
          c.lineTo(0, -62)
          c.lineTo(35, -97)
          c.stroke()
          c.rotate(TAU / 6)
        }
      }
    })
  })
}

export function panels(parent, night, push) {
  const vertices = [],
    uv = [],
    indices = []
  // All panels share the trim sheet, including emissive night windows.
  function face(tile, x, y, z, w, h, angle) {
    const first = vertices.length / 3
    const dx = Math.cos(angle) * w * 0.5,
      dz = -Math.sin(angle) * w * 0.5
    const u = (tile % 3) / 3,
      v = 1 - (Math.floor(tile / 3) + 1) / 3
    vertices.push(
      x - dx,
      y - h * 0.5,
      z - dz,
      x + dx,
      y - h * 0.5,
      z + dz,
      x + dx,
      y + h * 0.5,
      z + dz,
      x - dx,
      y + h * 0.5,
      z - dz
    )
    const lo = 0.004,
      hi = 1 / 3 - lo
    uv.push(u + lo, v + lo, u + hi, v + lo, u + hi, v + hi, u + lo, v + hi)
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  function wall(b, tile, elev, w, h, inset, axis, side, pos = 0) {
    const x = b.x + (axis ? side * (b.w * 0.5 + inset) : pos)
    const z = b.z + (axis ? pos : side * (b.d * 0.5 + inset))
    face(tile, x, elev, z, w, h, axis ? side * PI * 0.5 : side > 0 ? 0 : PI)
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    const map = trims(night, push)
    const mat = new T.MeshLambertMaterial({
      map,
      emissiveMap: map,
      emissive: night ? 0x9287a8 : 0x47546a,
      color: night ? 0xc7d4ff : 0xfffbf7
    })
    const surface = mesh(parent, g, mat)
    surface.receiveShadow = true
  }
  return { face, wall, finish }
}
