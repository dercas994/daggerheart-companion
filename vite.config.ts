import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' serve per far funzionare i percorsi dentro l'APK Capacitor
// demo.html è la pagina demo ad accesso libero, separata da quella principale
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 1200, rollupOptions: { input: { main: 'index.html', demo: 'demo.html' } } },
})
