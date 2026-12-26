import * as THREE from "three";

const textureCache = new Map();
export function createCanvasTexture(draw, w = 512, h = 512) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function noiseTexture(w, h, seed, scale = 1) {
  return createCanvasTexture((ctx) => {
    const id = ctx.createImageData(w, h);
    const d = id.data;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.floor(rnd() * 255);
      d[i] = v; d[i+1] = v; d[i+2] = v; d[i+3] = 255;
    }
    ctx.putImageData(id, 0, 0);
  }, w, h);
}

function build_metalTexture(color = 0x444444, w = 512, h = 512) {
  return createCanvasTexture((ctx, w, h) => {
    // Base
    ctx.fillStyle = "#" + color.toString(16).padStart(6, "0");
    ctx.fillRect(0, 0, w, h);
    // Noise
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = "rgba(255,255,255," + (Math.random() * 0.05) + ")";
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    // Panels
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 3;
    for (let y = 0; y < h; y += h / 4) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x < w; x += w / 4) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    // Highlights
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h); ctx.stroke();
  }, w, h);
}

function build_concreteTexture(color = 0x666666, w = 512, h = 512) {
  return createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#" + color.toString(16).padStart(6, "0");
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8000; i++) {
      const v = 150 + Math.random() * 60;
      ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
    ctx.strokeStyle = "rgba(0,0,0,0.15)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
  }, w, h);
}

function build_neonRedTexture(w = 512, h = 512) {
  return createCanvasTexture((ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "#ff0000");
    grad.addColorStop(0.4, "#440000");
    grad.addColorStop(1, "#000000");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#ff0000";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, w - 40, h - 40);
    ctx.strokeRect(40, 40, w - 80, h - 80);
  }, w, h);
}

function build_consoleTexture(w = 512, h = 256) {
  return createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#00ff00";
    ctx.font = "bold 24px monospace";
    ctx.fillText("SYS > ONLINE", 30, 60);
    ctx.fillText("SEC > LOCKED", 30, 110);
    ctx.fillText("GEN > OFF", 30, 160);
    ctx.fillText("LIFE > NOMINAL", 30, 210);
    // Scan lines
    for (let y = 0; y < h; y += 4) {
      ctx.strokeStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  }, w, h);
}

function build_glassTexture(w = 512, h = 512) {
  return createCanvasTexture((ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "rgba(200,230,255,0.3)");
    grad.addColorStop(1, "rgba(100,150,200,0.1)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, w, h);
  }, w, h);
}

function build_createNormalTexture(w = 256, h = 256) {
  return createCanvasTexture((ctx) => {
    ctx.fillStyle = "#7f7fff";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#5f5fdf";
    ctx.lineWidth = 2;
    for (let i = 0; i < w; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
  }, w, h);
}

function build_createAOTex(w = 256, h = 256) {
  return createCanvasTexture((ctx) => {
    ctx.fillStyle = "#888888";
    ctx.fillRect(0, 0, w, h);
    const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "#444444");
    grad.addColorStop(1, "#888888");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, w, h);
}


function cachedTexture(key, builder) {
  if (!textureCache.has(key)) textureCache.set(key, builder());
  return textureCache.get(key);
}

export function metalTexture(...args) { return cachedTexture(`metal:${args.join(":")}`, () => build_metalTexture(...args)); }
export function concreteTexture(...args) { return cachedTexture(`concrete:${args.join(":")}`, () => build_concreteTexture(...args)); }
export function neonRedTexture(...args) { return cachedTexture(`neon:${args.join(":")}`, () => build_neonRedTexture(...args)); }
export function consoleTexture(...args) { return cachedTexture(`console:${args.join(":")}`, () => build_consoleTexture(...args)); }
export function glassTexture(...args) { return cachedTexture(`glass:${args.join(":")}`, () => build_glassTexture(...args)); }
export function createNormalTexture(...args) { return cachedTexture(`normal:${args.join(":")}`, () => build_createNormalTexture(...args)); }
export function createAOTex(...args) { return cachedTexture(`ao:${args.join(":")}`, () => build_createAOTex(...args)); }
