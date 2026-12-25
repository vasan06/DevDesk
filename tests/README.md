# Foundation-1 test cases

| Area                           | Cases                                                                                                                                                                               | Command                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Contact map                    | 830 unique contacts, five-contact strips, separate half-rails                                                                                                                       | `npm test`             |
| Fault engine                   | 5-second deadline, no deadline extension, correction/cancellation, locked explosion, 5-second recovery, repeat cycles                                                               | `npm test`             |
| Desktop and mobile             | Loose startup, no overlay toolbar, real contact click/tap, all eight sections, occupied contact rejection, power gating, wrong-strip cancellation, OLED paging and readable content | `npm run test:browser` |
| Physical controls and recovery | Actual OLED Next hit, sound decode after gesture, all component transforms restored exactly, blast cue, revised mobile layout                                                       | `npm run test:review`  |
| Fallbacks                      | Unsupported audio, WebGL unavailable readable content, no horizontal overflow                                                                                                       | `npm run test:browser` |
| Packaging                      | Relative static URLs and self-contained HTML export                                                                                                                                 | `npm run test:package` |

Build first, then run the browser tests with headless Chromium. On Linux, `@sparticuz/chromium` supplies the browser; set `CHROME` to use another compatible Chromium executable. CI skips routine screenshots. Manual screenshots can be retained with a local run; they are ignored by Git.

The overload is a game effect, not an electrical safety test. Mobile tests exercise touch events in a viewport, not performance on a physical phone.
