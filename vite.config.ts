import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'VYRA — Your body. Your journey.', short_name: 'VYRA', lang: 'nl', start_url: '/', display: 'standalone',
        background_color: '#FAF5F0', theme_color: '#FAF5F0', description: 'Rustige hulp bij voeding, beweging en herstel.',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//, /^\/\.netlify\//],
        globPatterns: ['**/*.{js,css,html,png}'],
        // Het grote offline herkenningsmodel wordt pas bij gebruik opgehaald en dan bewaard.
        globIgnores: ['**/transformers*', '**/ort*'],
        runtimeCaching: [
          { urlPattern: /\/assets\/(transformers|ort).*/, handler: 'CacheFirst', options: { cacheName: 'vyra-model-runtime' } },
          { urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, handler: 'CacheFirst', options: { cacheName: 'vyra-fonts', expiration: { maxEntries: 30 } } },
          { urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*onnxruntime.*/, handler: 'CacheFirst', options: { cacheName: 'vyra-model-runtime' } },
        ],
      },
    }),
  ],
});
