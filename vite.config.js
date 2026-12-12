import { defineConfig } from 'vite'
import { rooms } from './server/rooms.js'
const connect = server => {
  if (server.httpServer) rooms(server.httpServer)
}
const hosts = ['.preview.chatgpt.site']
export default defineConfig({
  server: { allowedHosts: hosts },
  preview: { allowedHosts: hosts },
  plugins: [{ name: 'arena-rooms', configureServer: connect, configurePreviewServer: connect }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('three/build/three.core')) return 'three-core'
          if (id.includes('node_modules/three')) return 'three-webgl'
        }
      }
    }
  }
})
