# SHADOW SHOOTER – AI EDITION

2.5D side-scrolling shadow action shooter built with Phaser 3, Vite and JavaScript ES modules.

## Status (Phase 1–13 slice)

| Area | Status |
|---|---|
| Project scaffold, Vite build, pinned Phaser 3.80.1 | Completed |
| Keyboard input abstraction (A/D/W/S, Space, Shift) | Completed |
| 2.5D movement: horizontal accel/decel, depth lanes, gravity jump | Completed, unit-tested (7/7) |
| Depth-to-screen projection and scaling | Completed |
| Production build (`npm run build`) | Completed |
| Weapons: pistol, assault rifle, shotgun, sniper (data-driven stats) | Completed, unit-tested |
| Ammo, magazine, reserve, reload, fire rate, recoil | Completed, unit-tested |
| Mouse aim and fire; rifle auto, pistol and shotgun once per click | Completed, browser-tested |
| Weapon switching (Q) and locked-weapon skipping | Completed, unit-tested |
| Projectiles with depth lane, range and ground impact | Completed, unit-tested |
| Muzzle flash, tracers, casings, impact sparks, camera shake | Completed, visually checked in one screenshot |
| Visual character art | Placeholder (procedural silhouette, not final art) |
| Browser runtime test (headless Chromium) | Completed: walk, depth, jump, shooting, enemy kill, restart, no console errors. See `tests/browser/` |
| Fixed-step simulation (1/120 s) | Completed, keeps physics and hits stable at low fps |
| Quick-tap input (Q, R, Space, Enter) | Completed; fixed after browser testing found taps being lost |
| Enemy AI state machine: patrol, alert, approach, attack, retreat, dead | Completed, unit-tested |
| Enemy types: basic, fast, heavy, sniper (data-driven) | Completed, unit-tested. Boss not started |
| Depth-aware hit detection for player and enemy bullets | Completed, unit-tested |
| Player health, death and restart (ENTER) | Completed, browser-tested |
| Enemy health bars, death fade | Completed, visually checked in one screenshot |
| Enemy cover-taking | Not started (enemies stand in the open) |
| Bullet lead against moving targets | Not started (rifle hit 10/10 on a still target, fewer on moving ones) |
| Boss: three phases, intro banner, invulnerable transitions, telegraphed sweep, defeat | Completed, unit-tested and browser-tested |
| Level complete screen when all enemies are defeated | Completed, browser-tested |
| Levels 2–4: Dark Factory, Shadow Forest, Underground Base (layouts, themes, obstacles) | Completed, layout tested, browser-tested for level 2 |
| Obstacles block player movement and bullets (jump clears them) | Completed, unit-tested |
| Level-select menu with locked and completed states; ESC returns to menu | Completed, browser-tested |
| Campaign progress saved in LocalStorage; levels unlock in order | Completed, unit-tested and browser-tested |
| Procedural audio (no recorded files): per-weapon shots, reloads, footsteps, jump and landing, enemy fire, hits, deaths, boss drone, rain ambience | Completed, browser-tested for events; sound quality not listened to |
| Music and effects volume sliders, saved in LocalStorage | Completed, unit-tested and browser-tested |
| Positional (stereo) audio by screen position | Completed |
| Graphics presets: Low, Medium, High, Auto (Auto times real frame gaps, then picks one) | Completed, unit-tested and browser-tested |
| Particles and shadows toggles, saved in LocalStorage | Completed, browser-tested |
| Fullscreen toggle in menu (where the browser allows it) | Completed, not tested in a real fullscreen browser |
| Touch controls: left stick (move, deeper and closer), right-side FIRE, JUMP, RELOAD, SWAP, drag-to-aim; multi-touch | Completed, unit-tested and browser-tested with simulated multi-touch |
| Landscape-first play: rotate prompt pauses the game in portrait; best-effort orientation lock | Completed, browser-tested for the prompt. Orientation lock not verified on a real device |
| Webcam hand control: MediaPipe Hand Landmarker, palm moves, pinch fires, two fingers jump, open palm reloads, pointing aims | Gesture rules completed and unit-tested with synthetic hands. Camera permission, missing-model message, denial, and camera shutdown browser-tested with a fake camera. Real hand detection NOT tested |
| Webcam calibration (automatic at start, or press C), sensitivity 0.75×/1×/1.25×, preview with skeleton | Completed; calibration and skeleton drawn in browser tests only via the synthetic path |
| Deployment (GitHub, Vercel) | Not started |

## Run locally

    npm install
    npm run dev       # development server
    npm run build     # production build into dist/
    node tests/player.test.mjs    # movement unit tests
    node tests/weapons.test.mjs   # weapon and projectile unit tests
    node tests/enemies.test.mjs   # enemy AI and hit detection unit tests
    node tests/boss.test.mjs      # boss phases, telegraph, hitbox unit tests
    node tests/campaign.test.mjs  # obstacles, progress and level data unit tests
    node tests/audio.test.mjs     # volume settings and sound profile unit tests
    node tests/graphics.test.mjs  # quality presets, Auto rule, graphics settings unit tests
    node tests/touch.test.mjs     # touch layout, stick, multi-touch and tap unit tests
    node tests/gestures.test.mjs  # webcam gesture rules with synthetic hands
    node tests/controls.test.mjs  # webcam settings unit tests

Browser tests: see `tests/browser/README.md`.

## Controls (current)

A / D move left and right · W / S move deeper and closer · Space jump · Shift run · Mouse aim and left click fire · R reload · Q switch weapon.

The soldier faces the side the mouse is on while aiming. Enemies only see and hit you when you share the same depth lane, so move forward or back with W/S to line up.

## Webcam setup

1. In the menu, set Webcam to On. Optionally keep Preview on.
2. Start a level and allow camera access when the browser asks.
3. Hold your palm still in the middle for about a second. The game calibrates the centre automatically. Press C to recalibrate.

Controls with the webcam:
- Move your palm left/right to move, up to go deeper, down to come forward.
- Pinch thumb and index finger to fire (hold the pinch for automatic fire).
- Raise index and middle fingers, keep the others folded, to jump.
- Open your whole hand to reload.
- Point with your index finger to aim. Palm movement keeps working while you point.

Setup for the hand model: the build tries to download `hand_landmarker.task` into `public/models/`. If it cannot, place the file there yourself. Without it, the game shows "hand model missing" and keyboard, mouse and touch keep working. The MediaPipe runtime is copied from npm into `public/mediapipe/wasm/` on every build, so no third-party CDN is used.

Notes on the design:
- TensorFlow.js is not used. MediaPipe Hand Landmarker runs its own model, so adding TensorFlow.js would only add download weight.
- Gesture rules expect an upright hand facing the camera. Tilted or turned hands may be misread.

## Known limitations

- Art is a temporary placeholder, not the final sprite sheets.
- The single built JS bundle is about 1.5 MB because Phaser is bundled whole; code splitting is a later optimization.
- Performance is unmeasured on real hardware. In the headless test environment (software rendering on one CPU core) the loop ran about 10 updates per second, so game time moved at roughly a sixth of real time. Audio made no measurable difference to that. Tests therefore wait on game time, and frame rate on a real GPU and an Intel HD 620 is still unverified.
- Auto chooses a preset from measured frame rate, not device type. In this one-core test browser it chose Low, which is correct for that machine but says nothing about a real GPU. Auto sets fog once at level start, so changes it makes later do not switch fog on or off mid-level.
- Sound effects are synthesized, not recorded. They have not been listened to or tuned by ear.
- Touch was tested with simulated multi-touch in headless Chromium, not on a real phone or tablet. Button sizes and positions are set for a 1280x720 landscape layout; they have not been checked by a human thumb.
- Safe areas (notches, rounded corners) are not handled yet. HUD text sits close to the screen edges.
- Portrait is detected from the window shape. The orientation lock is only a best-effort request.
- Hand detection has not been tested with a real webcam or with the real model. The model could not be downloaded in the build environment. The gesture rules are tested with synthetic landmarks, so gesture thresholds are first guesses that need real testing.
- Not tested on real GPUs.
- Enemies have no cover, no ammo limits, and no bullet lead.
- Boss numbers (health, phase thresholds, sweep timing) are first guesses; balance is untested with a human player.
- Enemies walk through obstacles; only the player and bullets are blocked.
- Level 3's fog is a flat overlay, not a real visibility system.
- Levels 2 to 4 are tuned by guesswork and have not been playtested.
- The browser boss test keeps player health topped up so the fight can reach every phase.
- No deployment has been performed.
