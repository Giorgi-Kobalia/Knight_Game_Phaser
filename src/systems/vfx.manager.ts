import Phaser from "phaser";
import { createText } from "../utils/text.helper";

export class VfxManager {
  private scene: Phaser.Scene;
  private vignette!: Phaser.GameObjects.Graphics;
  private hitstopRemaining: number = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public init() {
    this.createTextures();

    this.vignette = this.scene.add.graphics();
    this.vignette.setDepth(250);
    this.vignette.setScrollFactor(0);
    this.drawVignette(
      this.scene.cameras.main.width,
      this.scene.cameras.main.height
    );
    this.vignette.setAlpha(0);
  }

  public resize(width: number, height: number) {
    if (!this.vignette) return;
    this.drawVignette(width, height);
  }

  private drawVignette(w: number, h: number) {
    this.vignette.clear();
    this.vignette.fillStyle(0xff0000, 0.45);
    this.vignette.fillRect(0, 0, w, 28);
    this.vignette.fillRect(0, h - 28, w, 28);
    this.vignette.fillRect(0, 28, 36, h - 56);
    this.vignette.fillRect(w - 36, 28, 36, h - 56);
  }

  private createTextures() {
    if (!this.scene.textures.exists("vfx_pixel")) {
      const g = this.scene.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 6, 6);
      g.generateTexture("vfx_pixel", 6, 6);
      g.destroy();
    }

    if (!this.scene.textures.exists("vfx_spark")) {
      const g = this.scene.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 10, 3);
      g.generateTexture("vfx_spark", 10, 3);
      g.destroy();
    }

    if (!this.scene.textures.exists("vfx_heart_full")) {
      this.drawHeartTexture("vfx_heart_full", 0xff3b5c, 0xff8fa3);
    }
    if (!this.scene.textures.exists("vfx_heart_empty")) {
      this.drawHeartTexture("vfx_heart_empty", 0x3b3347, 0x564d63);
    }
    if (!this.scene.textures.exists("vfx_fire_icon")) {
      const g = this.scene.add.graphics();
      g.fillStyle(0xff6b00, 1);
      g.fillRect(6, 2, 4, 4);
      g.fillRect(4, 6, 8, 6);
      g.fillRect(2, 10, 12, 6);
      g.fillStyle(0xffdd33, 1);
      g.fillRect(6, 8, 4, 6);
      g.fillStyle(0xffffff, 1);
      g.fillRect(7, 11, 2, 3);
      g.generateTexture("vfx_fire_icon", 16, 18);
      g.destroy();
    }
    if (!this.scene.textures.exists("vfx_aegis_icon")) {
      const g = this.scene.add.graphics();
      g.fillStyle(0x38bdf8, 1);
      g.fillRect(2, 2, 12, 8);
      g.fillRect(4, 10, 8, 4);
      g.fillRect(6, 14, 4, 3);
      g.fillStyle(0xe0f2fe, 1);
      g.fillRect(5, 4, 6, 5);
      g.generateTexture("vfx_aegis_icon", 16, 18);
      g.destroy();
    }
  }

  private drawHeartTexture(key: string, mainColor: number, shineColor: number) {
    const g = this.scene.add.graphics();
    const pattern = [
      "01100110",
      "11111111",
      "11111111",
      "11111111",
      "01111110",
      "00111100",
      "00011000",
    ];
    const px = 4;
    pattern.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === "1") {
          g.fillStyle(mainColor, 1);
          g.fillRect(x * px, y * px, px, px);
        }
      }
    });
    g.fillStyle(shineColor, 1);
    g.fillRect(1 * px, 1 * px, px, px);
    g.fillRect(2 * px, 1 * px, px, px);
    g.generateTexture(key, 8 * px, 7 * px);
    g.destroy();
  }

  public triggerHitstop(ms: number) {
    this.hitstopRemaining = Math.max(this.hitstopRemaining, ms);
  }

  public consumeHitstop(deltaMs: number): boolean {
    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining -= deltaMs;
      return true;
    }
    return false;
  }

  public shake(duration: number = 120, intensity: number = 0.006) {
    this.scene.cameras.main.shake(duration, intensity);
  }

  public flashDamage() {
    this.shake(200, 0.012);
    this.vignette.setAlpha(0.85);
    this.scene.tweens.killTweensOf(this.vignette);
    this.scene.tweens.add({
      targets: this.vignette,
      alpha: 0,
      duration: 380,
      ease: "Power2",
    });
  }

  public spawnHitSparks(
    x: number,
    y: number,
    color: number = 0xffdd44,
    count: number = 12
  ) {
    const emitter = this.scene.add.particles(x, y, "vfx_spark", {
      speed: { min: 110, max: 320 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.4, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 180, max: 340 },
      gravityY: 260,
      tint: [color, 0xffffff],
      rotate: { min: 0, max: 360 },
      emitting: false,
    });
    emitter.setDepth(60);
    emitter.explode(count);
    this.scene.time.delayedCall(450, () => emitter.destroy());
  }

  public spawnBloodBurst(x: number, y: number, tint: number = 0xcc2233) {
    const emitter = this.scene.add.particles(x, y, "vfx_pixel", {
      speed: { min: 80, max: 240 },
      angle: { min: 190, max: 350 },
      scale: { start: 1.3, end: 0.2 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 250, max: 480 },
      gravityY: 520,
      tint: [tint, 0xff6666, 0xffeeaa],
      emitting: false,
    });
    emitter.setDepth(55);
    emitter.explode(14);
    this.scene.time.delayedCall(550, () => emitter.destroy());
  }

  public spawnShieldBlock(x: number, y: number, isParry: boolean = false) {
    const ring = this.scene.add.circle(
      x,
      y,
      isParry ? 24 : 14,
      isParry ? 0xffe066 : 0x60a5fa,
      0
    );
    ring.setStrokeStyle(isParry ? 5 : 3, isParry ? 0xfff099 : 0x93c5fd, 1);
    ring.setDepth(65);

    this.scene.tweens.add({
      targets: ring,
      scale: isParry ? 3.4 : 2.1,
      alpha: 0,
      duration: isParry ? 260 : 180,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });

    this.spawnHitSparks(
      x,
      y,
      isParry ? 0xffe066 : 0x93c5fd,
      isParry ? 24 : 10
    );

    if (isParry) {
      this.triggerHitstop(70);
      this.shake(150, 0.008);
      this.floatingText(x, y - 55, "PARRY!", "#ffea55", 40);
    } else {
      this.triggerHitstop(30);
      this.shake(80, 0.004);
    }
  }

  public spawnRunDust(x: number, y: number, movingLeft: boolean) {
    const emitter = this.scene.add.particles(x, y, "vfx_pixel", {
      speedX: movingLeft ? { min: 30, max: 90 } : { min: -90, max: -30 },
      speedY: { min: -45, max: -10 },
      scale: { start: 1.0, end: 0 },
      alpha: { start: 0.55, end: 0 },
      lifespan: 240,
      tint: [0xd6c7b2, 0xa89b8c],
      emitting: false,
    });
    emitter.setDepth(8);
    emitter.explode(3);
    this.scene.time.delayedCall(300, () => emitter.destroy());
  }

  public spawnDashAfterimage(source: Phaser.GameObjects.Sprite, tint: number = 0x60a5fa) {
    const ghost = this.scene.add.sprite(
      source.x,
      source.y,
      source.texture.key,
      source.frame.name
    );
    ghost.setScale(source.scaleX, source.scaleY);
    ghost.setFlipX(source.flipX);
    ghost.setTint(tint);
    ghost.setAlpha(0.55);
    ghost.setDepth(source.depth - 1);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 210,
      ease: "Power2",
      onComplete: () => ghost.destroy(),
    });
  }

  public floatingText(
    x: number,
    y: number,
    label: string,
    color: string = "#ffff00",
    fontSize: number = 34
  ) {
    const txt = createText(this.scene, x, y, label, {
      font: `normal ${fontSize}px custom`,
      color,
      stroke: "#000000",
      strokeThickness: 5,
    });
    txt.setOrigin(0.5, 0.5);
    txt.setDepth(140);

    this.scene.tweens.add({
      targets: txt,
      y: y - 75,
      alpha: 0,
      duration: 850,
      ease: "Power2",
      onComplete: () => txt.destroy(),
    });
  }
}
