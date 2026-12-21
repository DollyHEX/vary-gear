/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { HEADERS } from './scripts/security-headers.mjs'

// Vary Gear のビルド設定。外の部品・外のフォントは読まない（ぜんぶ同梱）
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  // 本番と同じ安全の札で、ビルドしたものを確かめる
  preview: { headers: HEADERS, port: 4173, strictPort: true },
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
  },
})
