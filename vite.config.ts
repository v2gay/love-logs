import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

/**
 * Everything in `public/` (the icons and one manifest per language) belongs to
 * the offline shell, so a new language's manifest is cached without a list to update.
 */
const PUBLIC_SHELL_FILES = readdirSync(new URL('./public/', import.meta.url)).sort();

/**
 * Emits `sw.js` from `scripts/sw.template.js`, filled in with this build's file
 * list and a cache name derived from it. A new build therefore always yields a
 * new service worker (the browser sees changed bytes) and drops the old cache.
 */
function serviceWorker(): Plugin {
  return {
    name: 'love-logs:service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).filter((file) => file !== 'sw.js');
      const files = [...new Set(['index.html', ...built, ...PUBLIC_SHELL_FILES])].sort();
      const cacheName = `love-logs-${createHash('sha256').update(files.join('|')).digest('hex').slice(0, 10)}`;
      const template = readFileSync(new URL('./scripts/sw.template.js', import.meta.url), 'utf8');
      const source = template
        .replace("/*CACHE_NAME*/ 'love-logs-dev'", JSON.stringify(cacheName))
        .replace('/*PRECACHE*/ []', JSON.stringify(['./', ...files.map((file) => `./${file}`)], null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// `base: './'` keeps every asset URL relative, so the build can be hosted at the
// root of a domain or under a sub-path (e.g. GitHub Pages) without changes.
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  css: {
    modules: {
      // `.list-card` -> `styles.listCard`
      localsConvention: 'camelCaseOnly',
    },
  },
  build: {
    target: 'es2022',
  },
  server: {
    // Reachable from a phone on the same network while developing.
    host: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
