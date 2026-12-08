import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  // Explicitly clear PostCSS plugins so Vite does not inherit parent workspace Tailwind config
  css: { postcss: { plugins: [] } },
  server: { host: '0.0.0.0', port: 5194 },
  preview: { host: '0.0.0.0', port: 5195 },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
});
