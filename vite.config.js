import { defineConfig } from 'vite';

import { phonePlugin } from './tools/phone-server.js';

export default defineConfig({
  plugins: [phonePlugin()],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**'] }, hmr: false },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  clearScreen: false,
});
