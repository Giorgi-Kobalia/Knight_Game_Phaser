import Phaser from "phaser";
import "./style.css";
import { MainScene } from "./scenes/main-scene.class";

const LOGICAL_HEIGHT = 580;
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
  width: computeLogicalWidth(),
  height: LOGICAL_HEIGHT,
  title: "Knight Blade",
  scene: MainScene,
  url: import.meta.env.URL || "",
  version: import.meta.env.VERSION || "1.0.0",
  backgroundColor: "#0C1122",
  pixelArt: true,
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
    const nextWidth = computeLogicalWidth();
    if (Math.abs(game.scale.width - nextWidth) >= 2) {
      game.scale.resize(nextWidth, LOGICAL_HEIGHT);
    }
    game.scale.refresh();
  });
};

window.addEventListener("resize", syncViewportSize);
document.addEventListener("fullscreenchange", syncViewportSize);
