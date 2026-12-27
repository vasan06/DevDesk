import * as T from "three";
import {catalog} from "../shared/catalog.js";
import {adapterPins} from "./components/catalog-model.js";
import { defaultLayout } from "./engine/layout.js";
import { V } from "./hardware.js";
import { M, mat, box, add, label } from "./components/kit.js";
import { categories } from "./data.js";
export function loom(scene, hw, outputs = []) {
  hw.activeLoom?.dispose();
  const m = hw.models,
    group = new T.Group(),
    routes = {},
    reserved = new Set(),
    rows = hw.rows;
  scene.add(group);
  const red = 0xff3025,
    black = 0x161625,
    cyan = 0x00c0f0,
    yellow = 0xffab00,
    green = 0x44ef9c;
  function pin(r, i) {
    const h = rows[r][i];
    reserved.add(h.id);
    return h.point;
  }
  const shift = (p, x = 0, y = 0, z = 0) => p.clone().add(V(x, y, z));
  const rev = (a) => a.slice().reverse();
  function socket(p, axis = "y", angle = 0) {
    const plug = box(group, 0.174, 0.47, 0.174, M.black, ...p.toArray(), 0.018);
    if (axis === "y") plug.position.y += 0.2;
    if (axis === "x") {
      plug.rotation.z = Math.PI / 2;
      plug.position.x += 0.085;
    }
    if (axis === "z") {
      plug.rotation.x = Math.PI / 2;
      plug.position.z += 0.085;
    }
    if (angle) {
      plug.position.sub(p).applyAxisAngle(up, angle).add(p);
      plug.rotateOnWorldAxis(up, angle);
    }
  }
  function wire(points, color, r = 0.055) {
    const spline = new T.CatmullRomCurve3(points, false, "centripetal"),
      n = Math.max(50, points.length * 11);
    add(group, new T.TubeGeometry(spline, n, r, 7, false), mat(color, 0.36));
    return spline.getSpacedPoints(n);
  }
  const up = V(0, 1, 0);
  function lead(a, b, color, mid = [], axis = "y", angle = 0) {
    socket(a, axis, angle);
    socket(b);
    const start = (
      axis === "y" ? V(0, 0.53) : axis === "x" ? V(0.38) : V(0, 0, 0.38)
    )
      .applyAxisAngle(up, angle)
      .add(a);
    return wire([a, start, ...mid, shift(b, 0, 0.56), b], color);
  }
  const ard = V(-9.28, 2.3, -7.5),
    digital = (i) =>
      V(-10 + 0.12476 * (32.48 - 2.54 * i - (i > 7 ? 1.52 : 0)), 2.05, -10.51),
    analog = (i) => V(-10 + 0.12476 * (17.34 + 2.54 * i), 2.05, -4.48);
  const usb = V(-14.65, 1.67, -8.91),
    port = V(-16.5, 0.35, -8.98);
  box(group, 0.56, 0.19, 0.53, M.black, -16.29, 0.35, -8.98);
  box(group, 0.68, 0.84, 0.97, M.black, -14.92, 1.67, -8.91);
  routes.usb = [
    ...wire(
      [
        port,
        V(-15.86, 0.35, -8.98),
        V(-15.58, 0.39, -9.5),
        V(-15.9, 0.6, -11.24),
        V(-15.68, 1.02, -12.7),
        V(-15.15, 1.36, -12.62),
        V(-15.6, 1.69, -9.32),
        V(-15.43, 1.67, -8.91),
        usb,
      ],
      0x202333,
      0.118,
    ),
    ard,
  ];
  const fuse = lead(V(-9.1, 2.05, -4.48), V(-19.03, 0.47, -1.6), red, [
    V(-10.23, 2, -2.83),
    V(-16.7, 0.44, -2.88),
    V(-18.63, 0.44, -2.59),
  ]);
  const sw = lead(V(-21.74, 0.46, -1.6), V(-23.5, 0.31, 3), red, [
    V(-23.94, 0.37, -1.63),
    V(-24, 0.4, 2.22),
  ]);
  const hot = lead(V(-22.5, 0.32, 3), pin(1, 0), red, [
    V(-21.4, 0.48, 0.06),
    V(-20.45, 1.62, -0.1),
  ]);
  const ground = lead(V(-8.79, 2.05, -4.48), pin(0, 1), black, [
    V(-9.8, 2.17, -2.46),
    V(-16.82, 0.75, -1.88),
    V(-18.34, 1.61, -0.71),
  ]);
  const bridge = [];
  for (let r = 0; r < 2; r++)
    bridge[r] = lead(pin(r, 24), pin(r, 25), r ? red : black, [], "y");
  const bus = [ard, ...fuse, ...sw, ...hot, ...bridge[1]];
  const disp = m.display.ports;
  function harness(a, b, color, i) {
    const z = -2.02 + i * 0.21;
    return lead(a, b, color, [
      V(a.x + 0.51, 2.25, z),
      V(-4.13, 0.92, z),
      V(1.49, 0.82, z),
      V(3.58, b.y + 0.6, b.z - 0.61),
    ]);
  }
  const screen = harness(analog(4), disp.SDA, cyan, 2);
  harness(analog(5), disp.SCL, yellow, 3);
  for (let i = 0; i < 2; i++)
    lead(pin(1 - i, 48), i ? disp.GND : disp.VCC, i ? black : red, [
      V(0.83, 1.08, 0.23 + i * 0.19),
      V(3.42, 2.34, disp.VCC.z + i * 0.3),
    ]);
  function finish(route) {
    return [...route, ard, ...screen, m.display.center.clone()];
  }
  const sensors = [
    ["ultrasonic", -1.5, 0.91, -7.34, 0.271, "z", digital(8), digital(9)],
    ["flame", 7.02, 0.85, -10.5, 0.224, "x", analog(0), digital(2)],
    ["sound", 13.32, 0.81, -10.5, 0.231, "x", analog(1), digital(3)],
    ["smoke", 17.5, 0.83, -8.42, 0.25, "y", digital(4), null],
    ["buzzer", 20.155, 1.41, -6.19, 0.217, "y", digital(5), digital(6)],
  ];
  const stock = defaultLayout(),
    layout = hw.layout ?? stock,
    ports = {};
  let cloneIndex = 0;
  for (const item of layout) {
    const { kind: key, id } = item,
      i = stock.findIndex((v) => v.kind === key),
      home = stock[i];
    if(i<0){
      const part=catalog[key],column=[27,28,29,31,32,33,35,36,37,39,40,41,43,44,45,47][cloneIndex++];
      const pins=adapterPins(part,item),targets=[pin(1,column),digital(item.signal),pin(0,column)];
      const paths=pins.map((p,j)=>lead(p,targets[j],[red,green,black][j],[V(p.x,3.1+j*.25,p.z),V(p.x,3.1+j*.25,-3.2),V(targets[j].x,3.1+j*.25,targets[j].z)]));
      ports[id]={pins,targets,signal:item.signal,column,virtualAdapter:true};
      routes[id]=finish([...bus,...rev(paths[0]),shift(m[id].center,0,.67),...paths[1]]);
      continue;
    }
    const [, x, y, z, pitch, axis, sig, aux] = sensors[i],
      angle = T.MathUtils.degToRad(item.angle ?? 0);
    const copy = id !== key,
      moved = copy || angle !== 0 || item.x !== home.x || item.z !== home.z;
    const column = copy
      ? [27, 28, 29, 31, 32, 33, 35, 36, 37, 39, 40, 41, 43, 44, 45, 47][
          cloneIndex++
        ]
      : 30 + i * 4;
    const signal = item.signal ?? home.signal,
      hasAnalog = ["flame", "sound"].includes(key);
    const pins = Array.from({ length: 4 }, (_, j) => {
      const p =
        axis === "x" || key === "buzzer"
          ? V(x, y, z + (j - 1.5) * pitch)
          : V(x + (j - 1.5) * pitch, y, z);
      return p
        .sub(V(home.x, 0, home.z))
        .applyAxisAngle(up, angle)
        .add(V(item.x, 0, item.z));
    });
    // Duplicate analogue modules use the comparator DO output. The UNO's
    // analogue inputs are occupied by the original modules and I²C assembly.
    // Parallel range modules may share a trigger but never an echo output.
    const sharedTrigger = key === "ultrasonic" && copy;
    const triggerPin = layout.find((v) => v.id === "ultrasonic")?.signal ?? 8;
    const targets = [
      pin(1, column),
      hasAnalog
        ? copy
          ? null
          : sig
        : digital(sharedTrigger ? triggerPin : signal),
      hasAnalog || sharedTrigger
        ? digital(signal)
        : (copy && key === "buzzer") || key === "smoke"
          ? null
          : aux,
      pin(0, column),
    ];
    ports[id] = { pins, targets, signal, column };
    const paths = pins.map((p, j) => {
      const dest = targets[j],
        power = j === 0 || j === 3,
        negative = j === 3;
      if (!dest) return [];
      if (moved) {
        // Exit along the rotated header before turning up. Run a raised ribbon
        // over the sensor bank; route front modules around the side of the TFT.
        const out = (
          axis === "x" ? V(0.87) : axis === "z" ? V(0, 0, 0.87) : V()
        ).applyAxisAngle(up, angle);
        const exit = p.clone().add(out),
          h = 3.36 + 0.13 * i + 0.15 * j + (copy ? 0.48 : 0),
          lane = -3.45 + j * 0.19;
        const mid = [];
        if (axis !== "y") mid.push(exit.clone().add(V(0, 0.18)));
        mid.push(V(exit.x, h, exit.z));
        if (exit.z > -0.55 && exit.x > 3.25) {
          const border = exit.x > 11.75 ? 20.94 + 0.2 * j : 2.56 - 0.2 * j;
          mid.push(V(border, h, exit.z), V(border, h, lane));
        } else if (Math.abs(exit.z - lane) > 1.1) mid.push(V(exit.x, h, lane));
        if (power) mid.push(V(dest.x, h, -1.2), V(dest.x, 2.49, -0.18));
        else {
          if (dest.z < -9)
            mid.push(
              V(-4.63 + 0.19 * j, h, -4.42),
              V(-4.65 + 0.19 * j, h, -11.83),
              V(dest.x, 2.94, -11.91),
            );
          else mid.push(V(dest.x + 0.55, h, -3.27));
        }
        return lead(p, dest, [red, green, yellow, black][j], mid, axis, angle);
      }
      const lane = power
        ? -3.09 + (negative ? 0.13 : 0) + i * 0.123
        : -4.87 + i * 0.32 + (j === 2 ? 0.15 : 0);
      const offset = (j - 1.5) * 0.16,
        dx = axis === "x" ? x + 0.93 - offset : p.x;
      const mid = [
        V(dx, axis === "y" ? y + 0.54 : 0.71, z + 1.04),
        V(dx, 0.54, lane - 0.58),
        V(dx - 0.79, 0.49, lane),
      ];
      if (power) mid.push(V(dest.x + 0.86, 1.04, lane), V(dest.x, 2.01, -0.76));
      else if (dest.z < -9)
        mid.push(
          V(-3.76, 0.53, lane),
          V(-4.44, 0.62, lane - 0.8),
          V(-4.44 + offset, 1.3, -11.52),
          V(-5.17, 2.1, -12.34 + offset),
          V(dest.x, 2.57, -11.83),
        );
      else mid.push(V(-4.29, 0.77, lane), V(-5.45, 2.62, -3.33 + offset));
      if (mid[3].x < mid[2].x - 4) {
        mid.splice(
          3,
          0,
          V(mid[2].x - 1, 0.49, lane),
          V(mid[3].x + 1, 0.49, lane),
        );
      }
      return lead(p, dest, [red, green, yellow, black][j], mid, axis);
    });
    const via =
      sharedTrigger || (hasAnalog && (copy || signal !== home.signal)) ? 2 : 1;
    routes[id] = finish([
      ...bus,
      ...rev(paths[0]),
      shift(m[id].center, 0, 0.67),
      ...paths[via],
    ]);
  }
  for (const x of [2.7, 9.85, 14.98]) {
    const z0 = -4.55 + (x > 5 ? 0.32 : 0) + (x > 12 ? 0.32 : 0),
      z1 = -2.38;
    box(group, 0.24, 0.18, z1 - z0 + 0.45, M.black, x, 0.29, (z0 + z1) / 2);
    box(group, 0.19, 0.085, z1 - z0 + 0.46, M.alu, x, 0.61, (z0 + z1) / 2);
    for (const z of [z0 - 0.19, z1 + 0.18])
      box(group, 0.19, 0.47, 0.085, M.alu, x, 0.42, z);
  }
  const drive = lead(digital(10), pin(3, 53), 0xb05cff, [
    V(-5.27, 3.03, -12.39),
    V(-4.79, 1.49, -10.73),
    V(-4.25, 0.92, -3),
    V(-3.62, 2.36, 0.43),
  ]);
  const sink = lead(pin(3, 59), pin(0, 49), black);
  routes.led = finish([
    ard,
    ...drive,
    pin(4, 53),
    m.resistor.center,
    pin(4, 58),
    pin(5, 58),
    m.led.center,
    pin(5, 59),
    ...sink,
    ...rev(bridge[0]),
    ...rev(ground),
  ]);
  // Eight-channel patch strip with a shared serial return to the controller.
  box(group, 20.2, 0.25, 0.64, mat(0x003e47), -10, 0.31, 7.44);
  const serial = lead(V(-0.27, 0.45, 7.43), analog(3), 0x9f76ff, [
    V(1.22, 0.54, 7.42),
    V(1.66, 0.59, 6.25),
    V(1.66, 0.57, -0.39),
    V(0.81, 0.62, -1.26),
    V(-5, 0.78, -1.26),
    V(-6.26, 2.39, -2.73),
  ]);
  routes.patch = outputs.map(({ point: p }, i) => {
    const dest = V(p.x, 0.45, 7.44);
    label(
      group,
      categories[i].code,
      1.55,
      0.34,
      p.x + 0.81,
      0.45,
      7.43,
      "#edfdf9",
    );
    return [
      ...lead(p, dest, categories[i].color, [
        V(p.x, 2.02, 6.46),
        V(p.x, 1.25, 7.13),
      ]),
      ...serial,
      ard,
    ];
  });
  routes.return = lead(digital(7), V(-19.76, 0.36, 12.8), 0x193345, [
    V(-8.38, 2.9, -11.43),
    V(-13.44, 1.52, -12.5),
    V(-15.06, 0.65, -11.42),
    V(-15.32, 0.61, -4.65),
    V(-16.96, 0.54, -3.28),
    V(-22.19, 0.69, -2.61),
    V(-24.96, 0.51, -1.33),
    V(-24.91, 0.42, 9.93),
    V(-23.26, 0.45, 12.48),
  ]);
  const tail = V(-19.91, 0.38, 12.8),
    ret = V(-8.54, 2.05, -4.48);
  socket(ret);
  routes.returnPath = [
    ...wire(
      [
        tail,
        V(-21.14, 0.38, 12.8),
        V(-21.8, 0.38, 12.17),
        V(-21.8, 0.38, 5.94),
        V(-21.8, 0.38, 2.13),
        V(-21.56, 0.38, 1.22),
        V(-20.73, 0.38, 0.02),
        V(-19.34, 0.38, -0.42),
        V(-16.76, 0.38, -0.71),
        V(-11.24, 0.38, -0.8),
        V(-9.7, 0.64, -1.08),
        V(-8.58, 2.55, -3.35),
        V(-8.54, 2.57, -4.48),
        ret,
      ],
      0x182834,
      0.095,
    ),
    ard,
  ];
  // Rebuild safely after a placement without discarding shared kit materials.
  const shared = new Set(Object.values(M));
  function dispose() {
    if (hw.activeLoom?.group !== group) return;
    group.removeFromParent();
    const owned = new Set();
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (!shared.has(o.material)) owned.add(o.material);
    });
    for (const material of owned) {
      material.map?.dispose();
      material.dispose();
    }
    hw.activeLoom = null;
  }
  return (hw.activeLoom = { routes, group, reserved, ports, dispose });
}
