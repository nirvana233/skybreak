import { build } from 'vite'
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { heroes, maps } from '../src/data.js'

await mkdir('release', { recursive: true })
const data = async (file, type) => 'data:' + type + ';base64,' + (await readFile(file)).toString('base64')
const bundles = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: 200000,
    rollupOptions: { input: 'src/main.js', output: { inlineDynamicImports: true, format: 'iife' } }
  }
})
const out = bundles[0]?.output || bundles.output
const logo = await data('public/mark.svg', 'image/svg+xml')
const font = await data('public/type.woff', 'font/woff')
const css = out
  .filter(o => o.fileName.endsWith('.css'))
  .map(o => o.source)
  .join('\n')
  .replaceAll('/type.woff', font)
const js = out
  .find(o => o.type === 'chunk')
  .code.replaceAll('/mark.svg', logo)
  .replaceAll('</script', '<\\/script')
assert(!css.includes('url(/'), 'Fonts must be bundled')
const images = {}
for (const file of await readdir('public/art')) {
  if (file.endsWith('.webp'))
    images[file.slice(0, -5)] = (await readFile('public/art/' + file)).toString('base64')
}
for (const item of [...heroes, ...maps]) assert(images[item.id], 'Missing artwork for ' + item.name)
const assetLoader = `globalThis.skyArt={}
for(const [key,b64] of Object.entries(${JSON.stringify(images)})){
 const data=Uint8Array.from(atob(b64),v=>v.charCodeAt(0))
 globalThis.skyArt[key]=URL.createObjectURL(new Blob([data],{type:'image/webp'}))
}`
const notes = await readFile('public/NOTICE.txt', 'utf8')
const html = (await readFile('index.html', 'utf8'))
  .replace(/<link rel="preload".*\n/g, '')
  .replace('/mark.svg', logo)
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    /<script type="module".*<\/script>/,
    () => '<script>' + assetLoader + '\n</script><script>' + js + '</script>'
  )
  .replace('</body>', () => '<script type="text/plain" id="notices">' + notes + '</script></body>')
await writeFile('release/Skybreak.html', html)
console.log('Offline build:', (Buffer.byteLength(html) / 1048576).toFixed(2), 'MiB')
