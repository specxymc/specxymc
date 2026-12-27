import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'charts',
              test: /node_modules[\\/](recharts|d3-|victory-vendor|redux|@reduxjs)/,
            },
            { name: 'react', test: /node_modules[\\/](react-dom|react-router|scheduler)/ },
            { name: 'forms', test: /node_modules[\\/](zod|react-hook-form)/ },
          ],
        },
      },
    },
  },
})
