import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('leaflet') || id.includes('react-leaflet')) return 'map-vendor'
          if (id.includes('framer-motion') || id.includes('react-icons')) return 'ui-vendor'
          if (id.includes('@reduxjs/toolkit') || id.includes('react-redux') || id.includes('redux-persist')) return 'state-vendor'
          if (id.includes('react-dom') || id.includes('react-router') || id.includes('scheduler')) return 'react-vendor'
        },
      },
    },
  },
})
