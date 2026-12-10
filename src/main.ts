import Phaser from "phaser";
import "./style.css";
import { MainScene } from "./scenes/main-scene.class";
import { LOGICAL_HEIGHT, RENDER_SCALE } from "./utils/viewport.helper";

const MIN_LOGICAL_WIDTH = 1040;
const MAX_LOGICAL_WIDTH = 1800;

function computeLogicalWidth(): number {
  const aspect =
    window.innerHeight > 0 ? window.innerWidth / window.innerHeight : 16 / 9;
  return Math.round(
    Math.max(
      MIN_LOGICAL_WIDTH,
      Math.min(MAX_LOGICAL_WIDTH, LOGICAL_HEIGHT * aspect)
    )
  );
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "app",
  width: computeLogicalWidth() * RENDER_SCALE,
  height: LOGICAL_HEIGHT * RENDER_SCALE,
  title: "Knight Blade",
  scene: MainScene,
  url: import.meta.env.URL || "",
  version: import.meta.env.VERSION || "1.0.0",
  backgroundColor: "#0C1122",
  pixelArt: true,
  roundPixels: false,
  physics: {
    default: "arcade",
    arcade: {
      // debug: true,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    fullscreenTarget: "app",
  },
});

game.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

let resizeRaf = 0;
const syncViewportSize = () => {
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    const nextCanvasWidth = computeLogicalWidth() * RENDER_SCALE;
    const nextCanvasHeight = LOGICAL_HEIGHT * RENDER_SCALE;
    if (Math.abs(game.scale.width - nextCanvasWidth) >= 2) {
      game.scale.resize(nextCanvasWidth, nextCanvasHeight);
    }
    game.scale.refresh();
  });
};

window.addEventListener("resize", syncViewportSize);
document.addEventListener("fullscreenchange", syncViewportSize);
