# Pic Rivals UI structure

Each screen or popup has a focused file. `index.html` is the static shell and loads classic scripts in dependency order; no framework or build step is required. Do not add `async`, `defer`, or `type=module` without migrating the shared game bindings.

- `game-assets.js`: existing embedded game assets, unchanged.
- `game-engine.js`: shared game state, scoring, question preparation, progression and board rendering.
- `game-bootstrap.js`: application entry points, lifecycle and timer.
- `power-ups.js`: shared inventory and power-up controls.
- `screens/`: match loading, category/difficulty selection, round results and welcome/sign-in.
- `popups/`: pause, power-up shop, coin reward, round countdown, buy coins, alerts, friend invite and start game.
- Root `multiplayer-ui.js`: lobby orchestration; `settings-ui.js`: settings screen. The weekly summary and settings subdialogs still live in their parent files and are candidates for follow-up extraction.
- Root `game.css`: previously inline styles (kept at the same URL depth to preserve relative assets and cascade).

Classic gameplay scripts share existing bindings; lobby popup factories receive dependencies explicitly. No backend schema, game rules or approved assets should change during this refactor. Run `npm test` and `node scripts/browser-smoke.cjs` (Playwright installed) before merging.
