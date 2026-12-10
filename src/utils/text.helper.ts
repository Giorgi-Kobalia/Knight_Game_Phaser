import Phaser from "phaser";

export const TEXT_RESOLUTION = 2;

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
