import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { setup, loadHardware, line, V } from "./world.js";
import { box, cyl, mat, M, label, add, canvasTex } from "./components/kit.js";
import { Wire } from "./components/wire.js";
import { Director } from "./director.js";
import { OLED } from "./oled.js";
import { FaultMachine } from "./machine.js";
import { Effects } from "./audio.js";
import { categories } from "./data.js";
import contacts from "./contact-map.json";
const $ = (id) => document.getElementById(id);
categories[1].pages[0].lines = categories[1].pages[0].lines.filter(
  (x) => !x.startsWith("CGPA:"),
);
const oled = new OLED(categories),
  machine = new FaultMachine(),
  audio = new Effects(),
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let renderer,
  scene,
  camera,
  controls,
  director,
  hw,
  wire,
  holes = [],
  outputs = [],
  pads = [],
  markers = [],
  proxies = [],
  ready = false,
  power = false,
  selected = 0,
  page = 0,
  input = 38,
  signalStarted = 0,
  signalReady = false,
  drag = false,
  down = null,
  pointerMode = null,
  last = performance.now(),
  lastScreen = 0,
  lastSound = 0,
  lastWarning = -1,
  lastPress = 0,
  restoring = false,
  explosionRecords = [],
  clockOverride = null;
const occupied = new Map(),
  touches = new Set(),
  faultOrigin = V(-3, 1, 0),
  pathPoints = [],
  pulse = [],
  sensorWaves = [],
  failures = [];
const now = () => clockOverride ?? performance.now();
function reader() {
  const node = $("reader-content");
  node.replaceChildren();
  const h = document.createElement("h1");
  h.textContent = "Keerthivasan R";
  node.append(h);
  for (const cat of categories) {
    const title = document.createElement("h2");
    title.textContent = cat.label;
    node.append(title);
    for (const p of cat.pages) {
      const s = document.createElement("section"),
        sub = document.createElement("h3"),
        a = document.createElement("h2");
      sub.textContent = p.sub;
      a.textContent = p.heading;
      s.append(sub, a);
      for (const t of p.lines) {
        const para = document.createElement("p");
        para.textContent = t;
        s.append(para);
      }
      for (const [text, url] of [
        ...(p.links || []),
        ...(p.link ? [["Open project", p.link]] : []),
      ]) {
        const link = document.createElement("a");
        link.textContent = text;
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        s.append(link);
      }
      node.append(s);
    }
  }
  const help = document.createElement("p");
  help.textContent =
    "Keys: P power · 1–8 section · Enter next · O wide view · H readable portfolio · M sound. On touch, hold the OLED to read all content.";
  node.append(help);
  $("reader").showModal();
}
$("close-reader").onclick = () => $("reader").close();
$("fallback-reader").onclick = reader;
function fail(e) {
  failures.push(String(e));
  $("loader").hidden = true;
  $("fallback").hidden = false;
  console.error(e);
}
try {
  renderer = new T.WebGLRenderer({
    canvas: $("world"),
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.91;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene = setup(renderer);
  camera = new T.PerspectiveCamera(43, innerWidth / innerHeight, 0.08, 220);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.minDistance = 3;
  controls.maxDistance = 115;
  controls.maxPolarAngle = Math.PI * 0.47;
  director = new Director(camera, controls);
} catch (e) {
  fail(e);
}
function proxy(root, center, size, data) {
  const o = add(
    root,
    new T.BoxGeometry(...size),
    new T.MeshBasicMaterial({ visible: false }),
    ...center,
  );
  Object.assign(o.userData, data);
  o.castShadow = o.receiveShadow = false;
  proxies.push(o);
  return o;
}
function ring(point, color) {
  const r = new T.Mesh(
    new T.TorusGeometry(0.115, 0.018, 6, 20),
    new T.MeshBasicMaterial({
      color,
      depthTest: false,
      transparent: true,
      opacity: 0.9,
    }),
  );
  r.rotation.x = -Math.PI / 2;
  r.position.copy(point).y += 0.026;
  r.renderOrder = 4;
  scene.add(r);
  return r;
}
function updateMarkers() {
  for (const r of markers) {
    scene.remove(r);
    r.geometry.dispose();
    r.material.dispose();
  }
  markers = [];
  if (!ready || machine.mode === "exploded") return;
  for (const h of holes.filter(
    (h) => h.group === outputs[selected].group && !occupied.has(h.id),
  ))
    markers.push(ring(h.point, categories[selected].color));
  pads.forEach((p, i) => {
    p.material.emissive.set(i === selected ? categories[i].color : 0);
    p.material.emissiveIntensity = i === selected ? 0.5 : 0;
  });
}
function updateScreen() {
  oled.power = power;
  oled.channel = selected;
  oled.page = page;
  oled.input = input;
  oled.mode = machine.mode;
  oled.connected = power && machine.mode === "active" && signalReady;
  oled.draw(now(), machine.remaining(now()));
  $("live").textContent = "";
}
function seedWire() {
  const end = wire.end;
  wire.p.forEach((p, i) => {
    const t = i / (wire.p.length - 1);
    p.copy(wire.anchor).lerp(end, t);
    p.y += Math.sin(t * Math.PI) * 1.0;
    wire.q[i].copy(p);
  });
  wire.calm = 0;
  wire.tail.position.copy(wire.anchor);
}
function choose(i, focus = true) {
  if (!ready || machine.mode === "exploded") return;
  selected = i;
  page = 0;
  signalReady = false;
  machine.cancel();
  if (wire.terminal) occupied.delete(wire.terminal.id);
  wire.terminal = null;
  wire.anchor.copy(pads[i].getWorldPosition(V())).y = 0.48;
  wire.rest = V(-7, 0.2, 7.3);
  wire.end.copy(wire.rest);
  wire.insulation.color.set(categories[i].color);
  seedWire();
  updateMarkers();
  updateScreen();
  if (focus) director.board();
  $("hint").textContent = categories[i].label + " · patch the lit strip";
  audio.play("click", 0.5);
}
function disconnect() {
  if (machine.mode === "exploded") return;
  if (wire.terminal) occupied.delete(wire.terminal.id);
  wire.terminal = null;
  machine.cancel();
  signalReady = false;
  wire.calm = 0;
  updateScreen();
  updateMarkers();
}
function evaluate() {
  signalReady = false;
  if (!power || !wire.terminal) {
    machine.cancel();
    updateScreen();
    return;
  }
  if (wire.terminal.group === outputs[selected].group) {
    machine.correct();
    phaseStage = -1;
    signalStarted = now();
    director.manual = false;
    director.last = "";
    audio.play("pulse", 0.5);
  } else {
    if (machine.wrong(now())) {
      lastWarning = -1;
      director.oled(hw.models.oled.center);
      $("hint").textContent =
        "Wrong contact · remove the lead or patch the lit strip";
      audio.play("warning", 0.75);
    }
  }
  updateScreen();
}
function connect(h) {
  if (
    machine.mode === "exploded" ||
    !h ||
    (occupied.has(h.id) && occupied.get(h.id) !== "lead")
  )
    return false;
  if (wire.terminal) occupied.delete(wire.terminal.id);
  wire.terminal = h;
  wire.end.copy(h.point);
  wire.calm = 0;
  wire.hit.scale.setScalar(0.4);
  occupied.set(h.id, "lead");
  audio.play("click", 0.7);
  evaluate();
  updateMarkers();
  shadow();
  return true;
}
function setPower(on) {
  if (!ready || machine.mode === "exploded") return;
  power = on;
  hw.models.toggle.lever.rotation.z = on ? -0.35 : 0.35;
  audio.play("click", 0.75);
  evaluate();
  updateScreen();
  shadow();
  $("hint").textContent = on
    ? "Touch a colored socket · patch the lit strip"
    : "Flip the switch to begin";
}
function nextPage() {
  if (machine.mode !== "active" || !signalReady) return;
  page = (page + 1) % categories[selected].pages.length;
  lastPress = now();
  audio.play("click", 0.5);
  updateScreen();
}
function shadow() {
  if (renderer) renderer.shadowMap.needsUpdate = true;
}
let debris, glow, hover;
async function boot() {
  if (!renderer) return;
  try {
    hw = await loadHardware(scene, oled.texture, (n, total, name) => {
      $("progress").value = n;
      $("load-text").textContent = "Assembling " + name + "…";
    });
    const b = hw.models.board;
    holes = contacts.map((h) => ({
      ...h,
      point: V(
        h.x * b.scale + b.root.position.x,
        h.y * b.scale + b.root.position.y,
        h.z * b.scale + b.root.position.z,
      ),
    }));
    boardPlane.constant = -holes[0].point.y;
    const groups = [
      ...new Set(
        holes
          .filter((h) => h.group.startsWith("column:") && h.z > 0)
          .map((h) => h.group),
      ),
    ].sort(
      (a, c) =>
        holes.find((h) => h.group === a).x - holes.find((h) => h.group === c).x,
    );
    const dock = new T.Group();
    scene.add(dock);
    hw.parts.push(dock);
    box(dock, 21, 0.25, 2.5, mat(0x788f7a, 0.6), -7.25, 0.2, 11.6);
    for (let i = 0; i < 8; i++) {
      const point = V(-16 + i * 2.5, 0.46, 11.1);
      const pad = cyl(
        dock,
        0.38,
        0.25,
        mat(categories[i].color, 0.35, 0.2, {
          emissive: categories[i].color,
          emissiveIntensity: 0,
        }),
        point.x,
        point.y,
        point.z,
      );
      pads.push(pad);
      cyl(dock, 0.14, 0.03, M.black, point.x, 0.6, point.z);
      label(
        dock,
        categories[i].code,
        1.95,
        0.27,
        point.x,
        0.34,
        12.45,
        "#223c2c",
      );
      proxy(dock, [point.x, 0.55, point.z], [1.5, 1.1, 1.5], { channel: i });
      const row = holes
        .filter((h) => h.group === groups[[5, 12, 19, 26, 33, 40, 47, 54][i]])
        .sort((a, c) => c.z - a.z);
      outputs.push(row[0]);
      occupied.set(row[0].id, "fixed");
      const pin = cyl(
        scene,
        0.045,
        0.25,
        mat(categories[i].color, 0.4, 0.5),
        row[0].point.x,
        row[0].point.y + 0.08,
        row[0].point.z,
        8,
      );
      hw.parts.push(pin);
    }
    wire = new Wire(
      scene,
      "patch",
      categories[0].color,
      "patch",
      V(-16, 0.48, 11.1),
      V(-7, 0.2, 7.3),
      12,
    );
    wire.rest = wire.end.clone();
    wire.hit.userData = { action: "lead" };
    proxies.push(wire.hit);
    const assignments = {
      arduino: 0,
      ultrasonic: 1,
      sound: 2,
      flame: 3,
      smoke: 4,
      buzzer: 5,
      led: 6,
    };
    for (const [key, i] of Object.entries(assignments)) {
      const m = hw.models[key],
        s = m.bounds.getSize(V());
      proxy(
        scene,
        m.center.toArray(),
        [Math.max(s.x, 1.2), Math.max(s.y, 1.2), Math.max(s.z, 1.3)],
        { channel: i },
      );
    }
    proxy(hw.models.toggle.root, [0, 1.2, 0], [2.1, 3, 2.1], {
      action: "power",
    });
    proxy(hw.models.oled.root, [0, 4.3, 0.1], [12, 7.5, 0.6], {
      action: "oled",
    });
    proxy(hw.models.next.root, [0, 0.35, 0], [3, 0.9, 2], { action: "next" });
    proxy(hw.models.knob.root, [0, 1.3, 0], [1.8, 3, 1.8], { action: "input" });
    proxy(
      scene,
      hw.models.board.center.toArray(),
      hw.models.board.bounds
        .getSize(V())
        .add(V(0, 0.3, 0))
        .toArray(),
      { action: "board" },
    );
    for (let i = 0; i < 5; i++) {
      const p = add(
        scene,
        new T.SphereGeometry(0.105 - i * 0.011, 12, 8),
        new T.MeshBasicMaterial({ color: categories[0].color }),
      );
      p.visible = false;
      pulse.push(p);
    }
    for (let i = 0; i < 3; i++) {
      const r = new T.Mesh(
        new T.RingGeometry(0.35, 0.37, 36),
        new T.MeshBasicMaterial({
          color: 0x4ba99a,
          transparent: true,
          opacity: 0.2,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      r.rotation.x = -Math.PI / 2;
      r.visible = false;
      scene.add(r);
      sensorWaves.push(r);
    }
    hover = ring(V(), 0xd5f8bf);
    hover.visible = false;
    const lightTex = canvasTex(64, 64, (g) => {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.3, "#ffffff88");
      grad.addColorStop(1, "#ffffff00");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    });
    glow = new T.Sprite(
      new T.SpriteMaterial({
        map: lightTex,
        color: 0x69d299,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.copy(hw.models.led.center).y += 0.8;
    glow.scale.setScalar(2.5);
    scene.add(glow);
    debris = new T.InstancedMesh(
      new T.BoxGeometry(0.1, 0.08, 0.17),
      mat(0xc1a476, 0.4, 0.5),
      90,
    );
    debris.instanceMatrix.setUsage(T.DynamicDrawUsage);
    debris.visible = false;
    scene.add(debris);
    ready = true;
    choose(0, false);
    $("loader").hidden = true;
    shadow();
    animate(performance.now());
  } catch (e) {
    fail(e);
  }
}
function snapshotExplosion() {
  const center = faultOrigin;
  explosionRecords = hw.parts.map((root, i) => {
    root.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(root),
      c = bounds.isEmpty() ? root.position.clone() : bounds.getCenter(V()),
      direction = c.clone().sub(center);
    direction.y = 0;
    direction.normalize();
    return {
      root,
      p: root.position.clone(),
      q: root.quaternion.clone(),
      s: root.scale.clone(),
      minY: bounds.isEmpty() ? 0 : bounds.min.y,
      v: direction.multiplyScalar(3.5 + (i % 5)).add(V(0, 8 + (i % 4), 0)),
      spin: V(0.6 + (i % 3) * 0.2, (i % 5) * 0.4, 0.3),
    };
  });
  wire.mesh.visible = wire.plug.visible = wire.tail.visible = false;
  markers.forEach((r) => (r.visible = false));
  hover.visible = false;
  debris.visible = !reduced;
  director.fault(center);
  audio.play("blast", 0.8);
  restoring = false;
  $("hint").textContent = "";
}
function restore() {
  for (const r of explosionRecords) {
    r.root.position.copy(r.p);
    r.root.quaternion.copy(r.q);
    r.root.scale.copy(r.s);
  }
  explosionRecords = [];
  debris.visible = false;
  wire.mesh.visible = wire.plug.visible = wire.tail.visible = true;
  power = false;
  input = 38;
  hw.models.toggle.lever.rotation.z = 0.35;
  wire.hit.scale.setScalar(1);
  choose(0, false);
  oled.connected = false;
  director.overview();
  updateScreen();
  shadow();
  $("hint").textContent = "Circuit restored · flip the switch to begin";
}
function animateExplosion(t) {
  if (t > 3.8 && !restoring) {
    audio.play("restore", 0.6);
    restoring = true;
  }
  const blend = T.MathUtils.smoothstep(t, 3.4, 5);
  for (const r of explosionRecords) {
    if (reduced) {
      r.root.visible = t > 1.5;
      continue;
    }
    const fly = Math.min(t, 2.2),
      delta = r.v.clone().multiplyScalar(fly);
    delta.y -= 4.5 * fly * fly;
    const y = Math.max(0.15 - r.minY, delta.y);
    delta.y = y;
    r.root.position.copy(r.p).addScaledVector(delta, 1 - blend);
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(r.spin.x * fly, r.spin.y * fly, r.spin.z * fly),
    );
    r.root.quaternion.copy(r.q).multiply(q).slerp(r.q, blend);
  }
  const dummy = new T.Object3D();
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996,
      speed = 3 + (i % 9),
      tt = Math.min(t, 2),
      r = speed * tt;
    dummy.position.set(
      faultOrigin.x + Math.cos(a) * r,
      Math.max(0.18, 1 + (5 + (i % 6)) * tt - 6 * tt * tt),
      faultOrigin.z + Math.sin(a) * r,
    );
    dummy.position.lerp(faultOrigin, blend);
    dummy.rotation.set(t + i * 0.2, t * 0.7 + i, t * 0.3);
    dummy.scale.setScalar((1 - blend) * (0.4 + (i % 3) * 0.3));
    dummy.updateMatrix();
    debris.setMatrixAt(i, dummy.matrix);
  }
  debris.instanceMatrix.needsUpdate = true;
  shadow();
}
function led(active, color) {
  glow.visible = active;
  glow.material.color.set(color);
  hw.models.led.root.traverse((o) => {
    if (!o.isMesh || !o.material?.name?.includes("led_red")) return;
    if (!o.userData.live) {
      o.material = o.material.clone();
      o.userData.live = true;
    }
    o.material.color.set(active ? color : 0x66735d);
    o.material.emissive.set(active ? color : 0);
    o.material.emissiveIntensity = active ? 1.3 : 0;
  });
}
let phaseStage = -1;
function animate(time) {
  requestAnimationFrame(animate);
  if (!ready) return;
  const current = now(),
    elapsed = Math.min((time - last) / 1000, 1);
  last = time;
  const event = machine.tick(current);
  if (event === "explode") {
    oled.mode = "exploded";
    snapshotExplosion();
  }
  if (event === "reset") {
    for (const r of explosionRecords) r.root.visible = true;
    restore();
  }
  if (machine.mode === "exploded") animateExplosion(machine.elapsed(current));
  else {
    wire.seg =
      (wire.anchor.distanceTo(wire.end) * 1.12 + 1) / (wire.p.length - 1);
    wire.step(hw.obstacles);
    wire.draw();
  }
  director.step(elapsed);
  controls.update();
  pulse.forEach((p) => (p.visible = false));
  sensorWaves.forEach((r) => (r.visible = false));
  let ledOn = false,
    color = categories[selected].color;
  if (machine.mode === "countdown") {
    const rem = machine.remaining(current),
      second = Math.ceil(rem);
    if (second !== lastWarning) {
      audio.play("warning", 0.5);
      lastWarning = second;
    }
    ledOn = Math.floor(current / 140) % 2 === 0;
    color = "#ed8456";
  } else if (power && machine.mode === "active") {
    const t = (current - signalStarted) / 1000,
      stage = Math.min(4, Math.floor(t / 1.05)),
      m = hw.models,
      sensorKey = [
        "ultrasonic",
        "ultrasonic",
        "sound",
        "flame",
        "smoke",
        "buzzer",
        "led",
        "sound",
      ][selected],
      sensor = m[sensorKey].center;
    const targets = [
      outputs[selected].point,
      m.arduino.center,
      sensor,
      m.led.center,
      m.oled.center,
    ];
    if (stage !== phaseStage) {
      phaseStage = stage;
      director.follow(
        ["patch", "controller", "sensor", "led", "oled"][stage],
        targets[stage],
      );
    }
    if (stage >= 4 && !signalReady) {
      signalReady = true;
      $("hint").textContent =
        "NEXT key: more content · touch the OLED to move closer";
      updateScreen();
    }
    const q = (current % 2300) / 2300;
    let points =
      stage === 0
        ? wire.p
        : stage === 1
          ? [outputs[selected].point, V(-8, 1.2, -0.2), m.arduino.center]
          : stage === 2
            ? [
                m.arduino.center,
                V(-8, 0.4, -11.4),
                V(sensor.x, 0.4, -11.4),
                sensor,
              ]
            : stage === 3
              ? [sensor, V(2, 0.4, -11.4), V(2, 0.4, 1), m.led.center]
              : [
                  m.led.center,
                  V(6, 0.3, 3.2),
                  V(6, 0.3, -4.2),
                  V(12, 0.3, -4.2),
                  m.oled.center,
                ];
    const curve = new T.CatmullRomCurve3(points);
    for (let i = 0; i < pulse.length; i++) {
      pulse[i].visible = !reduced;
      pulse[i].position.copy(
        curve.getPoint(T.MathUtils.clamp(q - i * 0.02, 0, 1)),
      );
      pulse[i].material.color.set(color);
    }
    ledOn = true;
    if (input > 70) color = "#ef9354";
    sensorWaves.forEach((r, i) => {
      const p = (current / 1800 + i * 0.33) % 1;
      r.position.copy(sensor).y += 0.4 + p * 0.8;
      r.scale.setScalar(1 + p * 2);
      r.material.opacity = (1 - p) * 0.18;
      r.visible = !reduced;
    });
    if (current - lastSound > 2800) {
      audio.play(input > 70 ? "buzzer" : "sensor", input > 70 ? 0.7 : 0.3);
      lastSound = current;
    }
  }
  led(ledOn, color);
  const key = hw.models.next.root.children[1];
  key.position.y = 0.36 - (current - lastPress < 130 ? 0.055 : 0);
  if (machine.mode !== "exploded")
    hw.models.knob.root.rotation.set(0, (input / 100) * Math.PI * 1.7, 0);
  if (current - lastScreen > 100) {
    updateScreen();
    lastScreen = current;
  }
  renderer.render(scene, camera);
}
const ray = new T.Raycaster(),
  ndc = new T.Vector2(),
  point = V(),
  boardPlane = new T.Plane(V(0, 1, 0), -1),
  floorPlane = new T.Plane(V(0, 1, 0), -0.23);
let lastTap = 0;
function cast(e) {
  const r = $("world").getBoundingClientRect();
  ndc.set(
    ((e.clientX - r.left) / r.width) * 2 - 1,
    (-(e.clientY - r.top) / r.height) * 2 + 1,
  );
  ray.setFromCamera(ndc, camera);
}
function nearest(e) {
  cast(e);
  if (!ray.ray.intersectPlane(boardPlane, point)) return null;
  let h = null,
    d = 0.2;
  for (const x of holes) {
    const n = Math.hypot(x.point.x - point.x, x.point.z - point.z);
    if (n < d) {
      d = n;
      h = x;
    }
  }
  return h;
}
$("world").addEventListener(
  "pointerdown",
  (e) => {
    if (!ready) return;
    audio.unlock();
    touches.add(e.pointerId);
    if (touches.size > 1) {
      pointerMode = null;
      controls.enabled = true;
      director.stop();
      return;
    }
    down = { x: e.clientX, y: e.clientY, t: now(), value: input };
    if (machine.mode === "exploded") {
      director.stop();
      return;
    }
    cast(e);
    const h = ray.intersectObjects(proxies, true)[0];
    if (h?.object.userData.action === "lead") {
      disconnect();
      wire.held = true;
      wire.hit.scale.setScalar(1);
      drag = true;
      pointerMode = "lead";
      director.stop();
      controls.enabled = false;
      $("world").setPointerCapture(e.pointerId);
      return;
    }
    if (h?.object.userData.action === "input") {
      pointerMode = "input";
      controls.enabled = false;
      director.stop();
      $("world").setPointerCapture(e.pointerId);
      return;
    }
    const hole = nearest(e);
    if (hole) {
      pointerMode = "hole";
      return;
    }
    if (h) {
      const data = h.object.userData;
      if (data.channel !== undefined) {
        choose(data.channel);
        pointerMode = "selected";
        return;
      }
      pointerMode = data.action;
      controls.enabled = data.action === "board";
      return;
    }
    pointerMode = "floor";
    director.stop();
  },
  { capture: true },
);
$("world").addEventListener(
  "pointermove",
  (e) => {
    if (!ready || machine.mode === "exploded") return;
    if (pointerMode === "input" && down) {
      input = T.MathUtils.clamp(
        Math.round(down.value + (e.clientX - down.x) * 0.75),
        0,
        100,
      );
      updateScreen();
      return;
    }
    if (drag) {
      const h = nearest(e);
      hover.visible = !!h;
      if (h) {
        wire.end.copy(h.point).y += 0.28;
        hover.position.copy(h.point).y += 0.03;
      } else {
        cast(e);
        if (ray.ray.intersectPlane(floorPlane, point)) {
          wire.end.copy(point);
          wire.end.x = T.MathUtils.clamp(wire.end.x, -25, 21);
          wire.end.z = T.MathUtils.clamp(wire.end.z, -15, 15);
        }
      }
      wire.calm = 0;
    }
  },
  { capture: true },
);
function release(e) {
  if (!ready) return;
  touches.delete(e.pointerId);
  if (touches.size) {
    pointerMode = null;
    controls.enabled = true;
    return;
  }
  const moved = down ? Math.hypot(e.clientX - down.x, e.clientY - down.y) : 0;
  if (drag) {
    wire.held = false;
    drag = false;
    const h = nearest(e);
    if (h) connect(h);
    else {
      wire.end.y = 0.2;
      machine.cancel();
      updateScreen();
    }
    hover.visible = false;
    shadow();
  } else if (moved < 18 && machine.mode !== "exploded") {
    if (pointerMode === "hole") {
      const h = nearest(e);
      if (h) connect(h);
    } else if (pointerMode === "power") setPower(!power);
    else if (pointerMode === "next") {
      nextPage();
    } else if (pointerMode === "oled") {
      if (now() - down.t > 700) reader();
      else director.oled(hw.models.oled.center);
    } else if (pointerMode === "board") director.board();
    else if (pointerMode === "floor") {
      if (now() - lastTap < 330) director.overview();
      lastTap = now();
    }
  }
  pointerMode = null;
  controls.enabled = true;
}
$("world").addEventListener("pointerup", release, { capture: true });
$("world").addEventListener("pointercancel", () => {
  touches.clear();
  if (wire) wire.held = false;
  drag = false;
  if (controls) controls.enabled = true;
  pointerMode = null;
});
window.addEventListener("keydown", (e) => {
  if ($("reader").open) return;
  if (e.key.toLowerCase() === "h") {
    reader();
    return;
  }
  if (!ready) return;
  audio.unlock();
  if (/^[1-8]$/.test(e.key)) {
    phaseStage = -1;
    choose(+e.key - 1);
  } else if (e.key.toLowerCase() === "p") setPower(!power);
  else if (e.key === "Enter" || e.key === "ArrowRight") nextPage();
  else if (e.key.toLowerCase() === "o" || e.key === "Escape")
    director.overview();
  else if (e.key.toLowerCase() === "m") audio.mute();
  else if (e.key === "Backspace") {
    disconnect();
    wire.end.copy(wire.rest);
  }
});
window.addEventListener("resize", () => {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  director.overview();
});
window.circuitWorld = {
  state: () => ({
    ready,
    power,
    selected,
    page,
    input,
    mode: machine.mode,
    remaining: machine.remaining(now()),
    connected: !!wire?.terminal,
    signalReady,
    holes: holes.length,
    modelCount: hw ? Object.keys(hw.models).length : 0,
    failures,
    audioEvents: audio.events.slice(-30),
  }),
  get hw() {
    return hw;
  },
  get wire() {
    return wire;
  },
  get holes() {
    return holes;
  },
  get outputs() {
    return outputs;
  },
  get director() {
    return director;
  },
  get camera() {
    return camera;
  },
  get pads() {
    return pads;
  },
  choose,
  connect,
  disconnect,
  setPower,
  nextPage,
  project(v) {
    const p = v.clone().project(camera);
    return {
      x: ((p.x + 1) * innerWidth) / 2,
      y: ((1 - p.y) * innerHeight) / 2,
    };
  },
  advance(ms) {
    clockOverride = (clockOverride ?? performance.now()) + ms;
  },
  pick(x, y) {
    cast({ clientX: x, clientY: y });
    return ray
      .intersectObjects(proxies, true)
      .slice(0, 4)
      .map((h) => ({ distance: h.distance, data: h.object.userData }));
  },
  get oled() {
    return oled;
  },
  get audio() {
    return audio;
  },
};
boot();
