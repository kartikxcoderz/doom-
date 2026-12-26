import { Game } from "./game.js";

const boot = () => {
  const game = new Game();
  game.init();
  window.__DOOM3D_GAME__ = game;
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
