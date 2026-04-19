import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // expose to local network (useful for mobile testing)
    https: false,

    // ── Backend proxy ────────────────────────────────────────────────
    // Proxies /api/* and /health → http://localhost:8000
    // This avoids CORS entirely in development — the browser thinks
    // all requests go to localhost:5173 (same origin as the React app).
    //
    // To use: start backend with: uvicorn main:app --port 8000
    // Then all apiClient.js calls work seamlessly.
    proxy: {
      '/api': {
        target:       'http://localhost:8000',
        changeOrigin: true,
        secure:       false,
      },
      '/health': {
        target:       'http://localhost:8000',
        changeOrigin: true,
        secure:       false,
      },
    },
  },
  optimizeDeps: {
    exclude: [], // MediaPipe + TF.js loaded from CDN
  },
})
