import * as T from "three";
import { V } from "./world.js";
export class Director {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.manual = false;
    this.pose = null;
    this.last = "";
    this.overview(true);
  }
  go(pos, target, instant = false) {
    this.pose = { pos, target };
    if (instant || this.reduced) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.camera.updateMatrixWorld();
      this.pose = null;
    }
  }
  overview(instant = false) {
    this.manual = true;
    this.camera.fov = innerWidth < 600 ? 63 : 43;
    this.camera.updateProjectionMatrix();
    this.go(
      innerWidth < 600 ? V(38, 57, 56) : V(16, 32, 39),
      V(-2, 1, 0),
      instant,
    );
    this.last = "wide";
  }
  board() {
    this.manual = true;
    this.camera.fov = innerWidth < 600 ? 61 : 43;
    this.camera.updateProjectionMatrix();
    this.go(innerWidth < 600 ? V(-7, 31, 18) : V(-7, 25, 12), V(-7, 0.8, 4.5));
    this.last = "board";
  }
  oled(center) {
    this.manual = true;
    this.camera.fov = innerWidth < 600 ? 51 : 38;
    this.camera.updateProjectionMatrix();
    this.go(
      center.clone().add(V(0, 2, innerWidth < 600 ? 33 : 21)),
      center.clone(),
    );
    this.last = "oled";
  }
  follow(key, point) {
    if (this.manual || this.reduced || this.last === key) return;
    this.last = key;
    this.camera.fov = innerWidth < 600 ? 57 : 40;
    this.camera.updateProjectionMatrix();
    const d =
      key === "controller"
        ? V(5, 11, 12)
        : key === "oled"
          ? V(1, 3, innerWidth < 600 ? 32 : 22)
          : key === "led"
            ? V(4, 6, 8)
            : V(5, 10, 10);
    this.go(point.clone().add(d), point.clone());
  }
  fault(center) {
    if (this.reduced) return;
    this.manual = true;
    this.go(
      center.clone().add(innerWidth < 600 ? V(12, 39, 48) : V(13, 24, 31)),
      center.clone(),
    );
  }
  stop() {
    this.manual = true;
    this.pose = null;
  }
  step(dt) {
    if (!this.pose) return;
    const a = 1 - Math.exp(-2.5 * dt);
    this.camera.position.lerp(this.pose.pos, a);
    this.controls.target.lerp(this.pose.target, a);
    if (this.camera.position.distanceTo(this.pose.pos) < 0.02) this.pose = null;
  }
}
