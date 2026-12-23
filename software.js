// CPU perspective renderer for browsers that disable WebGL.
// It draws the same mesh geometry, real camera, transforms, and animated wire poses.
import * as T from "three";
const v = new T.Vector3(),
  normal = new T.Vector3(),
  nm = new T.Matrix3(),
  mat4 = new T.Matrix4();
const light = new T.Vector3(-0.48, 0.85, -0.27).normalize(),
  viewProj = new T.Matrix4(),
  cache = new WeakMap();
function geomFaces(g) {
  if (cache.has(g)) return cache.get(g);
  const a = g.attributes.position,
    n = g.attributes.normal,
    idx = g.index;
  const count = idx ? idx.count : a.count,
    faces = [],
    groups = new Map();
  const isPlane =
    g.type === "PlaneGeometry" ||
    g.type === "BoxGeometry" ||
    g.type === "ExtrudeGeometry" ||
    g.type === "CylinderGeometry";
  for (let i = 0; i < count; i += 3) {
    const ids = [0, 1, 2].map((k) => (idx ? idx.getX(i + k) : i + k));
    const ps = ids.map((k) => new T.Vector3(a.getX(k), a.getY(k), a.getZ(k)));
    const norm = new T.Vector3()
      .subVectors(ps[1], ps[0])
      .cross(new T.Vector3().subVectors(ps[2], ps[0]))
      .normalize();
    if (norm.lengthSq() < 0.1) continue;
    if (isPlane) {
      let d = norm.dot(ps[0]),
        key = [norm.x, norm.y, norm.z, d]
          .map((x) => Math.round(x * 200))
          .join(",");
      if (!groups.has(key)) groups.set(key, { ps: [], norm });
      groups.get(key).ps.push(...ps);
    } else faces.push({ ps, norm });
  }
  // Merge coplanar triangles into convex polygons; the modeled faces are convex.
  for (const { ps, norm } of groups.values()) {
    const u = new T.Vector3()
        .crossVectors(
          norm,
          Math.abs(norm.y) < 0.85
            ? new T.Vector3(0, 1, 0)
            : new T.Vector3(1, 0, 0),
        )
        .normalize(),
      w = new T.Vector3().crossVectors(norm, u);
    let unique = new Map();
    for (let p of ps) {
      let x = p.dot(u),
        y = p.dot(w);
      unique.set(Math.round(x * 10000) + "," + Math.round(y * 10000), {
        p,
        x,
        y,
      });
    }
    const pts = [...unique.values()].sort((a, b) => a.x - b.x || a.y - b.y),
      cross = (a, b, c) =>
        (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const lo = [],
      hi = [];
    for (let p of pts) {
      while (lo.length > 1 && cross(lo.at(-2), lo.at(-1), p) <= 0.0000001)
        lo.pop();
      lo.push(p);
    }
    for (let p of pts.toReversed()) {
      while (hi.length > 1 && cross(hi.at(-2), hi.at(-1), p) <= 0.0000001)
        hi.pop();
      hi.push(p);
    }
    let poly = lo
      .slice(0, -1)
      .concat(hi.slice(0, -1))
      .map((o) => o.p);
    if (poly.length >= 3) faces.push({ ps: poly, norm });
  }
  cache.set(g, faces);
  return faces;
}
export class SoftwareRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.width = 1;
    this.height = 1;
    this.pr = 1;
    this.last = 0;
    this.lastSignature = "";
  }
  setSize(w, h) {
    this.width = w;
    this.height = h;
    this.pr = Math.min(devicePixelRatio, 1.25);
    this.canvas.width = Math.round(w * this.pr);
    this.canvas.height = Math.round(h * this.pr);
  }
  project(p) {
    v.copy(p).applyMatrix4(viewProj);
    return [((v.x + 1) / 2) * this.width, ((1 - v.y) / 2) * this.height, v.z];
  }
  render(scene, camera, signature) {
    const now = performance.now();
    if (signature === this.lastSignature || now - this.last < 42) return;
    this.lastSignature = signature;
    this.last = now;
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    viewProj.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    let faces = [],
      C = this.ctx,
      W = this.width,
      H = this.height;
    const addMesh = (o, matrix, onlyTop = false) => {
      const m = o.material;
      if (!m || Array.isArray(m) || m.opacity === 0) return;
      let g = o.geometry;
      const base = m.color || new T.Color("white"),
        em = m.emissiveIntensity || 0;
      if (g.type === "PlaneGeometry" && m.map?.image) {
        let w = g.parameters.width / 2,
          h = g.parameters.height / 2;
        let world = [
          new T.Vector3(-w, h, 0),
          new T.Vector3(w, h, 0),
          new T.Vector3(w, -h, 0),
          new T.Vector3(-w, -h, 0),
        ].map((p) => p.applyMatrix4(matrix));
        let p = world.map((p) => this.project(p));
        if (p.every((q) => q[2] >= 1)) return;
        faces.push({
          p,
          z: p.reduce((s, q) => s + q[2], 0) / 4,
          img: m.map.image,
          y: world.reduce((s, q) => s + q.y, 0) / 4,
          opacity: m.opacity ?? 1,
        });
        return;
      }
      if (g.type === "TubeGeometry") {
        // Draw cylindrical wire segments with highlights and perspective-correct diameters.
        let path = g.parameters.path,
          r = g.parameters.radius,
          N = 32;
        if (!path) return;
        let P = [];
        for (let i = 0; i <= N; i++)
          P.push(path.getPointAt(i / N).applyMatrix4(matrix));
        let col = "#" + base.getHexString(),
          pp = P.map((q) => this.project(q)),
          mid = P[Math.floor(N / 2)],
          pr = this.project(mid.clone().add(new T.Vector3(r, 0, 0))),
          a = pp[Math.floor(N / 2)],
          width = Math.max(1, 2 * Math.hypot(pr[0] - a[0], pr[1] - a[1]));
        faces.push({
          p: pp,
          z: pp.reduce((s, q) => s + q[2], 0) / pp.length,
          color: col,
          line: width,
          y: P.reduce((s, q) => s + q.y, 0) / P.length,
        });
        return;
      }
      if (g.type === "SphereGeometry" && g.parameters.radius < 0.15) {
        let c = new T.Vector3().setFromMatrixPosition(matrix),
          p = this.project(c),
          r = g.parameters.radius,
          px = this.project(c.clone().add(new T.Vector3(r, 0, 0))),
          size = Math.max(1, Math.hypot(px[0] - p[0], px[1] - p[1]));
        faces.push({
          p: [p],
          z: p[2],
          rad: size,
          color: "#" + base.getHexString(),
          glow: em > 0,
          y: c.y,
        });
        return;
      }
      nm.getNormalMatrix(matrix);
      for (const f of geomFaces(g)) {
        if (onlyTop && f.norm.y < 0.7) continue;
        normal.copy(f.norm).applyMatrix3(nm).normalize();
        let center = f.ps[0].clone().applyMatrix4(matrix);
        if (normal.dot(camera.position.clone().sub(center)) < 0) continue;
        let world = f.ps.map((a) => a.clone().applyMatrix4(matrix));
        let p = world.map((a) => this.project(a));
        if (
          p.every((a) => a[2] > 1) ||
          p.some((a) => a[2] < -1) ||
          p.every((a) => a[0] < -30) ||
          p.every((a) => a[0] > W + 30) ||
          p.every((a) => a[1] < -30) ||
          p.every((a) => a[1] > H + 30)
        )
          continue;
        let lambert =
          0.78 +
          0.41 * Math.max(0, normal.dot(light)) +
          0.18 * Math.max(0, normal.y);
        if (m.metalness > 0.4) lambert += 0.06;
        let color = base.clone().multiplyScalar(lambert);
        if (em > 0) color.lerp(m.emissive, 0.68);
        faces.push({
          p,
          z: p.reduce((s, a) => s + a[2], 0) / p.length,
          color: "#" + color.getHexString(),
          glow: em > 0,
          y: world.reduce((s, q) => s + q.y, 0) / world.length,
        });
      }
    };
    scene.traverse((o) => {
      if (!o.visible || !o.isMesh) return;
      // giant desk box replaced by a shaded backdrop to avoid near-plane clipping
      if (o.geometry?.parameters?.width === 160) return;
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, mat4);
          let m = o.matrixWorld.clone().multiply(mat4);
          addMesh(o, m, true);
        }
      } else addMesh(o, o.matrixWorld);
    });
    // Sort away-to-near; near-coplanar decals get a slight positive front priority.
    faces.sort((a, b) => a.y - b.y || b.z - a.z);
    C.setTransform(this.pr, 0, 0, this.pr, 0, 0);
    let bg = C.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#cbd6d7");
    bg.addColorStop(1, "#e5eae9");
    C.fillStyle = bg;
    C.fillRect(0, 0, W, H);
    for (const f of faces) {
      let p = f.p;
      if (f.line) {
        C.lineCap = "round";
        C.strokeStyle = "#29323560";
        C.lineWidth = f.line + 1.7;
        C.beginPath();
        C.moveTo(p[0][0], p[0][1] + 0.5);
        for (let q of p.slice(1)) C.lineTo(q[0], q[1] + 0.5);
        C.stroke();
        C.strokeStyle = f.color;
        C.lineWidth = f.line;
        C.stroke();
        C.strokeStyle = "#ffffff45";
        C.lineWidth = Math.max(0.5, f.line * 0.24);
        C.beginPath();
        C.moveTo(p[0][0], p[0][1] - 0.8);
        for (let q of p.slice(1)) C.lineTo(q[0], q[1] - 0.8);
        C.stroke();
        continue;
      }
      if (f.rad) {
        C.fillStyle = f.color;
        if (f.glow) {
          C.shadowColor = f.color;
          C.shadowBlur = 18;
        }
        C.beginPath();
        C.arc(p[0][0], p[0][1], f.rad, 0, Math.PI * 2);
        C.fill();
        C.shadowBlur = 0;
        continue;
      }
      if (f.img) {
        let im = f.img;
        if (!im.width || !im.height) continue;
        const drawTriangle = (a, b, c, flip) => {
          C.save();
          C.globalAlpha = f.opacity;
          C.beginPath();
          C.moveTo(a[0], a[1]);
          C.lineTo(b[0], b[1]);
          C.lineTo(c[0], c[1]);
          C.closePath();
          C.clip();
          if (!flip) {
            C.transform(
              (b[0] - a[0]) / im.width,
              (b[1] - a[1]) / im.width,
              (c[0] - a[0]) / im.height,
              (c[1] - a[1]) / im.height,
              a[0],
              a[1],
            );
          } else {
            C.transform(
              (a[0] - b[0]) / im.width,
              (a[1] - b[1]) / im.width,
              (a[0] - c[0]) / im.height,
              (a[1] - c[1]) / im.height,
              b[0] + c[0] - a[0],
              b[1] + c[1] - a[1],
            );
          }
          C.drawImage(im, 0, 0);
          C.restore();
        };
        drawTriangle(p[0], p[1], p[3], false);
        drawTriangle(p[2], p[3], p[1], true);
        continue;
      }
      C.fillStyle = f.color;
      C.beginPath();
      C.moveTo(p[0][0], p[0][1]);
      for (let q of p.slice(1)) C.lineTo(q[0], q[1]);
      C.closePath();
      C.fill();
    }
  }
}
