import Phaser from "phaser";
import { necromancer_constants } from "../../constants";
import { BaseEnemy, type EnemySceneBridge } from "./base-enemy.entity";

const NECROMANCER = necromancer_constants;

export class Necromancer extends BaseEnemy {
  constructor(scene: EnemySceneBridge) {
    super(scene);
    this.maxHp = 1;
    this.hp = 1;
    this.scoreValue = 30;
  }

  public init(spawnSide?: "left" | "right") {
    const { x, facingLeft } = this.getSpawnX(spawnSide);
    this.sprite = this.scene.add.sprite(x, 470, NECROMANCER[0].spriteKey);
    this.sprite.setScale(3);
    this.sprite.setFlipX(facingLeft);
    this.sprite.setDepth(9);

    this.ensureAnimations(NECROMANCER);

    this.hitbox = this.scene.add.rectangle(x, 470, 46, 120, 0xff0000, 0);
    this.range = this.scene.add.rectangle(x, 470, 740, 10, 0x00ff00, 0);

    this.sprite.on(
      "animationupdate",
      (
        anim: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
      ) => {
        if (
          this.sprite &&
          !this.dead &&
          anim.key === "necromancer_attack" &&
          frame.index === 31
        ) {
          this.scene.spawnProjectile(
            this.sprite.flipX ? this.sprite.x - 42 : this.sprite.x + 42,
            this.sprite.y - 10,
            this.sprite.flipX,
            "skull"
          );
          this.scene.soundManager.skullCast();
        }
      }
    );

    this.sprite.on("animationcomplete", (anim: Phaser.Animations.Animation) => {
      if (anim.key === "necromancer_attack") {
        this.canIdle = true;
        this.isAttacking = false;
        this.attackReloadRemaining = this.getAttackReloadMs();
      }
      this.handleDeathFade(anim.key);
    });
  }

  protected getIdleAnim(): string {
    return "necromancer_idle";
  }
  protected getWalkAnim(): string {
    return "necromancer_walk";
  }
  protected getAttackAnim(): string {
    return "necromancer_attack";
  }
  protected getDeathAnim(): string {
    return "necromancer_death";
  }
  protected getWalkSpeed(): number {
    return 3.0;
  }
  protected getAttackReloadMs(): number {
    return 3400;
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
