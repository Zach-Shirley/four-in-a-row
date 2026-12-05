import { defineConfig } from 'vite';
import { pwa } from './build/pwa-plugin';

// Base path: BASE_PATH env or `vite build --base=/play/four-in-a-row/`. Defaults to "/".
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [pwa('four-in-a-row')],
  server: { host: '127.0.0.1', port: 5661, strictPort: true },
  preview: { host: '127.0.0.1', port: 5662, strictPort: true },
});
