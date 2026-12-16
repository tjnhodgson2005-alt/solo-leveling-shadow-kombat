# Solo Leveling: Shadow Kombat — Starter Prototype

This is the first playable foundation for the project, not the finished full game.
It includes a Three.js arena, two original placeholder fighters, health bars, movement,
basic light/heavy/special attacks, blocking, a simple CPU opponent, pause/restart,
and initial Gamepad API input.

## 1. Install the tools (Windows)

1. Install Node.js LTS from https://nodejs.org/
2. Install Visual Studio Code from https://code.visualstudio.com/
3. Restart VS Code after installation if it was already open.

To check Node.js:
- Open VS Code.
- Choose Terminal → New Terminal.
- Run `node -v`
- Run `npm -v`
Both commands should print version numbers.

## 2. Open the project

1. Extract the ZIP file to a folder you can find, such as `Documents/Shadow-Kombat`.
2. In VS Code, choose File → Open Folder.
3. Select the extracted `shadow-kombat-starter` folder.
4. Choose Terminal → New Terminal.

## 3. Install and launch

Run these commands one at a time in the VS Code terminal:

```bash
npm install
npm run dev
```

Vite will print a local address, usually `http://localhost:5173/`.
Hold Ctrl and click that address, or copy it into Chrome or Edge.

To stop the development server, click the terminal and press Ctrl+C.

## 4. Prototype controls

Player 1:
- W A S D — move around the arena
- J — light attack
- K — heavy attack
- L — block
- U — special attack

Player 2 keyboard mapping (initially CPU is enabled):
- Arrow keys — move
- 1 — light attack
- 2 — heavy attack
- 3 — block
- 4 — special attack

Other:
- V — toggle CPU opponent / local keyboard Player 2
- Escape — pause/resume
- R — restart the fight

A standard browser-recognized gamepad can provide Player 1 movement and basic attacks.
The exact PlayStation 4 mapping will be refined in the controller configuration phase.
For browser gamepad detection, connect the controller before or during play and press a button.

## 5. Build a production bundle

Run:

```bash
npm run build
```

The production files will be created in the `dist` folder.

## Project direction

The planned full game will add a real roster and character select, custom models and animation,
story/arcade/versus/tournament/survival/training modes, boss encounters, character progression,
save data, remappable keyboard/controller settings, audio, and polished cinematics.

The included fighters are original placeholders. Use only original or properly licensed
models, animations, music, voices, and other assets in any public release. Solo Leveling is
a copyrighted franchise; a commercial release using its characters or branding requires
appropriate permissions.
