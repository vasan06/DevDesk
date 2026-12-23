# DevDesk

Keerthivasan R’s interactive Three.js portfolio. Scroll through the workbench, switch on the 5V module, and patch a coloured jumper into either matching socket. Tap the screen twice for accessible text and project links.

## Development

Use Node 24. Run `npm ci`, then `npm run dev`. Run `npm test`, `npm run build`, `npx playwright install chromium` and `npm run ui`. The UI suite serves dist on loopback port 5191. Set CHROME to an existing executable if needed. Set CPU=1 to test the canvas fallback.

To regenerate the probe from source run `blender -b -t 2 -P models/probe.py` with Blender 4.3. The exported GLB is included.

## Controls

- Scroll or swipe to tour. Shift-drag to orbit, pinch or Ctrl-wheel to zoom. Drag boards by their surface. On touch hold before moving a board.
- P toggles power. Keys 1–8 patch channels. C or CH cycles attached channels. Left/right or PREV/NEXT changes pages. H opens the text view. Escape exits or returns to overview. R restores the arrangement.
- Drag a wire onto another colour to see a mismatch. The red ! LOAD pad simulates a four-second fault. Remove the jumper before the trip or reset afterwards.
- Drag the MQ-3 dial for simulated samples. Move TARGET to vary distance. Tap the microphone for an internal audio event. No microphone permissions are needed.

This is a portfolio simulation. The patch panel uses paired nodes and a virtual fault pad, not a calibrated electrical solver. Cable curves have spring damping, not full wire collisions. The portrait is original pixel artwork. The source photograph, email and phone are excluded.
