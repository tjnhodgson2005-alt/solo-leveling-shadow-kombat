"""Verify a production build can relaunch and play after its files are cached."""

import json
import os
import signal
import socket
import subprocess
import tempfile
import time
import unittest
import urllib.request

from cpu_difficulty_browser import CHROMIUM, GAME_URL, DevTools


class OfflineLaunchBrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not os.path.isfile(CHROMIUM):
            raise RuntimeError(f"Chromium not found at {CHROMIUM}; set CHROMIUM_BIN to a local binary")
        cls.profile_dir = tempfile.TemporaryDirectory(prefix="auk-offline-profile-")
        cls.start_browser()

    @classmethod
    def start_browser(cls):
        with socket.socket() as port_socket:
            port_socket.bind(("127.0.0.1", 0))
            cls.debug_port = port_socket.getsockname()[1]
        cls.browser = subprocess.Popen(
            [
                CHROMIUM,
                "--headless=new",
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--disable-background-networking",
                "--enable-webgl",
                "--enable-unsafe-swiftshader",
                "--ignore-gpu-blocklist",
                "--remote-allow-origins=*",
                f"--remote-debugging-port={cls.debug_port}",
                f"--user-data-dir={cls.profile_dir.name}",
                "--window-size=1280,720",
                "about:blank",
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        version_url = f"http://127.0.0.1:{cls.debug_port}/json/version"
        for _ in range(100):
            try:
                with urllib.request.urlopen(version_url, timeout=1) as response:
                    browser_info = json.load(response)
                break
            except Exception:
                if cls.browser.poll() is not None:
                    raise RuntimeError("Chromium exited before its debugging endpoint became available")
                time.sleep(0.1)
        else:
            raise RuntimeError("Chromium debugging endpoint did not start")

        new_tab_url = f"http://127.0.0.1:{cls.debug_port}/json/new?about:blank"
        request = urllib.request.Request(new_tab_url, method="PUT")
        with urllib.request.urlopen(request, timeout=5) as response:
            page = json.load(response)
        cls.browser_devtools = DevTools(browser_info["webSocketDebuggerUrl"])
        cls.devtools = DevTools(page["webSocketDebuggerUrl"])
        cls.devtools.command("Page.enable")
        cls.devtools.command("Runtime.enable")
        cls.devtools.command("Page.addScriptToEvaluateOnNewDocument", {
            "source": """
              window.__offlineAuditErrors = [];
              window.__offlineAuditSaveAtStart = localStorage.getItem('anime-universe-kombat.progress');
              addEventListener('error', event => window.__offlineAuditErrors.push(event.message));
              addEventListener('unhandledrejection', event => window.__offlineAuditErrors.push(String(event.reason)));
            """,
        })

    @classmethod
    def stop_browser(cls):
        closed_cleanly = False
        if getattr(cls, "browser_devtools", None):
            try:
                cls.browser_devtools.command("Browser.close")
                closed_cleanly = True
            except (ConnectionError, OSError, RuntimeError):
                pass
            try:
                cls.browser_devtools.close()
            except OSError:
                pass
            cls.browser_devtools = None
        if getattr(cls, "devtools", None):
            try:
                cls.devtools.close()
            except OSError:
                pass
            cls.devtools = None
        browser = getattr(cls, "browser", None)
        if browser:
            if closed_cleanly:
                try:
                    browser.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    closed_cleanly = False
            if not closed_cleanly:
                try:
                    os.killpg(browser.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
                try:
                    browser.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    try:
                        os.killpg(browser.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                    browser.wait(timeout=5)
            cls.browser = None

    @classmethod
    def tearDownClass(cls):
        cls.stop_browser()
        if hasattr(cls, "profile_dir"):
            for attempt in range(10):
                try:
                    cls.profile_dir.cleanup()
                    break
                except OSError:
                    if attempt == 9:
                        raise
                    time.sleep(0.1)

    def wait_for(self, expression, timeout=20):
        end = time.time() + timeout
        while time.time() < end:
            if self.devtools.evaluate(expression):
                return
            time.sleep(0.1)
        raise AssertionError(f"Timed out waiting for browser condition: {expression}")

    def dispatch_key(self, event_type, key, code, virtual_key):
        self.devtools.command("Input.dispatchKeyEvent", {
            "type": event_type,
            "key": key,
            "code": code,
            "windowsVirtualKeyCode": virtual_key,
            "nativeVirtualKeyCode": virtual_key,
        })

    def test_cached_production_game_reopens_and_fights_offline(self):
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('#offline-status'))")
        self.wait_for("document.querySelector('#offline-status').textContent.includes('OFFLINE READY')", timeout=35)
        self.wait_for("Boolean(navigator.serviceWorker.controller)", timeout=10)

        cache_info = self.devtools.evaluate("""
          (async () => {
            const names = (await caches.keys())
              .filter(name => name.startsWith('anime-universe-kombat-shell-'));
            const urls = [];
            for (const name of names) {
              const cache = await caches.open(name);
              for (const request of await cache.keys()) urls.push(new URL(request.url).pathname);
            }
            return { names, urls };
          })()
        """)
        self.assertEqual(len(cache_info["names"]), 1, "A fresh install should have one active versioned app cache")
        self.assertRegex(cache_info["names"][0], r"^anime-universe-kombat-shell-[0-9a-f]{12}$")
        for required_path in ("/index.html", "/manifest.webmanifest", "/icon.svg"):
            self.assertIn(required_path, cache_info["urls"])
        self.assertTrue(any("three-vendor" in path for path in cache_info["urls"]))
        self.assertTrue(any("animeRoster" in path for path in cache_info["urls"]))

        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for(
            "!document.querySelector('#universe-screen').classList.contains('hidden')"
            " && document.querySelectorAll('#universe-grid [data-universe-id]').length === 56"
        )
        saved_before_restart = self.devtools.evaluate(
            "localStorage.getItem('anime-universe-kombat.progress')"
        )
        origin_before_restart = self.devtools.evaluate("location.origin")
        self.assertTrue(saved_before_restart, "Entering a mode should create the local game save")
        online_external_origins = self.devtools.evaluate("""
          performance.getEntriesByType('resource')
            .map(entry => new URL(entry.name, location.href).origin)
            .filter(origin => origin !== location.origin && origin !== 'null')
        """)
        self.assertEqual(online_external_origins, [], "The first visit should not need remote assets or APIs")

        time.sleep(1)
        self.stop_browser()
        time.sleep(1)
        self.start_browser()
        self.devtools.command("Network.enable")
        self.devtools.command("Network.emulateNetworkConditions", {
            "offline": True,
            "latency": 0,
            "downloadThroughput": 0,
            "uploadThroughput": 0,
            "connectionType": "none",
        })
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('#start-screen'))")
        self.wait_for("Boolean(navigator.serviceWorker.controller)", timeout=10)
        self.assertFalse(self.devtools.evaluate("navigator.onLine"), "The relaunch must be browser-offline")
        offline_storage = self.devtools.evaluate("""({
          origin: location.origin,
          value: localStorage.getItem('anime-universe-kombat.progress'),
          valueAtDocumentStart: window.__offlineAuditSaveAtStart,
          keys: Object.keys(localStorage),
        })""")
        self.assertEqual(offline_storage["origin"], origin_before_restart)
        self.assertEqual(
            offline_storage["valueAtDocumentStart"],
            saved_before_restart,
            "The saved game state must survive the browser process restart",
        )
        self.assertEqual(
            offline_storage["value"],
            saved_before_restart,
            "Offline cache setup must not erase the local game save",
        )
        self.wait_for("document.querySelector('#offline-status').textContent.includes('OFFLINE READY')")

        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for(
            "!document.querySelector('#universe-screen').classList.contains('hidden')"
            " && document.querySelectorAll('#universe-grid [data-universe-id]').length === 56"
        )
        self.devtools.evaluate("document.querySelector('#universe-grid [data-universe-id=\"dragon-ball\"]').click()")
        self.wait_for("!document.querySelector('#character-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id=\"dragon-ball-son-goku\"]').click()")
        self.devtools.evaluate("document.querySelector('#selection-next').click()")
        self.wait_for("document.querySelector('#selection-step').textContent.includes('PLAYER 2')")
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id=\"dragon-ball-vegeta\"]').click()")
        self.devtools.evaluate("document.querySelector('#launch-fight').click()")
        self.wait_for("!document.querySelector('#arena-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#arena-start').click()")
        self.wait_for("!document.querySelector('#hud').classList.contains('hidden')")

        self.dispatch_key("keyDown", "v", "KeyV", 86)
        self.dispatch_key("keyUp", "v", "KeyV", 86)
        self.dispatch_key("keyDown", "Shift", "ShiftLeft", 16)
        self.dispatch_key("keyDown", "d", "KeyD", 68)
        time.sleep(0.55)
        self.dispatch_key("keyUp", "d", "KeyD", 68)
        self.dispatch_key("keyUp", "Shift", "ShiftLeft", 16)
        self.dispatch_key("keyDown", "d", "KeyD", 68)
        time.sleep(0.35)
        self.dispatch_key("keyUp", "d", "KeyD", 68)
        self.dispatch_key("keyDown", "j", "KeyJ", 74)
        time.sleep(0.25)
        self.dispatch_key("keyUp", "j", "KeyJ", 74)
        self.wait_for("parseFloat(document.querySelector('#health2').style.width) < 100", timeout=8)

        offline_result = self.devtools.evaluate("""
          ({
            health: parseFloat(document.querySelector('#health2').style.width),
            offline: !navigator.onLine,
            controlled: Boolean(navigator.serviceWorker.controller),
            status: document.querySelector('#offline-status').textContent,
            errors: window.__offlineAuditErrors,
            externalOrigins: performance.getEntriesByType('resource')
              .map(entry => new URL(entry.name, location.href).origin)
              .filter(origin => origin !== location.origin && origin !== 'null'),
          })
        """)
        self.assertLess(offline_result["health"], 100, "The offline fight should accept attacks")
        self.assertTrue(offline_result["offline"])
        self.assertTrue(offline_result["controlled"])
        self.assertIn("OFFLINE READY", offline_result["status"])
        self.assertEqual(offline_result["errors"], [])
        self.assertEqual(offline_result["externalOrigins"], [])
        print(
            f"Offline relaunch: cached {len(cache_info['urls'])} app files, "
            f"reopened with networking disabled, and landed an attack ({offline_result['health']:.1f}% health remains)"
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
