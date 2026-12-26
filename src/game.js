import * as THREE from "three";
import { World } from "./world.js";
import { Player } from "./player.js";
import { CollisionSystem, collision } from "./collision.js";
import { Robot } from "./entities/robot.js";
import { AudioSystem, audio } from "./audio.js";
import { Minimap } from "./ui/minimap.js";

export class Game {
  constructor() {
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.world = null;
    this.player = null;
    this.minimap = null;
    this.robots = [];
    this.clock = new THREE.Clock();
    this.running = false;
    this.paused = false;
    this.frameHandle = 0;
    this.initialized = false;
    this.settings = { graphics: "medium", sensitivity: 1.0, volume: 0.7 };
    this.state = "menu";
    this.stats = { energy: 100, health: 100, cards: [], objective: "Explore the facility" };
  }

  init() {
    if (this.initialized) return;
    try {
      this._setupRenderer();
      this._setupScene();
      this._setupCamera();
      this._bindUI();
      this._loadSettings();
      this._showMenu();
      this.initialized = true;
      this.renderer.setAnimationLoop(null);
      this.renderer.render(this.scene, this.camera);
    } catch (error) {
      console.error("Game initialization failed:", error);
      this._showFatalError(error);
    }
  }

  _showFatalError(error) {
    const message = document.getElementById("loading-text");
    const screen = document.getElementById("loading-screen");
    if (screen) screen.classList.remove("hidden");
    if (message) message.textContent = `Startup failed: ${error?.message || error}. Check WebGL support and reload.`;
  }

  _setupRenderer() {
    const container = document.getElementById("canvas-container") || document.body;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: false
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    window.addEventListener("resize", () => {
      this.camera && this.camera.aspect && (this.camera.aspect = window.innerWidth / window.innerHeight);
      this.camera && this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050505);
    this.scene.fog = new THREE.FogExp2(0x000000, 0.03);
  }

  _setupCamera() {
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.6, 0);
    this.player = new Player(this.camera, this.renderer.domElement);
    this.player.init();
  }

  _bindUI() {
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
    bind("btn-new-game", () => this.startGame());
    bind("btn-continue", () => this.continueGame());
    bind("btn-settings", () => this.showSettings());
    bind("btn-controls", () => this.showControls());
    bind("btn-exit", () => { if (window.close) window.close(); });
    bind("btn-resume", () => this.resumeGame());
    bind("btn-settings-pause", () => this.showSettings());
    bind("btn-restart", () => this.restartGame());
    bind("btn-main-menu", () => this.showMenu());
    bind("btn-back-settings", () => this.hideSettings());
    bind("btn-back-controls", () => this.hideControls());

    const quality = document.getElementById("graphics-quality");
    if (quality) {
      quality.value = this.settings.graphics;
      quality.addEventListener("change", () => {
        this.settings.graphics = quality.value;
        const scale = quality.value === "low" ? 0.8 : quality.value === "high" ? 1.25 : 1;
        this.renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1) * scale, 1.5));
        this.renderer.shadowMap.enabled = quality.value === "high";
        this._saveSettings();
      });
    }
    const sensitivity = document.getElementById("mouse-sensitivity");
    if (sensitivity) {
      sensitivity.value = String(this.settings.sensitivity);
      sensitivity.addEventListener("input", () => {
        this.settings.sensitivity = Number(sensitivity.value);
        this.player.mouseSensitivity = this.settings.sensitivity;
        this._saveSettings();
      });
    }

    const canvas = document.getElementById("minimap-canvas");
    if (canvas) this.minimapCanvas = canvas;

    this.renderer.domElement.addEventListener("click", () => {
      if (this.running && !this.paused) this.player.lock();
    });

    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape" && this.running) {
        if (this.paused) this.resumeGame(); else this.pauseGame();
      }
      if (e.code === "KeyE" && this.running && !this.paused) {
        const picked = this.world.checkItemPickup(this.player.position);
        if (picked) this._onPickup(picked);
        const door = this.world.checkDoorInteraction(this.player.position);
        if (door) this._onDoor(door);
        if (this.world.checkExtraction(this.player.position)) this._onExtraction();
      }
      if (e.code === "KeyG" && this.running && !this.paused) {
        if (this.player.position.distanceTo(new THREE.Vector3(-5, 1, -10)) < 3) {
          this.world.generatorActive = true;
          audio.playGenerator();
          this._setObjective("Reach extraction point");
        }
      }
    });
  }

  _loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem("doom3d-settings") || "{}");
      if (s.graphics) this.settings.graphics = s.graphics;
      if (typeof s.sensitivity === "number") { this.settings.sensitivity = s.sensitivity; this.player.mouseSensitivity = s.sensitivity; }
      if (typeof s.volume === "number") { this.settings.volume = s.volume; audio.setMasterVolume(s.volume); }
    } catch (e) {}
  }

  _saveSettings() {
    localStorage.setItem("doom3d-settings", JSON.stringify(this.settings));
  }

  _showMenu() {
    this.state = "menu";
    document.getElementById("main-menu")?.classList.remove("hidden");
    document.getElementById("pause-menu")?.classList.add("hidden");
    document.getElementById("settings-panel")?.classList.add("hidden");
    document.getElementById("controls-panel")?.classList.add("hidden");
    document.getElementById("hud")?.classList.add("hidden");
  }

  showMenu() {
    this.running = false;
    this.paused = false;
    if (this.frameHandle) cancelAnimationFrame(this.frameHandle);
    this.frameHandle = 0;
    this.player?.unlock();
    audio.stopAmbience?.();
    this._showMenu();
  }

  showSettings() { document.getElementById("settings-panel")?.classList.remove("hidden"); }
  hideSettings() { document.getElementById("settings-panel")?.classList.add("hidden"); }
  showControls() { document.getElementById("controls-panel")?.classList.remove("hidden"); }
  hideControls() { document.getElementById("controls-panel")?.classList.add("hidden"); }

  startGame() {
    if (this.running) return;
    const loading = document.getElementById("loading-screen");
    const loadingText = document.getElementById("loading-text");
    loadingText && (loadingText.textContent = "Building procedural level...");
    loading?.classList.remove("hidden");
    document.getElementById("main-menu")?.classList.add("hidden");
    try {
      this._initWorld();
      document.getElementById("hud")?.classList.remove("hidden");
      this.running = true;
      this.paused = false;
      this.state = "playing";
      try { audio.init(); audio.resume(); audio.startAmbience(); } catch (audioError) {
        console.warn("Audio unavailable; continuing silently.", audioError);
      }
      loading?.classList.add("hidden");
      this.player.lock();
      this.clock.start();
      this._loop();
    } catch (error) {
      this.running = false;
      console.error("Level startup failed:", error);
      if (loadingText) loadingText.textContent = `Level startup failed: ${error?.message || error}. Reload and try again.`;
      loading?.classList.remove("hidden");
    }
  }

  continueGame() {
    const save = localStorage.getItem("doom3d-save");
    if (save) {
      try {
        const data = JSON.parse(save);
        this.startGame();
        if (data.position) this.player.position.set(data.position.x, data.position.y, data.position.z);
        if (typeof data.generatorActive === "boolean") this.world.generatorActive = data.generatorActive;
      } catch (e) { this.startGame(); }
    } else {
      this.startGame();
    }
  }

  pauseGame() {
    this.paused = true;
    this.player.unlock();
    document.getElementById("pause-menu")?.classList.remove("hidden");
  }

  resumeGame() {
    this.paused = false;
    document.getElementById("pause-menu")?.classList.add("hidden");
    this.player.lock();
  }

  restartGame() {
    this.running = false;
    if (this.frameHandle) cancelAnimationFrame(this.frameHandle);
    this.frameHandle = 0;
    this._disposeWorld();
    this.startGame();
  }

  _initWorld() {
    this.world = new World(this.scene, audio);
    this.world.generate();
    // Add robots
    this.robots = [
      new Robot(this.scene, new THREE.Vector3(5, 0, -5)),
      new Robot(this.scene, new THREE.Vector3(-5, 0, 5))
    ];
    this.world.robots = this.robots;
    for (const r of this.robots) collision.addEntity(r);
    // Minimap
    const canvas = document.getElementById("minimap-canvas");
    if (canvas) this.minimap = new Minimap(canvas, this.world, this.player);
    // Set player start
    this.player.position.set(0, 1.6, 0);
    this.player.camera.position.copy(this.player.position);
  }

  _disposeWorld() {
    if (this.world) {
      const keep = new Set([this.camera]);
      for (const child of [...this.scene.children]) {
        if (keep.has(child)) continue;
        this.scene.remove(child);
        child.traverse?.((node) => {
          node.geometry?.dispose?.();
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose?.());
          else node.material?.dispose?.();
        });
      }
    }
    this.world = null;
    this.minimap = null;
    this.robots = [];
    collision.walls = [];
    collision.doors = [];
    collision.entities = [];
  }

  _loop() {
    if (!this.running) return;
    this.frameHandle = requestAnimationFrame(() => this._loop());
    if (this.paused) { this.renderer.render(this.scene, this.camera); return; }
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.player.update(dt, collision);
    this.world.update(dt);
    for (const r of this.robots) r.update(dt, this.player, collision);
    // Item pickup proximity prompt
    const nearItem = this.world.items.find(i => !i.collected && i.position.distanceTo(this.player.position) < 2);
    const prompt = document.getElementById("interact-prompt");
    if (prompt) prompt.style.display = nearItem ? "block" : "none";
    if (this.minimap) this.minimap.update();
    this._updateHUD();
    this.renderer.render(this.scene, this.camera);
  }

  _onPickup(type) {
    audio.playCollect();
    if (type === "energy_cell") { this.stats.energy = Math.min(100, this.stats.energy + 25); }
    else if (type.startsWith("access_card")) { this.stats.cards.push(type); }
    this._setObjective("Generator offline - find and activate");
    this._saveProgress();
  }

  _onDoor(door) {
    audio.playDoorOpen();
  }

  _onExtraction() {
    audio.playExtraction();
    this._setObjective("EXTRACTED - Mission Complete");
    this.stats.health = 100;
    this._saveProgress();
    setTimeout(() => { this.showMenu(); }, 3000);
  }

  _setObjective(text) {
    const el = document.getElementById("objective-text");
    if (el) el.textContent = text;
    const sub = document.getElementById("objective-sub");
    if (sub) sub.textContent = "";
  }

  _updateHUD() {
    const hf = document.getElementById("health-fill");
    const hv = document.getElementById("health-value");
    if (hf) hf.style.width = this.stats.health + "%";
    if (hv) hv.textContent = Math.round(this.stats.health);
    const ef = document.getElementById("energy-fill");
    const ev = document.getElementById("energy-value");
    if (ef) ef.style.width = this.stats.energy + "%";
    if (ev) ev.textContent = Math.round(this.stats.energy);
    const cl = document.getElementById("cards-list");
    if (cl) cl.textContent = this.stats.cards.length ? this.stats.cards.join(", ") : "None";
  }

  _saveProgress() {
    localStorage.setItem("doom3d-save", JSON.stringify({
      position: { x: this.player.position.x, y: this.player.position.y, z: this.player.position.z },
      generatorActive: this.world.generatorActive,
      cards: this.stats.cards,
      energy: this.stats.energy
    }));
  }
}