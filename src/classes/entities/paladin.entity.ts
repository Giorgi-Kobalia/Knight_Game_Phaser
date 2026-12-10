import Phaser from "phaser";
import { paladin_constants } from "../../constants";
import { BaseEnemy, type EnemySceneBridge } from "./base-enemy.entity";

const PALADIN = paladin_constants;

export class Paladin extends BaseEnemy {
  private enraged: boolean = false;
  private hitStaggerRemaining: number = 0;

  constructor(
    scene: EnemySceneBridge,
    isBoss: boolean = false,
    bossCycle: number = 1
  ) {
    super(scene);
    this.isBoss = isBoss;
    this.maxHp = isBoss ? 6 + (bossCycle - 1) * 2 : 2;
    this.hp = this.maxHp;
    this.scoreValue = isBoss ? 150 : 40;
    this.bossName = isBoss
      ? bossCycle > 1
        ? `IRON PALADIN MK.${bossCycle}`
        : "IRON PALADIN"
      : "";
  }

  public init(spawnSide?: "left" | "right") {
    const { x, facingLeft } = this.getSpawnX(spawnSide);
    const baseY = this.isBoss ? 500 : 514;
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
            this.scene.vfx.shake(120, 0.007);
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
    if (this.enraged) return 4.3;
    return this.isBoss ? 3.2 : 3.0;
  }
  protected getAttackReloadMs(): number {
    if (this.enraged) return 1500;
    return this.isBoss ? 2200 : 2600;
  }
  protected getHpBarOffsetY(): number {
    return this.isBoss ? -128 : -106;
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
