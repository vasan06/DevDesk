let context;
export let meter = 0;
export function arm() {
  if (!window.AudioContext) return;
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume().catch(() => {});
}
export function tone(hz = 680, duration = 0.085) {
  meter = performance.now();
  if (!context || context.state !== "running") return;
  const source = context.createOscillator(),
    gain = context.createGain(),
    t = context.currentTime;
  source.type = "triangle";
  source.frequency.setValueAtTime(hz, t);
  source.frequency.exponentialRampToValueAtTime(hz * 0.45, t + duration);
  gain.gain.setValueAtTime(0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(gain).connect(context.destination);
  source.start();
  source.stop(t + duration);
}
