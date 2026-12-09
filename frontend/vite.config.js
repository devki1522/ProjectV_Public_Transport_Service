import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: true,
    proxy: {
      '/api': process.env.API_PROXY_TARGET || 'http://backend:8080',
      '/swagger': process.env.API_PROXY_TARGET || 'http://backend:8080',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    restoreMocks: true,
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  },
})
