import * as THREE from "three";
import { audio } from "../audio.js";

export class Robot {
  constructor(scene, position, type = "patrol") {
    this.scene = scene;
    this.type = type;
    this.position = position.clone();
    this.radius = 0.5;
    this.height = 1.8;
    this.speed = 2.5;
    this.detectionRange = 8;
    this.fieldOfView = Math.PI / 3;
    this.state = "patrol"; // patrol, chase, search, idle
    this.patrolPoints = [];
    this.currentPatrol = 0;
    this.detectionTimer = 0;
    this.searchPosition = null;
    this.idleTimer = 0;
    this.alerted = false;
    this.mesh = null;
    this.meshGroup = null;
    this._createMesh(type);
    this.meshGroup.position.copy(position);
    scene.add(this.meshGroup);

    // Setup patrol route
    this.patrolPoints = [
      position.clone(),
      position.clone().add(new THREE.Vector3(5, 0, 0)),
      position.clone().add(new THREE.Vector3(5, 0, 5)),
      position.clone().add(new THREE.Vector3(0, 0, 5))
    ];
  }

  _createMesh(type) {
    this.meshGroup = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x444444,
      metalness: 0.9,
      roughness: 0.2,
      emissive: 0x222222,
      emissiveIntensity: 0.3
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });

    // Body
    const bodyGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.2, 16);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.6;
    body.castShadow = true;
    this.meshGroup.add(body);

    // Head
    const headGeo = new THREE.BoxGeometry(0.4, 0.4, 0.4);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.y = 1.4;
    head.castShadow = true;
    this.meshGroup.add(head);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.15, 1.45, 0.25);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.15, 1.45, 0.25);
    this.meshGroup.add(eyeL);
    this.meshGroup.add(eyeR);
    this.eyes = [eyeL, eyeR];

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.7, 12);
    const legL = new THREE.Mesh(legGeo, bodyMat);
    legL.position.set(-0.25, 0.25, 0);
    legL.rotation.z = -0.2;
    const legR = new THREE.Mesh(legGeo, bodyMat);
    legR.position.set(0.25, 0.25, 0);
    legR.rotation.z = 0.2;
    this.meshGroup.add(legL);
    this.meshGroup.add(legR);
    this.legs = [legL, legR];

    // Arms
    const armGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.8, 12);
    const armL = new THREE.Mesh(armGeo, bodyMat);
    armL.position.set(-0.55, 0.9, 0);
    armL.rotation.z = 0.3;
    const armR = new THREE.Mesh(armGeo, bodyMat);
    armR.position.set(0.55, 0.9, 0);
    armR.rotation.z = -0.3;
    this.meshGroup.add(armL);
    this.meshGroup.add(armR);

    this.mesh = this.meshGroup;

    // Detection cone visualization (debug)
    this.detectionCone = new THREE.Mesh(
      new THREE.ConeGeometry(0, 8, 16, 1, 1, false, 0, Math.PI / 3),
      new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.1, side: THREE.DoubleSide })
    );
    this.detectionCone.rotation.x = -Math.PI / 2;
    this.meshGroup.add(this.detectionCone);
    this.detectionCone.visible = false;
  }

  update(dt, player, collisionSys) {
    const playerPos = player.position;
    const dist = this.position.distanceTo(playerPos);

    // Detection
    const canSee = this._canSeePlayer(playerPos, player.camera);
    
    if (canSee) {
      this.state = "chase";
      this.detectionTimer = 0;
      this.alerted = true;
      this.eyes.forEach(e => e.material.emissive.setHex(0xff0000));
    } else if (this.alerted) {
      this.detectionTimer += dt;
      if (this.detectionTimer > 3) {
        this.state = "search";
        this.alerted = false;
        this.eyes.forEach(e => e.material.emissive.setHex(0x440000));
      } else {
        this.state = "idle";
      }
    } else {
      this.state = "patrol";
      this.eyes.forEach(e => e.material.emissive.setHex(0x220000));
    }

    // Movement based on state
    if (this.state === "chase") {
      this._moveTowards(playerPos, dt * 1.5);
      this.idleTimer = 0;
    } else if (this.state === "patrol") {
      this._patrol(dt);
    } else if (this.state === "search") {
      if (this.searchPosition) {
        this._moveTowards(this.searchPosition, dt * 0.8);
        const d = this.position.distanceTo(this.searchPosition);
        if (d < 0.5) this.searchPosition = null;
      } else {
        this.state = "idle";
      }
    } else if (this.state === "idle") {
      this.idleTimer += dt;
      if (this.idleTimer > 5) {
        this.state = "patrol";
        this.alerted = false;
      }
    }

    // Update mesh position
    this.meshGroup.position.copy(this.position);
    this.meshGroup.lookAt(this.position.clone().add(
      new THREE.Vector3(
        Math.sin(Date.now() * 0.002),
        0,
        Math.cos(Date.now() * 0.002)
      )
    ));
    
    // Simple idle animation
    const t = Date.now() * 0.005;
    this.meshGroup.position.y = this.position.y + Math.sin(t) * 0.02;
    
    // Leg animation when moving
    if (this.state === "chase" || this.state === "patrol") {
      const legT = Date.now() * 0.015;
      this.legs[0].rotation.z = -0.2 + Math.sin(legT) * 0.3;
      this.legs[1].rotation.z = 0.2 - Math.sin(legT) * 0.3;
    }

    // Play sounds
    if (this.state === "patrol" && Math.random() < 0.01) {
      audio.playRobotIdle();
    }
  }

  _canSeePlayer(playerPos, camera) {
    const dir = new THREE.Vector3().subVectors(playerPos, this.position).normalize();
    const dist = this.position.distanceTo(playerPos);
    if (dist > this.detectionRange) return false;

    const forward = new THREE.Vector3();
    this.meshGroup.getWorldDirection(forward);

    const dot = forward.dot(dir);
    if (dot < Math.cos(this.fieldOfView / 2)) return false;

    // Raycast check (simple - just distance + angle for now)
    return true;
  }

  _moveTowards(target, dt) {
    const dir = new THREE.Vector3().subVectors(target, this.position);
    dir.y = 0;
    dir.normalize();
    this.position.add(dir.multiplyScalar(this.speed * dt));
  }

  _patrol(dt) {
    const target = this.patrolPoints[this.currentPatrol];
    this._moveTowards(target, dt);
    const d = this.position.distanceTo(target);
    if (d < 0.5) {
      this.currentPatrol = (this.currentPatrol + 1) % this.patrolPoints.length;
    }
  }

  setAlertPosition(pos) {
    this.searchPosition = pos.clone();
    this.state = "search";
  }

  dispose() {
    if (this.meshGroup) this.scene.remove(this.meshGroup);
  }
}

