import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': here('./src'),
      // the API contract shared with the app and the API (types only)
      '@shared': here('../shared'),
    },
  },
  server: { port: 5173, fs: { allow: ['..'] } },
});
