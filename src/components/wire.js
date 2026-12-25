import * as THREE from "three";
import { add, box, cyl, mat, M, label } from "./kit.js";
const N = 28,
  SIDES = 8,
  R = 0.042;
const v = new THREE.Vector3(),
  t = new THREE.Vector3(),
  n = new THREE.Vector3(),
  b = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0);
export class Wire {
  constructor(scene, key, color, name, anchor, rest, length) {
    Object.assign(this, {
      key,
      name,
      anchor: anchor.clone(),
      length,
      seg: length / (N - 1),
      terminal: null,
      held: false,
      calm: 0,
    });
    this.end = rest.clone();
    this.p = Array.from({ length: N }, (_, i) =>
      anchor
        .clone()
        .lerp(rest, i / (N - 1))
        .setY(0.8 + Math.sin((i / (N - 1)) * Math.PI) * 1.5),
    );
    this.q = this.p.map((x) => x.clone());
    const insul = mat(color, 0.34);
    this.insulation = insul;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(N * SIDES * 3), 3),
    );
    this.geo.setAttribute(
      "normal",
      new THREE.BufferAttribute(new Float32Array(N * SIDES * 3), 3),
    );
    const idx = [];
    for (let i = 0; i < N - 1; i++)
      for (let j = 0; j < SIDES; j++) {
        const a = i * SIDES + j,
          c = i * SIDES + ((j + 1) % SIDES);
        idx.push(a, c, a + SIDES, c, c + SIDES, a + SIDES);
      }
    this.geo.setIndex(idx);
    this.mesh = add(scene, this.geo, insul);
    this.mesh.frustumCulled = false;
    const connector = () => {
      const g = new THREE.Group();
      box(g, 0.22, 0.65, 0.22, M.black, 0, 0.48, 0, 0.03);
      box(g, 0.1, 0.1, 0.24, insul, 0, 0.7, 0, 0.01);
      box(g, 0.065, 0.34, 0.065, M.silver, 0, 0, 0, 0.01);
      scene.add(g);
      return g;
    };
    this.plug = connector();
    this.tail = connector();
    this.plug.scale.setScalar(0.6);
    this.tail.scale.setScalar(0.6);
    this.tail.position.copy(anchor);
    this.hit = add(
      this.plug,
      new THREE.SphereGeometry(0.55),
      new THREE.MeshBasicMaterial({ visible: false }),
      0,
      0.5,
      0,
    );
    this.hit.userData.wire = this;
    this.hit.castShadow = false;
  }
  step(obstacles) {
    const tip = this.end,
      P = this.p,
      Q = this.q;
    let moved = 0;
    for (let i = 1; i < N - 1; i++) {
      v.subVectors(P[i], Q[i]).multiplyScalar(0.9);
      Q[i].copy(P[i]);
      P[i].add(v);
      P[i].y -= 0.012;
      moved += v.lengthSq();
    }
    for (let k = 0; k < 9; k++) {
      P[0].copy(this.anchor).y += 0.48;
      P[1].copy(P[0]).y += this.seg * 0.9;
      P[N - 1].copy(tip).y += 0.48;
      P[N - 2].copy(P[N - 1]).y += this.seg * 0.9;
      for (const [gap, rest, stiff] of [
        [1, this.seg, 1],
        [2, this.seg * 1.99, 0.3],
        [5, this.seg * 4.9, 0.06],
      ])
        for (let i = 0; i + gap < N; i++) {
          v.subVectors(P[i + gap], P[i]);
          const d = v.length() || 1e-6;
          v.multiplyScalar(((d - rest) / d) * 0.5 * stiff);
          P[i].add(v);
          P[i + gap].sub(v);
        }
      for (let i = 2; i < N - 2; i++) {
        const p = P[i];
        let floor = 0.17;
        for (const o of obstacles)
          if (p.x > o[0] && p.x < o[1] && p.z > o[2] && p.z < o[3])
            floor = Math.max(floor, o[4] + R);
        if (p.y < floor) {
          p.y = floor;
          Q[i].lerp(p, 0.5);
        }
      }
    }
    P[0].copy(this.anchor).y += 0.48;
    P[N - 1].copy(tip).y += 0.48;
    this.calm = moved < 2e-5 && !this.held ? this.calm + 1 : 0;
  }
  draw() {
    this.plug.position.copy(this.end);
    const pos = this.geo.attributes.position.array,
      nor = this.geo.attributes.normal.array;
    let o = 0;
    for (let i = 0; i < N; i++) {
      t.subVectors(
        this.p[Math.min(i + 1, N - 1)],
        this.p[Math.max(i - 1, 0)],
      ).normalize();
      n.crossVectors(t, up);
      if (n.lengthSq() < 1e-4) n.set(1, 0, 0);
      n.normalize();
      b.crossVectors(t, n);
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        v.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
        nor[o] = v.x;
        nor[o + 1] = v.y;
        nor[o + 2] = v.z;
        pos[o++] = this.p[i].x + v.x * R;
        pos[o++] = this.p[i].y + v.y * R;
        pos[o++] = this.p[i].z + v.z * R;
      }
    }
    this.geo.attributes.position.needsUpdate =
      this.geo.attributes.normal.needsUpdate = true;
    // Dynamic geometry is not frustum culled. Avoid rebuilding bounds every frame.
  }
}
