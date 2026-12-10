import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  
  server: {
    port: 5173,
    host: true, // Allow access from network
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '^/health$': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    }
  },
  
  // Build optimization
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false, // Disable sourcemaps in production for smaller bundle
    minify: 'esbuild', // Use esbuild (built-in) instead of terser
    rollupOptions: {
      output: {
        manualChunks: {
          // Split vendor chunks for better caching
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'ui-vendor': ['framer-motion', 'lucide-react'],
          'state-vendor': ['zustand'],
        },
      },
    },
    // Increase chunk size warning limit
    chunkSizeWarningLimit: 1000,
  },
  
  // Resolve aliases
  resolve: {
    alias: {
      '@': '/src',
      '@components': '/src/components',
      '@hooks': '/src/hooks',
      '@services': '/src/services',
      '@store': '/src/store',
      '@types': '/src/types',
      '@styles': '/src/styles',
    }
  },
  
  // Preview settings (for production preview)
  preview: {
    port: 4173,
    host: true,
  },
  
  // CSS processing
  css: {
    devSourcemap: true,
  },
  
  // Environment variables prefix
  envPrefix: 'VITE_',
})
