/// <reference types="node" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: Number(process.env.WEB_PORT ?? 5173),
    // Keycloak only sends people back to the address it knows
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT ?? 8088}` },
  },
  // Recharts is most of the code and changes least, so it gets a file that browsers can keep
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'charts', test: /recharts|d3-/ }] } } } },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
})
