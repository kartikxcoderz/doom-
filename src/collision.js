import * as THREE from "three";

export class CollisionSystem {
  constructor() {
    this.walls = [];
    this.doors = [];
    this.entities = [];
    this.floorY = 0;
    this.floorHeight = 0.1;
  }

  addWall(min, max) {
    this.walls.push({ min, max });
  }

  addDoor(min, max, door) {
    this.doors.push({ min, max, door });
  }

  addEntity(entity) {
    this.entities.push(entity);
  }

  checkCollision(position, radius) {
    // Check walls
    for (const w of this.walls) {
      if (this._aabbSphereIntersect(w.min, w.max, position, radius)) return true;
    }
    // Check closed doors
    for (const d of this.doors) {
      if (!d.door || d.door.isOpen) continue;
      if (this._aabbSphereIntersect(d.min, d.max, position, radius)) return true;
    }
    // Check entities (robots)
    for (const e of this.entities) {
      if (!e.mesh) continue;
      const d = position.distanceTo(e.mesh.position);
      if (d < radius + e.radius) return true;
    }
    return false;
  }

  checkGround(position, radius) {
    // Simple floor check - return true if near floor
    return position.y <= this.floorY + radius + 0.05;
  }

  _aabbSphereIntersect(min, max, center, radius) {
    const clamped = new THREE.Vector3(
      Math.max(min.x, Math.min(max.x, center.x)),
      Math.max(min.y, Math.min(max.y, center.y)),
      Math.max(min.z, Math.min(max.z, center.z))
    );
    const dist = clamped.distanceTo(center);
    return dist < radius;
  }

  getWallNear(position, radius) {
    for (const w of this.walls) {
      if (this._aabbSphereIntersect(w.min, w.max, position, radius)) return w;
    }
    return null;
  }
}

export const collision = new CollisionSystem();
