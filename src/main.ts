import Phaser from "phaser";
import "./style.css";
import { MainScene } from "./scenes/main-scene.class";

const gameBody = document.getElementById("app");

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: 1800,
  height: 580,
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
  },
});

game.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
gameBody?.appendChild(game.canvas);
