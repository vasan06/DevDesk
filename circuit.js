import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Panel, level } from "./network.js";
import { tone, arm, meter } from "./sound.js";
import { portrait } from "./portrait.js";
import { tour } from "./tour.js";
import { flex } from "./lead.js";
import * as T from "three";
import { categories } from "./data.js";
import { SoftwareRenderer } from "./software.js";
const $ = (id) => document.getElementById(id);
let canvas = $("scene"),
  software = null;
const V = (x, y, z) => new T.Vector3(x, y, z);
const scene = new T.Scene();
scene.background = new T.Color("#dce3e4");
scene.fog = new T.Fog("#dce3e4", 55, 105);
let renderer;
try {
  if (!canvas.getContext("webgl2", { antialias: true })) throw Error("CPU");
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
} catch (e) {
  const replacement = canvas.cloneNode();
  canvas.replaceWith(replacement);
  canvas = replacement;
  software = new SoftwareRenderer(canvas);
}
if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
}
const camera = new T.PerspectiveCamera(39, innerWidth / innerHeight, 0.1, 180);
const light = new T.HemisphereLight(0xf5fbff, 0x8f9a91, 2.55);
scene.add(light);
const sun = new T.DirectionalLight(0xfff4df, 3.1);
sun.position.set(-9, 18, -6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -15;
sun.shadow.camera.right = 15;
sun.shadow.camera.top = 13;
sun.shadow.camera.bottom = -13;
sun.shadow.normalBias = 0.024;
sun.shadow.bias = -0.00025;
scene.add(sun);
const fill = new T.DirectionalLight(0xd9f0ff, 0.95);
fill.position.set(7, 9, 12);
scene.add(fill);
const material = (color, roughness = 0.55, metalness = 0, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  white: material(0xe6e6df, 0.54),
  edge: material(0xcccec6, 0.65),
  black: material(0x182023, 0.65),
  dark: material(0x303739, 0.55),
  metal: material(0xa6adb0, 0.28, 0.8),
  steel: material(0xc8cdd0, 0.28, 0.65),
  gold: material(0xc1a362, 0.35, 0.76),
  hole: material(0x353d3c, 0.83),
  blue: material(0x147d90, 0.48),
  green: material(0x287b63, 0.55),
  pcb: material(0x285c67, 0.5),
  print: new T.MeshBasicMaterial({ color: 0xd7e4df }),
};
const mesh = (g, m, x = 0, y = 0, z = 0, parent = scene, shadow = true) => {
  let a = new T.Mesh(g, m);
  a.position.set(x, y, z);
  a.castShadow = shadow;
  a.receiveShadow = true;
  parent.add(a);
  return a;
};
const box = (x, y, z, w, h, d, m, parent = scene, sh = true) =>
  mesh(new T.BoxGeometry(w, h, d), m, x, y, z, parent, sh);
const cyl = (x, y, z, r, h, m, parent = scene, r2 = r, rad = 20) =>
  mesh(new T.CylinderGeometry(r, r2, h, rad), m, x, y, z, parent);
function rounded(x, y, z, w, h, d, r, m, parent = scene) {
  const s = new T.Shape();
  let a = -w / 2,
    b = -d / 2,
    c = w / 2,
    q = d / 2;
  s.moveTo(a + r, b);
  s.lineTo(c - r, b);
  s.quadraticCurveTo(c, b, c, b + r);
  s.lineTo(c, q - r);
  s.quadraticCurveTo(c, q, c - r, q);
  s.lineTo(a + r, q);
  s.quadraticCurveTo(a, q, a, q - r);
  s.lineTo(a, b + r);
  s.quadraticCurveTo(a, b, a + r, b);
  const g = new T.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: false,
    curveSegments: 6,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -h / 2, 0);
  return mesh(g, m, x, y, z, parent);
}
function texCanvas(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let ctx = c.getContext("2d");
  draw(ctx, w, h);
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function decal(x, y, z, w, d, draw, parent = scene) {
  let t = texCanvas(Math.ceil(w * 220), Math.ceil(d * 220), draw),
    m = new T.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  let o = mesh(new T.PlaneGeometry(w, d), m, x, y, z, parent, false);
  o.rotation.x = -Math.PI / 2;
  return o;
}
function label(str, x, y, z, w, d, opts = {}, parent = scene) {
  return decal(
    x,
    y,
    z,
    w,
    d,
    (c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.fillStyle = opts.bg || "transparent";
      if (opts.bg) c.fillRect(0, 0, W, H);
      c.font =
        (opts.weight || "600") +
        " " +
        Math.round(H * (opts.scale || 0.52)) +
        "px " +
        (opts.font || "monospace");
      c.textAlign = opts.align || "center";
      c.textBaseline = "middle";
      c.fillStyle = opts.color || "#455453";
      c.fillText(str, opts.align === "left" ? 6 : W / 2, H / 2, W - 7);
    },
    parent,
  );
}
const pickables = [];
const pick = (o, type, id, tooltip) => {
  o.userData = { type, id, tooltip };
  pickables.push(o);
  return o;
};
function hiddenHit(x, y, z, w, h, d, type, id, tooltip) {
  const o = box(
    x,
    y,
    z,
    w,
    h,
    d,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    scene,
    false,
  );
  o.visible = true;
  return pick(o, type, id, tooltip);
}
function screw(x, y, z, r = 0.12, parent = scene) {
  cyl(x, y, z, r, 0.07, M.steel, parent);
  box(x, y + 0.041, z, r * 1.35, 0.008, 0.022, M.dark, parent, false);
  box(x, y + 0.041, z, 0.022, 0.008, r * 1.35, M.dark, parent, false);
}
function tube(points, r, m, parent = scene) {
  return mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(points), 36, r, 8, false),
    m,
    0,
    0,
    0,
    parent,
  );
}
function pcbTrace(points, parent = scene) {
  return tube(
    points,
    0.015,
    material(0xc0b678, 0.65, 0.2, { transparent: true, opacity: 0.52 }),
    parent,
  );
}
// Workbench, anodised electronics tray, and anti-static mat.
const deskTex = texCanvas(1024, 1024, (c, w, h) => {
  c.fillStyle = "#cdd6d7";
  c.fillRect(0, 0, w, h);
  let seed = 923;
  for (let i = 0; i < 19000; i++) {
    seed = (seed * 16807) % 2147483647;
    let x = seed % w;
    seed = (seed * 16807) % 2147483647;
    let y = seed % h;
    c.fillStyle = i % 3 ? "#aab6b718" : "#ffffff2c";
    c.fillRect(x, y, (i % 6) + 1, 1);
  }
});
deskTex.wrapS = deskTex.wrapT = T.RepeatWrapping;
deskTex.repeat.set(5, 5);
box(
  0,
  -0.52,
  0,
  160,
  0.3,
  160,
  new T.MeshStandardMaterial({ map: deskTex, roughness: 0.95 }),
  scene,
  false,
);
rounded(0, -0.3, 0, 19.9, 0.36, 12.35, 0.43, material(0x687b80, 0.64, 0.26));
rounded(0, -0.075, 0, 19.5, 0.12, 11.95, 0.3, material(0xa4b4b5, 0.9));
const matTex = texCanvas(2048, 1248, (c, w, h) => {
  c.fillStyle = "#b9cbcc";
  c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 26) {
    c.strokeStyle = y % 130 === 0 ? "#98adae57" : "#94a9a92b";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  for (let x = 0; x < w; x += 26) {
    c.strokeStyle = x % 130 === 0 ? "#98adae57" : "#94a9a92b";
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h);
    c.stroke();
  }
});
let mat = mesh(
  new T.PlaneGeometry(19.25, 11.7),
  new T.MeshStandardMaterial({ map: matTex, roughness: 0.96 }),
  0,
  -0.007,
  0,
  scene,
  false,
);
mat.rotation.x = -Math.PI / 2;
for (let x of [-9.42, 9.42])
  for (let z of [-5.65, 5.65]) screw(x, 0.015, z, 0.12);
label("CIRCUIT / DEVELOPMENT BENCH", -6.9, 0.008, 5.38, 4.7, 0.28, {
  color: "#536d72",
  scale: 0.59,
  align: "left",
});
label("5V DC  •  ESD SAFE", 6.8, 0.008, 5.38, 4.1, 0.28, {
  color: "#536d72",
  scale: 0.56,
});
function capture() {
  const start = scene.children.length;
  return (x, z) => {
    let items = scene.children.slice(start),
      g = new T.Group();
    g.position.set(x, 0, z);
    scene.add(g);
    items.forEach((o) => {
      o.position.sub(g.position);
      g.add(o);
    });
    return g;
  };
}
const getBoard = capture();
// solderless breadboard: 30-column groups, physical sockets, rails and centre gap.
const bx = -3.72,
  bz = 0.47,
  bw = 8.72,
  bd = 4.75,
  top = 0.39;
rounded(bx, 0.13, bz, bw, 0.25, bd, 0.13, M.edge);
rounded(bx, 0.31, bz, bw - 0.055, 0.21, bd - 0.05, 0.11, M.white);
box(bx, 0.421, bz, bw - 0.22, 0.018, 0.16, material(0xb7bbb1, 0.78));
const rows = [
  -1.64, -1.38, -0.93, -0.68, -0.43, -0.18, 0.07, 0.44, 0.69, 0.94, 1.19, 1.44,
  1.85, 2.08,
];
const cols = 30,
  pitch = 0.266,
  start = bx - ((cols - 1) * pitch) / 2;
const holes = new T.InstancedMesh(
  new T.BoxGeometry(0.115, 0.009, 0.115),
  M.hole,
  rows.length * cols,
);
const bevelHoles = new T.InstancedMesh(
  new T.BoxGeometry(0.155, 0.01, 0.155),
  material(0xb8bfb7, 0.8),
  rows.length * cols,
);
let i = 0;
const obj = new T.Object3D();
for (let r of rows)
  for (let c = 0; c < cols; c++) {
    obj.position.set(start + c * pitch, 0.423, bz + r);
    obj.updateMatrix();
    bevelHoles.setMatrixAt(i, obj.matrix);
    obj.position.y = 0.433;
    obj.updateMatrix();
    holes.setMatrixAt(i++, obj.matrix);
  }
scene.add(bevelHoles, holes);
bevelHoles.receiveShadow = true;
holes.receiveShadow = true;
for (const [zz, col] of [
  [bz - 1.98, 0xd45b58],
  [bz - 1.79, 0x438dc3],
  [bz + 1.7, 0xd45b58],
  [bz + 2.27, 0x438dc3],
])
  box(
    bx,
    0.428,
    zz,
    bw - 0.59,
    0.009,
    0.036,
    material(col, 0.74),
    scene,
    false,
  );
for (let n = 0; n < cols; n++) {
  if (n % 5 === 0 || n === cols - 1)
    label(String(n + 1), start + n * pitch, 0.438, bz - 0.99, 0.24, 0.12, {
      color: "#737a72",
      scale: 0.62,
    });
}
label("SOLDERLESS BREADBOARD", bx, 0.436, bz + 2.44, 3.7, 0.19, {
  color: "#4c5d60",
  scale: 0.64,
});
label("+", bx - bw / 2 + 0.17, 0.438, bz - 1.64, 0.25, 0.21, {
  color: "#b84040",
});
label("−", bx - bw / 2 + 0.17, 0.438, bz - 1.38, 0.25, 0.21, {
  color: "#326ca7",
});
const board = getBoard(bx, bz);
// Arduino: real PCB outline, connectors, socket rows, chips, oscillators and silkscreen.
function pcbBase(x, z, w, d, color) {
  let g = new T.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  for (let a of [-1, 1])
    for (let b of [-1, 1]) {
      cyl(a * (w / 2 - 0.21), 0.08, b * (d / 2 - 0.21), 0.12, 0.16, M.black, g);
      cyl(a * (w / 2 - 0.21), 0.21, b * (d / 2 - 0.21), 0.12, 0.045, M.gold, g);
      screw(a * (w / 2 - 0.21), 0.25, b * (d / 2 - 0.21), 0.083, g);
    }
  rounded(0, 0.18, 0, w, 0.11, d, 0.12, color, g);
  return g;
}
function header(x, z, n, parent, dir = 0) {
  let p = new T.Group();
  p.position.set(x, 0.25, z);
  p.rotation.y = dir;
  parent.add(p);
  box(0, 0.115, 0, n * 0.145 + 0.045, 0.23, 0.23, M.black, p);
  for (let u = 0; u < n; u++) {
    let xx = (u - (n - 1) / 2) * 0.145;
    box(xx, 0.238, 0, 0.088, 0.013, 0.098, M.gold, p, false);
    box(xx, 0.246, 0, 0.052, 0.009, 0.063, M.black, p, false);
  }
  return p;
}
function chip(x, z, w, d, parent, pins = 8) {
  box(x, 0.36, z, w, 0.18, d, M.black, parent);
  for (let side of [-1, 1])
    for (let i = 0; i < pins; i++) {
      box(
        x + (i - (pins - 1) / 2) * ((w * 0.85) / pins),
        0.26,
        z + side * (d / 2 + 0.048),
        (w * 0.55) / pins,
        0.05,
        0.16,
        M.steel,
        parent,
      );
    }
  cyl(x - w * 0.34, 0.454, z - d * 0.3, 0.045, 0.008, M.dark, parent);
}
function usb(x, z, w, d, parent) {
  rounded(x, 0.42, z, w, 0.45, d, 0.025, M.steel, parent);
  box(x, 0.42, z - d / 2 - 0.009, w * 0.81, 0.31, 0.02, M.black, parent);
  box(
    x,
    0.44,
    z - d / 2 - 0.021,
    w * 0.57,
    0.095,
    0.014,
    M.white,
    parent,
    false,
  );
  box(x, 0.66, z, w * 0.35, 0.012, d * 0.11, M.dark, parent, false);
}
function capacitor(x, z, parent, r = 0.135) {
  cyl(x, 0.42, z, r, 0.38, M.dark, parent);
  cyl(x, 0.615, z, r * 0.91, 0.015, M.steel, parent);
  box(x, 0.624, z, r * 1.25, 0.012, 0.024, M.dark, parent, false);
  box(x, 0.624, z, 0.024, 0.012, r * 1.25, M.dark, parent, false);
}
function smds(parent, seed, count, xrng, zrng) {
  for (let j = 0; j < count; j++) {
    seed = (seed * 16807) % 2147483647;
    let x = (seed / 2147483647 - 0.5) * xrng;
    seed = (seed * 16807) % 2147483647;
    let z = (seed / 2147483647 - 0.5) * zrng;
    if (Math.abs(x) < 0.8 && Math.abs(z) < 0.65) continue;
    box(x, 0.25, z, 0.14, 0.055, 0.085, M.gold, parent, false);
    box(
      x,
      0.285,
      z,
      0.085,
      0.06,
      0.075,
      j % 3 ? M.black : M.white,
      parent,
      false,
    );
  }
}
const ar = pcbBase(-4.63, -3.85, 5.06, 2.9, M.blue);
usb(-1.96, -0.76, 0.86, 0.96, ar);
rounded(-1.9, 0.44, 0.86, 0.83, 0.43, 0.7, 0.05, M.black, ar);
box(-1.9, 0.44, 1.218, 0.42, 0.24, 0.012, M.dark, ar);
cyl(-1.9, 0.44, 1.23, 0.07, 0.04, M.gold, ar).rotation.x = Math.PI / 2;
header(0.26, -1.19, 18, ar);
header(0.35, 1.19, 16, ar);
chip(0.58, 0.08, 1.72, 0.72, ar, 14);
chip(-0.92, -0.43, 0.53, 0.54, ar, 5);
capacitor(-1.58, 0.42, ar);
capacitor(-1.19, 0.75, ar, 0.11);
box(-0.7, 0.32, 0.5, 0.4, 0.13, 0.18, M.steel, ar);
label(
  "ARDUINO",
  0.52,
  0.244,
  -0.6,
  2.32,
  0.44,
  { color: "#e6f4ee", scale: 0.66 },
  ar,
);
label("UNO  /  R3", 1.25, 0.244, 0.7, 1.5, 0.33, { color: "#e6f4ee" }, ar);
label("DIGITAL I/O", 0.4, 0.244, -1.0, 2.3, 0.18, { color: "#f5f9e8" }, ar);
label(
  "POWER       ANALOG",
  0.4,
  0.244,
  0.98,
  2.4,
  0.18,
  { color: "#f5f9e8" },
  ar,
);
smds(ar, 9123, 28, 3.6, 1.8);
for (let j = 0; j < 5; j++)
  pcbTrace(
    [
      V(-0.67, 0.244, -0.82 + j * 0.1),
      V(-0.45, 0.244, -0.82 + j * 0.1),
      V(-0.22, 0.244, -0.5 + j * 0.09),
      V(0.2, 0.244, -0.5 + j * 0.09),
    ],
    ar,
  );
// Raspberry Pi with metal shield, stacked ethernet ports, USB, GPIO.
const pi = pcbBase(4.65, -3.8, 5.2, 2.95, M.green);
header(-0.22, -1.22, 23, pi);
header(-0.22, -0.98, 23, pi);
label(
  "RASPBERRY PI",
  -0.65,
  0.246,
  0.77,
  2.4,
  0.28,
  { color: "#e4f1e7", scale: 0.64 },
  pi,
);
label("GPIO", -0.97, 0.246, -0.76, 1.5, 0.17, { color: "#e5f0e1" }, pi);
chip(-0.5, 0.02, 1.16, 0.98, pi, 10);
rounded(-0.5, 0.475, 0.02, 0.9, 0.07, 0.74, 0.08, M.steel, pi);
label(
  "SoC",
  -0.5,
  0.52,
  0.02,
  0.64,
  0.22,
  { color: "#4b5656", scale: 0.65 },
  pi,
);
for (let j = 0; j < 2; j++) {
  usb(2.02, -0.66 + j * 0.82, 0.88, 0.67, pi);
  box(2.02, 0.9, -0.66 + j * 0.82, 0.86, 0.52, 0.66, M.steel, pi);
  box(
    2.02,
    0.9,
    -1.01 + j * 0.82,
    0.62,
    0.34,
    0.025,
    material(0x174f8d, 0.5),
    pi,
  );
}
usb(1.14, 0.52, 0.86, 1.15, pi);
rounded(1.14, 0.78, 0.52, 0.86, 0.3, 1.14, 0.035, M.metal, pi);
usb(-2.15, 0.75, 0.63, 0.48, pi);
usb(-1.32, 1.13, 0.55, 0.48, pi);
smds(pi, 48271, 40, 3.5, 1.6);
chip(-1.64, -0.4, 0.5, 0.42, pi, 4);
// Sensor pods, translucent ultrasonic heads, status LEDs.
const sen = pcbBase(-0.6, -3.98, 2.08, 2.6, M.pcb);
label("SENSOR", 0, 0.25, 0.88, 1.7, 0.28, { color: "#def1e9" }, sen);
for (let j of [-0.52, 0.52]) {
  cyl(j, 0.42, -0.47, 0.4, 0.42, M.steel, sen);
  cyl(j, 0.65, -0.47, 0.33, 0.025, M.dark, sen);
  cyl(j, 0.67, -0.47, 0.28, 0.025, material(0x79858a, 0.5, 0.6), sen);
  for (let k = 0; k < 8; k++) {
    let a = (k * Math.PI) / 4;
    box(
      j + Math.cos(a) * 0.18,
      0.688,
      -0.47 + Math.sin(a) * 0.18,
      0.025,
      0.012,
      0.025,
      M.dark,
      sen,
      false,
    );
  }
}
header(0, 0.43, 4, sen);
chip(0, 0.13, 0.45, 0.3, sen, 4);
// Power module and push switch.
const getPower = capture();
const powerG = pcbBase(-8.05, -3.55, 1.8, 2.83, M.black);
label(
  "5V DC",
  0,
  0.244,
  0.97,
  1.4,
  0.28,
  { color: "#e1eeeb", scale: 0.62 },
  powerG,
);
rounded(0, 0.45, -0.79, 1.23, 0.38, 0.56, 0.045, M.steel, powerG);
box(0, 0.46, -1.08, 0.95, 0.25, 0.018, M.black, powerG);
box(0, 0.4, 0.2, 0.97, 0.35, 0.76, material(0x263334, 0.75), powerG);
let rocker = rounded(
  0,
  0.61,
  0.2,
  0.83,
  0.12,
  0.64,
  0.05,
  material(0x202b2b, 0.7),
  powerG,
);
label(
  "I   O",
  0,
  0.683,
  0.2,
  0.76,
  0.3,
  { color: "#e9efde", scale: 0.6 },
  powerG,
);
let ledMat = material(0x244e39, 0.24, 0, {
  emissive: 0x05fa5c,
  emissiveIntensity: 0,
});
cyl(0.51, 0.39, 0.87, 0.095, 0.26, ledMat, powerG);
mesh(
  new T.SphereGeometry(0.095, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  ledMat,
  0.51,
  0.52,
  0.87,
  powerG,
);
const pLight = new T.PointLight(0x3cff75, 0, 2);
pLight.position.set(-7.54, 0.8, -2.68);
scene.add(pLight);
const supply = getPower(-8.05, -3.55);
const getLed = capture();
const boardLedMat = material(0x37523d, 0.23, 0, {
  emissive: 0x20ff83,
  emissiveIntensity: 0,
});
cyl(-7.3, 0.63, -0.92, 0.14, 0.3, boardLedMat);
mesh(
  new T.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  boardLedMat,
  -7.3,
  0.78,
  -0.92,
);
for (let s of [-1, 1])
  box(-7.3 + s * 0.07, 0.49, -0.92, 0.035, 0.18, 0.035, M.steel);
board.attach(getLed(-7.3, -0.92));
const getSwitch = capture();
hiddenHit(
  -8.05,
  0.6,
  -3.35,
  1.6,
  0.8,
  1.27,
  "power",
  0,
  "Power switch · 5V DC",
);
supply.attach(getSwitch(-8.05, -3.35));
const getDisplay = capture();
// OLED display module, physical glass bezel and screen texture.
const ox = 4.82,
  oz = 0.88,
  ow = 7.28,
  od = 4.66;
rounded(ox, 0.12, oz, ow, 0.22, od, 0.16, M.green);
rounded(
  ox,
  0.34,
  oz,
  ow - 0.26,
  0.24,
  od - 0.27,
  0.12,
  material(0x203036, 0.5),
);
for (let xx of [ox - ow / 2 + 0.22, ox + ow / 2 - 0.22])
  for (let zz of [oz - od / 2 + 0.22, oz + od / 2 - 0.22])
    screw(xx, 0.475, zz, 0.12);
const screenW = ow - 0.64,
  screenD = od - 0.91,
  screenZ = oz - 0.06;
rounded(
  ox,
  0.475,
  screenZ,
  screenW + 0.12,
  0.08,
  screenD + 0.13,
  0.09,
  material(0x090e13, 0.27, 0.12),
);
const oled = document.createElement("canvas");
oled.width = 1600;
oled.height = 915;
const ctx = oled.getContext("2d");
const screenTex = new T.CanvasTexture(oled);
screenTex.colorSpace = T.SRGBColorSpace;
screenTex.anisotropy = 8;
let screen = mesh(
  new T.PlaneGeometry(screenW, screenD),
  new T.MeshBasicMaterial({ map: screenTex }),
  ox,
  0.526,
  screenZ,
);
screen.rotation.x = -Math.PI / 2;
screen.castShadow = false;
pick(screen, "screen", 0, "OLED · click to inspect");
label(
  "OLED   •   I²C   •   PORTFOLIO TERMINAL",
  ox,
  0.47,
  oz + od / 2 - 0.23,
  ow - 0.95,
  0.18,
  { color: "#bacbc4", scale: 0.63 },
);
for (let i = 0; i < 4; i++) {
  let x = ox - 1.58 + i * 0.24;
  cyl(x, 0.54, oz - od / 2 + 0.1, 0.058, 0.12, M.gold);
}
// soldered PCB trace pattern around display
for (let j = 0; j < 4; j++)
  box(
    ox + ow / 2 - 0.13,
    0.25,
    oz - 0.5 + j * 0.24,
    0.032,
    0.014,
    0.17,
    M.gold,
    scene,
    false,
  );
function physicalButton(x, z, caption, type) {
  rounded(x, 0.17, z, 0.61, 0.29, 0.55, 0.055, M.black);
  rounded(x, 0.35, z, 0.48, 0.1, 0.43, 0.05, M.dark);
  label(caption, x, 0.405, z, 0.45, 0.28, { color: "#e0eae7", scale: 0.64 });
  hiddenHit(x, 0.4, z, 0.72, 0.55, 0.68, type, 0, caption);
}
physicalButton(ox - 1.16, 3.72, "PREV", "prev");
physicalButton(ox, 3.72, "NEXT", "next");
physicalButton(ox + 1.16, 3.72, "VIEW", "screen");
label("OLED CONTROLS", ox, 0.012, 4.15, 3.0, 0.25, {
  color: "#516669",
  scale: 0.59,
});
// jumper leads: actual metal pins and animated curved insulated wire geometries.
const display = getDisplay(ox, oz);
const getLeads = capture();
const wires = [],
  sockets = [];
for (let j = 0; j < categories.length; j++) {
  const cat = categories[j],
    x = start + (1 + j * 4) * pitch;
  const sx = x - 0.02,
    sz = bz - 0.18,
    tz = bz + 1.44,
    loose = 3.5;
  let m = material(new T.Color(cat.color), 0.33);
  let pulseM = new T.MeshBasicMaterial({
    color: new T.Color(cat.color).lerp(new T.Color(0xffffff), 0.8),
    transparent: true,
    opacity: 0,
  });
  let conn = new T.Group();
  scene.add(conn);
  let tip = cyl(0, 0.03, 0, 0.037, 0.24, M.gold, conn, 0.032, 12);
  let grip = rounded(0, 0.24, 0, 0.205, 0.37, 0.205, 0.028, M.black, conn);
  let topcap = rounded(0, 0.44, 0, 0.21, 0.09, 0.21, 0.023, m, conn);
  let ring = cyl(0, 0.16, 0, 0.1, 0.035, m, conn);
  let hit = box(
    0,
    0.26,
    0,
    0.6,
    0.76,
    0.62,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    conn,
    false,
  );
  pick(hit, "wire", j, "Connect " + cat.label + " jumper");
  pick(grip, "wire", j, "Connect " + cat.label + " jumper");
  let source = rounded(sx, 0.6, sz, 0.2, 0.34, 0.2, 0.023, M.black);
  cyl(sx, 0.82, sz, 0.073, 0.1, m);
  let socket = cyl(x, 0.45, tz, 0.105, 0.024, m);
  cyl(x, 0.465, tz, 0.054, 0.028, M.hole);
  sockets.push(
    hiddenHit(
      x,
      0.55,
      tz,
      0.51,
      0.32,
      0.45,
      "socket",
      j,
      "Socket · " + cat.label,
    ),
  );
  cyl(x, 0.45, tz - 0.5, 0.102, 0.03, m);
  cyl(x, 0.47, tz - 0.5, 0.056, 0.03, M.hole);
  let wire = mesh(
    new T.TubeGeometry(
      new T.LineCurve3(V(sx, 0.85, sz), V(x, 0.54, loose)),
      24,
      0.065,
      8,
      false,
    ),
    m,
  );
  pick(wire, "wire", j, "Connect " + cat.label + " jumper");
  let signal = mesh(
    new T.SphereGeometry(0.1, 12, 10),
    pulseM,
    0,
    0,
    0,
    scene,
    false,
  );
  signal.visible = false;
  let nameTag = label(cat.code, x, 0.016, 4.0, 0.98, 0.3, {
    bg: "#e9eeeb",
    color: "#2e3f40",
    scale: 0.63,
  });
  nameTag.material.depthWrite = false;
  box(x, 0.021, 3.79, 0.75, 0.014, 0.065, m, scene, false);
  let hitlabel = hiddenHit(
    x,
    0.14,
    4.0,
    0.95,
    0.3,
    0.53,
    "wire",
    j,
    "Connect " + cat.label + " jumper",
  );
  let pos = V(x, 0.055, loose);
  conn.position.copy(pos);
  wires.push({
    cat,
    j,
    sx,
    sz,
    x,
    tz,
    loose,
    m,
    conn,
    wire,
    signal,
    curve: null,
    pos: pos.clone(),
    goal: pos.clone(),
    source,
    pulseM,
    active: false,
    drag: false,
    last: new T.Vector3(99, 99, 99),
  });
}
const ports = wires.flatMap((w) => [
  V(w.x, 0.45, w.tz),
  V(w.x, 0.45, w.tz - 0.5),
]);
ports.push(V(-3.6, 0.46, 2.55));
cyl(-3.6, 0.47, 2.55, 0.13, 0.045, material(0xdf3022));
cyl(-3.6, 0.5, 2.55, 0.07, 0.02, M.black);
label("! LOAD", -3.6, 0.45, 2.73, 0.93, 0.19, {
  color: "#b82114",
  bg: "#fff4de",
  scale: 0.75,
});
const leads = getLeads(0, 0);
board.attach(leads);
const panel = new Panel(),
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mq = pcbBase(1.16, -4, 1.25, 2.35, M.blue),
  mic = pcbBase(8.34, -3.9, 1.61, 2.6, M.pcb);
if (renderer)
  new GLTFLoader().load(
    import.meta.env.BASE_URL + "mq3.glb",
    ({ scene: model }) => {
      if (!renderer) return;
      model.position.set(0, 0.25, -0.33);
      model.traverse((m) => {
        if (m.isMesh) m.castShadow = true;
      });
      mq.add(model);
    },
  );
if (software) {
  cyl(0, 0.54, -0.33, 0.41, 0.6, M.steel, mq);
  cyl(0, 0.86, -0.33, 0.36, 0.03, M.dark, mq);
}
for (let i = -5; i <= 5; i++) {
  let span = 2 * Math.sqrt(0.108 - (i * 0.06) ** 2);
  box(i * 0.06, 0.883, -0.33, 0.017, 0.012, span, M.steel, mq, false);
  box(0, 0.885, -0.33 + i * 0.06, span, 0.012, 0.017, M.steel, mq, false);
}
const dial = cyl(0, 0.43, 0.55, 0.245, 0.34, M.black, mq);
box(0, 0.18, -0.1, 0.04, 0.025, 0.18, M.white, dial);
label("MQ-3", 0, 0.25, 0.94, 0.8, 0.22, { color: "#fff" }, mq);
cyl(0, 0.47, -0.57, 0.36, 0.43, M.steel, mic);
cyl(0, 0.696, -0.57, 0.29, 0.024, M.dark, mic);
cyl(0, 0.46, 0.39, 0.37, 0.4, M.black, mic);
cyl(0, 0.67, 0.39, 0.1, 0.03, M.hole, mic);
label("MIC + PIEZO", 0, 0.25, 0.98, 1.32, 0.24, { color: "#fff" }, mic);
const resetButton = cyl(-1.25, 0.4, 0.12, 0.15, 0.24, material("#da4339"), ar);
label("RST", -1.27, 0.25, 0.42, 0.55, 0.19, { color: "#fff" }, ar);
pick(resetButton, "reset", 0, "Reset circuit");
const devices = [supply, ar, sen, mq, pi, mic, board, display];
const dimensions = [
  [1.8, 2.83],
  [5.06, 2.9],
  [2.08, 2.6],
  [1.25, 2.35],
  [5.2, 2.95],
  [1.61, 2.6],
  [8.72, 4.75],
  [7.28, 4.66],
];
const names = [
  "Power · tap switch",
  "Arduino · red reset",
  "Ultrasonic · move the target",
  "MQ-3 · turn dial",
  "Raspberry Pi · data controller",
  "Sound sensor · tap for tone",
  "Breadboard · drag leads",
  "OLED · tap to inspect",
];
const target = pcbBase(-0.6, -1.98, 1.12, 0.42, M.edge);
label("TARGET", 0, 0.25, 0, 1, 0.22, {}, target);
devices.push(target);
dimensions.push([1.12, 0.42]);
names.push("Range target");
const orig = devices.map((n) => n.position.clone());
devices.forEach((n, i) => {
  const [w, d] = dimensions[i];
  const h = box(
    0,
    0.24,
    0,
    w,
    0.1,
    d,
    new T.MeshBasicMaterial({
      opacity: 0,
      transparent: true,
      depthWrite: false,
    }),
    n,
    false,
  );
  pick(h, "device", i, names[i]);
});
pick(dial, "dial", 3, "MQ-3 · drag to sample");
const card = rounded(0, 0.025, 5.06, 8.2, 0.05, 0.77, 0.07, M.white);
pick(card, "help", 0, "Open instructions");
label(
  "SCROLL TO EXPLORE    /    TAP FOR HELP    /    H",
  0,
  0.061,
  5.06,
  7.95,
  0.48,
  { scale: 0.54 },
);
physicalButton(8.6, 4.35, "RST", "reset");
const getCH = capture();
physicalButton(2.43, 3.72, "CH", "cycle");
display.attach(getCH(2.43, 3.72));
const indicators = [ar, pi, mic, mq].map((n, i) =>
  cyl(
    i < 2 ? 1.8 : 0.43,
    0.32,
    i < 2 ? 0.87 : 0,
    0.071,
    0.1,
    material("#294736"),
    n,
  ),
);
const jumpers = [
  [supply, board, -0.33, -3.6, 0xe95242],
  [supply, board, 0.28, -3.3, 0x243338],
  [ar, board, 0.8, 0.2, 0x418ed5],
  [pi, display, 0.42, -1.1, 0xeeb647],
  [pi, display, 0.15, -1.34, 0x233839],
].map(([a, b, x, u, color]) => {
  const wire = mesh(new T.BufferGeometry(), material(color, 0.39));
  return () => {
    const start = a.position.clone().add(V(x, 0.48, 1.1)),
      end = b.position
        .clone()
        .add(V(u, b === display ? 0.605 : 0.48, b === display ? -2.23 : -1.67));
    const mid = start.clone().lerp(end, 0.5);
    mid.y = 1.36;
    mid.x += 0.28;
    wire.geometry.dispose();
    wire.geometry = new T.TubeGeometry(
      new T.CatmullRomCurve3([start, mid, end]),
      32,
      0.056,
      8,
      false,
    );
  };
});
jumpers.forEach((fn) => fn());
const stops = [
  [scene, 22, 14, 1.36, 0],
  [supply, 4.3, 4.4, 0.88, -0.32],
  [board, 10, 6.8, 1.16, 0.15],
  [ar, 6.5, 4.7, 0.97, -0.27],
  [pi, 6.6, 4.7, 1.04, 0.3],
  [mq, 3, 3.4, 0.86, 0.35],
  [sen, 4.4, 4.4, 1.13, -0.24],
  [mic, 3.2, 3.7, 0.95, 0.23],
  [board, 10, 6.2, 1.35, 0, V(0, 0, 1.14)],
  [display, 8.1, 6.7, 1.49, 0, V(0, 0, 0.42)],
];
const cam = tour(camera, stops, reduced);
let active = -1,
  page = 0,
  bootUntil = 0,
  typedAt = 0,
  transferAt = 0,
  lastDraw = "",
  sensor = "",
  sample = 160,
  follow = 0;
function reading() {
  if (sensor === "MQ-3") return sample / 1023;
  if (sensor === "RANGE")
    return Math.min(1, sen.position.distanceTo(target.position) / 10);
  return Math.max(0, 1 - (performance.now() - meter) / 950);
}
function readout() {
  if (panel.fault)
    return {
      heading: panel.fault,
      sub: "CHECK PATCH PANEL",
      lines: panel.tripped
        ? ["Press RST to restore the board"]
        : panel.deadline
          ? [
              "Remove the lead from ! LOAD",
              Math.max(0, (panel.deadline - performance.now()) / 1000).toFixed(
                1,
              ) + " seconds remaining",
            ]
          : ["Match the lead to its colour", "Either matching socket works."],
    };
  if (sensor)
    return {
      heading: sensor,
      sub: "SIMULATED SENSOR INPUT",
      lines:
        sensor === "MQ-3"
          ? [
              "Raw sample: " + sample,
              level(sample),
              "Drag the black dial to adjust",
            ]
          : sensor === "RANGE"
            ? [
                "Target distance: " + (reading() * 100).toFixed(1) + " cm",
                "Move the marked target",
              ]
            : [
                "Connection audio: " + Math.round(reading() * 100) + "%",
                "Tap the microphone to test",
              ],
    };
  return categories[active]?.pages[page];
}
function hint(msg, x = innerWidth / 2, y = innerHeight * 0.86) {
  const el = $("hint");
  el.textContent = msg;
  el.hidden = false;
  el.style.left = Math.max(100, Math.min(innerWidth - 100, x)) + "px";
  el.style.top = Math.max(90, y) + "px";
  clearTimeout(hint.timer);
  hint.timer = setTimeout(() => (el.hidden = true), 2400);
}
function sync() {
  lastDraw = "";
  const lit = panel.power;
  for (const m of [ledMat, boardLedMat]) {
    m.color.set(lit ? (panel.fault ? "#ff6822" : "#36ef71") : "#204435");
    m.emissive.copy(m.color);
    m.emissiveIntensity = lit ? 1.4 : 0;
  }
  pLight.intensity = lit && !panel.fault ? 1 : 0;
  rocker.rotation.x = lit ? -0.17 : 0.17;
  const p = readout();
  $("title").textContent = lit
    ? p?.heading || "Ready"
    : panel.tripped
      ? "Fuse open · press reset"
      : "Power off";
  $("body").textContent =
    lit && p
      ? [p.sub, ...p.lines].join("\n")
      : "Scroll to tour. Tap the 5V switch. Drag a lead to either matching socket or tap its label. Tap the OLED to read. CH cycles channels. Drag hardware by its board. Shift-drag to orbit. R resets.";
  $("links").replaceChildren();
  if (lit && p)
    for (const [name, url] of p.links ||
      (p.link ? [["Open repository", p.link]] : [])) {
      if (!/^https:\/\/(github\.com|linkedin\.com)\//.test(url)) continue;
      const a = document.createElement("a");
      a.href = url;
      a.textContent = name;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      $("links").append(a);
    }
}
function power() {
  panel.toggle(performance.now());
  if (panel.tripped) {
    hint("Press RST to restore power");
    return;
  }
  tone(320);
  follow = 0;
  bootUntil = panel.power ? performance.now() + 1500 : 0;
  typedAt = bootUntil;
  cam.select(panel.power ? 1 : 0);
  if (panel.power) follow = performance.now() + 750;
  sync();
}
function patch(id, port) {
  const now = performance.now();
  if (port == null) panel.remove(id, now);
  else if (!panel.plug(id, port, now)) {
    hint("Socket occupied");
    return;
  }
  const w = wires[id];
  w.goal.copy(port == null ? V(w.x, 0.1, w.loose) : ports[port]);
  sensor = "";
  active = panel.channels.at(-1) ?? -1;
  page = 0;
  transferAt = Math.max(now, bootUntil);
  typedAt = transferAt + 480;
  if (panel.fault) typedAt = 0;
  tone(panel.fault ? 160 : port == null ? 400 : 950);
  follow = panel.power && !panel.fault && port != null ? now + 720 : 0;
  if (panel.fault) hint(panel.fault + " · unplug the incorrect lead");
  if (!panel.power) hint("Switch on the 5V supply");
  sync();
}
function toggle(id) {
  patch(id, panel.plugs.has(id) ? null : id * 2);
}
function reset() {
  panel.reset();
  sample = 160;
  dial.rotation.y = 0.8;
  burst = -1;
  bootUntil = typedAt = transferAt = 0;
  sensor = "";
  active = -1;
  page = 0;
  follow = 0;
  devices.forEach((n, i) => n.position.copy(orig[i]));
  jumpers.forEach((fn) => fn());
  wires.forEach((w) => w.goal.set(w.x, 0.1, w.loose));
  tone(460);
  cam.select(0);
  sync();
}
function change(n) {
  if (!panel.power || active < 0 || sensor || panel.fault) return;
  const l = categories[active].pages.length;
  page = (page + n + l) % l;
  typedAt = performance.now();
  tone(510);
  sync();
}
function cycle() {
  const ids = panel.channels;
  if (!ids.length) return;
  active = ids[(ids.indexOf(active) + 1) % ids.length];
  page = 0;
  sensor = "";
  typedAt = performance.now();
  sync();
}
$("power").onclick = power;
$("reset").onclick = reset;
$("prev").onclick = () => change(-1);
$("next").onclick = () => change(1);
$("close").onclick = () => $("reader").close();
categories.forEach((c, i) => {
  let b = document.createElement("button");
  b.textContent = c.label;
  b.onclick = () => toggle(i);
  $("choices").append(b);
});
function drawOLED(now) {
  const powered = panel.power,
    W = oled.width,
    H = oled.height,
    boot = powered && now < bootUntil,
    transmit =
      powered &&
      active >= 0 &&
      !sensor &&
      !panel.fault &&
      now < typedAt &&
      !boot,
    blink = Math.floor(now / 500) % 2;
  let p = readout(),
    full = p ? [p.heading, p.sub, ...p.lines] : [],
    total = full.reduce((a, s) => a + s.length, 0);
  let count =
    powered && !boot && !transmit && p
      ? reduced
        ? total
        : Math.min(
            total,
            Math.floor(Math.pow(Math.max(0, now - typedAt) / 1500, 1.25) * 145),
          )
      : 0;
  let key = [
    sensor,
    panel.fault,
    panel.deadline || sensor || active === 0 ? Math.floor(now / 125) : 0,
    powered,
    boot,
    transmit,
    active,
    page,
    count,
    blink,
    boot ? Math.floor((now - bootUntil) / 100) : 0,
  ].join("/");
  if (key === lastDraw) return;
  lastDraw = key;
  ctx.fillStyle = powered ? "#061a20" : "#0b1114";
  ctx.fillRect(0, 0, W, H);
  if (!powered) {
    let gr = ctx.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, "#1f292c");
    gr.addColorStop(0.42, "#0c1318");
    gr.addColorStop(1, "#142024");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#263336";
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    screenTex.needsUpdate = true;
    return;
  }
  // OLED phosphor render with subtle scan grid
  let grad = ctx.createRadialGradient(
    W * 0.5,
    H * 0.45,
    55,
    W * 0.5,
    H * 0.45,
    W * 0.82,
  );
  grad.addColorStop(0, "#0e2830");
  grad.addColorStop(1, "#06151b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#baf7eb";
  ctx.font = "600 32px monospace";
  ctx.fillText("CIRCUIT.OS", 65, 70);
  ctx.font = "500 24px monospace";
  ctx.textAlign = "right";
  ctx.fillStyle = "#72d6a2";
  ctx.fillText("●  5.00 V   ONLINE", W - 65, 70);
  ctx.textAlign = "left";
  ctx.strokeStyle = "#2c5b61";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(65, 99);
  ctx.lineTo(W - 65, 99);
  ctx.stroke();
  if (boot) {
    ctx.fillStyle = "#8cf4be";
    ctx.font = "600 65px monospace";
    ctx.fillText("BOOTING...", 65, 245);
    ctx.fillStyle = "#97dfd8";
    ctx.font = "38px monospace";
    ctx.fillText("Initialising I/O and display", 65, 335);
    let f = Math.max(0, 1 - (bootUntil - now) / 1150);
    ctx.fillStyle = "#183b41";
    ctx.fillRect(65, 440, W - 130, 26);
    ctx.fillStyle = "#62e6ae";
    ctx.fillRect(65, 440, (W - 130) * f, 26);
  } else if (transmit) {
    ctx.fillStyle = categories[active].color;
    ctx.font = "600 59px monospace";
    ctx.fillText("SIGNAL RECEIVED", 65, 280);
    ctx.font = "38px monospace";
    ctx.fillStyle = "#b0e5e3";
    ctx.fillText(
      "Reading " + categories[active].label.toUpperCase() + " channel...",
      65,
      374,
    );
    ctx.fillStyle = "#24525b";
    ctx.fillRect(65, 490, W - 130, 22);
    ctx.fillStyle = categories[active].color;
    ctx.fillRect(
      65,
      490,
      (W - 130) * Math.min(1, (now - transferAt) / 650),
      22,
    );
  } else if (!p) {
    ctx.fillStyle = "#77edb9";
    ctx.font = "600 70px monospace";
    ctx.fillText("SYSTEM READY", 65, 250);
    ctx.fillStyle = "#c2ebe4";
    ctx.font = "43px monospace";
    ctx.fillText("Awaiting input_", 65, 340);
    ctx.font = "36px monospace";
    ctx.fillStyle = "#92c2c1";
    ctx.fillText("Tap a lead or drag to a socket", 65, 490);
    ctx.fillText("Scroll for tour  /  H for help", 65, 550);
    ctx.fillStyle = "#70d29f";
    ctx.font = "30px monospace";
    ctx.fillText("8 CHANNELS  /  I²C DISPLAY", 65, 710);
  } else {
    let remaining = count;
    let pts = full.map((s) => {
      let a = s.slice(0, Math.max(0, remaining));
      remaining -= s.length;
      return a;
    });
    const cat = panel.fault
      ? { color: "#ff725e", code: "FAULT", pages: [p] }
      : sensor
        ? { color: "#67eaff", code: sensor, pages: [p] }
        : categories[active];
    ctx.fillStyle = cat.color;
    ctx.font = "600 30px monospace";
    ctx.fillText(
      "CH " + String(active + 1).padStart(2, "0") + " / " + cat.code,
      65,
      160,
    );
    let headSize = pts[0].length > 26 ? 49 : 59;
    ctx.font = "700 " + headSize + "px monospace";
    ctx.fillStyle = active === 0 ? "#ffd069" : "#d8fff5";
    ctx.fillText(pts[0], 65, 248, W - 130);
    ctx.font = "600 32px monospace";
    ctx.fillStyle = cat.color;
    ctx.fillText(pts[1], 65, 312, W - 130);
    ctx.strokeStyle = "#22484e";
    ctx.beginPath();
    ctx.moveTo(65, 352);
    ctx.lineTo(W - 65, 352);
    ctx.stroke();
    ctx.font = "42px monospace";
    ctx.fillStyle = "#c0f0e9";
    let lastY = 422;
    for (let n = 2; n < pts.length; n++) {
      lastY = 422 + (n - 2) * 78;
      ctx.fillStyle = ["#a2e9ff", "#ffbb82", "#d6aeff", "#8af3bd"][n - 2];
      ctx.fillText(pts[n], 65, lastY, active === 0 ? 1050 : W - 130);
    }
    if (count < total && blink) {
      const k = Math.max(
        0,
        pts.findLastIndex((s) => s.length > 0),
      );
      let x = 65;
      if (k >= 2) {
        ctx.font = "42px monospace";
        x += ctx.measureText(pts[k]).width;
        ctx.fillStyle = cat.color;
        ctx.fillRect(Math.min(x + 3, W - 80), 422 + (k - 2) * 78 - 37, 19, 44);
      }
    }
    ctx.fillStyle = "#77c1bd";
    ctx.font = "29px monospace";
    ctx.fillText(
      panel.fault ? "CHECK CONNECTION" : sensor ? "LIVE INPUT" : "CONNECTED",
      65,
      833,
    );
    if (active === 0 && !sensor && !panel.fault && page === 0)
      portrait(ctx, reduced ? 1.1 : Math.max(0, (now - typedAt) / 1000));
    if (sensor && !panel.fault) {
      ctx.fillStyle = "#64e9ba";
      ctx.fillRect(65, 740, 1350 * reading(), 16);
    }
    ctx.textAlign = "right";
    ctx.fillText(
      (sensor || panel.fault ? 1 : page + 1) + " / " + cat.pages.length,
      W - 65,
      833,
    );
    ctx.textAlign = "left";
  }
  // scanlines are subtle enough to preserve readability
  ctx.fillStyle = "rgba(0,0,0,0.065)";
  for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 1);
  screenTex.needsUpdate = true;
}
const ray = new T.Raycaster(),
  plane = new T.Plane(V(0, 1, 0), -0.45);
function pointer(e) {
  ray.setFromCamera(
    new T.Vector2(
      (2 * e.clientX) / innerWidth - 1,
      1 - (2 * e.clientY) / innerHeight,
    ),
    camera,
  );
  return ray.ray.intersectPlane(plane, V()) || V();
}
function hit(e) {
  pointer(e);
  scene.updateMatrixWorld(true);
  const hits = ray
    .intersectObjects(pickables, false)
    .map((h) => h.object.userData);
  return hits.find((h) => h.type !== "device") || hits[0];
}
function visit(i) {
  follow = 0;
  cam.select(i);
  if (i === 1) hint("Tap the rocker switch · P");
  if (i === 8 && sensor) {
    sensor = "";
    sync();
  }
  if (i === 8) hint("Drag a lead to either matching port");
  if (i === 9) hint("Tap display for links · CH switches channels");
  if (i >= 5 && i <= 7 && panel.power) {
    sensor = ["MQ-3", "RANGE", "MIC"][i - 5];
    typedAt = 0;
    sync();
  }
}
function activate(h) {
  if (!h) return;
  switch (h.type) {
    case "power":
      power();
      break;
    case "reset":
      reset();
      break;
    case "wire":
      toggle(h.id);
      break;
    case "socket":
      if (!panel.plugs.has(h.id)) patch(h.id, h.id * 2);
      break;
    case "help":
      sync();
      $("reader").showModal();
      break;
    case "screen":
      if (cam.index !== 9) {
        typedAt = 0;
        visit(9);
      } else {
        typedAt = 0;
        sync();
        $("reader").showModal();
      }
      break;
    case "next":
      change(1);
      break;
    case "prev":
      change(-1);
      break;
    case "cycle":
      cycle();
      break;
    case "dial":
      sample = (sample + 150) % 1024;
      dial.rotation.y = sample * 0.005;
      visit(5);
      follow = performance.now() + 700;
      break;
    case "device":
      if (h.id === 5) tone(720, 0.3);
      visit([1, 3, 6, 5, 4, 7, 8, 9, 6][h.id]);
      if ([2, 3, 5, 8].includes(h.id) && panel.power)
        follow = performance.now() + 840;
  }
}
let drag = null,
  wheelAt = 0,
  pinch = 0;
const fingers = new Map();
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  arm();
  follow = 0;
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size > 1) {
    cancel();
    pinch = span();
    return;
  }
  const h = hit(e);
  drag = {
    x: e.clientX,
    y: e.clientY,
    h,
    orbit: e.shiftKey || e.button === 2,
    start: pointer(e),
    orig: h?.type === "device" ? devices[h.id].position.clone() : null,
    sample,
    time: performance.now(),
  };
};
function span() {
  let [a, b] = fingers.values();
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
function cancel() {
  if (drag?.h?.type === "wire") wires[drag.h.id].drag = false;
  drag = null;
}
function move(i, p) {
  const [w, d] = dimensions[i];
  p.x = T.MathUtils.clamp(p.x, -9.6 + w / 2, 9.6 - w / 2);
  p.z = T.MathUtils.clamp(p.z, -5.8 + d / 2, 5.7 - d / 2);
  if (
    devices.some(
      (n, k) =>
        k !== i &&
        Math.abs(n.position.x - p.x) < (dimensions[k][0] + w) / 2 - 0.015 &&
        Math.abs(n.position.z - p.z) < (dimensions[k][1] + d) / 2 - 0.015,
    )
  )
    return;
  devices[i].position.copy(p);
  jumpers.forEach((fn) => fn());
}
canvas.onpointermove = (e) => {
  if (fingers.has(e.pointerId))
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size > 1) {
    const s = span();
    if (s && pinch) cam.zoom(pinch / s);
    pinch = s;
    return;
  }
  if (!drag) {
    canvas.style.cursor = hit(e) ? "pointer" : "grab";
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y,
    h = drag.h;
  if (!drag.moved && Math.hypot(dx, dy) < 6) return;
  drag.moved = true;
  if (drag.orbit || (!h && e.pointerType !== "touch")) {
    cam.orbit(e.movementX, e.movementY);
    return;
  }
  if (
    !h ||
    (e.pointerType === "touch" &&
      !["wire", "dial"].includes(h.type) &&
      performance.now() - drag.time < 300)
  ) {
    drag.swipe = true;
    return;
  }
  if (drag.swipe) return;
  const p = pointer(e);
  if (h.type === "wire") {
    const w = wires[h.id];
    w.drag = true;
    p.sub(leads.position.clone().add(board.position));
    const delta = p.clone().sub(V(w.sx, 0.45, w.sz));
    w.pos.copy(delta.clampLength(0, 4.25)).add(V(w.sx, 0.63, w.sz));
  } else if (h.type === "device") move(h.id, p.sub(drag.start).add(drag.orig));
  else if (h.type === "dial") {
    sample = Math.max(
      0,
      Math.min(1023, Math.round(drag.sample + dx * 4 - dy * 4)),
    );
    dial.rotation.y = sample * 0.005;
    sensor = "MQ-3";
    typedAt = 0;
    hint("MQ-3 · " + sample + " · " + level(sample), e.clientX, e.clientY - 25);
  }
};
canvas.onpointercancel = (e) => {
  fingers.delete(e.pointerId);
  cancel();
};
canvas.onpointerup = (e) => {
  fingers.delete(e.pointerId);
  if (!drag) return;
  const { h, moved, swipe, orbit, y } = drag;
  cancel();
  if (orbit) return;
  if (swipe) {
    if (Math.abs(e.clientY - y) > 30)
      visit(T.MathUtils.clamp(cam.index + Math.sign(y - e.clientY), 0, 9));
    return;
  }
  if (!moved) {
    activate(h);
    return;
  }
  if (h?.type === "wire") {
    const w = wires[h.id];
    let best = 0.38,
      idx = null;
    ports.forEach((p, i) => {
      const d = Math.hypot(p.x - w.pos.x, p.z - w.pos.z);
      if (d < best) {
        best = d;
        idx = i;
      }
    });
    patch(h.id, idx);
  }
  if (h?.type === "dial" || (h?.type === "device" && [2, 8].includes(h.id))) {
    sensor = h.type === "dial" ? "MQ-3" : "RANGE";
    typedAt = 0;
    sync();
    follow = performance.now() + 500;
  }
};
canvas.onwheel = (e) => {
  e.preventDefault();
  if (drag) return;
  if (e.ctrlKey) {
    cam.zoom(Math.exp(e.deltaY * 0.002));
    return;
  }
  const now = performance.now();
  if (wheelAt && now - wheelAt < 430) return;
  wheelAt = now;
  visit(T.MathUtils.clamp(cam.index + Math.sign(e.deltaY), 0, 9));
};
window.onkeydown = (e) => {
  if ($("reader").open || e.repeat) return;
  arm();
  const key = e.key.toLowerCase();
  if (key === "p") power();
  if (key === "r") reset();
  if (key === "h") activate({ type: "help" });
  if (key === "escape") visit(0);
  if (key === "arrowright") change(1);
  if (key === "arrowleft") change(-1);
  if (key === "arrowdown" || key === "arrowup")
    visit(T.MathUtils.clamp(cam.index + (key === "arrowdown" ? 1 : -1), 0, 9));
  if (key === "c") cycle();
  if (/^[1-8]$/.test(key)) toggle(+key - 1);
};
function resize() {
  camera.aspect = innerWidth / innerHeight;
  (renderer || software).setSize(innerWidth, innerHeight, false);
}
window.onresize = resize;
resize();
sync();
let previous = 0,
  burst = -1;
const sparks = Array.from({ length: 12 }, () =>
  mesh(
    new T.SphereGeometry(0.045),
    new T.MeshBasicMaterial({ color: "#ffb345" }),
    0,
    0,
    0,
    scene,
    false,
  ),
);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (panel.deadline) {
    panel.update(now);
    if (panel.tripped) {
      burst = now;
      follow = 0;
      tone(105, 0.3);
      hint("Fuse open · press RST or R");
      sync();
    }
  }
  sparks.forEach((s, i) => {
    const t = (now - burst) / 500;
    s.visible = burst >= 0 && t < 1 && !reduced;
    if (s.visible)
      s.position
        .copy(ports[16])
        .add(board.position)
        .add(leads.position)
        .add(V(Math.cos(i) * t, 2 * t * (1 - t), Math.sin(i) * t));
  });
  if (follow && now >= follow && !drag) {
    follow = 0;
    cam.select(active >= 0 || sensor ? 9 : 8);
  }
  if (!drag || drag.orbit) cam.update(dt);
  for (const w of wires) {
    flex(w, dt);
    w.signal.visible =
      panel.power && panel.channels.includes(w.j) && now > transferAt;
    if (w.signal.visible) {
      w.pulseM.opacity = 0.93;
      w.signal.position.copy(
        w.curve.getPointAt(((now - transferAt) % 1200) / 1200),
      );
    }
  }
  indicators.forEach((o, i) => {
    const on =
      panel.power &&
      (i === 2
        ? now - meter < 450
        : i === 3 || (now - transferAt < 1800 && Math.sin(now / 78) > 0));
    o.material.color.set(
      !on
        ? "#284239"
        : i === 3
          ? sample < 250
            ? "#28ff76"
            : sample < 500
              ? "#ffcc32"
              : "#ff381e"
          : "#58ff9a",
    );
    o.material.emissive.copy(o.material.color);
    o.material.emissiveIntensity = on ? 1 : 0;
  });
  drawOLED(now);
  const key = [
    innerWidth,
    innerHeight,
    ...camera.position.toArray().map((n) => n.toFixed(3)),
    lastDraw,
    drag ||
    (burst >= 0 && now - burst < 600) ||
    panel.power ||
    wires.some((w) => w.pos.distanceTo(w.goal) > 0.003)
      ? Math.floor(now / 50)
      : 0,
    scene.children.length,
    mq.children.length,
  ].join(":");
  if (frame.key === key) return;
  frame.key = key;
  if (renderer) renderer.render(scene, camera);
  else software.render(scene, camera, key);
}
requestAnimationFrame(frame);
hint("Scroll to explore · tap the instruction card");
