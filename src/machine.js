export class FaultMachine {
  constructor() {
    this.mode = "idle";
    this.started = 0;
  }
  wrong(now) {
    if (this.mode === "idle" || this.mode === "active") {
      this.mode = "countdown";
      this.started = now;
      return true;
    }
    return false;
  }
  correct() {
    if (this.mode === "countdown" || this.mode === "idle") {
      this.mode = "active";
      return true;
    }
    return this.mode === "active";
  }
  cancel() {
    if (this.mode !== "exploded") this.mode = "idle";
  }
  tick(now) {
    if (this.mode === "countdown" && now - this.started >= 5000) {
      this.mode = "exploded";
      this.explodedAt = this.started + 5000;
      return "explode";
    }
    if (this.mode === "exploded" && now - this.explodedAt >= 5000) {
      this.mode = "idle";
      return "reset";
    }
    return null;
  }
  remaining(now) {
    return this.mode === "countdown"
      ? Math.max(0, (5000 - now + this.started) / 1000)
      : 0;
  }
  elapsed(now) {
    return this.mode === "exploded" ? (now - this.explodedAt) / 1000 : 0;
  }
}
