import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { plainPage, structuredData } from './src/plain.ts'

export default defineConfig({
  plugins: [react(), {
    name: 'plain-page',
    transformIndexHtml: (html) => html.replace('<!--plain-->', plainPage).replace('<!--data-->', () => `<script type="application/ld+json">${structuredData()}</script>`),
  }],
  // three.js is the only big chunk and it loads after the text is on screen
  build: { chunkSizeWarningLimit: 700 },
})
