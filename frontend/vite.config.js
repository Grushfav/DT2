import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['socket.io-client']
  },
  optimizeDeps: {
    include: ['socket.io-client']
  },
  server: {
    // SPA: /admin and deep links work in dev
    historyApiFallback: true,
  },
  preview: {
    historyApiFallback: true,
  },
})
