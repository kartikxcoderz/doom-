import * as THREE from "three";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";

export class Player {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.controls = new PointerLockControls(camera, domElement);

    this.position = new THREE.Vector3(0, 1.6, 0);
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();

    this.height = 1.6;
    this.crouchHeight = 1.1;
    this.radius = 0.35;
    this.isCrouching = false;
    this.targetHeight = this.height;

    this.speed = 5.0;
    this.sprintSpeed = 9.0;
    this.walkSpeed = 5.0;
    this.jumpForce = 8.0;
    this.gravity = 30.0;
    this.friction = 0.85;

    this.canJump = false;
    this.isGrounded = false;
    this.isMoving = false;

    this.headBob = 0;
    this.headBobSpeed = 8;
    this.headBobAmount = 0.015;

    this.mouseSensitivity = 1.0;
    this.enabled = false;

    this.keys = { w: false, a: false, s: false, d: false, shift: false, space: false, c: false };
  }

  init() {
    this.controls.connect();
    this.camera.position.copy(this.position);
    this._bindInput();
  }

  _bindInput() {
    const onKeyDown = (e) => {
      switch (e.code) {
        case "KeyW": this.keys.w = true; break;
        case "KeyA": this.keys.a = true; break;
        case "KeyS": this.keys.s = true; break;
        case "KeyD": this.keys.d = true; break;
        case "ShiftLeft": case "ShiftRight": this.keys.shift = true; break;
        case "Space": this.keys.space = true; break;
        case "KeyC": this.keys.c = true; break;
      }
    };
    const onKeyUp = (e) => {
      switch (e.code) {
        case "KeyW": this.keys.w = false; break;
        case "KeyA": this.keys.a = false; break;
        case "KeyS": this.keys.s = false; break;
        case "KeyD": this.keys.d = false; break;
        case "ShiftLeft": case "ShiftRight": this.keys.shift = false; break;
        case "Space": this.keys.space = false; break;
        case "KeyC": this.keys.c = false; break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
  }

  lock() { this.controls.lock(); this.enabled = true; }
  unlock() { this.controls.unlock(); this.enabled = false; }

  setCrouch(crouch) {
    if (this.isCrouching === crouch) return;
    this.isCrouching = crouch;
    this.targetHeight = crouch ? this.crouchHeight : this.height;
  }

  update(dt, collider) {
    if (!this.enabled) return;

    this.setCrouch(this.keys.c);
    // Smooth height transition
    const diff = this.targetHeight - this.camera.position.y;
    this.camera.position.y += diff * Math.min(dt * 8, 1);
    this.position.y = this.camera.position.y;

    // Movement input
    this.direction.set(0, 0, 0);
    if (this.keys.w) this.direction.z -= 1;
    if (this.keys.s) this.direction.z += 1;
    if (this.keys.a) this.direction.x -= 1;
    if (this.keys.d) this.direction.x += 1;

    const isRunning = this.keys.shift && (this.keys.w || this.keys.s || this.keys.a || this.keys.d);
    const currentSpeed = isRunning ? this.sprintSpeed : this.walkSpeed;
    this.isMoving = this.direction.lengthSq() > 0;

    if (this.isMoving) {
      this.direction.normalize();
      const move = new THREE.Vector3();
      move.copy(this.camera.controls ? this.camera.controls.getDirection(new THREE.Vector3()) : this.controls.getDirection(new THREE.Vector3()));
      move.y = 0; move.normalize();
      const right = new THREE.Vector3().crossVectors(this.camera.up, move).normalize();

      const moveForward = move.multiplyScalar(-this.direction.z * currentSpeed * dt);
      const moveRight = right.multiplyScalar(this.direction.x * currentSpeed * dt);

      const nextPos = this.position.clone().add(moveForward).add(moveRight);

      // Collision check
      if (!collider || !collider.checkCollision(nextPos, this.radius)) {
        this.position.copy(nextPos);
        this.camera.position.copy(this.position);
        this.camera.position.y = this.position.y; // height handled above
      }

      // Head bob
      if (this.isGrounded) {
        this.headBob += dt * this.headBobSpeed * (isRunning ? 1.5 : 1);
        const bobY = Math.sin(this.headBob) * this.headBobAmount * (isRunning ? 2 : 1);
        const bobX = Math.cos(this.headBob * 2) * this.headBobAmount * 0.5 * (isRunning ? 2 : 1);
        this.camera.position.y += bobY;
        this.camera.position.x += bobX;
      } else {
        this.headBob = 0;
      }
    }

    // Jump
    if (this.keys.space && this.canJump) {
      this.velocity.y = this.jumpForce;
      this.canJump = false;
      this.isGrounded = false;
    }

    // Gravity uses camera/eye height, not the collision sphere radius.
    this.velocity.y -= this.gravity * dt;
    const nextY = this.position.y + this.velocity.y * dt;
    const floorHeight = this.isCrouching ? this.crouchHeight : this.height;

    if (nextY <= floorHeight) {
      this.position.y = floorHeight;
      this.velocity.y = 0;
      this.canJump = true;
      this.isGrounded = true;
    } else {
      this.position.y = nextY;
      this.isGrounded = false;
    }

    this.camera.position.copy(this.position);
  }

  getHeight() { return this.camera.position.y; }
}

