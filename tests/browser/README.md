# Browser tests

These drive the real game in headless Chromium and read the live game state.
They are not part of `npm test` because they need a browser binary.

Setup (once, outside the project so the app's dependencies stay small):

    npm run build
    npm run preview -- --port 4173 --strictPort &
    mkdir -p ../browser-test && cd ../browser-test && npm init -y
    npm install puppeteer-core@23 @sparticuz/chromium@131
    cp ../shadow-shooter/tests/browser/*.mjs .

Then run each script:

    node smoke.mjs      # movement speed, depth, jump peak, rifle burst, errors
    node accuracy.mjs   # rifle hit rate against a pinned enemy
    node restart.mjs    # game over, ENTER restart, no duplicate key handling

Notes:
- Scripts read `window.__game`, which is only exposed when the URL has `?debug`.
- Headless software rendering runs slower than a real GPU. The game uses a
  fixed simulation step, so physics stays consistent, but timing numbers from
  wall-clock waits can look low. Scripts measure game time where it matters.
