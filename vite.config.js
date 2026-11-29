import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { handleApi } from './server/api.js'

function accountApiPlugin() {
  const middleware = (request, response, next) => {
    if (!handleApi(request, response)) next()
  }

  return {
    name: 'pokestore-account-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/pokeStore/',
  plugins: [vue(), accountApiPlugin()],
  server: {
    fs: {
      deny: ['**/usuariosRegistrados.json'],
    },
  },
})
