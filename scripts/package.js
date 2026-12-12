// Build a self-contained Node room server. The unpacked game runs with Node
// alone even when the user has no internet connection or npm cache.
import { build } from 'vite'
import { zipSync, unzipSync } from 'fflate'
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { isBuiltin } from 'node:module'
import { createHash } from 'node:crypto'

const buildOutput = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  // The portable build must never assume optional native Node add-ons exist.
  // ws uses Node built-ins and its bundled JS implementations in this mode.
  define: {
    'process.env.WS_NO_BUFFER_UTIL': 'true',
    'process.env.WS_NO_UTF_8_VALIDATE': 'true'
  },
  ssr: { noExternal: ['ws'] },
  build: {
    ssr: 'server/serve.js',
    write: false,
    minify: false,
    target: 'node22',
    rollupOptions: { output: { inlineDynamicImports: true, format: 'es' } }
  }
})
const [server] = buildOutput.output || buildOutput[0].output
assert(server.imports.every(isBuiltin), 'The room server must only need Node built-ins')
assert(!server.code.includes('WS_NO_BUFFER_UTIL'), 'Optional native add-on branch survived bundling')
assert(!server.code.includes(process.cwd()), 'The archive must not contain absolute paths')
const zipFiles = {}
const add = (name, buf) => {
  assert(!name.includes('..'))
  const level = /\.(webp|woff2?|jpg)$/.test(name) ? 0 : 7
  zipFiles['Skybreak/' + name] = [buf, { level }]
}
async function collect(folder) {
  for (const ent of await readdir(folder, { withFileTypes: true })) {
    const name = folder + '/' + ent.name
    if (ent.isDirectory()) await collect(name)
    if (ent.isFile() && name !== 'server/play.mjs') add(name, await readFile(name))
  }
}
for (const folder of ['src', 'server', 'public', 'dist', 'tests', 'scripts']) await collect(folder)
for (const file of [
  '.gitignore',
  '.prettierrc.json',
  'index.html',
  'package.json',
  'package-lock.json',
  'subset.sh',
  'vite.config.js',
  'README.md'
])
  add(file, await readFile(file))
add(
  'server/play.mjs',
  Buffer.from(
    '// SKYBREAK room server. Includes ws under the MIT license. See ../public/NOTICE.txt\n' + server.code
  )
)
const offline = await readFile('release/Skybreak.html')
add('Skybreak.html', offline)
await mkdir('release', { recursive: true })
const archive = zipSync(zipFiles)
const recovered = unzipSync(archive)
for (const [name, [bytes]] of Object.entries(zipFiles)) {
  assert(Buffer.from(recovered[name]).equals(bytes), 'ZIP verification failed for ' + name)
}
await writeFile('release/Skybreak.zip', archive)
const hash = (name, buf) => createHash('sha256').update(buf).digest('hex') + '  ' + name + '\n'
await writeFile('release/SHA256SUMS', hash('Skybreak.zip', archive) + hash('Skybreak.html', offline))
console.log(
  Object.keys(recovered).length,
  'files verified in Skybreak.zip,',
  (archive.length / 1048576).toFixed(2),
  'MiB'
)
