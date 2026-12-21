import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': here('./src'),
      // the API contract in api/contract, shared with the app and the API (types only)
      '@contract': here('../api/contract'),
    },
  },
  // host: true also serves the site on your Wi-Fi address, so links shared from the phone app open
  server: { port: 5173, host: true, fs: { allow: ['..'] } },
});
