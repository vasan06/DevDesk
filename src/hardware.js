import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { box, cyl, mat, M, label, add, canvasTex } from "./components/kit.js";
import {catalogModel} from "./components/catalog-model.js";
import { draft } from "./drafts.js";
import { assetMap } from "./asset-map.js";
import contacts from "./contact-map.json";
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export async function hardware(scene, screenTexture, onLoad) {
  const extras = new T.Group();
  scene.add(extras);
  const loader = new GLTFLoader(),
    models = {},
    obstacles = [],
    footprints = [];
  let completed = 0;
  globalThis.createImageBitmap = undefined;
  const specs = [
    ["breadboard", "breadboard.glb", 20.625, -10, 3.6, 0.17],
    ["arduino", "arduino_uno_hd.glb", 9.4, -10, -7.5, 0.46],
    ["ultrasonic", "hc_sr04_hd.glb", 4.8, -1.5, -8.8, 0.46],
    ["flame", "flame_sensor_hd.glb", 4.7, 4.7, -10.5, 0.46],
    ["sound", "sound_sensor_hd.glb", 4.7, 11, -10.5, 0.46],
    ["smoke", null, 3.2, 17.5, -10.5, 0.46],
    ["buzzer", "buzzer_module_hd.glb", 2.6, 21, -5.8, 0.46],
    ["fuse", "fuse_hd.glb", 3.2, -20.4, -1.6, 0.55],
    ["resistor", "resistor_hd.glb", 1.7, 2.3, 5, 0.4],
    ["led", "led_5mm_hd.glb", 0.48, 3.6, 2.4, 0.55],
  ];
  // Keep network/model parsing concurrency bounded on mobile.
  async function place(s) {
    const [key, file, width, x, z, bottom] = s;
    let model;
    try {
      model=file?(await loader.loadAsync(assetMap[file])).scene:catalogModel({id:"dht22",label:"DHT22",shape:"vent",width:3.2,depth:5.2,color:0x305c66},{adapter:false});
      if(!file){for(let j of [0,1,3])box(model,.09,.3,.09,M.gold,(j-1.5)*.25,.63,2.08);}
    } catch (e) {
      throw new Error("Could not load " + file + ": " + e.message);
    }
    const bounds = new T.Box3().setFromObject(model),
      size = bounds.getSize(V()),
      center = bounds.getCenter(V());
    const scale = width / size.x;
    model.scale.multiplyScalar(scale);
    model.position.set(
      x - center.x * scale,
      bottom - bounds.min.y * scale,
      z - center.z * scale,
    );
    model.name = key;
    scene.add(model);
    model.updateMatrixWorld(true);
    const world = new T.Box3().setFromObject(model);
    models[key] = {
      root: model,
      bounds: world,
      center: world.getCenter(V()),
      scale,
    };
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
    if (
      ![
        "breadboard",
        "display",
        "spare-wires",
        "resistor",
        "led",
        "fuse",
      ].includes(key)
    ) {
      const t =
        bottom +
        ({
          arduino: 0.33,
          flame: 0.145,
          sound: 0.1,
          ultrasonic: 0.16,
          smoke: 0.32,
        }[key] || 0.02);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const px =
              x +
              a * width * (key === "flame" || key === "sound" ? 0.24 : 0.34),
            pz =
              z +
              b * (world.max.z - world.min.z) * 0.28 -
              (key === "ultrasonic" ? 0.43 : 0);
          cyl(
            extras,
            0.105,
            t - 0.12,
            M.alu,
            px,
            (t + 0.12) / 2,
            pz,
            6,
          ).userData.owner = key;
        }
    }
    if (key === "fuse") {
      box(extras, 3.6, 0.3, 1.2, M.black, x, 0.22, z);
      for (const xx of [-1.25, 1.25])
        cyl(extras, 0.25, 0.3, M.silver, x + xx, 0.43, z);
    }
    if (!["display", "resistor", "led"].includes(key))
      obstacles.push([
        world.min.x - 0.05,
        world.max.x + 0.05,
        world.min.z - 0.05,
        world.max.z + 0.05,
        world.max.y,
      ]);
    if (!["resistor", "led"].includes(key))
      footprints.push({
        key,
        minX: world.min.x,
        maxX: world.max.x,
        minZ: world.min.z,
        maxZ: world.max.z,
      });
    onLoad(++completed, 12, key);
  }
  let next=0;
  const worker=async()=>{while(next<specs.length)await place(specs[next++]);};
  await Promise.all([worker(),worker()]);
  const toggle = draft("metal-toggle");
  toggle.position.set(-23, 0.15, 3.5);
  toggle.scale.setScalar(1.05);
  scene.add(toggle);
  models.toggle = { root: toggle, center: V(-23, 1.3, 3.5) };
  const lever = toggle.children.find((c) => c.isGroup);
  models.toggle.lever = lever;
  box(extras, 2.5, 0.16, 2.4, mat(0xb7c1b1, 0.5, 0.6), -23, 0.17, 3.5);
  const b = models.breadboard;
  const holes = contacts.map((h) => ({
    ...h,
    point: V(h.x, h.y, h.z).multiplyScalar(b.scale).add(b.root.position),
  }));
  const rows = [...new Set(holes.map((h) => h.z))]
    .sort((a, b) => a - b)
    .map((z) => holes.filter((h) => h.z === z).sort((a, b) => a.x - b.x));
  function seat(key, left, right, pitch, depth, raise) {
    const o = models[key],
      r = o.root;
    r.scale.multiplyScalar(
      ((right.x - left.x) * pitch) / (o.bounds.max.x - o.bounds.min.x),
    );
    const old = new T.Box3().setFromObject(r),
      mid = left.clone().lerp(right, 0.5);
    r.position.add(mid.sub(old.getCenter(V())));
    r.position.y += left.y - depth - new T.Box3().setFromObject(r).min.y;
    o.bounds = new T.Box3().setFromObject(r);
    o.center = o.bounds.getCenter(V());
    o.center.y = left.y + raise;
  }
  seat(
    "resistor",
    rows[4][53].point,
    rows[4][58].point,
    11.38 / 10.8,
    0.91,
    0.56,
  );
  seat("led", rows[5][58].point, rows[5][59].point, 5.8 / 3, 0.97, 1.95);
  const lap = new T.Group();
  scene.add(lap);
  lap.position.set(-21, 0.15, -8.45);
  const shell = mat(0x566578, 0.34, 0.76),
    rim = mat(0x151b25, 0.28, 0.52);
  box(lap, 9, 0.33, 6.55, shell, 0, 0.18, 0, 0.13);
  box(lap, 8.69, 0.06, 3.58, rim, 0, 0.34, -0.95);
  box(lap, 3.42, 0.025, 1.97, rim, 0, 0.35, 2.02);
  box(lap, 3.35, 0.028, 1.9, shell, 0, 0.35, 2.02);
  const keys = canvasTex(1200, 495, (c, w, h) => {
    c.fillStyle = "#090d14";
    c.fillRect(0, 0, w, h);
    c.font = "500 19px monospace";
    c.textAlign = "center";
    [
      "ESC F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 DEL",
      "~ 1 2 3 4 5 6 7 8 9 0 – + ⌫",
      "TAB Q W E R T Y U I O P [ ]",
      "CAPS A S D F G H J K L : ENTER",
      "SHIFT Z X C V B N M , . / ↑",
      "CTRL FN ALT _ ALT CTRL ← ↓ →",
    ].forEach((s, i) => {
      let x = 6;
      const row = s.split(" "),
        units = row.map((k) => (k === "_" ? 6 : 1)),
        u = 1188 / units.reduce((a, b) => a + b);
      row.forEach((k, j) => {
        const v = u * units[j];
        c.fillStyle = "#354354";
        c.beginPath();
        c.roundRect(x + 4, 82 * i + 7, v - 8, 73, 8);
        c.fill();
        c.fillStyle = "#101822";
        c.fill();
        c.strokeStyle = "#607284";
        c.stroke();
        c.fillStyle = "#def6ff";
        c.fillText(k === "_" ? "" : k, x + v / 2, i * 82 + 50);
        x += v;
      });
    });
  });
  add(
    lap,
    new T.PlaneGeometry(8.52, 3.43),
    new T.MeshBasicMaterial({ map: keys }),
    0,
    0.382,
    -0.95,
  ).rotation.x = -Math.PI / 2;
  const lid = new T.Group();
  lap.add(lid);
  lid.position.set(0, 0.37, -3.16);
  lid.rotation.x = -0.47;
  box(lid, 9, 5.46, 0.19, rim, 0, 2.73, 0, 0.09);
  cyl(lap, 0.14, 8.3, M.black, 0, 0.36, -3.13).rotation.z = Math.PI / 2;
  const os = canvasTex(1024, 580, (c, w, h) => {
    c.fillStyle = "#061521";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#143043";
    c.fillRect(0, 0, w, 57);
    c.font = "bold 23px monospace";
    c.fillStyle = "#add4de";
    c.fillText("   DEV DESK     /     serial monitor", 15, 38);
    c.fillStyle = "#43f7cd";
    c.font = "bold 61px monospace";
    c.fillText("USB   →   UNO", 48, 161);
    c.font = "26px monospace";
    [
      "$ serial.attach( COM3 )",
      "  115200 baud     •     8N1",
      "  VBUS       5.00 V",
      "  LINK       READY",
    ].forEach((s, i) => {
      c.fillStyle = i > 1 ? "#ffd054" : "#87cfff";
      c.fillText(s, 50, 233 + 48 * i);
    });
    c.strokeStyle = "#54e0c5";
    c.lineWidth = 4;
    c.beginPath();
    for (let x = 48; x < 980; x++) c.lineTo(x, 490 - (x % 127 < 28 ? 52 : 0));
    c.stroke();
  });
  add(
    lid,
    new T.PlaneGeometry(8.62, 4.93),
    new T.MeshBasicMaterial({ map: os, toneMapped: false }),
    0,
    2.76,
    0.103,
  );
  const bounds = new T.Box3().setFromObject(lap);
  models.laptop = { root: lap, center: bounds.getCenter(V()), bounds };
  onLoad(++completed, 12, "laptop");
  for (const [text, x, z, w] of [
    ["ARDUINO UNO", -12, -11.65, 3],
    ["HC-SR04", -1.5, -11.27, 3.4],
    ["SOUND", 11, -11.91, 2.4],
    ["FLAME", 4.7, -11.91, 2.4],
    ["SMOKE", 17.5, -14.19, 2.4],
    ["BUZZER", 21, -7.72, 2.4],
    ["FUSE", -20.4, -0.53, 1.6],
    ["SWITCH", -23, 5.4, 2.2],
  ])
    label(extras, text, w, 0.4, x, 0.18, z, "#e3eedf").userData.owner =
      text === "HC-SR04" ? "ultrasonic" : text.toLowerCase();
  onLoad(++completed, 12, "toggle");
  return { models, obstacles, footprints, extras, rows };
}
