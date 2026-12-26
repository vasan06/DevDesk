# DevDesk · Foundation 2

Keerthivasan R’s interactive electronics portfolio. Scroll or swipe through the bench, then open the lab. Pick a coloured lead and tap a matching socket, or use Pins and drag the loose end. Select Portfolio for the readable version and project links.

The USB supply, readings, signal paths and overload are visual simulations. Overload includes flashing light and a synthesised blast. Reset rebuilds the circuit. The supplied MQ-3 geometry represents a gas sensor.

## Run

Use Node 24 and npm ci, then npm run dev. Run npm run build and npm run standalone to create DevDesk_Circuit_World.html. The standalone export includes the models and requires WebGL 2.

## Verify

Run npm test, npm run build, npm run test:package, npm run test:browser and npm run test:review in order. The browser test uses Chromium and a controlled clock for deterministic interaction checks. The clock does not measure frame rate.

Three.js licensing is in licenses/three-MIT.txt.
