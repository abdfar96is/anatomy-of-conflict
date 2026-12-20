import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { seo } from './scripts/seo';

export default defineConfig({
  plugins: [react(), seo()],
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
