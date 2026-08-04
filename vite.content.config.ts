import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// __dirname does not exist in an ESM config file.
const __dirname = dirname(fileURLToPath(import.meta.url))

/**
 * Build #2 — the content script.
 *
 * Hard requirements from Chrome MV3:
 *   - a single, self-contained classic script (IIFE), no import/export, no chunks
 *   - no CSS file emitted: the stylesheet is imported with `?inline` and injected
 *     straight into the shadow root, so the host page is never touched.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  publicDir: false,
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: false, // build #1 already cleaned it
    sourcemap: false,
    target: 'chrome114',
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: resolve(__dirname, 'src/content/index.tsx'),
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'content.js',
        assetFileNames: 'assets/[name][extname]',
        extend: true,
      },
    },
  },
})
