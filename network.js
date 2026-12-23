// Educational patch panel. Both sockets of each channel share a node.
export class Panel {
  power = false;
  tripped = false;
  deadline = null;
  plugs = new Map();
  get channels() {
    return [...this.plugs]
      .filter(([id, port]) => Math.floor(port / 2) === id)
      .map(([id]) => id);
  }
  get fault() {
    if (this.tripped) return "FUSE OPEN";
    if (!this.power) return "";
    if ([...this.plugs.values()].includes(16)) return "OVERLOAD";
    if (this.channels.length < this.plugs.size) return "CHANNEL MISMATCH";
    return "";
  }
  update(now) {
    if (this.fault !== "OVERLOAD") this.deadline = null;
    else if (this.deadline === null) this.deadline = now + 4000;
    else if (now >= this.deadline) {
      this.power = false;
      this.tripped = true;
      this.deadline = null;
    }
  }
  plug(id, port, now) {
    this.update(now);
    if (
      !Number.isInteger(id) ||
      id < 0 ||
      id >= 8 ||
      !Number.isInteger(port) ||
      port < 0 ||
      port > 16
    )
      return false;
    for (const [other, used] of this.plugs)
      if (other !== id && port === used) return false;
    this.plugs.delete(id);
    this.plugs.set(id, port);
    this.update(now);
    return true;
  }
  remove(id, now) {
    this.update(now);
    this.plugs.delete(id);
    this.update(now);
  }
  toggle(now) {
    this.update(now);
    if (!this.tripped) this.power = !this.power;
    this.update(now);
  }
  reset() {
    this.plugs.clear();
    this.power = false;
    this.tripped = false;
    this.deadline = null;
  }
}
export const level = (n) => (n < 250 ? "LOW" : n < 500 ? "MODERATE" : "HIGH");
