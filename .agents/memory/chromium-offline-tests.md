---
name: Chromium offline persistence tests
description: Reliable profile shutdown behavior for browser tests that validate local saves across offline relaunches.
---

Close Chromium through the DevTools `Browser.close` command and wait for the process to exit before reusing its profile. Use operating-system termination only if graceful shutdown times out.

**Why:** A forced shutdown made local storage disappear on the next launch while the same profile's service-worker cache remained, which looked like an app data-loss bug.

**How to apply:** Use graceful shutdown in browser tests that check persistent storage across browser-process restarts; treat forced termination as timeout recovery only.
