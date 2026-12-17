# Offline play

The production build includes a web app manifest and a local service worker. On the first online visit, the worker caches the HTML shell, the versioned JavaScript and CSS chunks, the complete anime roster, the manifest, and the local icon. The title screen reports **OFFLINE READY** only after the cache install succeeds.

Keep the production page open until that status appears. The Vite development server does not register the service worker, so use a production build to install and test offline support:

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

## Cache updates

Each build gets a cache name derived from the content of its app shell and assets. The worker stages every new file before installation can complete. If any file is missing, it removes the incomplete cache and leaves the current version active. A successfully installed update waits for existing game tabs to close before activation, then removes only older Anime Universe Kombat caches. It does not access or clear the game's local-storage save.

The active worker serves the matching cached HTML and assets together. The roster and all 3D assets are local; the game does not require remote fonts, media, APIs, paid services, or AI services.

## First-visit limitation

A browser that has never received the app files cannot download them while offline. It must open the production game online at least once and finish caching before an offline launch will work. Clearing the browser's site data also removes the offline cache.

## Browser verification

With the production preview running, use:

```bash
GAME_URL=http://127.0.0.1:4173/ python3 test/offline_launch_browser.py
```

The test installs the cache, closes and reopens Chromium with the same browser profile, disables networking, then opens the game and enters a local fight.
