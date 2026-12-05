import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The FastAPI backend on this machine
const BACKEND_URL = 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Allows opening the dev server through a VS Code port-forwarding tunnel
    // (https://<id>-5173.<region>.devtunnels.ms); the leading dot covers every subdomain.
    // localhost keeps working as before.
    allowedHosts: ['.devtunnels.ms'],
    // /api/... requests to the dev server are passed to the backend, so a tunnel needs
    // only port 5173. The app uses this when VITE_API_URL is set to an empty string
    // (see .env.local.example); by default it still calls the backend directly.
    proxy: {
      '/api': { target: BACKEND_URL, changeOrigin: true },
    },
  },
})
