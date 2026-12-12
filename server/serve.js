import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync } from 'node:zlib'
import { rooms } from './rooms.js'

// Only serve the public production build, never the source tree.
const path = fileURLToPath(new URL('../dist/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8'
}
const files = new Map()
function collect(folder = '') {
  for (const file of readdirSync(path + folder, { withFileTypes: true })) {
    if (file.isDirectory()) collect(folder + file.name + '/')
    if (!file.isFile()) continue
    const type = types[extname(file.name)]
    if (!type) continue
    const content = readFileSync(path + folder + file.name)
    const etag = 'W/"' + createHash('sha256').update(content).digest('base64url') + '"'
    files.set('/' + folder + file.name, {
      type,
      content,
      etag,
      br: type.startsWith('text/') ? brotliCompressSync(content) : null
    })
  }
}
collect()
if (!files.has('/index.html')) throw Error('Build the client with npm run build before starting the server.')
const server = createServer((req, res) => {
  const name = req.url.split('?')[0]
  const file = files.get(name === '/' ? '/index.html' : name)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405)
    res.end()
    return
  }
  if (!file) {
    res.writeHead(404)
    res.end()
    return
  }
  const cache = {
    ETag: file.etag,
    Vary: 'Accept-Encoding',
    'Cache-Control': name.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache'
  }
  if (req.headers['if-none-match']?.split(/,\s*/).includes(file.etag)) {
    res.writeHead(304, cache)
    res.end()
    return
  }
  const acceptsBR = (req.headers['accept-encoding'] || '')
    .toLowerCase()
    .split(',')
    .some(item => {
      const [algorithm, q = '1'] = item.trim().split(/\s*;\s*q\s*=\s*/)
      return algorithm === 'br' && Number(q) > 0
    })
  const br = file.br && acceptsBR
  const data = br ? file.br : file.content
  res.writeHead(200, {
    'Content-Type': file.type,
    'Content-Length': data.length,
    ...cache,
    ...(br ? { 'Content-Encoding': 'br' } : {}),
    'X-Content-Type-Options': 'nosniff'
  })
  res.end(req.method === 'HEAD' ? undefined : data)
})
rooms(server)
server.on('upgrade', (req, socket) => {
  if (req.url !== '/arena') socket.destroy()
})
const port = Number(process.env.PORT || 3000)
server.listen(port, process.env.HOST || '0.0.0.0', () =>
  console.log('SKYBREAK running on port', server.address().port)
)
