import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// __dirname does not exist in an ESM config file.
const __dirname = dirname(fileURLToPath(import.meta.url))

/**
 * Build #1 — everything that is allowed to be an ES module:
 *   (the toolbar popup is gone: clicking the icon toggles the sidebar,
 *    so there is no popup page to build)
 *   - options (settings page)
 *   - newtab (prompt library, chrome_url_overrides)
 *   - background service worker  ("type": "module" in the manifest)
 *
 * The content script is NOT built here: content scripts are classic scripts,
 * they cannot be ES modules, so they get their own IIFE build.
 * See vite.content.config.ts
 */
export default defineConfig({
  root: resolve(__dirname, 'src'),
  publicDir: resolve(__dirname, 'public'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  /**
   * Dev only. prompts-server sends no CORS headers, so the dev harness cannot
   * call it from the page — the real extension does not care, because the
   * service worker is exempt when host_permissions cover the origin. This
   * proxy gives the harness the same freedom.
   */
  server: {
    proxy: {
      '/pgapi': {
        target: 'https://prompts-server.vercel.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/pgapi/, ''),
      },
    },
  },
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
    target: 'chrome114',
    rollupOptions: {
      input: {
        options: resolve(__dirname, 'src/options/index.html'),
        newtab: resolve(__dirname, 'src/newtab/index.html'),
        background: resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
})
