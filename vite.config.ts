import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// relative base so the same bundle works on Vercel and inside Electron (file://)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 1200 },
})
