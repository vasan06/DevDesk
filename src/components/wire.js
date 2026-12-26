import * as THREE from 'three';
import { add, box, cyl, mat, M, label } from './kit.js';
const N = 28, SIDES = 8, R = .042;
const cos=Array.from({length:SIDES},(_,i)=>Math.cos(i/SIDES*Math.PI*2));
const sin=Array.from({length:SIDES},(_,i)=>Math.sin(i/SIDES*Math.PI*2));
const v = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
export class Wire {
  constructor(scene, key, color, name, anchor, rest, length) {
    Object.assign(this, { key, name, anchor: anchor.clone(), length, seg: length / (N - 1), terminal: null, held: false, calm: 0 });
    this.constraints=[[1,this.seg,1],[2,this.seg*1.99,.3],[5,this.seg*4.9,.06]];
    this.end = rest.clone();
    this.p = Array.from({ length: N }, (_, i) => anchor.clone().lerp(rest, i / (N - 1)).setY(.8 + Math.sin(i / (N - 1) * Math.PI) * 1.5));
    this.q = this.p.map(x => x.clone());
    const insul = mat(color, .34); this.insulation=insul;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < N - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, c = i * SIDES + (j + 1) % SIDES; idx.push(a, c, a + SIDES, c, c + SIDES, a + SIDES); }
    this.geo.setIndex(idx); add(scene, this.geo, insul);
    const connector = () => { const g = new THREE.Group(); box(g, .22, .65, .22, M.black, 0, .48, 0, .03); box(g, .1, .1, .24, insul, 0, .7, 0, .01); box(g, .065, .34, .065, M.silver, 0, 0, 0, .01); scene.add(g); return g; };
    this.plug = connector(); this.tail = connector(); this.plug.scale.setScalar(.6); this.tail.scale.setScalar(.6); this.tail.position.copy(anchor);
    this.hit = add(this.plug, new THREE.SphereGeometry(.55), new THREE.MeshBasicMaterial({ visible: false }), 0, .5, 0); this.hit.userData.wire = this; this.hit.castShadow = false;

  }
  step(obstacles) {
    const tip = this.end, P = this.p, Q = this.q;
    let moved = 0;
    for (let i = 1; i < N - 1; i++) { v.subVectors(P[i], Q[i]).multiplyScalar(.9); Q[i].copy(P[i]); P[i].add(v); P[i].y -= .012; moved += v.lengthSq(); }
    for (let k = 0; k < 9; k++) {
      P[0].copy(this.anchor).y += .48; P[1].copy(P[0]).y += this.seg * .9;
      P[N - 1].copy(tip).y += .48; P[N - 2].copy(P[N - 1]).y += this.seg * .9;
      for (const [gap, rest, stiff] of this.constraints)
        for (let i = 0; i + gap < N; i++) {
          v.subVectors(P[i + gap], P[i]); const d = v.length() || 1e-6; v.multiplyScalar((d - rest) / d * .5 * stiff);
          P[i].add(v); P[i + gap].sub(v);
        }
      for (let i = 2; i < N - 2; i++) {
        const p = P[i]; let floor = .17;
        for (const o of obstacles) if (p.x > o[0] && p.x < o[1] && p.z > o[2] && p.z < o[3]) floor = Math.max(floor, o[4] + R);
        if (p.y < floor) { p.y = floor; Q[i].lerp(p, .5); }
      }
    }
    P[0].copy(this.anchor).y += .48; P[N - 1].copy(tip).y += .48;
    this.calm = moved < 2e-5 && !this.held ? this.calm + 1 : 0;
  }
  draw() {
    this.plug.position.copy(this.end);
    const pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal.array;
    let o = 0;
    for (let i = 0; i < N; i++) {
      t.subVectors(this.p[Math.min(i + 1, N - 1)], this.p[Math.max(i - 1, 0)]).normalize();
      n.crossVectors(t, up); if (n.lengthSq() < 1e-4) n.set(1, 0, 0); n.normalize(); b.crossVectors(t, n);
      for (let j = 0; j < SIDES; j++) {
        v.copy(n).multiplyScalar(cos[j]).addScaledVector(b, sin[j]);
        nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z;
        pos[o++] = this.p[i].x + v.x * R; pos[o++] = this.p[i].y + v.y * R; pos[o++] = this.p[i].z + v.z * R;
      }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    // Refresh bounds only when the wire moves, allowing off-camera wires to be culled.
    this.geo.computeBoundingSphere();
  }
}
