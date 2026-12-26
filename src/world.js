import * as THREE from "three";
import { collision } from "./collision.js";
import { metalTexture, concreteTexture, neonRedTexture, consoleTexture, glassTexture, createNormalTexture, createAOTex } from "./textures.js";

const TEXTURE_CACHE = {};

export class Room {
  constructor(x, z, w, d, type) {
    this.x = x; this.z = z; this.w = w; this.d = d;
    this.type = type;
    this.mesh = null;
    this.doors = [];
  }
}

export class Door {
  constructor(position, rotation, width, height, scene) {
    this.position = position.clone();
    this.rotation = rotation.clone();
    this.width = width;
    this.height = height;
    this.scene = scene;
    this.isOpen = false;
    this.openProgress = 0;
    this.mesh = null;
    this.frame = null;
    this._create();
  }

  _create() {
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x333333,
      metalness: 0.8,
      roughness: 0.2,
      map: metalTexture(0x333333, 512, 512),
      normalMap: createNormalTexture(256, 256)
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x222222,
      metalness: 0.9,
      roughness: 0.1
    });

    this.frame = new THREE.Group();
    const frameGeo = new THREE.BoxGeometry(this.width + 0.2, this.height + 0.2, 0.1);
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    this.frame.add(frameMesh);

    this.mesh = new THREE.Group();
    const doorGeo = new THREE.BoxGeometry(this.width, this.height, 0.05);
    const doorMesh = new THREE.Mesh(doorGeo, doorMat);
    doorMesh.position.y = 0;
    this.mesh.add(doorMesh);

    const container = new THREE.Group();
    container.position.copy(this.position);
    container.rotation.copy(this.rotation);
    container.add(this.frame);
    container.add(this.mesh);

    this.frame.position.z = -0.08;
    this.mesh.position.z = 0;

    this.scene.add(container);
    this.container = container;
  }

  open() {
    this.isOpen = true;
  }

  close() {
    this.isOpen = false;
  }

  update(dt) {
    const target = this.isOpen ? -1.5 : 0;
    this.openProgress += (target - this.openProgress) * dt * 5;
    this.mesh.position.z = this.openProgress;
  }
}

export class World {
  constructor(scene, audio) {
    this.scene = scene;
    this.audio = audio;
    this.rooms = [];
    this.doors = [];
    this.items = [];
    this.robots = [];
    this.extractionPoint = null;
    this.checkpoint = null;
    this.generatorActive = false;
  }

  generate() {
    // Create floor
    const floorGeo = new THREE.PlaneGeometry(200, 200);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x555555,
      metalness: 0.2,
      roughness: 0.8,
      map: concreteTexture(0x555555, 1024, 1024),
      normalMap: createNormalTexture(256, 256),
      aoMap: createAOTex(256, 256)
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    collision.floorY = 0;

    // Create main corridor
    this._createCorridor(-20, -10, 60, 8);
    this._createRoom(-10, 10, 18, 18, "laboratory");
    this._createRoom(20, 10, 18, 18, "storage");
    this._createRoom(-10, -30, 20, 20, "security");
    this._createRoom(30, -30, 20, 20, "reactor");
    this._createRoom(-30, -30, 15, 15, "maintenance");

    // Connect rooms with doors
    this._addDoor(-1, 6, 0, Math.PI, "corridor-lab"); // corridor to lab
    this._addDoor(29, 6, 0, Math.PI, "corridor-storage"); // corridor to storage
    this._addDoor(-20, -10, 0, Math.PI / 2, "corridor-security"); // corridor to security
    this._addDoor(39, -20, 0, Math.PI / 2, "corridor-reactor"); // corridor to reactor
    this._addDoor(-30, -20, 0, Math.PI / 2, "corridor-maintenance"); // corridor to maintenance

    // Create walls around rooms
    this._createRoomWalls();

    // Add items
    this._spawnItem({ x: 0, y: 0.5, z: 0 }, "energy_cell");
    this._spawnItem({ x: 10, y: 0.5, z: 0 }, "access_card_red");
    this._spawnItem({ x: -20, y: 0.5, z: -20 }, "access_card_blue");

    // Extraction point
    this.extractionPoint = { x: 30, y: 0.5, z: -30, active: false };
    const extGeo = new THREE.RingGeometry(0.5, 1, 32);
    const extMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, side: THREE.DoubleSide });
    const extMesh = new THREE.Mesh(extGeo, extMat);
    extMesh.position.set(this.extractionPoint.x, this.extractionPoint.y + 0.01, this.extractionPoint.z);
    extMesh.rotation.x = -Math.PI / 2;
    this.scene.add(extMesh);
    this.extractionMesh = extMesh;

    // Generator
    this._spawnGenerator();

    // Carve door openings in walls: remove wall AABBs overlapping door centers
    const doorCenters = this.doors.map(d => d.position);
    collision.walls = collision.walls.filter(w => {
      for (const dc of doorCenters) {
        if (dc.x >= w.min.x - 0.5 && dc.x <= w.max.x + 0.5 &&
            dc.z >= w.min.z - 0.5 && dc.z <= w.max.z + 0.5) {
          return false;
        }
      }
      return true;
    });

    // Lighting
    this._setupLighting();

    // Fog
    this.scene.fog = new THREE.FogExp2(0x000000, 0.03);
  }

  _createRoom(x, z, w, d, type) {
    const room = new Room(x, z, w, d, type);
    const ceilingGeo = new THREE.PlaneGeometry(w, d);
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0x333333,
      metalness: 0.5,
      roughness: 0.5,
      map: metalTexture(0x333333)
    });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.set(x, 4, z);
    ceiling.rotation.x = -Math.PI / 2;
    ceiling.receiveShadow = true;
    this.scene.add(ceiling);
    room.ceiling = ceiling;

    // Walls (four sides)
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x555555,
      metalness: 0.6,
      roughness: 0.4,
      map: metalTexture(0x555555),
      normalMap: createNormalTexture(256, 256)
    });

    // North wall
    const nGeo = new THREE.BoxGeometry(w, 4, 0.2);
    const nMesh = new THREE.Mesh(nGeo, wallMat);
    nMesh.position.set(x, 2, z - d / 2 - 0.1);
    nMesh.receiveShadow = true;
    this.scene.add(nMesh);
    collision.addWall(
      new THREE.Vector3(x - w/2 - 0.2, 0, z - d/2 - 0.3),
      new THREE.Vector3(x + w/2 + 0.2, 4, z - d/2 + 0.1)
    );

    // South wall
    const sGeo = new THREE.BoxGeometry(w, 4, 0.2);
    const sMesh = new THREE.Mesh(sGeo, wallMat);
    sMesh.position.set(x, 2, z + d / 2 + 0.1);
    sMesh.receiveShadow = true;
    this.scene.add(sMesh);
    collision.addWall(
      new THREE.Vector3(x - w/2 - 0.2, 0, z + d/2 - 0.1),
      new THREE.Vector3(x + w/2 + 0.2, 4, z + d/2 + 0.3)
    );

    // East wall
    const eGeo = new THREE.BoxGeometry(0.2, 4, d);
    const eMesh = new THREE.Mesh(eGeo, wallMat);
    eMesh.position.set(x + w / 2 + 0.1, 2, z);
    eMesh.receiveShadow = true;
    this.scene.add(eMesh);
    collision.addWall(
      new THREE.Vector3(x + w/2 - 0.1, 0, z - d/2 - 0.2),
      new THREE.Vector3(x + w/2 + 0.3, 4, z + d/2 + 0.2)
    );

    // West wall
    const wGeo = new THREE.BoxGeometry(0.2, 4, d);
    const wMesh = new THREE.Mesh(wGeo, wallMat);
    wMesh.position.set(x - w / 2 - 0.1, 2, z);
    wMesh.receiveShadow = true;
    this.scene.add(wMesh);
    collision.addWall(
      new THREE.Vector3(x - w/2 - 0.3, 0, z - d/2 - 0.2),
      new THREE.Vector3(x - w/2 + 0.1, 4, z + d/2 + 0.2)
    );

    this.rooms.push(room);
    return room;
  }

  _createCorridor(x, z, w, d) {
    this._createRoom(x, z, w, d, "corridor");
  }

  _createRoomWalls() {
    // Walls are already created in _createRoom
  }

  _addDoor(x, z, yRot, type) {
    const door = new Door(
      new THREE.Vector3(x, 1, z),
      new THREE.Euler(0, yRot, 0),
      2, 3, this.scene
    );
    this.doors.push(door);
    collision.addDoor(
      new THREE.Vector3(x - 1, 0, z - 0.6),
      new THREE.Vector3(x + 1, 3, z + 0.6),
      door
    );
    return door;
  }

  _spawnGenerator() {
    const genGroup = new THREE.Group();
    genGroup.position.set(-5, 0, -10);
    const bodyGeo = new THREE.BoxGeometry(3, 2.5, 3);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x222222,
      metalness: 0.9,
      roughness: 0.1,
      map: metalTexture(0x222222)
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    genGroup.add(body);

    const consoleGeo = new THREE.BoxGeometry(2, 0.5, 2);
    const consoleMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0x00ff00,
      emissiveIntensity: 0.5,
      map: consoleTexture(512, 256)
    });
    const con = new THREE.Mesh(consoleGeo, consoleMat);
    con.position.y = 1.4;
    genGroup.add(con);

    this.scene.add(genGroup);
    this.generator = genGroup;
    this.generatorMesh = con;
    this.generatorActive = false;

    collision.addWall(
      new THREE.Vector3(-6.5, 0, -11.5),
      new THREE.Vector3(-3.5, 2.5, -8.5)
    );
  }

  _spawnItem(position, type) {
    const item = { type, position: position.clone ? position.clone() : new THREE.Vector3(position.x, position.y, position.z), collected: false };
    let mesh;
    if (type === "energy_cell") {
      const geo = new THREE.CylinderGeometry(0.3, 0.3, 0.6, 16);
      const mat = new THREE.MeshStandardMaterial({ color: 0x00ff00, emissive: 0x00ff00, emissiveIntensity: 1 });
      mesh = new THREE.Mesh(geo, mat);
    } else if (type === "access_card_red") {
      const geo = new THREE.BoxGeometry(0.2, 0.4, 0.05);
      const mat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1 });
      mesh = new THREE.Mesh(geo, mat);
    } else {
      const geo = new THREE.BoxGeometry(0.2, 0.4, 0.05);
      const mat = new THREE.MeshStandardMaterial({ color: 0x0000ff, emissive: 0x0000ff, emissiveIntensity: 1 });
      mesh = new THREE.Mesh(geo, mat);
    }
    mesh.position.copy(item.position);
    mesh.position.y += 0.5;
    mesh.castShadow = true;
    this.scene.add(mesh);
    item.mesh = mesh;
    this.items.push(item);
  }

  _setupLighting() {
    const ambient = new THREE.AmbientLight(0x404040, 0.4);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(50, 80, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 200;
    dirLight.shadow.camera.left = -100;
    dirLight.shadow.camera.right = 100;
    dirLight.shadow.camera.top = 100;
    dirLight.shadow.camera.bottom = -100;
    this.scene.add(dirLight);
    this.dirLight = dirLight;

    // Red emergency lights
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xff0000, 0.5, 15);
      light.position.set(-10 + i * 10, 3, -20 + i * 10);
      this.scene.add(light);
    }

    // White corridor lights
    for (let i = 0; i < 6; i++) {
      const light = new THREE.PointLight(0xffffff, 0.6, 20);
      light.position.set(-15 + i * 10, 3, 0);
      this.scene.add(light);
    }
  }

  update(dt) {
    for (const door of this.doors) {
      door.update(dt);
    }
    // Pulse extraction point
    if (this.extractionMesh) {
      const t = Date.now() * 0.002;
      this.extractionMesh.material.emissiveIntensity = 1 + Math.sin(t) * 0.5;
      this.extractionMesh.rotation.y = t;
    }
    // Pulse generator
    if (this.generatorMesh && this.generatorActive) {
      const t = Date.now() * 0.003;
      this.generatorMesh.material.emissiveIntensity = 0.5 + Math.sin(t) * 0.3;
    }
  }

  checkItemPickup(playerPos) {
    for (const item of this.items) {
      if (item.collected) continue;
      const d = playerPos.distanceTo(item.position);
      if (d < 1.5) {
        item.collected = true;
        item.mesh.visible = false;
        this.audio.playCollect();
        return item.type;
      }
    }
    return null;
  }

  checkDoorInteraction(playerPos, interactRange = 2.5) {
    for (const door of this.doors) {
      const d = playerPos.distanceTo(door.position);
      if (d < interactRange) {
        door.isOpen = !door.isOpen;
        this.audio.playDoorOpen();
        return door;
      }
    }
    return null;
  }

  checkExtraction(playerPos) {
    if (!this.extractionPoint) return false;
    const d = playerPos.distanceTo(new THREE.Vector3(this.extractionPoint.x, this.extractionPoint.y, this.extractionPoint.z));
    return d < 2 && this.generatorActive;
  }
}

export let worldInstance = null;
