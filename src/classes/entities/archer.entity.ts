import Phaser from "phaser";
import { archer_constants } from "../../constants";
import { BaseEnemy, type EnemySceneBridge } from "./base-enemy.entity";
import type { Knight } from "./knight.entity";
import { getViewWidth } from "../../utils/viewport.helper";

const ARCHER = archer_constants;

export class Archer extends BaseEnemy {
  private bossTier: number = 1;
  private enraged: boolean = false;
  private evadeCooldown: number = 0;
  private evadeRemaining: number = 0;
  private evadeDuration: number = 340;
  private evadeDir: number = 1;
  private evadeAfterimageTimer: number = 0;
  private baseBossY: number = 471;

  constructor(
    scene: EnemySceneBridge,
    isBoss: boolean = false,
    bossTier: number = 1
  ) {
    super(scene);
    this.isBoss = isBoss;
    this.bossTier = Math.max(1, bossTier);
    this.maxHp = isBoss ? 7 + (this.bossTier - 1) * 3 : 1;
    this.hp = this.maxHp;
    this.scoreValue = isBoss ? 180 + (this.bossTier - 1) * 75 : 20;
    this.bossName = isBoss
      ? this.bossTier > 1
        ? `DEADEYE ARCHER MK.${this.bossTier}`
        : "DEADEYE ARCHER"
      : "";
  }

  public init(spawnSide?: "left" | "right") {
    const { x, facingLeft } = this.getSpawnX(spawnSide);
    const y = this.isBoss ? this.baseBossY : 480;
    this.sprite = this.scene.add.sprite(x, y, ARCHER[0].spriteKey);
    this.sprite.setScale(this.isBoss ? 3.8 : 3);
    this.sprite.setFlipX(facingLeft);
    this.sprite.setDepth(this.isBoss ? 11 : 9);

    this.ensureAnimations(ARCHER);
    this.createHpBar();

    this.hitbox = this.scene.add.rectangle(
      x,
      480,
      this.isBoss ? 56 : 44,
      this.isBoss ? 136 : 120,
      0xff0000,
      0
    );
    this.range = this.scene.add.rectangle(
      x,
      480,
      this.isBoss ? 860 : 780,
      10,
      0x00ff00,
      0
    );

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
          this.fireArrows();
        }
      }
    );

    this.sprite.on("animationcomplete", (anim: Phaser.Animations.Animation) => {
      if (anim.key === "archer_attack") {
        this.canIdle = true;
        this.isAttacking = false;
        this.attackReloadRemaining = this.getAttackReloadMs();
        if (this.sprite) {
          this.sprite.anims.timeScale = this.enraged ? 1.3 : 1;
        }
      }
      this.handleDeathFade(anim.key);
    });
  }

  private fireArrows() {
    if (!this.sprite) return;
    const facingLeft = this.sprite.flipX;
    const extraArrows = this.isBoss ? Math.min(2, this.bossTier - 1) : 0;
    const count = !this.isBoss ? 1 : (this.enraged ? 4 : 3) + extraArrows;

    for (let i = 0; i < count; i++) {
      const delay = i * Math.max(105, (this.enraged ? 135 : 170) - (this.bossTier - 1) * 12);
      this.scene.time.delayedCall(delay, () => {
        if (!this.sprite || this.dead) return;
        const tierSpeed = this.isBoss ? Math.min(0.4, (this.bossTier - 1) * 0.1) : 0;
        const speedMult = (this.isBoss ? (this.enraged ? 1.25 : 1.12) : 1) + tierSpeed;
        this.scene.spawnProjectile(
          this.sprite.x + (facingLeft ? -28 : 28),
          452 + (i % 2 === 0 ? -4 : 6),
          facingLeft,
          "arrow",
          speedMult
        );
        this.scene.soundManager.arrowShoot();
      });
    }
  }

  protected onDamagedButAlive() {
    if (!this.sprite || !this.isBoss) return;
    if (!this.enraged && this.hp <= Math.ceil(this.maxHp / 2)) {
      this.enraged = true;
      this.sprite.anims.timeScale = 1.3;
      this.scene.soundManager.bossWarning();
      this.scene.vfx.spawnHitSparks(this.sprite.x, this.sprite.y, 0xfbbf24, 24);
      this.scene.vfx.shake(180, 0.008);
      this.scene.vfx.floatingText(
        this.sprite.x,
        this.sprite.y - 105,
        "DEADEYE FURY!",
        "#fbbf24",
        34
      );
    }
  }

  protected updateAi(dt: number, knight: Knight) {
    if (!this.sprite || !knight.knight) return;
    if (knight.dead) {
      this.idle();
      return;
    }

    const dx = knight.knight.x - this.sprite.x;
    const dist = Math.abs(dx);

    // Active boss acrobatic backflip leap (~300px distance + arc!)
    if (this.isBoss && this.evadeRemaining > 0) {
      const screenW = getViewWidth(this.scene);
      this.sprite.x = Phaser.Math.Clamp(
        this.sprite.x + this.evadeDir * 15.2 * dt,
        75,
        screenW - 75
      );
      const progress = 1 - this.evadeRemaining / this.evadeDuration;
      const arcOffset = Math.sin(progress * Math.PI) * 72;
      this.sprite.y = this.baseBossY - arcOffset;
      this.sprite.setFlipX(knight.knight.x < this.sprite.x);

      this.evadeAfterimageTimer += dt * 16.6667;
      if (this.evadeAfterimageTimer >= 42) {
        this.evadeAfterimageTimer = 0;
        this.scene.vfx.spawnDashAfterimage(
          this.sprite,
          this.enraged ? 0xfbbf24 : 0x34d399
        );
      }
      return;
    } else if (this.isBoss && this.sprite.y !== this.baseBossY) {
      this.sprite.y = this.baseBossY;
    }

    // Trigger Boss Backflip Evade when Knight gets close!
    if (
      this.isBoss &&
      !this.isAttacking &&
      this.evadeCooldown <= 0 &&
      dist < 260
    ) {
      const screenW = getViewWidth(this.scene);
      let retreatDir = dx < 0 ? 1 : -1;
      // If backed into a screen edge, vault OVER the Knight to the open side!
      if (retreatDir > 0 && this.sprite.x > screenW - 220) {
        retreatDir = -1;
      } else if (retreatDir < 0 && this.sprite.x < 220) {
        retreatDir = 1;
      }

      this.evadeDir = retreatDir;
      this.evadeRemaining = this.evadeDuration;
      this.evadeAfterimageTimer = 0;
      this.evadeCooldown = this.enraged ? 3000 : 4200;
      this.scene.soundManager.dash();
      this.scene.vfx.spawnRunDust(this.sprite.x, 520, retreatDir < 0);
      this.scene.vfx.floatingText(
        this.sprite.x,
        this.sprite.y - 90,
        "EVADE!",
        "#34d399",
        24
      );
      return;
    }

    // Normal Archer tactical retreat while reloading
    if (!this.isAttacking && this.attackReloadRemaining > 0 && dist < 240) {
      const retreatRight = dx < 0;
      this.sprite.setFlipX(!retreatRight);
      this.walk((retreatRight ? 1 : -1) * 2.5 * dt);
      return;
    }

    super.updateAi(dt, knight);
  }

  public update(deltaMs: number, dt: number, worldDeltaX: number) {
    if (this.evadeCooldown > 0) {
      this.evadeCooldown = Math.max(0, this.evadeCooldown - deltaMs);
    }
    if (this.evadeRemaining > 0) {
      if (this.dead || this.stunnedRemaining > 0) {
        this.evadeRemaining = 0;
      } else {
        this.evadeRemaining = Math.max(0, this.evadeRemaining - deltaMs);
      }
      if (this.evadeRemaining <= 0 && this.sprite && this.isBoss) {
        this.sprite.y = this.baseBossY;
      }
    } else if (this.isBoss && this.sprite && this.sprite.y !== this.baseBossY) {
      this.sprite.y = this.baseBossY;
    }
    super.update(deltaMs, dt, worldDeltaX);
  }

  protected applyIdleTint() {
    if (!this.sprite) return;
    if (this.enraged) {
      this.sprite.setTint(0xfbbf24);
    } else if (this.isBoss) {
      this.sprite.setTint(0x34d399);
    } else {
      this.sprite.clearTint();
    }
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
    const tierAdd = this.isBoss ? Math.min(1.4, (this.bossTier - 1) * 0.35) : 0;
    if (this.enraged) return 4.2 + tierAdd;
    return (this.isBoss ? 3.6 : 3.1) + tierAdd;
  }
  protected getAttackReloadMs(): number {
    if (!this.isBoss) return 3200;
    const base = this.enraged ? 1750 : 2400;
    return Math.max(1050, base - (this.bossTier - 1) * 200);
  }
  protected getHpBarOffsetY(): number {
    return this.isBoss ? -120 : -82;
  }

  protected updateHitboxPositions() {
    if (!this.sprite) return;
    this.hitbox?.setPosition(
      this.sprite.flipX ? this.sprite.x + 18 : this.sprite.x - 18,
      480
    );
    this.range?.setPosition(this.sprite.x, 480);
  }
}
