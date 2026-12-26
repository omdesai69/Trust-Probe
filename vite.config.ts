import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/Trust-Probe/',
  plugins: [react(), tailwindcss()],
  build: { sourcemap: false, emptyOutDir: true },
})
