import Phaser from "phaser";
import { createText, uiFont } from "../utils/text.helper";

export type PickupType = "heart" | "fire" | "aegis" | "haste" | "bomb" | "gold";

interface PickupVisualConfig {
  texture: string;
  glowColor: number;
  label: string;
  labelColor: string;
  scale: number;
}

const PICKUP_CONFIGS: Record<PickupType, PickupVisualConfig> = {
  heart: {
    texture: "vfx_heart_full",
    glowColor: 0xff3b5c,
    label: "+HP",
    labelColor: "#ff6b81",
    scale: 1.15,
  },
  fire: {
    texture: "vfx_fire_icon",
    glowColor: 0xff7b00,
    label: "FIRE",
    labelColor: "#ff9933",
    scale: 2.1,
  },
  aegis: {
    texture: "vfx_aegis_icon",
    glowColor: 0x38bdf8,
    label: "AEGIS",
    labelColor: "#7dd3fc",
    scale: 2.1,
  },
  haste: {
    texture: "vfx_haste_icon",
    glowColor: 0x10b981,
    label: "HASTE",
    labelColor: "#34d399",
    scale: 2.1,
  },
  bomb: {
    texture: "vfx_bomb_icon",
    glowColor: 0xef4444,
    label: "NOVA",
    labelColor: "#f87171",
    scale: 2.15,
  },
  gold: {
    texture: "vfx_gold_icon",
    glowColor: 0xfde047,
    label: "GOLD",
    labelColor: "#fde047",
    scale: 2.1,
  },
};

export class Pickup {
  public sprite: Phaser.GameObjects.Sprite;
  public glow: Phaser.GameObjects.Arc;
  public ring: Phaser.GameObjects.Arc;
  public labelText: Phaser.GameObjects.Text;
  public type: PickupType;
  public collected: boolean = false;

  private groundY: number;
  private vx: number;
  private vy: number;
  private landed: boolean = false;
  private bounceCount: number = 0;
  private elapsed: number = 0;
  private lifetime: number = 12500;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    type: PickupType,
    launchVx: number = Phaser.Math.FloatBetween(-2.2, 2.2)
  ) {
    this.type = type;
    this.groundY = y;
    this.vx = launchVx;
    this.vy = -7.6;

    const cfg = PICKUP_CONFIGS[type];

    this.ring = scene.add.circle(x, y - 10, 22, cfg.glowColor, 0);
    this.ring.setStrokeStyle(2, cfg.glowColor, 0.7);
    this.ring.setDepth(11);

    this.glow = scene.add.circle(x, y - 10, 20, cfg.glowColor, 0.24);
    this.glow.setDepth(11);

    this.sprite = scene.add.sprite(x, y - 10, cfg.texture);
    this.sprite.setScale(cfg.scale);
    this.sprite.setDepth(12);

    this.labelText = createText(scene, x, y - 42, cfg.label, {
      font: uiFont(13, "800"),
      color: cfg.labelColor,
      stroke: "#000000",
      strokeThickness: 3,
    })
      .setOrigin(0.5, 0.5)
      .setDepth(13);
  }

  public update(
    deltaMs: number,
    dt: number,
    worldDeltaX: number,
    knightX?: number,
    knightY?: number
  ) {
    if (this.collected) return;

    this.elapsed += deltaMs;
    this.sprite.x += worldDeltaX;

    // Pop-up arc & single bounce physics
    if (!this.landed) {
      this.sprite.x += this.vx * dt;
      this.sprite.y += this.vy * dt;
      this.vy += 0.42 * dt;
      this.vx *= Math.pow(0.95, dt);

      if (this.sprite.y >= this.groundY) {
        this.sprite.y = this.groundY;
        if (this.bounceCount === 0) {
          this.bounceCount++;
          this.vy = -3.6;
        } else {
          this.landed = true;
          this.vy = 0;
          this.vx = 0;
        }
      }
    } else {
      // Gentle bob + magnetic pull toward nearby Knight
      const bob = Math.sin(this.elapsed * 0.0065) * 6;
      this.sprite.y = this.groundY + bob;

      if (knightX !== undefined && knightY !== undefined) {
        const dx = knightX - this.sprite.x;
        const dy = knightY - this.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 145 && dist > 1) {
          const pull = (1 - dist / 145) * 9.5 * dt;
          this.sprite.x += (dx / dist) * pull;
          this.sprite.y += (dy / dist) * pull * 0.45;
        }
      }
    }

    const pulse = 1 + Math.sin(this.elapsed * 0.008) * 0.18;
    this.glow.setPosition(this.sprite.x, this.sprite.y).setScale(pulse);
    this.ring
      .setPosition(this.sprite.x, this.sprite.y)
      .setScale(0.9 + Math.sin(this.elapsed * 0.006) * 0.25);
    this.labelText.setPosition(this.sprite.x, this.sprite.y - 34);

    // Blink during last 2.5 seconds before expiring
    if (this.elapsed > this.lifetime - 2500) {
      const visible = Math.floor(this.elapsed / 120) % 2 === 0;
      this.sprite.setAlpha(visible ? 1 : 0.25);
      this.glow.setAlpha(visible ? 0.24 : 0.05);
      this.ring.setAlpha(visible ? 0.7 : 0.1);
      this.labelText.setAlpha(visible ? 1 : 0.25);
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
    this.ring.destroy();
    this.labelText.destroy();
  }
}
