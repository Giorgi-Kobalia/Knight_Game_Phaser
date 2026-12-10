import Phaser from "phaser";
import { RENDER_SCALE } from "./viewport.helper";

export const TEXT_RESOLUTION = RENDER_SCALE;

export function createText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string | string[],
  style: Phaser.Types.GameObjects.Text.TextStyle = {}
): Phaser.GameObjects.Text {
  const txt = scene.add.text(x, y, text, {
    ...style,
    resolution: TEXT_RESOLUTION,
  });
  txt.setResolution(TEXT_RESOLUTION);
  txt.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return txt;
}

/**
 * Crisp solid UI font for small labels, buttons, controls & stats
 * (the hollow outlined `custom` font looks great for big titles,
 * while small <=22px text is far sharper in a solid geometric UI font).
 */
export function uiFont(sizePx: number, weight: string = "700"): string {
  return `${weight} ${sizePx}px "Segoe UI", "Trebuchet MS", system-ui, sans-serif`;
}
