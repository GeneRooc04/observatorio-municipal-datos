import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const envDir = path.resolve(__dirname, '..')
  const env = loadEnv(mode, envDir, '')
  // BASE_PATH: carpeta donde se publica el sistema (ej. /observatorio).
  const basePath = (env.BASE_PATH || '').trim().replace(/\/+$/, '')

  return {
    plugins: [react()],
    envDir,
    base: `${basePath}/`,
  }
})
