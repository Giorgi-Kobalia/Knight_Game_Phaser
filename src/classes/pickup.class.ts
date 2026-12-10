import Phaser from "phaser";

export type PickupType = "heart" | "fire" | "aegis";

export class Pickup {
  public sprite: Phaser.GameObjects.Sprite;
  public glow: Phaser.GameObjects.Arc;
  public type: PickupType;
  public collected: boolean = false;
  private baseY: number;
  private elapsed: number = 0;
  private lifetime: number = 11000;

  constructor(scene: Phaser.Scene, x: number, y: number, type: PickupType) {
    this.type = type;
    this.baseY = y;

    const textureMap: Record<PickupType, string> = {
      heart: "vfx_heart_full",
      fire: "vfx_fire_icon",
      aegis: "vfx_aegis_icon",
    };

    const glowColorMap: Record<PickupType, number> = {
      heart: 0xff3b5c,
      fire: 0xff7b00,
      aegis: 0x38bdf8,
    };

    this.glow = scene.add.circle(x, y, 22, glowColorMap[type], 0.25);
    this.glow.setDepth(11);

    this.sprite = scene.add.sprite(x, y, textureMap[type]);
    this.sprite.setScale(type === "heart" ? 1.15 : 2.1);
    this.sprite.setDepth(12);
  }

  public update(deltaMs: number, worldDeltaX: number) {
    if (this.collected) return;

    this.elapsed += deltaMs;
    this.sprite.x += worldDeltaX;
    const bob = Math.sin(this.elapsed * 0.006) * 6;
    this.sprite.y = this.baseY + bob;
    this.glow.setPosition(this.sprite.x, this.sprite.y);
    this.glow.setScale(1 + Math.sin(this.elapsed * 0.008) * 0.16);

    // Blink during last 2.5 seconds before expiring
    if (this.elapsed > this.lifetime - 2500) {
      const visible = Math.floor(this.elapsed / 120) % 2 === 0;
      this.sprite.setAlpha(visible ? 1 : 0.25);
      this.glow.setAlpha(visible ? 0.25 : 0.05);
    }

    if (this.elapsed >= this.lifetime) {
      this.destroy();
    }
  }

  public getBounds(): Phaser.Geom.Rectangle {
    return this.sprite.getBounds();
  }

  public destroy() {
    if (this.collected) return;
    this.collected = true;
    this.sprite.destroy();
    this.glow.destroy();
  }
}
