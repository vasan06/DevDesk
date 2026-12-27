import {catalog} from "./catalog.js";
// The coordinate system matches the measured GLB centres. Dimensions include
// the silkscreen legend on the rear edge and space for the pin connectors.
const baseStock = {
  ultrasonic: [-1.5, -8.8, 0, 8, 4.8, 2.7, 2.05],
  flame: [4.7, -10.5, 2, 2, 4.7, 1.64, 0.85],
  sound: [11, -10.5, 1, 3, 4.7, 1.64, 0.85],
  smoke: [17.5, -10.5, 3, 4, 3.2, 2.6, 2.6],
  buzzer: [21, -5.8, 4, 5, 2.6, 2.12, 1.45],
};
export const stock = Object.freeze({...baseStock,...Object.fromEntries(Object.values(catalog).map(p=>[p.id,[0,0,0,undefined,p.width,p.depth/2,p.depth/2]]))});
export function defaultLayout() {
  return Object.entries(baseStock).map(([kind, [x, z, section, signal]]) => ({
    id: kind,
    kind,
    x,
    z,
    section,
    angle: 0,
    signal,
  }));
}
// Include a margin for plugs and the wire harnesses around the fixed equipment.
const fixed = [
  [-26, -16, -15, -4.75],
  [-16, -5.15, -12.6, -3.52],
  [-22.3, -18.45, -2.38, -0.35],
  [-24.75, -21.48, 2.1, 5.78],
  [-20.65, 0.67, -0.08, 8.12],
  [-20.72, 0.65, 8.12, 14.05],
  [3.54, 19.9, -0.61, 8.6],
  [-5.1, 15.62, -5.18, -1.21],
];
function rectangle({ kind, x, z, angle = 0 }) {
  const [, , , , width, back, front] = stock[kind];
  const a = angle*Math.PI/180,
    c = Math.cos(a),
    s = Math.sin(a);
  const hx = (Math.abs(c) * width + Math.abs(s) * (front + back)) / 2;
  const hz = (Math.abs(s) * width + Math.abs(c) * (front + back)) / 2;
  x += (s * (front - back)) / 2;
  z += (c * (front - back)) / 2;
  return [x - hx, x + hx, z - hz, z + hz];
}
export function canPlace(layout, id) {
  const item = layout.find((v) => v.id === id);
  if (
    !item ||
    !Object.hasOwn(stock, item.kind) ||
    ![item.x, item.z, item.angle ?? 0].every(Number.isFinite)
  )
    return false;
  const [l, r, t, b] = rectangle(item);
  if (l < -26.4 || r > 26.4 || t < -16.42 || b > 16.42) return false;
  const overlaps = ([a, c, d, e]) =>
    l < c + 0.19 && r > a - 0.19 && t < e + 0.19 && b > d - 0.19;
  return (
    !fixed.some(overlaps) &&
    !layout.some(
      (v) =>
        v !== item && (!Object.hasOwn(stock, v.kind) || overlaps(rectangle(v))),
    )
  );
}
const channels = [2, 3, 4, 5, 8, 11, 12, 13];
export function availableSignals(layout, id) {
  const used = new Set(
    layout.filter((v) => v.id !== id).map((v) => v.signal ?? stock[v.id]?.[3]),
  );
  return channels.filter((pin) => !used.has(pin));
}
