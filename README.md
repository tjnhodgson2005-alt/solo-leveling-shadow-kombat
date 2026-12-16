# Anime Universe Kombat — Browser Fighting Game Prototype

Anime Universe Kombat is a local-first anime crossover fighting game prototype. It includes
56 anime universes, five distinct character slots in each universe, universe-first selection,
same-universe and crossover opponent choices, and a Three.js arena. Fighter descriptions,
signature abilities, health bars, movement, attacks, blocking, a CPU opponent, pause/restart,
keyboard controls, and initial Gamepad API input work without an API key or paid service.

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

Vite listens on port 5000 in this project. Open the Replit preview, or visit
`http://localhost:5000/` when running it locally.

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

## Roster and artwork

Roster data is organized in expandable JavaScript files under `src/data/`. The selection
screens use local CSS monograms and abstract portrait placeholders; no artwork is downloaded
or fetched from a remote service.

The arena currently represents selected characters with the existing stylized Three.js fighter
models. More game modes, custom models and animation, audio, progression, and remappable
keyboard/controller settings can be added later.
