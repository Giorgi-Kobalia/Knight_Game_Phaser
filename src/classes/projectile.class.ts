import Phaser from "phaser";
import { getViewWidth } from "../utils/viewport.helper";

export type ProjectileType = "arrow" | "skull" | "shockwave" | "flame";

export class Projectile {
  public sprite: Phaser.GameObjects.Sprite;
  public hitbox: Phaser.GameObjects.Rectangle;
  public velocity: number;
  public type: ProjectileType;
  public reflected: boolean = false;
  public friendly: boolean = false;
  public damage: number = 1;
  public piercing: boolean = false;
  public hitEnemyIds: Set<number> = new Set();
  public destroyed: boolean = false;
  private trailTimer: number = 0;
  private maxTravelPx: number = 2200;
  private traveledPx: number = 0;
  private scene: Phaser.Scene;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    goingLeft: boolean,
    type: ProjectileType,
    speedMultiplier: number = 1
  ) {
    this.scene = scene;
    this.type = type;

    let spriteKey = "Arrow";
    let scale = 3;
    let baseSpeed = 6.5;
    let hitW = 48;
    let hitH = 22;

    if (type === "skull") {
      spriteKey = "Skull";
      scale = 0.15;
      baseSpeed = 5.6;
      hitW = 36;
      hitH = 36;
    } else if (type === "shockwave") {
      spriteKey = "vfx_shockwave";
      scale = 2.05;
      baseSpeed = 8.0;
      hitW = 46;
      hitH = 104;
      this.maxTravelPx = 680;
    } else if (type === "flame") {
      spriteKey = "vfx_flame_wave";
      scale = 2.8;
      baseSpeed = 10.5;
      hitW = 46;
      hitH = 84;
      this.friendly = true;
      this.damage = 2;
      this.piercing = true;
      this.maxTravelPx = 310;
    }

    const speed = baseSpeed * speedMultiplier;

    this.sprite = scene.add.sprite(x, y, spriteKey);
    this.sprite.setScale(scale);
    this.sprite.setFlipX(goingLeft);
    this.sprite.setDepth(15);

    this.velocity = goingLeft ? -speed : speed;

    this.hitbox = scene.add.rectangle(x, y, hitW, hitH, 0xff0000, 0);
  }

  public reflect() {
    if (this.reflected || this.friendly || this.destroyed) return;
    this.reflected = true;
    this.friendly = true;
    this.damage = 3;
    this.velocity = -this.velocity * 1.75;
    this.sprite.setFlipX(this.velocity < 0);
    this.sprite.setTint(0xffe066);
  }

  public update(dt: number, worldDeltaX: number) {
    if (this.destroyed) return;

    const stepX = this.velocity * dt;
    this.sprite.x += stepX + worldDeltaX;
    this.traveledPx += Math.abs(stepX);
    this.hitbox.setPosition(this.sprite.x, this.sprite.y);

    if (this.type === "flame" || this.type === "shockwave") {
      const lifeRatio = 1 - this.traveledPx / this.maxTravelPx;
      this.sprite.setAlpha(Phaser.Math.Clamp(lifeRatio * 1.6, 0, 1));
    }

    this.trailTimer += dt * 16.6667;
    if (
      (this.type === "skull" ||
        this.type === "shockwave" ||
        this.type === "flame" ||
        this.reflected) &&
      this.trailTimer >= 40
    ) {
      this.trailTimer = 0;
      const color = this.reflected
        ? 0xffe066
        : this.type === "flame"
        ? 0xff7b00
        : this.type === "shockwave"
        ? 0xef4444
        : 0xa855f7;
      const size = this.reflected || this.type === "flame" ? 7 : 5;
      const dot = this.scene.add.rectangle(
        this.sprite.x,
        this.sprite.y + Phaser.Math.Between(-8, 8),
        size,
        size,
        color,
        0.75
      );
      dot.setDepth(14);
      this.scene.tweens.add({
        targets: dot,
        alpha: 0,
        scale: 0,
        duration: 200,
        onComplete: () => dot.destroy(),
      });
    }

    const screenWidth = getViewWidth(this.scene);
    if (
      this.traveledPx >= this.maxTravelPx ||
      this.sprite.x < -220 ||
      this.sprite.x > screenWidth + 220
    ) {
      this.destroy();
    }
  }

  public getBounds(): Phaser.Geom.Rectangle {
    return this.hitbox.getBounds();
  }

  public destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.sprite.destroy();
    this.hitbox.destroy();
  }
}
