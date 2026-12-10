import Phaser from "phaser";
import { paladin_constants } from "../../constants";
import { BaseEnemy, type EnemySceneBridge } from "./base-enemy.entity";

const PALADIN = paladin_constants;

export class Paladin extends BaseEnemy {
  private bossTier: number = 1;
  private enraged: boolean = false;
  private hitStaggerRemaining: number = 0;

  constructor(
    scene: EnemySceneBridge,
    isBoss: boolean = false,
    bossCycle: number = 1
  ) {
    super(scene);
    this.isBoss = isBoss;
    this.bossTier = Math.max(1, bossCycle);
    this.maxHp = isBoss ? 10 + (this.bossTier - 1) * 3 : 2;
    this.hp = this.maxHp;
    this.scoreValue = isBoss ? 250 + (this.bossTier - 1) * 75 : 40;
    this.bossName = isBoss
      ? this.bossTier > 1
        ? `IRON PALADIN MK.${this.bossTier}`
        : "IRON PALADIN"
      : "";
  }

  public init(spawnSide?: "left" | "right") {
    const { x, facingLeft } = this.getSpawnX(spawnSide);
    const baseY = this.isBoss ? 517 : 516;
    this.sprite = this.scene.add.sprite(x, baseY, PALADIN[0].spriteKey);
    this.sprite.setScale(this.isBoss ? 4.0 : 3);
    this.sprite.setFlipX(facingLeft);
    this.sprite.setDepth(this.isBoss ? 11 : 9);

    this.ensureAnimations(PALADIN);
    this.createHpBar();

    this.hitbox = this.scene.add.rectangle(
      x,
      480,
      this.isBoss ? 62 : 46,
      this.isBoss ? 140 : 120,
      0xff0000,
      0
    );
    this.range = this.scene.add.rectangle(
      x,
      480,
      this.isBoss ? 135 : 100,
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
        if (!this.sprite || this.dead || anim.key !== "paladin_attack") return;

        if (frame.index === 23 && !this.attackHitbox) {
          const reach = this.isBoss ? 105 : 82;
          this.attackHitbox = this.scene.add.rectangle(
            this.sprite.flipX ? this.sprite.x - reach : this.sprite.x + reach,
            480,
            this.isBoss ? 86 : 68,
            115,
            0xffff00,
            0
          );
          if (this.isBoss) {
            const goingLeft = this.sprite.flipX;
            const spawnX = goingLeft ? this.sprite.x - 95 : this.sprite.x + 95;
            const waveSpeed =
              (this.enraged ? 1.25 : 1) +
              Math.min(0.35, (this.bossTier - 1) * 0.1);
            this.scene.vfx.shake(150, 0.0085);
            this.scene.vfx.spawnHitSparks(spawnX, 470, 0xfbbf24, 16);
            this.scene.vfx.spawnRunDust(spawnX, 522, goingLeft);
            this.scene.spawnProjectile(
              spawnX,
              468,
              goingLeft,
              "shockwave",
              waveSpeed
            );
            // MK.2+ unleashes a second trailing crescent slash!
            if (this.bossTier >= 2) {
              this.scene.time.delayedCall(260, () => {
                if (!this.sprite || this.dead) return;
                const x2 = goingLeft ? this.sprite.x - 85 : this.sprite.x + 85;
                this.scene.vfx.spawnHitSparks(x2, 470, 0xef4444, 10);
                this.scene.spawnProjectile(
                  x2,
                  468,
                  goingLeft,
                  "shockwave",
                  waveSpeed * 1.08
                );
              });
            }
          }
        }

        if (frame.index >= 27 && this.attackHitbox) {
          this.destroyAttackHitbox();
        }
      }
    );

    this.sprite.on("animationcomplete", (anim: Phaser.Animations.Animation) => {
      if (anim.key === "paladin_attack") {
        this.canIdle = true;
        this.isAttacking = false;
        this.attackReloadRemaining = this.getAttackReloadMs();
        this.destroyAttackHitbox();
        if (this.sprite) {
          this.sprite.anims.timeScale = this.enraged ? 1.3 : 1;
        }
      }

      if (anim.key === "paladin_hit") {
        this.canIdle = true;
        this.isAttacking = false;
      }

      this.handleDeathFade(anim.key);
    });
  }

  protected onDamagedButAlive() {
    if (!this.sprite) return;

    // Boss Phase 2 Enrage at <= 50% HP
    if (this.isBoss && !this.enraged && this.hp <= Math.ceil(this.maxHp / 2)) {
      this.enraged = true;
      this.sprite.anims.timeScale = 1.3;
      this.scene.soundManager.bossWarning();
      this.scene.vfx.shake(220, 0.01);
      this.scene.vfx.spawnHitSparks(this.sprite.x, this.sprite.y - 30, 0xff3b5c, 22);
      this.scene.vfx.floatingText(
        this.sprite.x,
        this.sprite.y - 110,
        "ENRAGED!",
        "#ff4455",
        38
      );
    }

    // Play hit stagger animation (boss resists stagger mid-attack unless stunned)
    if (!this.isBoss || !this.isAttacking) {
      this.hitStaggerRemaining = 360;
      this.isAttacking = false;
      this.canIdle = false;
      this.destroyAttackHitbox();
      this.playAnim("paladin_hit", true);
    }
  }

  public update(deltaMs: number, dt: number, worldDeltaX: number) {
    if (this.hitStaggerRemaining > 0) {
      this.hitStaggerRemaining = Math.max(0, this.hitStaggerRemaining - deltaMs);
    }
    super.update(deltaMs, dt, worldDeltaX);
  }

  public walk(dx: number) {
    if (this.hitStaggerRemaining > 0) return;
    super.walk(dx);
  }

  public attack() {
    if (this.hitStaggerRemaining > 0) return;
    if (this.sprite && this.enraged) {
      this.sprite.anims.timeScale = 1.3;
    }
    super.attack();
  }

  protected applyIdleTint() {
    if (!this.sprite) return;
    if (this.enraged) {
      this.sprite.setTint(0xff6b6b);
    } else if (this.isBoss) {
      this.sprite.setTint(0xffd27d);
    } else {
      this.sprite.clearTint();
    }
  }

  protected getIdleAnim(): string {
    return "paladin_idle";
  }
  protected getWalkAnim(): string {
    return "paladin_walk";
  }
  protected getAttackAnim(): string {
    return "paladin_attack";
  }
  protected getDeathAnim(): string {
    return "paladin_death";
  }
  protected getWalkSpeed(): number {
    const tierAdd = this.isBoss ? Math.min(1.4, (this.bossTier - 1) * 0.35) : 0;
    if (this.enraged) return 4.3 + tierAdd;
    return (this.isBoss ? 3.2 : 3.0) + tierAdd;
  }
  protected getAttackReloadMs(): number {
    if (!this.isBoss) return 2600;
    const base = this.enraged ? 1500 : 2200;
    return Math.max(950, base - (this.bossTier - 1) * 180);
  }
  protected getHpBarOffsetY(): number {
    return this.isBoss ? -172 : -124;
  }

  protected updateHitboxPositions() {
    if (!this.sprite) return;
    this.hitbox?.setPosition(this.sprite.x, 480);
    this.range?.setPosition(this.sprite.x, 480);
    if (this.attackHitbox) {
      const reach = this.isBoss ? 105 : 82;
      this.attackHitbox.setPosition(
        this.sprite.flipX ? this.sprite.x - reach : this.sprite.x + reach,
        480
      );
    }
  }
}
