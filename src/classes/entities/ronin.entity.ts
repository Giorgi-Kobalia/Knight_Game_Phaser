import Phaser from "phaser";
import { ronin_constants } from "../../constants";
import { BaseEnemy, type EnemySceneBridge } from "./base-enemy.entity";

const RONIN = ronin_constants;

export class Ronin extends BaseEnemy {
  constructor(scene: EnemySceneBridge) {
    super(scene);
    this.maxHp = 1;
    this.hp = 1;
    this.scoreValue = 10;
  }

  public init(spawnSide?: "left" | "right") {
    const { x, facingLeft } = this.getSpawnX(spawnSide);
    this.sprite = this.scene.add.sprite(x, 480, RONIN[0].spriteKey);
    this.sprite.setScale(3);
    this.sprite.setFlipX(facingLeft);
    this.sprite.setDepth(9);

    this.ensureAnimations(RONIN);

    this.hitbox = this.scene.add.rectangle(x, 480, 44, 120, 0xff0000, 0);
    this.range = this.scene.add.rectangle(x, 480, 95, 10, 0x00ff00, 0);

    this.sprite.on(
      "animationupdate",
      (
        anim: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
      ) => {
        if (!this.sprite || this.dead || anim.key !== "ronin_attack") return;

        if (frame.index === 10 && !this.attackHitbox) {
          this.attackHitbox = this.scene.add.rectangle(
            this.sprite.flipX ? this.sprite.x - 62 : this.sprite.x + 62,
            this.sprite.y,
            68,
            100,
            0xffff00,
            0
          );
        }

        if (frame.index >= 17 && this.attackHitbox) {
          this.destroyAttackHitbox();
        }
      }
    );

    this.sprite.on("animationcomplete", (anim: Phaser.Animations.Animation) => {
      if (anim.key === "ronin_attack") {
        this.canIdle = true;
        this.isAttacking = false;
        this.attackReloadRemaining = this.getAttackReloadMs();
        this.destroyAttackHitbox();
      }
      this.handleDeathFade(anim.key);
    });
  }

  protected getIdleAnim(): string {
    return "ronin_idle";
  }
  protected getWalkAnim(): string {
    return "ronin_walk";
  }
  protected getAttackAnim(): string {
    return "ronin_attack";
  }
  protected getDeathAnim(): string {
    return "ronin_death";
  }
  protected getWalkSpeed(): number {
    return 4.1;
  }
  protected getAttackReloadMs(): number {
    return 2100;
  }
  protected getHpBarOffsetY(): number {
    return -70;
  }

  protected updateHitboxPositions() {
    if (!this.sprite) return;
    this.hitbox?.setPosition(this.sprite.x, this.sprite.y);
    this.range?.setPosition(this.sprite.x, this.sprite.y);
    if (this.attackHitbox) {
      this.attackHitbox.setPosition(
        this.sprite.flipX ? this.sprite.x - 62 : this.sprite.x + 62,
        this.sprite.y
      );
    }
  }
}
