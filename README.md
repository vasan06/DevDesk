# DevDesk · Foundation 1

Keerthivasan R's interactive electronics portfolio. This foundation uses the approved detailed hardware, one flexible patch lead and an exposed-PCB OLED with an integrated Next key.

## Run

Requires Node.js 24.

```sh
npm ci
npm run dev
```

Flip the metal switch, choose a colored section socket and patch a free contact on the lit breadboard strip. Drag empty space to orbit and pinch/scroll to zoom. The OLED's **Next** key advances the selected section; hold the OLED to read the complete portfolio. Double-tap the floor for the wide view.

Keys: **P** power; **1–8** section; **Enter/Right** next page; **O/Escape** wide camera; **H** readable portfolio; **M** mute; **Backspace** release the patch lead.

A wrong powered contact starts a five-second OLED countdown. Correcting or removing the lead, or switching off, cancels it. On expiry the scene scatters; five seconds later every component reassembles and the circuit returns to its starting state. This is a stylized game effect, not a real electrical failure model.

## Build and test

```sh
npm test
npm run build
npm run test:package
npm run test:browser
npm run test:review
```

`dist/` is the portable static website. `npm run standalone` exports an offline HTML preview. Builds and development generate the embedded asset map automatically. CI checks unit, packaging, desktop/mobile interaction, physical OLED paging and exact reassembly behavior. See [test cases](tests/README.md). Linux tests include Chromium; set `CHROME` to use another compatible executable.

## Models and sound

The optimized user-supplied models are listed in [the asset manifest](public/models/manifest.json). The original uploads are preserved separately. The smoke detector uses an earlier MQ-3-style visual as a stand-in. RGB status reuses the supplied LED lens with replacement lead visuals. OLED, switch, rotary input, supports and effects use procedural geometry.

The patch uses all 830 modeled breadboard contacts, five-contact strips and separate half-rails. Cable collision is approximate; cable self-collision and electrical/firmware emulation are outside this foundation.

Sound effects combine an original Sound-generated laboratory palette with nonmusical sensor and buzzer oscillator cues adapted from the existing project. Audio starts after interaction and can be muted with **M** or browser/device controls. Reduced motion suppresses the flying effects and cinematic motion.

THREE's [MIT notice](licenses/three-MIT.txt) is included. No deployment is triggered by the build workflow; merging and publishing remain manual.
