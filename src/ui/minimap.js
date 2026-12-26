export class Minimap {
  constructor(canvasElement, world, player) {
    this.canvas = canvasElement;
    this.ctx = this.canvas.getContext("2d");
    this.world = world;
    this.player = player;
    this.size = 180;
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.scale = 0.3; // world units per pixel
  }

  update() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const s = this.size;
    const cx = s / 2;
    const cy = s / 2;

    // Clear
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = "#0f0";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, s, s);

    // Draw rooms
    ctx.fillStyle = "rgba(0, 255, 0, 0.1)";
    for (const room of this.world.rooms) {
      const rx = cx + room.x * this.scale;
      const rz = cy + room.z * this.scale;
      const rw = room.w * this.scale;
      const rd = room.d * this.scale;
      ctx.fillRect(rx - rw/2, rz - rd/2, rw, rd);
    }

    // Draw doors
    ctx.fillStyle = "#0f0";
    for (const door of this.world.doors) {
      const dx = cx + door.position.x * this.scale;
      const dz = cy + door.position.z * this.scale;
      ctx.fillRect(dx - 1, dz - 1, 2, 2);
    }

    // Draw items
    ctx.fillStyle = "#00ff00";
    for (const item of this.world.items) {
      if (item.collected) continue;
      const ix = cx + item.position.x * this.scale;
      const iz = cy + item.position.z * this.scale;
      ctx.fillRect(ix - 1.5, iz - 1.5, 3, 3);
    }

    // Draw extraction point
    if (this.world.extractionPoint) {
      const ex = cx + this.world.extractionPoint.x * this.scale;
      const ez = cy + this.world.extractionPoint.z * this.scale;
      ctx.fillStyle = this.world.generatorActive ? "#0f0" : "#ff0";
      ctx.beginPath();
      ctx.arc(ex, ez, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw player
    const px = cx + this.player.position.x * this.scale;
    const pz = cy + this.player.position.z * this.scale;
    ctx.fillStyle = "#ff0000";
    ctx.beginPath();
    ctx.arc(px, pz, 4, 0, Math.PI * 2);
    ctx.fill();

    // Draw player direction
    ctx.strokeStyle = "#ff0000";
    ctx.lineWidth = 2;
    const dirX = px + Math.sin(this.player.camera.rotation.y) * 8;
    const dirZ = pz + Math.cos(this.player.camera.rotation.y) * 8;
    ctx.beginPath();
    ctx.moveTo(px, pz);
    ctx.lineTo(dirX, dirZ);
    ctx.stroke();

    // Draw robots
    ctx.fillStyle = "#ffff00";
    for (const robot of this.world.robots) {
      if (!robot.position) continue;
      const rx2 = cx + robot.position.x * this.scale;
      const rz2 = cy + robot.position.z * this.scale;
      ctx.beginPath();
      ctx.arc(rx2, rz2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  resize(w, h) {
    this.size = Math.min(w, h);
    this.canvas.width = this.size;
    this.canvas.height = this.size;
  }
}

