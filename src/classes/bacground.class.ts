import Phaser from "phaser";
import { bg_manifest } from "../manifests";
import { getViewHeight, getViewWidth } from "../utils/viewport.helper";

export class Background {
  private scene: Phaser.Scene;
  private container!: Phaser.GameObjects.Container;
  public layers: Phaser.GameObjects.TileSprite[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public init() {
    this.container = this.scene.add.container(0, 0);

    [...bg_manifest].reverse().forEach((element) => {
      const layer = this.scene.add
        .tileSprite(
          0,
          0,
          getViewWidth(this.scene),
          getViewHeight(this.scene),
          element.key
        )
        .setOrigin(0, 0);

      this.layers.push(layer);
      this.container.add(layer);
    });
  }

  public resize(width: number, height: number) {
    this.layers.forEach((layer) => {
      layer.width = width;
      layer.height = height;
    });
  }

  public setAtmosphereTint(color: number | null) {
    this.layers.forEach((layer, index) => {
      if (color === null) {
        layer.clearTint();
      } else if (index < 10) {
        layer.setTint(color);
      } else {
        layer.clearTint();
      }
    });
  }

  public update(speed: number) {
    this.layers.forEach((layer, index) => {
      layer.tilePositionX += speed * (index + 1);
    });
  }
}
