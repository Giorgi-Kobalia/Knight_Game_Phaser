import Phaser from "phaser";
import { knight_constants } from "../../constants";
import type { SoundManager } from "../../systems/sound.manager";
import type { VfxManager } from "../../systems/vfx.manager";
import { getViewCenterX } from "../../utils/viewport.helper";

const KNIGHT = knight_constants;

export const KNIGHT_MAX_LIVES = 5;
export const KNIGHT_START_LIVES = 3;
export const KNIGHT_MAX_STAMINA = 100;
export const KNIGHT_DASH_COOLDOWN_MS = 1100;
export const KNIGHT_DASH_DURATION_MS = 210;
export const KNIGHT_PARRY_WINDOW_MS = 210;

export class Knight {
  public scene: Phaser.Scene;
  public knight?: Phaser.GameObjects.Sprite;

  public canIdle: boolean = true;
  public isShieldActivated: boolean = false;
  public dead: boolean = false;
  public isInvincible: boolean = false;
  public lives: number = KNIGHT_START_LIVES;
  public isFullyDead: boolean = false;
  public isAttacking: boolean = false;
  public attackSwingId: number = 0;

  // Stamina & Parry
  public stamina: number = KNIGHT_MAX_STAMINA;
  public guardBroken: boolean = false;
  private guardBreakTimer: number = 0;
  private parryWindowRemaining: number = 0;

  // Dash (on E / CTRL)
  public isDashing: boolean = false;
  public dashDirection: number = 1; // 1 = right, -1 = left
  public dashCooldownRemaining: number = 0;
  public dashSwingId: number = 0;
  private dashRemaining: number = 0;
  private dashAfterimageTimer: number = 0;

  // Buffs (ms remaining)
  public fireBuffRemaining: number = 0;
  public aegisBuffRemaining: number = 0;
  public hasteBuffRemaining: number = 0;

  // Hitboxes
  public hitbox?: Phaser.GameObjects.Rectangle;
  public attackHitbox?: Phaser.GameObjects.Rectangle;
  public shieldHitbox?: Phaser.GameObjects.Rectangle;
  public range?: Phaser.GameObjects.Rectangle;

  // Dust timer
  private dustTimer: number = 0;

  // Inputs
  public keys?: {
    A: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    CTRL: Phaser.Input.Keyboard.Key;
    F: Phaser.Input.Keyboard.Key;
    J: Phaser.Input.Keyboard.Key;
  };

  private sound: SoundManager;
  private vfx: VfxManager;
  private onDamageCallback?: () => void;
  private onFireWaveCallback?: (x: number, y: number, goingLeft: boolean) => void;
  private queuedMouseAttack: boolean = false;

  constructor(
    scene: Phaser.Scene,
    sound: SoundManager,
    vfx: VfxManager,
    onDamageCallback?: () => void,
    onFireWaveCallback?: (x: number, y: number, goingLeft: boolean) => void
  ) {
    this.scene = scene;
    this.sound = sound;
    this.vfx = vfx;
    this.onDamageCallback = onDamageCallback;
    this.onFireWaveCallback = onFireWaveCallback;
  }

  public init() {
    const cx = getViewCenterX(this.scene);
    this.knight = this.scene.add.sprite(cx, 480, KNIGHT[0].spriteKey);
    this.knight.setScale(3);
    this.knight.setDepth(10);

    const kb = this.scene.input.keyboard!;
    this.keys = {
      A: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      D: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      LEFT: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      RIGHT: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      SHIFT: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      SPACE: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      E: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      CTRL: kb.addKey(Phaser.Input.Keyboard.KeyCodes.CTRL),
      F: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F),
      J: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
    };

    this.addHitboxes();
    this.createAnimations();

    // Sync sword hitbox strictly to the swing frames (frames 4..9 of 13)
    this.knight.on(
      "animationupdate",
      (
        anim: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
      ) => {
        if (!this.knight || anim.key !== "knight_attack") return;

        if (frame.index >= 4 && frame.index <= 9) {
          if (!this.attackHitbox) {
            this.attackHitbox = this.scene.add.rectangle(
              this.knight.flipX ? this.knight.x - 68 : this.knight.x + 68,
              this.knight.y,
              92,
              105,
              0xffff00,
              0
            );
          }
          if (frame.index === 5 && this.fireBuffRemaining > 0) {
            const waveX = this.knight.flipX
              ? this.knight.x - 58
              : this.knight.x + 58;
            this.vfx.spawnHitSparks(waveX, this.knight.y, 0xff7b00, 9);
            this.onFireWaveCallback?.(
              waveX,
              this.knight.y - 6,
              this.knight.flipX
            );
          }
        } else if (frame.index > 9 && this.attackHitbox) {
          this.attackHitbox.destroy();
          this.attackHitbox = undefined;
        }
      }
    );

    this.knight.on("animationcomplete", (anim: Phaser.Animations.Animation) => {
      if (anim.key === "knight_attack") {
        this.canIdle = true;
        this.isAttacking = false;
        this.destroyAttackHitbox();
        if (this.knight) {
          this.knight.anims.timeScale = 1;
        }
      }

      if (anim.key === "knight_death") {
        this.scene.tweens.add({
          targets: this.knight,
          alpha: 0,
          duration: 500,
          onComplete: () => {
            this.knight?.destroy();
            this.knight = undefined;
            this.isFullyDead = true;
          },
        });
      }
    });
  }

  private addHitboxes() {
    if (!this.knight) return;

    this.hitbox = this.scene.add.rectangle(
      this.knight.x,
      this.knight.y,
      58,
      102,
      0xff0000,
      0
    );

    this.range = this.scene.add.rectangle(
      this.knight.x,
      this.knight.y,
      150,
      10,
      0x00ff00,
      0
    );
  }

  private createAnimations() {
    KNIGHT.forEach((element) => {
      if (!this.scene.anims.exists(element.animationKey)) {
        this.scene.anims.create({
          key: element.animationKey,
          frames: this.scene.anims.generateFrameNumbers(
            element.spriteKey,
            element.animConfiguration
          ),
          frameRate: element.frameRate,
          repeat: element.repeat,
        });
      }
    });
  }

  public isParryActive(): boolean {
    return this.isShieldActivated && this.parryWindowRemaining > 0;
  }

  public isVulnerable(): boolean {
    return !this.dead && !this.isInvincible && !this.isDashing;
  }

  public getAttackDamage(): number {
    return this.fireBuffRemaining > 0 ? 2 : 1;
  }

  public getCurrentDashCooldownMs(): number {
    return this.hasteBuffRemaining > 0
      ? KNIGHT_DASH_COOLDOWN_MS * 0.5
      : KNIGHT_DASH_COOLDOWN_MS;
  }

  public getDashCooldownRatio(): number {
    return Phaser.Math.Clamp(
      1 - this.dashCooldownRemaining / this.getCurrentDashCooldownMs(),
      0,
      1
    );
  }

  public heal(amount: number = 1): boolean {
    if (this.dead || this.lives >= KNIGHT_MAX_LIVES) return false;
    this.lives = Math.min(KNIGHT_MAX_LIVES, this.lives + amount);
    return true;
  }

  public applyFireBuff(durationMs: number = 9000) {
    this.fireBuffRemaining = Math.max(this.fireBuffRemaining, durationMs);
  }

  public applyAegisBuff(durationMs: number = 9000) {
    this.aegisBuffRemaining = Math.max(this.aegisBuffRemaining, durationMs);
    this.stamina = KNIGHT_MAX_STAMINA;
    this.guardBroken = false;
  }

  public applyHasteBuff(durationMs: number = 9000) {
    this.hasteBuffRemaining = Math.max(this.hasteBuffRemaining, durationMs);
    this.dashCooldownRemaining = Math.min(
      this.dashCooldownRemaining,
      this.getCurrentDashCooldownMs()
    );
  }

  public onBlockedHit(isParry: boolean) {
    if (isParry) {
      this.stamina = Math.min(KNIGHT_MAX_STAMINA, this.stamina + 25);
      this.sound.perfectParry();
      return;
    }

    this.sound.shieldBlock();
    if (this.aegisBuffRemaining <= 0) {
      this.stamina = Math.max(0, this.stamina - 24);
      if (this.stamina <= 0) {
        this.triggerGuardBreak();
      }
    }
  }

  private triggerGuardBreak() {
    this.guardBroken = true;
    this.guardBreakTimer = 1350;
    this.deactivateShield();
    this.sound.guardBreak();
    if (this.knight) {
      this.vfx.floatingText(
        this.knight.x,
        this.knight.y - 75,
        "GUARD BREAK!",
        "#ff5555",
        30
      );
      this.vfx.shake(150, 0.008);
    }
  }

  public idle() {
    if (!this.knight) return;
    this.knight.play("knight_idle", true);
  }

  private walk() {
    if (!this.knight || this.isAttacking || this.isDashing) return;
    this.canIdle = true;
    this.deactivateShield();
    this.knight.play("knight_walk", true);
  }

  private activateShield() {
    if (
      !this.knight ||
      this.isAttacking ||
      this.isDashing ||
      this.guardBroken ||
      this.stamina < 6
    ) {
      return;
    }

    if (!this.isShieldActivated) {
      this.isShieldActivated = true;
      this.canIdle = false;
      this.parryWindowRemaining =
        this.aegisBuffRemaining > 0
          ? KNIGHT_PARRY_WINDOW_MS + 130
          : KNIGHT_PARRY_WINDOW_MS;
      this.knight.play("knight_shield", true);

      if (!this.shieldHitbox) {
        this.shieldHitbox = this.scene.add.rectangle(
          this.knight.flipX ? this.knight.x - 46 : this.knight.x + 46,
          this.knight.y,
          72,
          122,
          0xffff00,
          0
        );
      }
    }
  }

  private deactivateShield() {
    if (!this.isShieldActivated && !this.shieldHitbox) return;
    this.isShieldActivated = false;
    this.parryWindowRemaining = 0;
    if (this.shieldHitbox) {
      this.shieldHitbox.destroy();
      this.shieldHitbox = undefined;
    }
  }

  public queueMouseAttack() {
    if (!this.dead) {
      this.queuedMouseAttack = true;
    }
  }

  public attack() {
    if (!this.knight || this.dead || this.isAttacking || this.isDashing) return;

    this.deactivateShield();
    this.isAttacking = true;
    this.canIdle = false;
    this.attackSwingId++;

    const hasFire = this.fireBuffRemaining > 0;
    this.knight.anims.timeScale = hasFire ? 1.38 : 1;
    this.knight.play("knight_attack", true);
    this.sound.swordSwing(hasFire);
  }

  private startDash(moveInput: number) {
    if (
      !this.knight ||
      this.dead ||
      this.isDashing ||
      this.dashCooldownRemaining > 0
    ) {
      return;
    }

    this.deactivateShield();
    if (this.isAttacking) {
      this.isAttacking = false;
      this.destroyAttackHitbox();
      this.knight.anims.timeScale = 1;
    }

    if (moveInput !== 0) {
      this.dashDirection = moveInput;
      this.knight.setFlipX(moveInput < 0);
    } else {
      this.dashDirection = this.knight.flipX ? -1 : 1;
    }

    this.isDashing = true;
    this.canIdle = false;
    this.dashSwingId++;
    this.dashRemaining = KNIGHT_DASH_DURATION_MS;
    this.dashCooldownRemaining = this.getCurrentDashCooldownMs();
    this.dashAfterimageTimer = 0;

    this.knight.play("knight_walk", true);
    this.sound.dash();
    this.vfx.spawnRunDust(
      this.knight.x,
      this.knight.y + 44,
      this.dashDirection < 0
    );
  }

  public takeDamage() {
    if (!this.knight || !this.isVulnerable()) return;

    this.lives--;
    this.deactivateShield();
    this.sound.playerHurt();
    this.vfx.flashDamage();
    this.onDamageCallback?.();

    if (this.lives <= 0) {
      this.death();
      return;
    }

    this.isInvincible = true;
    this.scene.tweens.add({
      targets: this.knight,
      alpha: 0.2,
      duration: 80,
      yoyo: true,
      repeat: 6,
      onComplete: () => {
        this.isInvincible = false;
        if (this.knight) this.knight.alpha = 1;
      },
    });
  }

  public death() {
    if (!this.knight || this.dead) return;
    this.canIdle = false;
    this.dead = true;
    this.isDashing = false;
    this.isAttacking = false;
    this.deactivateShield();
    this.destroyAttackHitbox();
    this.knight.clearTint();
    this.knight.anims.timeScale = 1;
    this.knight.play("knight_death", true);
    this.sound.gameOver();
  }

  private destroyAttackHitbox() {
    if (this.attackHitbox) {
      this.attackHitbox.destroy();
      this.attackHitbox = undefined;
    }
  }

  private updateHitboxPositions() {
    if (!this.knight) return;

    this.hitbox?.setPosition(this.knight.x, this.knight.y);
    this.range?.setPosition(this.knight.x, this.knight.y);

    if (this.attackHitbox) {
      this.attackHitbox.setPosition(
        this.knight.flipX ? this.knight.x - 68 : this.knight.x + 68,
        this.knight.y
      );
    }

    if (this.shieldHitbox) {
      this.shieldHitbox.setPosition(
        this.knight.flipX ? this.knight.x - 46 : this.knight.x + 46,
        this.knight.y
      );
    }
  }

  private updateTint() {
    if (!this.knight || this.dead) return;

    if (this.isDashing) {
      this.knight.setTint(
        this.hasteBuffRemaining > 0 ? 0x34d399 : 0x93c5fd
      );
    } else if (this.isParryActive()) {
      this.knight.setTint(0xfff088);
    } else if (this.isShieldActivated) {
      this.knight.setTint(this.aegisBuffRemaining > 0 ? 0x38bdf8 : 0x8899ff);
    } else if (this.fireBuffRemaining > 0) {
      this.knight.setTint(0xffaa55);
    } else if (this.hasteBuffRemaining > 0) {
      this.knight.setTint(0x6ee7b7);
    } else if (this.aegisBuffRemaining > 0) {
      this.knight.setTint(0xbae6fd);
    } else {
      this.knight.clearTint();
    }
  }

  public update(deltaMs: number, canControl: boolean): number {
    if (!this.knight || !this.keys) return 0;

    if (this.dead) {
      this.updateHitboxPositions();
      return 0;
    }

    const dtSec = deltaMs / 1000;

    // Cooldowns & Buffs
    if (this.dashCooldownRemaining > 0) {
      this.dashCooldownRemaining = Math.max(
        0,
        this.dashCooldownRemaining - deltaMs
      );
    }
    if (this.fireBuffRemaining > 0) {
      this.fireBuffRemaining = Math.max(0, this.fireBuffRemaining - deltaMs);
    }
    if (this.aegisBuffRemaining > 0) {
      this.aegisBuffRemaining = Math.max(0, this.aegisBuffRemaining - deltaMs);
    }
    if (this.hasteBuffRemaining > 0) {
      this.hasteBuffRemaining = Math.max(0, this.hasteBuffRemaining - deltaMs);
    }
    if (this.guardBroken) {
      this.guardBreakTimer -= deltaMs;
      if (this.guardBreakTimer <= 0) {
        this.guardBroken = false;
        this.stamina = Math.max(this.stamina, 35);
      }
    }
    if (this.parryWindowRemaining > 0) {
      this.parryWindowRemaining = Math.max(
        0,
        this.parryWindowRemaining - deltaMs
      );
    }

    if (!canControl) {
      this.deactivateShield();
      this.idle();
      this.updateHitboxPositions();
      this.updateTint();
      return 0;
    }

    const { A, D, LEFT, RIGHT, SHIFT, SPACE, E, CTRL, F, J } = this.keys;
    const pointer = this.scene.input.activePointer;
    const rmbDown = pointer.rightButtonDown();

    const moveLeft = A.isDown || LEFT.isDown;
    const moveRight = D.isDown || RIGHT.isDown;
    const moveInput = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    // Trigger Dash on E or CTRL (can interrupt walk/idle/shield/attack!)
    if (
      Phaser.Input.Keyboard.JustDown(E) ||
      Phaser.Input.Keyboard.JustDown(CTRL)
    ) {
      this.queuedMouseAttack = false;
      this.startDash(moveInput);
    }

    // Active Dash movement
    if (this.isDashing) {
      this.queuedMouseAttack = false;
      this.dashRemaining -= deltaMs;
      this.dashAfterimageTimer += deltaMs;
      if (this.dashAfterimageTimer >= 38) {
        this.dashAfterimageTimer = 0;
        const ghostTint =
          this.hasteBuffRemaining > 0
            ? 0x34d399
            : this.fireBuffRemaining > 0
            ? 0xff9944
            : 0x60a5fa;
        this.vfx.spawnDashAfterimage(this.knight, ghostTint);
      }
      if (this.dashRemaining <= 0) {
        this.isDashing = false;
        this.canIdle = true;
      }
      this.updateHitboxPositions();
      this.updateTint();
      const dashSpeed = this.hasteBuffRemaining > 0 ? 18.2 : 15.5;
      return this.dashDirection > 0 ? -dashSpeed : dashSpeed;
    }

    // Attack check (SPACE, LMB, F, or J)
    const attackPressed =
      Phaser.Input.Keyboard.JustDown(SPACE) ||
      Phaser.Input.Keyboard.JustDown(F) ||
      Phaser.Input.Keyboard.JustDown(J) ||
      this.queuedMouseAttack;
    this.queuedMouseAttack = false;

    let requestedWorldSpeed = 0;

    if (attackPressed && !this.isAttacking) {
      // Allow facing toward pressed direction when attacking
      if (moveInput < 0) this.knight.setFlipX(true);
      else if (moveInput > 0) this.knight.setFlipX(false);
      this.attack();
    } else if (!this.isAttacking) {
      const shieldHeld = SHIFT.isDown || rmbDown;

      if (shieldHeld && !this.guardBroken && this.stamina > 0) {
        if (moveInput < 0) this.knight.setFlipX(true);
        else if (moveInput > 0) this.knight.setFlipX(false);
        this.activateShield();
      } else {
        this.deactivateShield();

        const moveSpeed = this.hasteBuffRemaining > 0 ? 8.3 : 6.2;
        if (moveInput < 0) {
          this.knight.setFlipX(true);
          this.walk();
          requestedWorldSpeed = moveSpeed;
        } else if (moveInput > 0) {
          this.knight.setFlipX(false);
          this.walk();
          requestedWorldSpeed = -moveSpeed;
        } else if (this.canIdle) {
          this.idle();
        }
      }
    }

    // Stamina drain / regen
    if (this.isShieldActivated) {
      if (this.aegisBuffRemaining <= 0) {
        this.stamina = Math.max(0, this.stamina - 24 * dtSec);
        if (this.stamina <= 0) {
          this.triggerGuardBreak();
        }
      }
    } else {
      const regenRate = this.guardBroken ? 18 : 34;
      this.stamina = Math.min(
        KNIGHT_MAX_STAMINA,
        this.stamina + regenRate * dtSec
      );
    }

    // Run dust particles
    if (requestedWorldSpeed !== 0) {
      this.dustTimer += deltaMs;
      if (this.dustTimer >= 165) {
        this.dustTimer = 0;
        this.vfx.spawnRunDust(
          this.knight.x,
          this.knight.y + 46,
          requestedWorldSpeed > 0
        );
      }
    }

    this.updateHitboxPositions();
    this.updateTint();

    return requestedWorldSpeed;
  }

  public recenter(cx: number) {
    if (!this.knight) return;
    this.knight.x = cx;
    this.updateHitboxPositions();
  }

  public destroy() {
    this.deactivateShield();
    this.destroyAttackHitbox();
    this.hitbox?.destroy();
    this.range?.destroy();
    this.knight?.destroy();
  }
}
