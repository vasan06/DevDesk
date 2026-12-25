import { source } from "./audio-source.js";
export class Effects {
  constructor() {
    this.enabled = true;
    this.events = [];
    this.last = {};
  }
  unlock() {
    if (!this.context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) {
        this.enabled = false;
        return;
      }
      this.context = new Audio();
      this.gain = this.context.createGain();
      this.gain.gain.value = 0.5;
      const limit = this.context.createDynamicsCompressor();
      limit.threshold.value = -18;
      this.gain.connect(limit);
      limit.connect(this.context.destination);
      this.ready = fetch(source)
        .then((r) => r.arrayBuffer())
        .then((b) => this.context.decodeAudioData(b))
        .then((b) => (this.buffer = b))
        .catch(() => {
          this.enabled = false;
        });
    }
    this.context.resume().catch(() => {});
  }
  play(name, volume = 1) {
    if (!this.enabled || !this.context) return;
    const now = performance.now();
    if (now - (this.last[name] || 0) < 100) return;
    this.last[name] = now;
    this.events.push(name);
    if (["sensor", "buzzer", "warning"].includes(name)) {
      const t = this.context.currentTime,
        o = this.context.createOscillator(),
        g = this.context.createGain(),
        hz = name === "sensor" ? 1250 : name === "buzzer" ? 220 : 660,
        d = name === "buzzer" ? 0.24 : 0.11;
      o.type = name === "sensor" ? "triangle" : "square";
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(
        hz * (name === "warning" ? 0.75 : 1),
        t + d,
      );
      g.gain.setValueAtTime(0.045 * volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(this.gain);
      o.start(t);
      o.stop(t + d);
      return;
    }
    this.ready.then(() => {
      if (!this.buffer || !this.enabled) return;
      const spans = {
          click: [0.15, 0.75],
          pulse: [3.15, 1.25],
          sensor: [6.1, 0.55],
          buzzer: [7, 0.8],
          warning: [9.1, 0.65],
          blast: [12, 1.9],
          restore: [14.2, 1.7],
        },
        [start, duration] = spans[name] || spans.click;
      const s = this.context.createBufferSource(),
        g = this.context.createGain();
      s.buffer = this.buffer;
      g.gain.value = volume;
      s.connect(g);
      g.connect(this.gain);
      s.start(0, start, duration);
    });
  }
  mute() {
    this.enabled = !this.enabled;
    if (this.gain && this.context)
      this.gain.gain.setTargetAtTime(
        this.enabled ? 0.5 : 0,
        this.context.currentTime,
        0.02,
      );
  }
}
