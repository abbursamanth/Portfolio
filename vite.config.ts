import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // three.js is the only big chunk and it loads after the text is on screen
  build: { chunkSizeWarningLimit: 700 },
})
