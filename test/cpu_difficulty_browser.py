"""Repeatable headless browser checks for the four versus CPU difficulties.

Run the Vite workflow first, then:
  GAME_URL=http://127.0.0.1:5000/ python3 test/cpu_difficulty_browser.py

Only Python's standard library and the local Chromium binary are used.
"""

import base64
import json
import os
import shutil
import signal
import socket
import struct
import subprocess
import tempfile
import time
import unittest
import urllib.parse
import urllib.request


GAME_URL = os.environ.get("GAME_URL", "http://127.0.0.1:5000/")
CHROMIUM = os.environ.get("CHROMIUM_BIN") or shutil.which("chromium") or "/repl/tools/bin/chromium"


def read_exact(sock, count):
    data = bytearray()
    while len(data) < count:
        chunk = sock.recv(count - len(data))
        if not chunk:
            raise ConnectionError("Chromium closed the browser debugging connection")
        data.extend(chunk)
    return bytes(data)


class DevTools:
    def __init__(self, url):
        parsed = urllib.parse.urlparse(url)
        self.socket = socket.create_connection((parsed.hostname, parsed.port or 80), timeout=20)
        self.socket.settimeout(20)
        self.counter = 0
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        request_target = parsed.path or "/"
        if parsed.query:
            request_target += f"?{parsed.query}"
        request = (
            f"GET {request_target} HTTP/1.1\r\n"
            f"Host: {parsed.hostname}:{parsed.port or 80}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            "Sec-WebSocket-Version: 13\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Origin: http://localhost\r\n\r\n"
        )
        self.socket.sendall(request.encode("ascii"))
        response = bytearray()
        while b"\r\n\r\n" not in response:
            chunk = self.socket.recv(4096)
            if not chunk:
                break
            response.extend(chunk)
        if b" 101 " not in response:
            self.socket.close()
            raise ConnectionError(f"Chromium rejected the debugging WebSocket: {response[:200]!r}")

    def send(self, payload, opcode=1):
        data = payload if isinstance(payload, bytes) else payload.encode("utf-8")
        mask = os.urandom(4)
        length = len(data)
        if length < 126:
            header = bytes([0x80 | opcode, 0x80 | length])
        elif length < 65536:
            header = bytes([0x80 | opcode, 0x80 | 126]) + struct.pack("!H", length)
        else:
            header = bytes([0x80 | opcode, 0x80 | 127]) + struct.pack("!Q", length)
        masked = bytes(byte ^ mask[index % 4] for index, byte in enumerate(data))
        self.socket.sendall(header + mask + masked)

    def receive(self):
        message = bytearray()
        while True:
            first, second = read_exact(self.socket, 2)
            opcode = first & 0x0F
            final = bool(first & 0x80)
            masked = bool(second & 0x80)
            length = second & 0x7F
            if length == 126:
                length = struct.unpack("!H", read_exact(self.socket, 2))[0]
            elif length == 127:
                length = struct.unpack("!Q", read_exact(self.socket, 8))[0]
            mask = read_exact(self.socket, 4) if masked else None
            payload = read_exact(self.socket, length)
            if mask:
                payload = bytes(byte ^ mask[index % 4] for index, byte in enumerate(payload))
            if opcode == 8:
                raise ConnectionError("Chromium closed the debugging WebSocket")
            if opcode == 9:
                self.send(payload, opcode=10)
                continue
            if opcode in (1, 2, 0):
                message.extend(payload)
            if final and opcode in (1, 2, 0):
                return json.loads(message.decode("utf-8"))

    def command(self, method, params=None):
        self.counter += 1
        command_id = self.counter
        self.send(json.dumps({"id": command_id, "method": method, "params": params or {}}))
        while True:
            response = self.receive()
            if response.get("id") != command_id:
                continue
            if "error" in response:
                raise RuntimeError(f"{method}: {response['error']}")
            return response.get("result", {})

    def evaluate(self, expression):
        response = self.command("Runtime.evaluate", {
            "expression": expression,
            "awaitPromise": True,
            "returnByValue": True,
            "userGesture": True,
        })
        result = response.get("result", {})
        if response.get("exceptionDetails"):
            details = response["exceptionDetails"]
            exception = details.get("exception", {}).get("description")
            raise RuntimeError(exception or details.get("text", "Browser evaluation failed"))
        return result.get("value")

    def close(self):
        self.socket.close()


class CpuDifficultyBrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not os.path.isfile(CHROMIUM):
            raise RuntimeError(f"Chromium not found at {CHROMIUM}; set CHROMIUM_BIN to a local binary")
        with socket.socket() as port_socket:
            port_socket.bind(("127.0.0.1", 0))
            cls.debug_port = port_socket.getsockname()[1]
        cls.profile_dir = tempfile.TemporaryDirectory(prefix="auk-cpu-browser-")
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
        cls.devtools = DevTools(page["webSocketDebuggerUrl"])
        cls.devtools.command("Page.enable")
        cls.devtools.command("Runtime.enable")
        cls.devtools.command("Page.addScriptToEvaluateOnNewDocument", {
            "source": """
              let __aukSeed = 0xA17E2026;
              Math.random = () => {
                __aukSeed = (__aukSeed * 1664525 + 1013904223) >>> 0;
                return __aukSeed / 4294967296;
              };
              window.__aukErrors = [];
              addEventListener('error', event => window.__aukErrors.push(event.message));
              addEventListener('unhandledrejection', event => window.__aukErrors.push(String(event.reason)));
            """,
        })
        cls.page_id = page["id"]

    @classmethod
    def tearDownClass(cls):
        if hasattr(cls, "devtools"):
            cls.devtools.close()
        if hasattr(cls, "browser"):
            try:
                os.killpg(cls.browser.pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            try:
                cls.browser.wait(timeout=5)
            except subprocess.TimeoutExpired:
                try:
                    os.killpg(cls.browser.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                cls.browser.wait(timeout=5)
        if hasattr(cls, "profile_dir"):
            for attempt in range(10):
                try:
                    cls.profile_dir.cleanup()
                    break
                except OSError:
                    if attempt == 9:
                        raise
                    time.sleep(0.1)

    def wait_for(self, expression, timeout=15):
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

    def run_difficulty(self, difficulty):
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('[data-game-mode=\"versus\"]'))")
        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for("!document.querySelector('#universe-screen').classList.contains('hidden')")
        universe_count = self.devtools.evaluate("document.querySelectorAll('#universe-grid [data-universe-id]').length")
        self.assertEqual(universe_count, 56, "The browser selector should expose all 56 universes")

        self.devtools.evaluate("document.querySelector('#universe-grid [data-universe-id=\"dragon-ball\"]').click()")
        self.wait_for("!document.querySelector('#character-screen').classList.contains('hidden')")
        first_ids = self.devtools.evaluate(
            "Array.from(document.querySelectorAll('#character-grid [data-character-id]'), card => card.dataset.characterId)"
        )
        self.assertEqual(len(first_ids), 5)
        self.assertTrue(all(character_id.startswith("dragon-ball-") for character_id in first_ids))
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id=\"dragon-ball-son-goku\"]').click()")
        self.devtools.evaluate("document.querySelector('#selection-next').click()")
        self.wait_for("document.querySelector('#selection-step').textContent.includes('PLAYER 2')")
        second_ids = self.devtools.evaluate(
            "Array.from(document.querySelectorAll('#character-grid [data-character-id]'), card => card.dataset.characterId)"
        )
        self.assertEqual(first_ids, second_ids, "Same-universe selection should retain only Dragon Ball characters")
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id=\"dragon-ball-vegeta\"]').click()")
        self.devtools.evaluate(
            f"""
              const difficulty = document.querySelector('#cpu-difficulty');
              difficulty.value = {json.dumps(difficulty)};
              difficulty.dispatchEvent(new Event('change', {{ bubbles: true }}));
              document.querySelector('#launch-fight').click();
            """
        )
        self.wait_for("!document.querySelector('#arena-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#arena-start').click()")
        self.wait_for("!document.querySelector('#hud').classList.contains('hidden')")
        self.assertIn(difficulty.capitalize(), self.devtools.evaluate("document.querySelector('#status2').textContent"))
        if difficulty == "easy":
            screenshot = self.devtools.command("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
            with open("/tmp/auk-dragonball-fight.png", "wb") as image:
                image.write(base64.b64decode(screenshot["data"]))

        self.devtools.evaluate("""
          window.__aukCpuAudit = { min: 100, lastHealth: 100, damageEvents: 0, damageToasts: [] };
          window.__aukFpsAudit = { frames: 0, started: performance.now() };
          const countFrame = () => {
            window.__aukFpsAudit.frames += 1;
            requestAnimationFrame(countFrame);
          };
          requestAnimationFrame(countFrame);
          window.__aukCpuAuditTimer = setInterval(() => {
            const health = parseFloat(document.querySelector('#health1').style.width);
            if (Number.isFinite(health)) {
              window.__aukCpuAudit.min = Math.min(window.__aukCpuAudit.min, health);
              if (health < window.__aukCpuAudit.lastHealth) window.__aukCpuAudit.damageEvents += 1;
              window.__aukCpuAudit.lastHealth = health;
            }
            const text = document.querySelector('#toast').textContent.trim();
            if (text.includes('DAMAGE') && window.__aukCpuAudit.damageToasts.at(-1) !== text) {
              window.__aukCpuAudit.damageToasts.push(text);
            }
          }, 100);
        """)
        time.sleep(6)
        result = self.devtools.evaluate("""
          clearInterval(window.__aukCpuAuditTimer);
          ({
            health: parseFloat(document.querySelector('#health1').style.width),
            minHealth: window.__aukCpuAudit.min,
            damageEvents: window.__aukCpuAudit.damageEvents,
            damageToasts: window.__aukCpuAudit.damageToasts,
            fps: window.__aukFpsAudit.frames / ((performance.now() - window.__aukFpsAudit.started) / 1000),
            errors: window.__aukErrors,
            externalResources: performance.getEntriesByType('resource')
              .map(entry => new URL(entry.name, location.href).origin)
              .filter(origin => origin !== location.origin && origin !== 'null'),
          })
        """)
        self.assertGreater(result["damageEvents"], 0, f"{difficulty} CPU did not land a hit during its browser run")
        self.assertTrue(result["damageToasts"], f"{difficulty} CPU produced no visible combat feedback")
        self.assertEqual(result["errors"], [], f"{difficulty} browser run raised JavaScript errors")
        self.assertEqual(result["externalResources"], [], "The local browser run unexpectedly loaded network assets")
        print(
            f"{difficulty.capitalize()} CPU: health {result['minHealth']:.1f}%, "
            f"{result['damageEvents']} hits, {result['fps']:.1f} headless FPS"
        )

    def test_easy_cpu(self):
        self.run_difficulty("easy")

    def test_normal_cpu(self):
        self.run_difficulty("normal")

    def test_hard_cpu(self):
        self.run_difficulty("hard")

    def test_expert_cpu(self):
        self.run_difficulty("expert")

    def test_all_game_modes_open_the_complete_roster(self):
        for mode in ("versus", "arcade", "story", "training", "tournament"):
            self.devtools.command("Page.navigate", {"url": GAME_URL})
            self.wait_for(f"document.readyState === 'complete' && Boolean(document.querySelector('[data-game-mode=\"{mode}\"]'))")
            self.devtools.evaluate(
                f"document.querySelector('[data-game-mode=\"{mode}\"]').click()"
            )
            self.wait_for(
                "!document.querySelector('#universe-screen').classList.contains('hidden')"
                " && document.querySelectorAll('#universe-grid [data-universe-id]').length === 56"
            )
            roster = self.devtools.evaluate("""({
              universeCount: document.querySelectorAll('#universe-grid [data-universe-id]').length,
              summary: document.querySelector('#universe-summary').textContent,
              errors: window.__aukErrors,
            })""")
            self.assertEqual(roster["universeCount"], 56, f"{mode} should expose all universes")
            self.assertIn("280 distinct fighter slots", roster["summary"])
            self.assertEqual(roster["errors"], [], f"{mode} selection raised a browser error")
        print("Game modes: Versus, Arcade, Story, Training, and Tournament loaded 56 universes / 280 slots")

    def test_crossover_selection_stays_available(self):
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('[data-game-mode=\"versus\"]'))")
        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for("!document.querySelector('#universe-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#universe-grid [data-universe-id=\"dragon-ball\"]').click()")
        self.wait_for("!document.querySelector('#character-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id=\"dragon-ball-son-goku\"]').click()")
        self.devtools.evaluate("document.querySelector('#selection-next').click()")
        self.wait_for("document.querySelector('#selection-step').textContent.includes('PLAYER 2')")
        self.devtools.evaluate("document.querySelector('[data-opponent-mode=\"crossover\"]').click()")
        self.wait_for("!document.querySelector('#opponent-universe-panel').classList.contains('hidden')")
        crossover_count = self.devtools.evaluate("document.querySelectorAll('#opponent-universe-grid [data-crossover-universe]').length")
        self.assertEqual(crossover_count, 55, "Crossover mode should offer every other universe")
        chosen_universe = self.devtools.evaluate("""
          const card = document.querySelector('#opponent-universe-grid [data-crossover-universe]');
          card.click();
          card.dataset.crossoverUniverse;
        """)
        self.wait_for("document.querySelectorAll('#character-grid [data-character-id]').length === 5")
        crossover_ids = self.devtools.evaluate(
            "Array.from(document.querySelectorAll('#character-grid [data-character-id]'), card => card.dataset.characterId)"
        )
        self.assertTrue(all(character_id.startswith(f"{chosen_universe}-") for character_id in crossover_ids))
        self.assertNotEqual(chosen_universe, "dragon-ball")
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id]').click()")
        self.devtools.evaluate("document.querySelector('#launch-fight').click()")
        self.wait_for("!document.querySelector('#arena-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#arena-start').click()")
        self.wait_for("!document.querySelector('#hud').classList.contains('hidden')")
        names = self.devtools.evaluate(
            "[document.querySelector('#fighter-one-name').textContent, document.querySelector('#fighter-two-name').textContent]"
        )
        self.assertIn("son goku", names[0].lower())
        self.assertNotIn("son goku", names[1].lower())
        self.assertTrue(names[1], f"The crossover arena should load a fighter from {chosen_universe}")
        self.assertEqual(self.devtools.evaluate("window.__aukErrors"), [])
        print(f"Crossover: Dragon Ball vs {chosen_universe} entered the arena")

    def test_render_quality_scaling_is_saved(self):
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('[data-game-mode=\"versus\"]'))")
        initial_scripts = self.devtools.evaluate(
            "performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname.endsWith('.js')).map(entry => entry.name)"
        )
        self.assertFalse(
            any("animeRoster" in script for script in initial_scripts),
            "Roster code should not load before the player chooses a mode",
        )
        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for("!document.querySelector('#universe-screen').classList.contains('hidden')")
        selection_scripts = self.devtools.evaluate(
            "performance.getEntriesByType('resource').filter(entry => new URL(entry.name).pathname.endsWith('.js')).map(entry => entry.name)"
        )
        self.assertTrue(any("animeRoster" in script for script in selection_scripts))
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

        results = []
        for quality in ("performance", "balanced", "detail"):
            self.devtools.evaluate(
                f"""
                  (() => {{
                  const select = document.querySelector('#render-quality');
                  select.value = {json.dumps(quality)};
                  select.dispatchEvent(new Event('change', {{ bubbles: true }}));
                  window.__aukFrameAudit = {{ active: true, frames: 0, samples: [], last: null }};
                  const sampleFrame = now => {{
                    const audit = window.__aukFrameAudit;
                    if (!audit.active) return;
                    if (audit.last !== null) audit.samples.push(now - audit.last);
                    audit.last = now;
                    audit.frames += 1;
                    requestAnimationFrame(sampleFrame);
                  }};
                  requestAnimationFrame(sampleFrame);
                  }})()
                """
            )
            time.sleep(2.25)
            result = self.devtools.evaluate("""
              (() => {
              const audit = window.__aukFrameAudit;
              audit.active = false;
              const samples = audit.samples.slice().sort((a, b) => a - b);
              const canvas = document.querySelector('#game canvas');
              const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
              const debugInfo = gl && gl.getExtension('WEBGL_debug_renderer_info');
              const renderer = gl && debugInfo
                ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
                : gl?.getParameter(gl.RENDERER) ?? 'unavailable';
              const state = JSON.parse(localStorage.getItem('anime-universe-kombat.progress'));
              return {
                quality: document.querySelector('#render-quality').value,
                backingWidth: canvas.width,
                backingHeight: canvas.height,
                clientWidth: canvas.clientWidth,
                clientHeight: canvas.clientHeight,
                averageFrameMs: samples.reduce((sum, value) => sum + value, 0) / Math.max(1, samples.length),
                p95FrameMs: samples[Math.floor(samples.length * 0.95)] ?? 0,
                fps: audit.frames / 2.25,
                renderer,
                savedQuality: state?.settings?.quality,
                errors: window.__aukErrors,
                externalResources: performance.getEntriesByType('resource')
                  .map(entry => new URL(entry.name, location.href).origin)
                  .filter(origin => origin !== location.origin && origin !== 'null'),
              };
              })()
            """)
            results.append(result)
            self.assertEqual(result["quality"], quality)
            self.assertEqual(result["savedQuality"], quality)
            self.assertGreater(result["backingWidth"], 0)
            self.assertGreater(result["backingHeight"], 0)

        ratios = [
            result["backingWidth"] / result["clientWidth"]
            for result in results
        ]
        self.assertLess(ratios[0], ratios[1], "Performance quality should render at fewer pixels than balanced")
        self.assertLess(ratios[1], ratios[2], "Detail quality should render at more pixels than balanced")
        self.assertEqual(results[-1]["errors"], [])
        self.assertEqual(results[-1]["externalResources"], [])
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('#render-quality'))")
        self.assertEqual(
            self.devtools.evaluate("document.querySelector('#render-quality').value"),
            "detail",
            "The chosen quality should survive a fresh page load",
        )
        print(
            "Quality scaling: "
            + ", ".join(
                f"{result['quality']} {result['backingWidth']}x{result['backingHeight']} "
                f"{result['fps']:.1f} rAF FPS, {result['p95FrameMs']:.1f} ms p95"
                for result in results
            )
        )
        print(f"WebGL renderer reported by headless Chromium: {results[-1]['renderer']}")

    def test_keyboard_movement_sprint_and_light_attack(self):
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('[data-game-mode=\"versus\"]'))")
        self.devtools.evaluate("document.querySelector('#settings-open').click()")
        self.wait_for("!document.querySelector('#settings-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#bindings-reset').click(); document.querySelector('#settings-back').click()")
        self.wait_for("document.querySelector('#settings-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for("!document.querySelector('#universe-screen').classList.contains('hidden')")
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
        controls_text = self.devtools.evaluate("document.querySelector('#controls').textContent")
        self.assertIn("Left Shift run", controls_text)
        self.assertIn("Right Shift run", controls_text)
        self.dispatch_key("keyDown", "v", "KeyV", 86)
        self.dispatch_key("keyUp", "v", "KeyV", 86)
        self.assertNotIn("CPU", self.devtools.evaluate("document.querySelector('#status2').textContent"))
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
        self.wait_for("parseFloat(document.querySelector('#health2').style.width) < 100", timeout=5)
        self.assertEqual(self.devtools.evaluate("window.__aukErrors"), [])
        print("Keyboard: Shift sprint and J light attack changed the fight")

    def test_keyboard_rebinding_persists_and_changes_match_input(self):
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('#settings-open'))")
        self.devtools.evaluate("document.querySelector('#settings-open').click()")
        self.wait_for("!document.querySelector('#settings-screen').classList.contains('hidden')")
        self.devtools.evaluate(
            "document.querySelector('[data-binding-device=\"keyboard\"][data-binding-player=\"p1\"][data-binding-action=\"light\"]').click()"
        )
        self.dispatch_key("keyDown", "q", "KeyQ", 81)
        self.dispatch_key("keyUp", "q", "KeyQ", 81)
        self.assertEqual(
            self.devtools.evaluate("JSON.parse(localStorage.getItem('anime-universe-kombat.progress')).settings.bindings.keyboard.p1.light"),
            "KeyQ",
        )
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('#settings-open'))")
        self.assertEqual(
            self.devtools.evaluate("document.querySelector('[data-binding-action=\"light\"][data-binding-player=\"p1\"]').textContent"),
            "Q",
        )
        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for("!document.querySelector('#universe-screen').classList.contains('hidden')")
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
        self.dispatch_key("keyDown", "Shift", "ShiftLeft", 16)
        self.dispatch_key("keyDown", "d", "KeyD", 68)
        time.sleep(0.75)
        self.dispatch_key("keyUp", "d", "KeyD", 68)
        self.dispatch_key("keyUp", "Shift", "ShiftLeft", 16)
        self.dispatch_key("keyDown", "q", "KeyQ", 81)
        time.sleep(0.9)
        self.dispatch_key("keyUp", "q", "KeyQ", 81)
        self.wait_for("parseFloat(document.querySelector('#health2').style.width) < 100", timeout=5)
        self.assertEqual(self.devtools.evaluate("window.__aukErrors"), [])
        print("Rebinding: saved Q light attack survived reload and changed in-match health")

    def test_gamepad_rebinding_drives_match_input(self):
        self.devtools.command("Page.navigate", {"url": GAME_URL})
        self.wait_for("document.readyState === 'complete' && Boolean(document.querySelector('#settings-open'))")
        self.devtools.evaluate("document.querySelector('#settings-open').click()")
        self.wait_for("!document.querySelector('#settings-screen').classList.contains('hidden')")
        self.devtools.evaluate("""
          document.querySelector('#bindings-reset').click();
          window.__aukPadButtons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
          Object.defineProperty(navigator, 'getGamepads', {
            configurable: true,
            value: () => [{ connected: true, axes: [0, 0], buttons: window.__aukPadButtons, id: 'Simulated test pad' }],
          });
          document.querySelector('[data-binding-device="gamepad"][data-binding-action="light"]').click();
          window.__aukPadButtons[10].pressed = true;
        """)
        time.sleep(0.2)
        self.devtools.evaluate("window.__aukPadButtons[10].pressed = false")
        self.assertEqual(
            self.devtools.evaluate("JSON.parse(localStorage.getItem('anime-universe-kombat.progress')).settings.bindings.gamepad.light"),
            10,
        )
        self.devtools.evaluate("document.querySelector('#settings-back').click()")
        self.devtools.evaluate("document.querySelector('[data-game-mode=\"versus\"]').click()")
        self.wait_for("!document.querySelector('#universe-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#universe-grid [data-universe-id=\"dragon-ball\"]').click()")
        self.wait_for("!document.querySelector('#character-screen').classList.contains('hidden')")
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id=\"dragon-ball-son-goku\"]').click()")
        self.devtools.evaluate("document.querySelector('#selection-next').click()")
        self.wait_for("document.querySelector('#selection-step').textContent.includes('PLAYER 2')")
        self.devtools.evaluate("document.querySelector('#character-grid [data-character-id=\"dragon-ball-vegeta\"]').click()")
        self.devtools.evaluate("document.querySelector('#launch-fight').click()")
        self.wait_for("!document.querySelector('#arena-screen').classList.contains('hidden')")
        self.devtools.evaluate("""
          document.querySelector('#arena-start').click();
          window.__aukPadButtons[10].pressed = false;
        """)
        self.wait_for("!document.querySelector('#hud').classList.contains('hidden')")
        self.dispatch_key("keyDown", "Shift", "ShiftLeft", 16)
        self.dispatch_key("keyDown", "d", "KeyD", 68)
        time.sleep(0.75)
        self.dispatch_key("keyUp", "d", "KeyD", 68)
        self.dispatch_key("keyUp", "Shift", "ShiftLeft", 16)
        self.devtools.evaluate("window.__aukPadButtons[10].pressed = true")
        time.sleep(0.8)
        self.devtools.evaluate("window.__aukPadButtons[10].pressed = false")
        self.wait_for("parseFloat(document.querySelector('#health2').style.width) < 100", timeout=5)
        self.assertEqual(self.devtools.evaluate("window.__aukErrors"), [])
        print("Gamepad API simulation: remapped button 11 caused an in-match light attack; no physical controller used")


if __name__ == "__main__":
    unittest.main(verbosity=2)
