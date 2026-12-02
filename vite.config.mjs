import { defineConfig, loadEnv } from 'vite'
import { coachApi } from './server/coach.mjs'

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const middleware = coachApi(env)
  return {
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    preview: { host: '127.0.0.1', port: 5173, strictPort: true },
    plugins: [
      {
        name: 'fitcycle-coach',
        configureServer(server) {
          server.middlewares.use(middleware)
        },
        configurePreviewServer(server) {
          server.middlewares.use(middleware)
        },
      },
    ],
  }
})
