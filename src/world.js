import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { box, cyl, mat, M, label, add, canvasTex } from "./components/kit.js";
import { draft } from "./drafts.js";
import { assetMap } from "./asset-map.js";
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export function setup(renderer) {
  const scene = new T.Scene();
  scene.background = new T.Color("#cdd6cf");
  scene.fog = new T.Fog("#cdd6cf", 90, 180);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(
    new RoomEnvironment(),
    0.04,
  ).texture;
  scene.environmentIntensity = 0.7;
  scene.add(new T.HemisphereLight(0xf3f8ed, 0x6d7964, 1.25));
  const sun = new T.DirectionalLight(0xffe6c3, 3);
  sun.position.set(-18, 32, 17);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -31,
    right: 31,
    top: 23,
    bottom: -23,
    near: 1,
    far: 90,
  });
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  const fill = new T.DirectionalLight(0xc1e0f2, 0.65);
  fill.position.set(24, 14, -8);
  scene.add(fill);
  box(scene, 150, 0.4, 120, mat(0xb8c2b5, 0.85), 0, -6.5, 0);
  const wood = mat(0x98866b, 0.6);
  box(scene, 50, 0.85, 33, wood, -2, -0.45, 0);
  box(scene, 48, 0.12, 31, mat(0xabb9ad, 0.85), -2, 0.03, 0);
  for (const x of [-23, 19])
    for (const z of [-12, 12]) {
      box(scene, 0.8, 5.4, 0.8, mat(0x354b3c, 0.4, 0.4), x, -3.5, z);
      cyl(scene, 0.6, 0.1, M.black, x, -6.2, z);
    }
  for (const x of [-25, 21])
    for (const z of [-15, 15]) {
      cyl(scene, 0.24, 0.07, M.silver, x, 0.14, z);
      box(scene, 0.28, 0.01, 0.04, M.black, x, 0.18, z);
    }
  // A grounded studio floor and a distant light aperture, without a containing box.
  box(scene, 120, 30, 0.3, mat(0xc9d3c8, 0.9), 0, 7, -43);
  box(scene, 32, 16, 0.08, mat(0xe3ebd9, 0.5), -30, 10, -42.7);
  for (let x = -45; x < -12; x += 8)
    box(scene, 0.14, 16, 0.14, M.ivory, x, 10, -42.5);
  label(scene, "DEVDESK", 5, 0.5, 16, 0.13, 13.4, "#3e5645");
  return scene;
}
export function line(scene, points, color = 0x405d50, r = 0.04) {
  const curve = new T.CatmullRomCurve3(points, false, "centripetal"),
    mesh = add(
      scene,
      new T.TubeGeometry(curve, Math.max(30, points.length * 9), r, 7, false),
      mat(color, 0.45),
    );
  mesh.castShadow = true;
  return { curve, mesh };
}
export async function loadHardware(scene, texture, progress) {
  const models = {},
    obstacles = [],
    parts = [],
    harness = [],
    loader = new GLTFLoader();
  const specs = [
    ["board", "breadboard.glb", 16.5, -7, 2.2, 0.18],
    ["arduino", "arduino_uno_hd.glb", 7.5, -9, -7, 0.4],
    ["ultrasonic", "hc_sr04_hd.glb", 4.4, -1, -8.2, 0.4],
    ["flame", "flame_sensor_hd.glb", 4.3, 4.5, -0.8, 0.4],
    ["sound", "sound_sensor_hd.glb", 4.3, 11, -0.8, 0.4],
    ["smoke", "smoke-sensor.glb", 2.8, 17, -0.8, 0.4],
    ["buzzer", "buzzer_module_hd.glb", 2.2, 17, 5, 0.4],
    ["power", "power_supply_hd.glb", 4.4, -18.8, -7, 0.4],
    ["fuse", "fuse_hd.glb", 2.8, -18.7, -1, 0.5],
    ["resistor", "resistor_hd.glb", 1.4, 2.6, 3.5, 0.3],
    ["led", "led_5mm_hd.glb", 0.43, 4.4, 3.2, 0.35],
  ];
  for (const s of specs) {
    const [key, file, width, x, z, bottom] = s;
    const model = (await loader.loadAsync(assetMap[file])).scene,
      b = new T.Box3().setFromObject(model),
      size = b.getSize(V()),
      center = b.getCenter(V()),
      scale = width / size.x;
    model.scale.multiplyScalar(scale);
    model.position.set(
      x - center.x * scale,
      bottom - b.min.y * scale,
      z - center.z * scale,
    );
    scene.add(model);
    model.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(model);
    models[key] = { root: model, bounds, center: bounds.getCenter(V()), scale };
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
      }
    });
    parts.push(model);
    if (!["board", "led", "fuse", "resistor"].includes(key)) {
      for (const a of [-1, 1])
        for (const c of [-1, 1])
          cyl(
            modelSupport(),
            0.075,
            bottom,
            M.silver,
            x + a * width * 0.35,
            bottom / 2,
            z + c * (bounds.max.z - bounds.min.z) * 0.3,
            10,
          );
    }
    if (key === "fuse") {
      box(modelSupport(), 3.3, 0.25, 0.9, M.black, x, 0.2, z);
      for (const q of [-1.1, 1.1])
        cyl(modelSupport(), 0.2, 0.25, M.silver, x + q, 0.4, z);
    }
    if (key === "led") {
      model.traverse((o) => {
        if (o.isMesh && o.name.includes("_alu")) o.visible = false;
      });
      box(modelSupport(), 0.8, 0.2, 0.6, M.black, x, 0.2, z);
      for (let i = 0; i < 4; i++)
        cyl(
          modelSupport(),
          0.025,
          bounds.max.y - 0.7,
          M.silver,
          x - 0.16 + i * 0.11,
          (bounds.max.y - 0.7) / 2 + 0.2,
          z,
          8,
        );
    }
    obstacles.push([
      bounds.min.x,
      bounds.max.x,
      bounds.min.z,
      bounds.max.z,
      bounds.max.y,
    ]);
    progress(Object.keys(models).length, 11, key);
  }
  function modelSupport() {
    const g = new T.Group();
    scene.add(g);
    parts.push(g);
    return g;
  }
  const oled = new T.Group();
  oled.position.set(12, 0.15, -6);
  oled.rotation.x = -0.18;
  scene.add(oled);
  parts.push(oled);
  const pcb = mat(0x146448, 0.45),
    dark = mat(0x17291f, 0.5);
  box(oled, 12, 7.3, 0.18, pcb, 0, 4.2, 0, 0.09);
  box(oled, 10.7, 5.8, 0.13, M.black, 0, 4.7, 0.16, 0.1);
  const glass = add(
    oled,
    new T.PlaneGeometry(10.25, 5.125),
    new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
    0,
    4.7,
    0.24,
  );
  for (const x of [-5.55, 5.55])
    for (const y of [0.95, 7.45]) {
      const rim = cyl(oled, 0.22, 0.08, M.gold, x, y, 0.13);
      rim.rotation.x = Math.PI / 2;
      const screw = add(
        oled,
        new T.CylinderGeometry(0.14, 0.14, 0.06, 12),
        M.silver,
        x,
        y,
        0.2,
      );
      screw.rotation.x = Math.PI / 2;
      box(oled, 0.16, 0.024, 0.03, M.black, x, y, 0.25);
    }
  for (let i = 0; i < 4; i++) {
    box(oled, 0.31, 0.45, 0.32, M.black, -0.62 + i * 0.42, 1.02, 0.35);
    box(oled, 0.08, 0.8, 0.08, M.gold, -0.62 + i * 0.42, 0.65, 0.35);
  }
  for (let i = 0; i < 18; i++) {
    box(
      oled,
      0.025,
      0.35 + (i % 3) * 0.12,
      0.012,
      mat(0x4c9a68, 0.6),
      -5.15 + i * 0.22,
      1.36,
      0.105,
    );
  }
  box(oled, 1.1, 0.55, 0.045, mat(0xb08c41, 0.5, 0.5), 1.8, 1.2, 0.13);
  for (let i = 0; i < 12; i++)
    box(oled, 0.018, 0.5, 0.012, M.gold, 1.33 + i * 0.085, 1.2, 0.16);
  const ink = canvasTex(1024, 128, (g) => {
    g.fillStyle = "#c6dfb9";
    g.font = "38px monospace";
    g.textAlign = "center";
    g.fillText("OLED  /  I²C    •    DEVDESK", 512, 78);
  });
  add(
    oled,
    new T.PlaneGeometry(6.5, 0.45),
    new T.MeshBasicMaterial({ map: ink, transparent: true }),
    1.8,
    1.75,
    0.15,
  );
  const stand = modelSupport();
  box(stand, 7, 0.18, 3.5, M.dark, 12, 0.18, -4.7);
  for (const x of [9.5, 14.5]) {
    const a = V(x, 0.25, -4.1),
      b = V(x, 1.3, -6.2),
      d = b.clone().sub(a),
      strut = add(
        stand,
        new T.CylinderGeometry(0.12, 0.12, d.length(), 12),
        M.dark,
      );
    strut.position.copy(a).lerp(b, 0.5);
    strut.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }
  models.oled = { root: oled, center: V(12, 4.4, -6.8), screen: glass };
  const next = new T.Group();
  oled.add(next);
  next.position.set(-4.0, 0.95, 0.22);
  next.rotation.x = Math.PI / 2;
  box(next, 2.25, 0.35, 1.8, M.black, 0, 0.1, 0);
  box(next, 1.95, 0.27, 1.35, mat(0x334e3e, 0.45), 0, 0.36, 0);
  label(next, "NEXT", 1.6, 0.45, 0, 0.51, 0, "#c8ecba");
  next.userData.action = "next";
  oled.updateMatrixWorld(true);
  models.next = { root: next, center: next.getWorldPosition(V()) };
  const toggle = draft("metal-toggle");
  toggle.position.set(-21, 0.1, 3.2);
  scene.add(toggle);
  parts.push(toggle);
  models.toggle = {
    root: toggle,
    lever: toggle.children.find((o) => o.isGroup),
    center: V(-21, 1.3, 3.2),
  };
  toggle.userData.action = "power";
  const knob = draft("rotary-potentiometer");
  knob.position.set(5.5, 0.13, 8.1);
  knob.scale.setScalar(0.75);
  scene.add(knob);
  parts.push(knob);
  knob.userData.action = "input";
  models.knob = { root: knob, center: V(5.5, 1, 8.1) };
  // Short shared routes. No duplicate per-section harnesses or spare lead bundle.
  const rails = [
    V(-13.8, 1.05, 0.1),
    V(-13.8, 0.35, -3),
    V(-8, 0.35, -3),
    V(-7.4, 1.2, -4.6),
  ];
  for (let i = 0; i < 3; i++)
    harness.push(
      line(
        scene,
        rails.map((p) => p.clone().add(V(i * 0.13, 0, 0))),
        [0xb36f4b, 0x304b43, 0x467d77][i],
        0.042,
      ),
    );
  const trunk = [V(-8.5, 1.3, -9), V(-8.5, 0.3, -11.4), V(18, 0.3, -11.4)];
  harness.push(line(scene, trunk, 0x3f766c, 0.07));
  for (const key of ["ultrasonic", "flame", "sound", "smoke"]) {
    const m = models[key],
      p = V(m.bounds.max.x - 0.3, m.bounds.min.y + 0.18, m.center.z);
    harness.push(
      line(
        scene,
        [
          V(p.x, 0.3, -11.4),
          V(p.x, 0.3, p.z - 0.6),
          p.clone().add(V(0, 0.4, 0)),
          p,
        ],
        0x416d5d,
        0.042,
      ),
    );
  }
  harness.push(
    line(
      scene,
      [V(18, 0.3, -11.4), V(19, 0.3, -11.4), V(19, 0.3, 5), V(17.8, 0.6, 5)],
      0x416d5d,
      0.045,
    ),
  );
  harness.push(
    line(
      scene,
      [
        V(-17, 0.6, -7),
        V(-22.5, 0.25, -7),
        V(-22.5, 0.25, -1),
        V(-20, 0.55, -1),
      ],
      0xaa6244,
      0.055,
    ),
  );
  harness.push(
    line(
      scene,
      [V(-17.4, 0.55, -1), V(-22, 0.25, 0.3), V(-21.5, 0.3, 2.8)],
      0xaa6244,
      0.055,
    ),
  );
  harness.push(
    line(
      scene,
      [
        V(-20.5, 0.3, 3.7),
        V(-17, 0.25, 3.7),
        V(-16, 0.6, 0.2),
        V(-14, 1.05, 0.2),
      ],
      0xaa6244,
      0.055,
    ),
  );
  harness.push(
    line(
      scene,
      [
        V(-18, 0.6, -7),
        V(-23, 0.25, -7),
        V(-23, 0.25, 1),
        V(-14.3, 1.05, 0.45),
      ],
      0x2c3530,
      0.055,
    ),
  );
  harness.push(
    line(
      scene,
      [V(2, 0.3, -11.4), V(2, 0.3, -1), V(4.4, 0.6, 3.2)],
      0x477568,
      0.05,
    ),
  );
  harness.push(
    line(
      scene,
      [
        V(4.4, 0.4, 3.2),
        V(6, 0.25, 3.2),
        V(6, 0.25, -4.2),
        V(12, 0.25, -4.2),
        V(12, 0.8, -5.6),
      ],
      0x477568,
      0.055,
    ),
  );
  for (const h of harness) parts.push(h.mesh);
  return { models, obstacles, parts, harness };
}
