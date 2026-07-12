import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { defineConfig } from 'vite'

const root = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  base: '/play/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        orbit: resolve(root, 'orbit/index.html'),
        elements: resolve(root, 'elements/index.html'),
        kaleido: resolve(root, 'kaleido/index.html'),
        descent: resolve(root, 'descent/index.html'),
        money: resolve(root, 'money/index.html'),
        reflex: resolve(root, 'reflex/index.html'),
        wordfall: resolve(root, 'wordfall/index.html'),
      },
    },
  },
})
