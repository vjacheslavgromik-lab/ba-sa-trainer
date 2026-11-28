import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Относительные пути: сайт открывается с GitHub Pages из подпапки репозитория.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    // Офлайн-режим: сервис-воркер предзагружает всё приложение (скрипты, теорию, движок SQL, картинки),
    // поэтому после первой загрузки оно работает без сети. Обновление применяется по кнопке (registerType: prompt).
    VitePWA({
      disable: Boolean(process.env.VITEST),
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'BA → System Analyst: тренажёр',
        short_name: 'BA → SA',
        description: 'Обучающее приложение для бизнес-аналитиков, которые становятся системными аналитиками.',
        lang: 'ru',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#1d4ed8',
        categories: ['education'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
