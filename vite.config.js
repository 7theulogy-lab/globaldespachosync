import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['globalmarket-logo.png', 'pda-icon-192.png', 'pda-icon-512.png', 'sounds/*.mp3'],
      manifest: {
        name: 'Control de Despachos',
        short_name: 'Despachos',
        description: 'Gestión compartida de despachos desde PDA y computador',
        theme_color: '#006B83',
        background_color: '#F4F5F7',
        display: 'standalone',
        icons: [
          { src: 'pda-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pda-icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      }
    })
  ]
});
