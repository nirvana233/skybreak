// Exercise the exact server customers receive in a directory without node_modules.
import { unzipSync } from 'fflate'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { once } from 'node:events'
import { readFile, mkdir, writeFile, mkdtemp } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'
const entries = unzipSync(await readFile('release/Skybreak.zip'))
const temp = await mkdtemp(join(tmpdir(), 'skybreak-check-'))
for (const [file, bytes] of Object.entries(entries)) {
  assert.ok(file.startsWith('Skybreak/') && !file.includes('..') && !file.includes('node_modules'))
  const dest = join(temp, file)
  await mkdir(dirname(dest), { recursive: true })
  await writeFile(dest, bytes)
}
const cwd = join(temp, 'Skybreak')
const child = spawn(process.execPath, ['server/play.mjs'], {
  cwd,
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit']
})
const output = createInterface({ input: child.stdout })
const closed = once(child, 'close')
try {
  const [line] = await Promise.race([
    once(output, 'line', { signal: AbortSignal.timeout(15000) }),
    closed.then(() => {
      throw Error('Server exited too soon')
    })
  ])
  const base = 'http://127.0.0.1:' + Number(line.match(/port (\d+)/)[1])
  console.log('Testing bundled server on', base)
  const index = await fetch(base, { headers: { 'Accept-Encoding': 'br' } })
  assert.equal(index.headers.get('content-encoding'), 'br')
  const html = await index.text()
  assert.match(html, /破空 SKYBREAK/)
  assert.ok(!html.includes('/src/'))
  const plain = await fetch(base, { headers: { 'Accept-Encoding': 'br;q=0' } })
  assert.equal(plain.headers.has('content-encoding'), false)
  assert.equal(await plain.text(), html)
  const paths = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(m => m[1])
  for (const file of [...paths, '/art/solaris.webp', '/art/night.webp', '/NOTICE.txt']) {
    const res = await fetch(base + file, { method: 'HEAD' })
    assert.equal(res.status, 200, file)
    assert.ok(Number(res.headers.get('content-length')) > 0)
    assert.ok(res.headers.has('etag'))
    const cached = await fetch(base + file, { headers: { 'If-None-Match': res.headers.get('etag') } })
    assert.equal(cached.status, 304)
  }
  for (const file of ['/src/main.js', '/package.json', '/server/play.mjs', '/Skybreak.html'])
    assert.equal((await fetch(base + file)).status, 404)
  console.log('Compressed index, static resources, validators and source separation passed')
  const check = spawn(process.execPath, ['tests/rooms.mjs'], {
    env: { ...process.env, BASE_URL: base },
    stdio: 'inherit'
  })
  const [code] = await once(check, 'close')
  assert.equal(code, 0)
  console.log('Unpacked multiplayer game verified without installing packages')
} finally {
  output.close()
  if (child.exitCode === null) child.kill('SIGTERM')
  await closed
}
