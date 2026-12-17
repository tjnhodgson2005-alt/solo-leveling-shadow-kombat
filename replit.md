# Running this project on Replit

This is a Vite and Three.js browser game prototype.

## Start the app

The Replit workflow runs:

```bash
npm run dev
```

The development server listens on port 5000 and allows Replit's preview proxy.
To install dependencies manually after a fresh clone, run `npm install`.

## Build

Run `npm run build` to create the production bundle in `dist/`.

## Offline play

The production build registers a local service worker; `npm run dev` intentionally does not. Open the production build online once and wait for the title screen to say **OFFLINE READY** before closing the browser. A browser that has never received the app files cannot load the game offline. See `OFFLINE.md` for the cache update policy and browser test.
