import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

function offlineShellPlugin() {
  return {
    name: 'offline-app-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle(_outputOptions, bundle) {
      const precache = new Map();
      const addAsset = (url, content) => precache.set(url, content);
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') {
        throw new Error('The offline app shell requires the generated index.html asset.');
      }

      addAsset('/', html.source);
      addAsset('/index.html', html.source);
      for (const [fileName, output] of Object.entries(bundle)) {
        if (fileName === 'index.html' || output.type === 'asset' && fileName === 'sw.js') continue;
        if (output.type === 'chunk') addAsset(`/${fileName}`, output.code);
        else if (output.type === 'asset') addAsset(`/${fileName}`, output.source);
      }
      for (const fileName of ['manifest.webmanifest', 'icon.svg']) {
        addAsset(`/${fileName}`, readFileSync(new URL(`./public/${fileName}`, import.meta.url)));
      }

      const revisionManifest = [...precache.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([url, content]) => `${url}:${createHash('sha256').update(content).digest('hex')}`)
        .join('\n');
      const version = createHash('sha256').update(revisionManifest).digest('hex').slice(0, 12);
      const cacheName = `anime-universe-kombat-shell-${version}`;
      const precacheUrls = JSON.stringify([...precache.keys()]);
      const serviceWorker = [
        `const CACHE_PREFIX = 'anime-universe-kombat-shell-';`,
        `const CACHE_NAME = ${JSON.stringify(cacheName)};`,
        `const PRECACHE_URLS = ${precacheUrls};`,
        `self.addEventListener('install', (event) => {`,
        `  event.waitUntil((async () => {`,
        `    const cache = await caches.open(CACHE_NAME);`,
        `    try {`,
        `      await cache.addAll(PRECACHE_URLS);`,
        `    } catch (error) {`,
        `      await caches.delete(CACHE_NAME);`,
        `      throw error;`,
        `    }`,
        `  })());`,
        `});`,
        `self.addEventListener('activate', (event) => {`,
        `  event.waitUntil((async () => {`,
        `    const cacheNames = await caches.keys();`,
        `    await Promise.all(cacheNames`,
        `      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)`,
        `      .map((name) => caches.delete(name)));`,
        `    await self.clients.claim();`,
        `  })());`,
        `});`,
        `self.addEventListener('fetch', (event) => {`,
        `  const request = event.request;`,
        `  const url = new URL(request.url);`,
        `  if (url.origin !== self.location.origin || request.method !== 'GET') return;`,
        `  if (request.mode === 'navigate') {`,
        `    event.respondWith((async () => {`,
        `      const cache = await caches.open(CACHE_NAME);`,
        `      return (await cache.match('/index.html')) ?? fetch(request);`,
        `    })());`,
        `    return;`,
        `  }`,
        `  if (!['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)) return;`,
        `  event.respondWith((async () => {`,
        `    const cache = await caches.open(CACHE_NAME);`,
        `    return (await cache.match(request)) ?? fetch(request);`,
        `  })());`,
        `});`,
      ].join('\n');

      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker });
    },
  };
}

export default defineConfig({
  plugins: [offlineShellPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5000,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three-vendor';
          return undefined;
        },
      },
    },
  },
});
