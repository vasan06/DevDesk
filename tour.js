import * as T from "three";
export function tour(camera, stops, reduced) {
  let index = 0,
    orbit = 0,
    tilt = 0,
    zoom = 1;
  const focus = new T.Vector3(),
    dir = new T.Vector3();
  let distance = 0,
    elevation = 1.42,
    angle = 0;
  const select = (n) => {
    index = T.MathUtils.clamp(n, 0, stops.length - 1);
    orbit = tilt = 0;
    zoom = 1;
  };
  return {
    get index() {
      return index;
    },
    select,
    advance(delta) {
      select(index + delta);
    },
    orbit(dx, dy) {
      orbit -= dx * 0.006;
      tilt = T.MathUtils.clamp(tilt + dy * 0.006, -0.65, 0.4);
    },
    zoom(f) {
      zoom = T.MathUtils.clamp(zoom * f, 0.56, 1.55);
    },
    update(dt) {
      const [node, width, height, pitch, yaw, offset] = stops[index];
      const dest = node.position.clone().add(offset || new T.Vector3());
      const k = reduced || !distance ? 1 : 1 - Math.exp(-dt * 5);
      focus.lerp(dest, k);
      const fov = index === 0 ? 41 : index === stops.length - 1 ? 32 : 36;
      camera.fov += (fov - camera.fov) * k;
      camera.updateProjectionMatrix();
      const size =
        Math.max(width / camera.aspect, height) /
        (2 * Math.tan((camera.fov * Math.PI) / 360));
      distance += (size * zoom - distance) * k;
      elevation +=
        (T.MathUtils.clamp(pitch + tilt, 0.55, 1.55) - elevation) * k;
      angle += (yaw + orbit - angle) * k;
      dir.set(
        Math.sin(angle) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(angle) * Math.cos(elevation),
      );
      camera.position.copy(focus).addScaledVector(dir, distance);
      camera.position.y = Math.max(2.35, camera.position.y);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
    },
  };
}
