import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export const mat = (color, roughness = 0.5, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
export const M = {
  silver: mat(0xc9ccd0, 0.28, 1),
  gold: mat(0xd4a94a, 0.3, 1),
  black: mat(0x17181a, 0.55),
  chip: mat(0x202226, 0.38),
  ivory: mat(0xf0ebdc, 0.46),
  tan: mat(0xb98a55, 0.6),
  blue: mat(0x2455a4, 0.4),
  red: mat(0xc0282c, 0.4),
  alu: mat(0x9aa0a8, 0.45, 0.85),
};
export function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (
  p,
  w,
  h,
  d,
  material,
  x,
  y,
  z,
  r = Math.min(w, h, d) * 0.12,
) => add(p, new RoundedBoxGeometry(w, h, d, 2, r), material, x, y, z);
export const cyl = (p, r, h, material, x, y, z, seg = 24) =>
  add(p, new THREE.CylinderGeometry(r, r, h, seg), material, x, y, z);
export function canvasTex(w, h, draw) {
  const c = Object.assign(document.createElement("canvas"), {
    width: w,
    height: h,
  });
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// flat printed decal lying on a surface
export function decal(p, w, d, x, y, z, draw, px = 200) {
  const t = canvasTex(Math.round(w * px), Math.round(d * px), draw);
  const m = add(
    p,
    new THREE.PlaneGeometry(w, d),
    mat(0xffffff, 0.7, 0, {
      map: t,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    x,
    y,
    z,
  );
  m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
  return m;
}
export const label = (p, text, w, d, x, y, z, color = "#23272e", bg) =>
  decal(p, w, d, x, y, z, (g, W, H) => {
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
    }
    g.fillStyle = color;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${H * 0.7}px system-ui, sans-serif`;
    g.fillText(text, W / 2, H / 2, W * 0.95);
  });
export function led(p, color, x, y, z, r = 0.06) {
  const m = mat(0x55585c, 0.2, 0, { emissive: color, emissiveIntensity: 0 });
  const mesh = add(p, new THREE.SphereGeometry(r, 16, 12), m, x, y, z);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex(),
      color,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }),
  );
  glow.scale.setScalar(r * 9);
  mesh.add(glow);
  return {
    mesh,
    set(v, c) {
      m.emissiveIntensity = v * 2.5;
      glow.material.opacity = v * 0.55;
      if (c) {
        m.emissive.set(c);
        glow.material.color.set(c);
      }
    },
  };
}
let gt;
const glowTex = () =>
  (gt ||= canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "#fff");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }));
