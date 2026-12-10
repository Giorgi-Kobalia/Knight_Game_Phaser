import Phaser from "phaser";
import { necromancer_constants } from "../../constants";
import { BaseEnemy, type EnemySceneBridge } from "./base-enemy.entity";
import { getViewWidth } from "../../utils/viewport.helper";

const NECROMANCER = necromancer_constants;

export class Necromancer extends BaseEnemy {
  private bossTier: number = 1;
  private enraged: boolean = false;
  private summonTimerMs: number = 5500;

  constructor(
    scene: EnemySceneBridge,
    isBoss: boolean = false,
    bossTier: number = 1
  ) {
    super(scene);
    this.isBoss = isBoss;
    this.bossTier = Math.max(1, bossTier);
    this.maxHp = isBoss ? 8 + (this.bossTier - 1) * 3 : 1;
    this.hp = this.maxHp;
    this.scoreValue = isBoss ? 210 + (this.bossTier - 1) * 75 : 30;
    this.bossName = isBoss
      ? this.bossTier > 1
        ? `ARCH-NECROMANCER MK.${this.bossTier}`
        : "ARCH-NECROMANCER"
      : "";
  }

  public init(spawnSide?: "left" | "right") {
    const { x, facingLeft } = this.getSpawnX(spawnSide);
    const y = this.isBoss ? 455 : 468;
    this.sprite = this.scene.add.sprite(x, y, NECROMANCER[0].spriteKey);
    this.sprite.setScale(this.isBoss ? 3.85 : 3);
    this.sprite.setFlipX(facingLeft);
    this.sprite.setDepth(this.isBoss ? 11 : 9);

    this.ensureAnimations(NECROMANCER);
    this.createHpBar();

    this.hitbox = this.scene.add.rectangle(
      x,
      480,
      this.isBoss ? 58 : 46,
      this.isBoss ? 138 : 120,
      0xff0000,
      0
    );
    this.range = this.scene.add.rectangle(
      x,
      480,
      this.isBoss ? 820 : 720,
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
          anim.key === "necromancer_attack" &&
          frame.index === 31
        ) {
          this.castSkulls();
        }
      }
    );

    this.sprite.on("animationcomplete", (anim: Phaser.Animations.Animation) => {
      if (anim.key === "necromancer_attack") {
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

  private castSkulls() {
    if (!this.sprite) return;
    const facingLeft = this.sprite.flipX;
    const extraSkulls = this.isBoss ? Math.min(2, this.bossTier - 1) : 0;
    const count = !this.isBoss ? 1 : (this.enraged ? 3 : 2) + extraSkulls;

    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * Math.max(150, 220 - (this.bossTier - 1) * 18), () => {
        if (!this.sprite || this.dead) return;
        const speedMult =
          (this.isBoss ? 1.15 : 1) +
          (this.isBoss ? Math.min(0.4, (this.bossTier - 1) * 0.1) : 0);
        this.scene.spawnProjectile(
          facingLeft ? this.sprite.x - 46 : this.sprite.x + 46,
          468 + (i % 2 === 0 ? -8 : 8),
          facingLeft,
          "skull",
          speedMult
        );
        this.scene.soundManager.skullCast();
      });
    }
  }

  private summonMinions() {
    if (!this.sprite || this.dead || this.scene.knight.dead) return;

    this.scene.soundManager.summon();
    this.scene.vfx.spawnArcaneBurst(this.sprite.x, 470, 0xc084fc);
    this.scene.vfx.floatingText(
      this.sprite.x,
      this.sprite.y - 105,
      "ARISE!",
      "#d8b4fe",
      32
    );

    const spawnOffset = this.sprite.flipX ? -90 : 90;
    const screenW = getViewWidth(this.scene);
    const summonX = Phaser.Math.Clamp(
      this.sprite.x + spawnOffset,
      60,
      screenW - 60
    );
    this.scene.spawnMinion(summonX, "ronin");
    if (this.enraged || this.bossTier >= 2) {
      const secondX = Phaser.Math.Clamp(
        this.sprite.x - spawnOffset,
        60,
        screenW - 60
      );
      this.scene.spawnMinion(
        secondX,
        this.bossTier >= 3 ? "archer" : "ronin"
      );
    }
  }

  protected onDamagedButAlive() {
    if (!this.sprite || !this.isBoss) return;
    if (!this.enraged && this.hp <= Math.ceil(this.maxHp / 2)) {
      this.enraged = true;
      this.sprite.anims.timeScale = 1.3;
      this.scene.soundManager.bossWarning();
      this.scene.vfx.spawnArcaneBurst(this.sprite.x, this.sprite.y, 0xe879f9);
      this.scene.vfx.shake(210, 0.01);
      this.scene.vfx.floatingText(
        this.sprite.x,
        this.sprite.y - 110,
        "NECRO LORD!",
        "#e879f9",
        34
      );
      this.summonMinions();
    }
  }

  public update(deltaMs: number, dt: number, worldDeltaX: number) {
    if (this.isBoss && !this.dead && this.stunnedRemaining <= 0) {
      this.summonTimerMs -= deltaMs;
      if (this.summonTimerMs <= 0) {
        const baseSummon = this.enraged ? 6200 : 8000;
        this.summonTimerMs = Math.max(
          4200,
          baseSummon - (this.bossTier - 1) * 650
        );
        this.summonMinions();
      }
    }
    super.update(deltaMs, dt, worldDeltaX);
  }

  protected applyIdleTint() {
    if (!this.sprite) return;
    if (this.enraged) {
      this.sprite.setTint(0xe879f9);
    } else if (this.isBoss) {
      this.sprite.setTint(0xa855f7);
    } else {
      this.sprite.clearTint();
    }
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
    return this.isBoss ? 3.2 : 3.0;
  }
  protected getAttackReloadMs(): number {
    if (!this.isBoss) return 3400;
    const base = this.enraged ? 1900 : 2500;
    return Math.max(1200, base - (this.bossTier - 1) * 200);
  }
  protected getHpBarOffsetY(): number {
    return this.isBoss ? -144 : -92;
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
