import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const metal = new T.MeshStandardMaterial({
    color: 0xb6bfc0,
    metalness: 0.94,
    roughness: 0.23,
  }),
  black = new T.MeshStandardMaterial({ color: 0x171b1b, roughness: 0.43 }),
  gold = new T.MeshStandardMaterial({
    color: 0xbda36a,
    metalness: 0.8,
    roughness: 0.3,
  });
function mesh(g, geo, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
function box(g, w, h, d, m, x = 0, y = 0, z = 0) {
  return mesh(g, new RoundedBoxGeometry(w, h, d, 2, 0.025), m, x, y, z);
}
function cyl(g, r, h, m, x = 0, y = 0, z = 0, n = 32) {
  return mesh(g, new T.CylinderGeometry(r, r, h, n), m, x, y, z);
}
export function draft(id) {
  const g = new T.Group();
  if (id === "metal-toggle") {
    box(g, 1.4, 0.9, 0.85, black, 0, 0.5);
    box(g, 1.48, 0.1, 0.93, metal, 0, 1);
    cyl(g, 0.3, 0.4, metal, 0, 1.21);
    cyl(g, 0.43, 0.12, metal, 0, 1.09, 0, 6);
    for (let y = 1.1; y < 1.43; y += 0.045) cyl(g, 0.31, 0.015, metal, 0, y);
    const lever = new T.Group();
    lever.position.y = 1.43;
    lever.rotation.z = -0.35;
    g.add(lever);
    cyl(lever, 0.105, 1.15, metal, 0, 0.55);
    mesh(lever, new T.SphereGeometry(0.108, 24, 12), metal, 0, 1.12);
    for (const x of [-0.46, 0, 0.46])
      for (const z of [-0.48, 0.48]) box(g, 0.09, 0.48, 0.05, gold, x, 0.05, z);
  }
  if (id === "rotary-potentiometer") {
    cyl(g, 0.58, 0.45, metal, 0, 0.3);
    cyl(g, 0.64, 0.08, black, 0, 0.06);
    cyl(g, 0.3, 0.36, metal, 0, 0.67);
    cyl(g, 0.4, 0.1, metal, 0, 0.53, 0, 6);
    cyl(g, 0.17, 1.5, metal, 0, 1.53);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      cyl(
        g,
        0.012,
        1.2,
        metal,
        Math.cos(a) * 0.173,
        1.6,
        Math.sin(a) * 0.173,
        6,
      );
    }
    for (const x of [-0.36, 0, 0.36])
      box(g, 0.1, 0.12, 0.55, gold, x, 0.15, 0.67);
    box(g, 0.13, 0.15, 0.15, black, 0, 2.3);
  }
  if (id === "jumper-wire-bundle") {
    const colors = [0xc94035, 0xe8be3b, 0x48ab84, 0x388fa7, 0x473c81, 0x24292b];
    colors.forEach((c, i) => {
      const x = (i - 2.5) * 0.2,
        points = [
          new T.Vector3(x, 0.18, -2.4),
          new T.Vector3(x + 0.12, 0.25, -1),
          new T.Vector3(x + 0.2, 0.5, 0.6),
          new T.Vector3(x, 0.18, 2.4),
        ],
        curve = new T.CatmullRomCurve3(points);
      mesh(
        g,
        new T.TubeGeometry(curve, 40, 0.052, 10, false),
        new T.MeshStandardMaterial({ color: c, roughness: 0.38 }),
      );
      for (const z of [-2.6, 2.6]) {
        box(g, 0.14, 0.17, 0.45, black, x, 0.18, z);
        box(g, 0.045, 0.045, 0.5, metal, x, 0.18, z + Math.sign(z) * 0.4);
      }
    });
  }
  return g;
}
