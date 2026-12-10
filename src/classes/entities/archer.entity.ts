import Phaser from "phaser";
import { archer_constants } from "../../constants";
import { BaseEnemy, type EnemySceneBridge } from "./base-enemy.entity";
import type { Knight } from "./knight.entity";

const ARCHER = archer_constants;

export class Archer extends BaseEnemy {
  constructor(scene: EnemySceneBridge) {
    super(scene);
    this.maxHp = 1;
    this.hp = 1;
    this.scoreValue = 20;
  }

  public init(spawnSide?: "left" | "right") {
    const { x, facingLeft } = this.getSpawnX(spawnSide);
    this.sprite = this.scene.add.sprite(x, 480, ARCHER[0].spriteKey);
    this.sprite.setScale(3);
    this.sprite.setFlipX(facingLeft);
    this.sprite.setDepth(9);

    this.ensureAnimations(ARCHER);

    this.hitbox = this.scene.add.rectangle(x, 480, 44, 120, 0xff0000, 0);
    this.range = this.scene.add.rectangle(x, 480, 820, 10, 0x00ff00, 0);

    this.sprite.on(
      "animationupdate",
      (
        anim: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
      ) => {
        if (
          this.sprite &&
          !this.dead &&
          anim.key === "archer_attack" &&
          frame.index === 9
        ) {
          this.scene.spawnProjectile(
            this.sprite.x + (this.sprite.flipX ? -24 : 24),
            this.sprite.y - 30,
            this.sprite.flipX,
            "arrow"
          );
          this.scene.soundManager.arrowShoot();
        }
      }
    );

    this.sprite.on("animationcomplete", (anim: Phaser.Animations.Animation) => {
      if (anim.key === "archer_attack") {
        this.canIdle = true;
        this.isAttacking = false;
        this.attackReloadRemaining = this.getAttackReloadMs();
      }
      this.handleDeathFade(anim.key);
    });
  }

  protected updateAi(dt: number, knight: Knight) {
    if (!this.sprite || !knight.knight) return;
    if (knight.dead) {
      this.idle();
      return;
    }

    const dx = knight.knight.x - this.sprite.x;
    const dist = Math.abs(dx);

    // Tactical retreat if Knight gets close while reloading!
    if (!this.isAttacking && this.attackReloadRemaining > 0 && dist < 240) {
      const retreatRight = dx < 0;
      this.sprite.setFlipX(!retreatRight);
      this.walk((retreatRight ? 1 : -1) * 2.5 * dt);
      return;
    }

    super.updateAi(dt, knight);
  }

  protected getIdleAnim(): string {
    return "archer_idle";
  }
  protected getWalkAnim(): string {
    return "archer_walk";
  }
  protected getAttackAnim(): string {
    return "archer_attack";
  }
  protected getDeathAnim(): string {
    return "archer_death";
  }
  protected getWalkSpeed(): number {
    return 3.1;
  }
  protected getAttackReloadMs(): number {
    return 3200;
  }
  protected getHpBarOffsetY(): number {
    return -78;
  }

  protected updateHitboxPositions() {
    if (!this.sprite) return;
    this.hitbox?.setPosition(
      this.sprite.flipX ? this.sprite.x + 18 : this.sprite.x - 18,
      this.sprite.y
    );
    this.range?.setPosition(this.sprite.x, this.sprite.y);
  }
}
