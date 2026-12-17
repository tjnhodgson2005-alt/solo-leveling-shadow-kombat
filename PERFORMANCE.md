# Performance notes

## Production bundle

Measured with `npm run build` on December 16, 2026:

| JavaScript chunk | Raw bytes | Gzip bytes | When it loads |
| --- | ---: | ---: | --- |
| `index-*.js` | 91,977 | 30,059 | Initial page load |
| `three-vendor-*.js` | 516,187 | 129,595 | Initial page load |
| `animeRoster-*.js` | 61,515 | 24,331 | First game-mode selection |

The initial JavaScript transfer is 608,164 raw bytes (159,654 gzip), about 9% smaller raw and 13% smaller gzip than the previous single 669,043-byte chunk. The roster remains complete and loads locally on the first mode selection. All JavaScript chunks together are 669,677 raw bytes (183,985 gzip).

Vite still reports the 516,187-byte Three.js vendor chunk because it exceeds the default 500 kB warning threshold. The renderer is a required local dependency; the app chunk and roster are separate so they can be cached independently. The warning remains enabled rather than being hidden by changing Vite's threshold.

## Browser measurements

The repeatable browser check uses headless Chromium at a 1280 × 720 window size. It reports SwiftShader software WebGL, not a physical GPU. During an idle-versus fight, it measured:

| Render quality | Canvas backing size | Observed frame rate | 95th-percentile frame interval |
| --- | ---: | ---: | ---: |
| Performance | 921 × 455 | 21.8 rAF FPS | 66.7 ms |
| Balanced | 1,280 × 633 | 17.3 rAF FPS | 83.3 ms |
| Detail | 1,600 × 791 | 13.8 rAF FPS | 99.9 ms |

These software-rendered results confirm that quality levels change the pixel workload and persist across reloads. They do **not** establish 60 FPS on supported desktop hardware. Static menus and paused scenes are rendered at up to 24 FPS; active fights continue using the full animation loop.

## Local tests

Run the production build and unit tests with:

```bash
npm run build
npm test
```

Run the repeatable browser checks with the Vite workflow running:

```bash
GAME_URL=http://127.0.0.1:5000/ python3 test/cpu_difficulty_browser.py
```
