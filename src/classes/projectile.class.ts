import Phaser from "phaser";

export type ProjectileType = "arrow" | "skull";

export class Projectile {
  public sprite: Phaser.GameObjects.Sprite;
  public hitbox: Phaser.GameObjects.Rectangle;
  public velocity: number;
  public type: ProjectileType;
  public reflected: boolean = false;
  public destroyed: boolean = false;
  private trailTimer: number = 0;
  private scene: Phaser.Scene;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    goingLeft: boolean,
    type: ProjectileType
  ) {
    this.scene = scene;
    this.type = type;

    const spriteKey = type === "arrow" ? "Arrow" : "Skull";
    const scale = type === "arrow" ? 3 : 0.15;
    const speed = type === "arrow" ? 6.5 : 5.6;

    this.sprite = scene.add.sprite(x, y, spriteKey);
    this.sprite.setScale(scale);
    this.sprite.setFlipX(goingLeft);
    this.sprite.setDepth(15);

    this.velocity = goingLeft ? -speed : speed;

    this.hitbox = scene.add.rectangle(
      x,
      y,
      Math.max(24, this.sprite.width * scale),
      Math.max(18, this.sprite.height * scale),
      0xff0000,
      0
    );
  }

  public reflect() {
    if (this.reflected || this.destroyed) return;
    this.reflected = true;
    this.velocity = -this.velocity * 1.75;
    this.sprite.setFlipX(this.velocity < 0);
    this.sprite.setTint(0xffe066);
  }

  public update(dt: number, worldDeltaX: number) {
    if (this.destroyed) return;

    this.sprite.x += this.velocity * dt + worldDeltaX;
    this.hitbox.setPosition(this.sprite.x, this.sprite.y);

    this.trailTimer += dt * 16.6667;
    if ((this.type === "skull" || this.reflected) && this.trailTimer >= 45) {
      this.trailTimer = 0;
      const dot = this.scene.add.rectangle(
        this.sprite.x,
        this.sprite.y + Phaser.Math.Between(-5, 5),
        this.reflected ? 7 : 5,
        this.reflected ? 7 : 5,
        this.reflected ? 0xffe066 : 0xa855f7,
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

    const screenWidth = this.scene.cameras.main.width;
    if (this.sprite.x < -220 || this.sprite.x > screenWidth + 220) {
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
