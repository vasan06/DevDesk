import * as T from "three";
export class OLED {
  constructor(categories) {
    this.categories = categories;
    this.canvas = document.createElement("canvas");
    this.canvas.width = 1536;
    this.canvas.height = 768;
    this.ctx = this.canvas.getContext("2d");
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.power = false;
    this.channel = 0;
    this.page = 0;
    this.connected = false;
    this.input = 38;
    this.mode = "idle";
    this.draw();
  }
  wrap(text, x, y, w, line = 48) {
    const c = this.ctx;
    let s = "";
    for (const t of text.split(" ")) {
      if (c.measureText(s + t).width > w) {
        c.fillText(s, x, y);
        y += line;
        s = t + " ";
      } else s += t + " ";
    }
    c.fillText(s, x, y);
    return y + line;
  }
  draw(now = 0, remaining = 5) {
    const c = this.ctx;
    c.fillStyle = "#031210";
    c.fillRect(0, 0, 1536, 768);
    c.font = "20px monospace";
    c.fillStyle = "#537f6a";
    c.fillText("DEVDESK / CIRCUIT WORLD", 62, 51);
    c.textAlign = "right";
    c.fillText(
      this.mode === "countdown"
        ? "SIM / OVERLOAD"
        : this.power
          ? "5.0 V  •  ONLINE"
          : "STANDBY",
      1474,
      51,
    );
    c.textAlign = "left";
    c.fillStyle = "#1d3e31";
    c.fillRect(62, 77, 1412, 2);
    if (this.mode === "countdown") {
      c.fillStyle = "#f2a065";
      c.font = "24px monospace";
      c.fillText("WRONG PORT / OVERLOAD", 62, 145);
      c.font = "600 240px monospace";
      c.textAlign = "center";
      c.fillText(remaining.toFixed(1), 768, 428);
      c.textAlign = "left";
      c.font = "27px monospace";
      c.fillText("REMOVE THE LEAD OR PATCH THE LIT STRIP", 62, 562);
      c.fillStyle = "#d9804e";
      c.fillRect(62, 640, 1412 * (1 - remaining / 5), 9);
    } else if (this.mode === "exploded") {
      c.fillStyle = "#e6bd7c";
      c.font = "54px monospace";
      c.fillText("REASSEMBLING", 62, 348);
      c.font = "25px monospace";
      c.fillText("RESTORING THE WORKBENCH…", 62, 425);
    } else if (!this.power) {
      c.fillStyle = "#bbf6ce";
      c.font = "500 65px system-ui";
      c.fillText("KEERTHIVASAN R", 62, 245);
      c.font = "30px system-ui";
      c.fillText("Building what I find missing.", 62, 314);
      c.fillStyle = "#709a7c";
      c.font = "24px monospace";
      c.fillText("FLIP THE METAL SWITCH TO BEGIN", 62, 500);
    } else if (!this.connected) {
      const cat = this.categories[this.channel];
      c.fillStyle = cat.color;
      c.font = "24px monospace";
      c.fillText(cat.label.toUpperCase(), 62, 156);
      c.fillStyle = "#b7eccc";
      c.font = "54px system-ui";
      c.fillText("Make the connection.", 62, 301);
      c.fillStyle = "#6d997e";
      c.font = "27px monospace";
      c.fillText("PATCH A FREE HOLE ON THE LIT STRIP", 62, 412);
      c.font = "22px monospace";
      c.fillText("TOUCH A COLORED SOCKET TO CHANGE SECTION", 62, 477);
    } else {
      const cat = this.categories[this.channel],
        p = cat.pages[this.page];
      c.fillStyle = cat.color;
      c.font = "23px monospace";
      c.fillText(cat.code, 62, 139);
      c.font = "500 48px system-ui";
      c.fillStyle = "#c8f4d5";
      let y = this.wrap(p.heading, 62, 224, 1412, 55);
      c.font = "20px monospace";
      c.fillStyle = cat.color;
      c.fillText(p.sub, 62, y + 11);
      c.font = "29px system-ui";
      c.fillStyle = "#9ed2b1";
      y += 83;
      for (const text of p.lines) y = this.wrap(text, 62, y, 1412, 43);
      c.font = "20px monospace";
      c.fillStyle = "#527e64";
      c.fillText("INPUT " + this.input + "% / LIVE", 62, 678);
      c.textAlign = "right";
      c.fillText(`${this.page + 1} / ${cat.pages.length}   NEXT →`, 1474, 678);
      c.textAlign = "left";
    }
    if (this.mode !== "countdown") {
      c.strokeStyle = this.connected ? "#65d29a" : "#284c39";
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < 1412; i += 4) {
        const y =
          717 +
          (this.connected
            ? (Math.sin(i * 0.023 + now * 0.002) * 9 * this.input) / 100
            : 0);
        i ? c.lineTo(62 + i, y) : c.moveTo(62, y);
      }
      c.stroke();
    }
    this.texture.needsUpdate = true;
  }
}
