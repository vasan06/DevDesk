# Build 1 — self-review

Compared the workbench port with the interaction brief. The GitHub branch starts at main a2a9711. The hosted prototype remains separate.

## Corrected before PR

- Display cables obscured the OLED. Moved the endpoints to the header and inspected the new close-up.
- Late disconnects could miss a fuse deadline while the tab was paused. Evaluate the deadline before mutations and cover with a regression test.
- Reset retained the MQ sample. Restore sensor and timing state along with the board.
- The initial development dependency triggered npm audit. Updated Vite and reran the audit with zero findings. The browser uses local assets, a self-only script policy and generated audio without microphone access.

## Feedback still needed

The CPU path approximates depth. The GLB is used on WebGL, with a lightweight procedural alternative on CPU. Most equipment still uses procedural meshes. Cable movement uses a spring spine and footprint collision checks, without full cable contacts or arbitrary GPIO wiring. The sensor range is a scaled distance to the target. Hardware performance, touch ergonomics, physical audio and full browser compatibility need device testing. The production JS chunk exceeds the 500 kB warning threshold before compression.
