import Phaser from "phaser";
import {
  Archer,
  Background,
  BaseEnemy,
  KNIGHT_MAX_LIVES,
  KNIGHT_MAX_STAMINA,
  Knight,
  Necromancer,
  Paladin,
  Pickup,
  Projectile,
  Ronin,
  type EnemySceneBridge,
  type PickupType,
  type ProjectileType,
} from "../classes";
import {
  archer_constants,
  bullets_constants,
  knight_constants,
  necromancer_constants,
  paladin_constants,
  ronin_constants,
} from "../constants";
import { bg_manifest } from "../manifests";
import { SoundManager } from "../systems/sound.manager";
import { VfxManager } from "../systems/vfx.manager";
import { createText } from "../utils/text.helper";

const HIGH_SCORE_KEY = "knight_game_hs";
const BEST_WAVE_KEY = "knight_game_best_wave";
const COMBO_DURATION_MS = 4800;

type GameState = "menu" | "playing" | "paused" | "gameover";

interface SceneRestartData {
  autoStart?: boolean;
}

export class MainScene extends Phaser.Scene implements EnemySceneBridge {
  public knight!: Knight;
  public soundManager!: SoundManager;
  public vfx!: VfxManager;

  private background!: Background;
  private state: GameState = "menu";
  private autoStart: boolean = false;

  // Entities & pools
  private enemies: BaseEnemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];

  // Score, Combo & Stats
  private score: number = 0;
  private highScore: number = 0;
  private bestWave: number = 1;
  private isNewRecord: boolean = false;
  private combo: number = 0;
  private maxCombo: number = 0;
  private comboTimerMs: number = 0;
  private kills: number = 0;
  private parryCount: number = 0;
  private elapsedRunMs: number = 0;

  // Wave system
  private wave: number = 0;
  private waveRemainingToSpawn: number = 0;
  private waveSpawnTimerMs: number = 0;
  private waveSpawnDelayMs: number = 2200;
  private waveBreatherMs: number = 0;
  private activeBoss: BaseEnemy | null = null;
  private unlockedTypes: Set<string> = new Set();

  // HUD elements
  private hudContainer!: Phaser.GameObjects.Container;
  private centerHud!: Phaser.GameObjects.Container;
  private rightHud!: Phaser.GameObjects.Container;
  private heartIcons: Phaser.GameObjects.Image[] = [];
  private staminaBarFill!: Phaser.GameObjects.Rectangle;
  private staminaLabel!: Phaser.GameObjects.Text;
  private dashBarFill!: Phaser.GameObjects.Rectangle;
  private dashLabel!: Phaser.GameObjects.Text;
  private fireBuffBadge!: Phaser.GameObjects.Container;
  private fireBuffText!: Phaser.GameObjects.Text;
  private aegisBuffBadge!: Phaser.GameObjects.Container;
  private aegisBuffText!: Phaser.GameObjects.Text;

  private scoreText!: Phaser.GameObjects.Text;
  private highScoreText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private comboBarBg!: Phaser.GameObjects.Rectangle;
  private comboBarFill!: Phaser.GameObjects.Rectangle;

  private muteBtnText!: Phaser.GameObjects.Text;
  private hudFsBtnText!: Phaser.GameObjects.Text;
  private pauseBtnText!: Phaser.GameObjects.Text;

  // Boss HUD bar
  private bossBarContainer!: Phaser.GameObjects.Container;
  private bossBarTitle!: Phaser.GameObjects.Text;
  private bossBarFill!: Phaser.GameObjects.Rectangle;

  // Offscreen warning indicators
  private leftWarning!: Phaser.GameObjects.Text;
  private rightWarning!: Phaser.GameObjects.Text;

  // Ambient fireflies
  private fireflies: {
    dot: Phaser.GameObjects.Arc;
    vx: number;
    vy: number;
    phase: number;
    speed: number;
  }[] = [];

  // Overlays & responsive anchors
  private menuOverlay!: Phaser.GameObjects.Container;
  private menuBackdrop!: Phaser.GameObjects.Rectangle;
  private menuCenter!: Phaser.GameObjects.Container;
  private menuFsContainer!: Phaser.GameObjects.Container;
  private menuFsBtnText!: Phaser.GameObjects.Text;

  private pauseOverlay!: Phaser.GameObjects.Container;
  private pauseBackdrop!: Phaser.GameObjects.Rectangle;
  private pauseCenter!: Phaser.GameObjects.Container;
  private pauseMuteBtn!: Phaser.GameObjects.Text;
  private pauseFsBtn!: Phaser.GameObjects.Text;

  private gameOverOverlay?: Phaser.GameObjects.Container;
  private gameOverBackdrop?: Phaser.GameObjects.Rectangle;
  private gameOverCenter?: Phaser.GameObjects.Container;

  // Keys
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyP!: Phaser.Input.Keyboard.Key;
  private keyM!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyEnter!: Phaser.Input.Keyboard.Key;

  constructor() {
    super("MainScene");
  }

  public init(data?: SceneRestartData) {
    this.autoStart = Boolean(data?.autoStart);
    this.state = "menu";
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.heartIcons = [];
    this.fireflies = [];
    this.gameOverOverlay = undefined;
    this.gameOverBackdrop = undefined;
    this.gameOverCenter = undefined;

    this.score = 0;
    this.isNewRecord = false;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimerMs = 0;
    this.kills = 0;
    this.parryCount = 0;
    this.elapsedRunMs = 0;

    this.wave = 0;
    this.waveRemainingToSpawn = 0;
    this.waveSpawnTimerMs = 0;
    this.waveSpawnDelayMs = 2200;
    this.waveBreatherMs = 0;
    this.activeBoss = null;
    this.unlockedTypes = new Set(["Ronin"]);
  }

  public preload() {
    const loadSpritesheets = (
      constants: {
        spriteKey: string;
        spritePath: string;
        spriteConfiguration: Phaser.Types.Textures.SpriteSheetConfig;
      }[]
    ) => {
      constants.forEach((element) => {
        if (!this.textures.exists(element.spriteKey)) {
          this.load.spritesheet(
            element.spriteKey,
            element.spritePath,
            element.spriteConfiguration
          );
        }
      });
    };

    bullets_constants.forEach((element) => {
      if (!this.textures.exists(element.spriteKey)) {
        this.load.image(element.spriteKey, element.spritePath);
      }
    });

    bg_manifest.forEach((element) => {
      if (!this.textures.exists(element.key)) {
        this.load.image(element.key, element.path);
      }
    });

    loadSpritesheets(archer_constants);
    loadSpritesheets(necromancer_constants);
    loadSpritesheets(paladin_constants);
    loadSpritesheets(ronin_constants);
    loadSpritesheets(knight_constants);

    this.load.font("custom", "./fonts/font.ttf");
  }

  public create() {
    this.anims.resumeAll();
    this.tweens.resumeAll();

    this.soundManager = new SoundManager();
    this.vfx = new VfxManager(this);
    this.vfx.init();

    this.highScore = parseInt(localStorage.getItem(HIGH_SCORE_KEY) || "0", 10);
    this.bestWave = parseInt(localStorage.getItem(BEST_WAVE_KEY) || "1", 10);

    this.background = new Background(this);
    this.background.init();

    this.knight = new Knight(this, this.soundManager, this.vfx, () => {
      this.resetCombo();
    });
    this.knight.init();

    const kb = this.input.keyboard!;
    this.keyEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.keyP = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
    this.keyM = kb.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.keyR = kb.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);

    // LMB attack during gameplay (ignoring top-right HUD button zone)
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      this.soundManager.unlock();
      if (this.state !== "playing") return;
      if (pointer.leftButtonDown()) {
        const w = this.cameras.main.width;
        const inTopRightHud = pointer.x > w - 415 && pointer.y < 80;
        if (!inTopRightHud) {
          this.knight.queueMouseAttack();
        }
      }
    });

    this.createFireflies();
    this.createHud();
    this.createBossBar();
    this.createEdgeWarnings();
    this.createMenuOverlay();
    this.createPauseOverlay();

    const onScaleResize = (gameSize: Phaser.Structs.Size) => {
      this.handleResize(gameSize.width, gameSize.height);
    };
    const onFullscreenSync = () => {
      this.updateFullscreenLabels();
    };

    this.scale.on(Phaser.Scale.Events.RESIZE, onScaleResize);
    this.scale.on(Phaser.Scale.Events.ENTER_FULLSCREEN, onFullscreenSync);
    this.scale.on(Phaser.Scale.Events.LEAVE_FULLSCREEN, onFullscreenSync);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onScaleResize);
      this.scale.off(Phaser.Scale.Events.ENTER_FULLSCREEN, onFullscreenSync);
      this.scale.off(Phaser.Scale.Events.LEAVE_FULLSCREEN, onFullscreenSync);
    });

    if (this.autoStart) {
      this.startGame();
    } else {
      this.hudContainer.setVisible(false);
    }
  }

  // ==================== AMBIENT FIREFLIES ====================

  private createFireflies() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    for (let i = 0; i < 24; i++) {
      const color = i % 3 === 0 ? 0x7dd3fc : 0xfde047;
      const radius = Phaser.Math.FloatBetween(1.6, 3.2);
      const dot = this.add.circle(
        Phaser.Math.Between(0, w),
        Phaser.Math.Between(70, h - 110),
        radius,
        color,
        0.5
      );
      dot.setDepth(6);
      this.fireflies.push({
        dot,
        vx: Phaser.Math.FloatBetween(-0.22, 0.22),
        vy: Phaser.Math.FloatBetween(-0.14, 0.14),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        speed: Phaser.Math.FloatBetween(0.002, 0.0045),
      });
    }
  }

  private updateFireflies(deltaMs: number, dt: number, worldDeltaX: number) {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    for (const f of this.fireflies) {
      f.phase += deltaMs * f.speed;
      f.dot.x += f.vx * dt + worldDeltaX * 0.22;
      f.dot.y += (f.vy + Math.sin(f.phase) * 0.18) * dt;
      f.dot.setAlpha(0.18 + (Math.sin(f.phase * 1.4) * 0.5 + 0.5) * 0.58);

      if (f.dot.x < -12) f.dot.x = w + 12;
      else if (f.dot.x > w + 12) f.dot.x = -12;

      if (f.dot.y < 50) f.dot.y = h - 100;
      else if (f.dot.y > h - 90) f.dot.y = 60;
    }
  }

  // ==================== UI CREATION ====================

  private makeText(
    x: number,
    y: number,
    text: string | string[],
    style: Phaser.Types.GameObjects.Text.TextStyle = {}
  ): Phaser.GameObjects.Text {
    return createText(this, x, y, text, style);
  }

  private createHud() {
    const w = this.cameras.main.width;
    const cx = this.cameras.main.centerX;

    this.hudContainer = this.add.container(0, 0).setDepth(180);

    // Top-left: Hearts
    for (let i = 0; i < KNIGHT_MAX_LIVES; i++) {
      const heart = this.add
        .image(34 + i * 40, 32, "vfx_heart_full")
        .setOrigin(0.5, 0.5);
      this.heartIcons.push(heart);
      this.hudContainer.add(heart);
    }

    // Stamina bar
    const barX = 20;
    const staminaY = 66;
    const barW = 200;

    const staminaBg = this.add
      .rectangle(barX, staminaY, barW + 4, 16, 0x0b0f19, 0.85)
      .setOrigin(0, 0.5)
      .setStrokeStyle(2, 0x3b4d70);
    this.staminaBarFill = this.add
      .rectangle(barX + 2, staminaY, barW, 12, 0x38bdf8, 1)
      .setOrigin(0, 0.5);
    this.staminaLabel = this.makeText(barX + barW + 12, staminaY, "SHIELD", {
      font: "normal 18px custom",
      color: "#93c5fd",
      stroke: "#000000",
      strokeThickness: 3,
    });
    this.staminaLabel.setOrigin(0, 0.5);

    // Dash bar
    const dashY = 94;
    const dashBg = this.add
      .rectangle(barX, dashY, barW + 4, 14, 0x0b0f19, 0.85)
      .setOrigin(0, 0.5)
      .setStrokeStyle(2, 0x5c4a26);
    this.dashBarFill = this.add
      .rectangle(barX + 2, dashY, barW, 10, 0xfbbf24, 1)
      .setOrigin(0, 0.5);
    this.dashLabel = this.makeText(barX + barW + 12, dashY, "DASH [E / CTRL]", {
      font: "normal 18px custom",
      color: "#fde68a",
      stroke: "#000000",
      strokeThickness: 3,
    });
    this.dashLabel.setOrigin(0, 0.5);

    // Active buff badges
    this.fireBuffBadge = this.add.container(28, 130).setVisible(false);
    const fireIcon = this.add.image(0, 0, "vfx_fire_icon").setScale(1.6);
    this.fireBuffText = this.makeText(20, 0, "8.0s", {
      font: "normal 22px custom",
      color: "#ff9933",
      stroke: "#000000",
      strokeThickness: 4,
    }).setOrigin(0, 0.5);
    this.fireBuffBadge.add([fireIcon, this.fireBuffText]);

    this.aegisBuffBadge = this.add.container(140, 130).setVisible(false);
    const aegisIcon = this.add.image(0, 0, "vfx_aegis_icon").setScale(1.6);
    this.aegisBuffText = this.makeText(20, 0, "8.0s", {
      font: "normal 22px custom",
      color: "#38bdf8",
      stroke: "#000000",
      strokeThickness: 4,
    }).setOrigin(0, 0.5);
    this.aegisBuffBadge.add([aegisIcon, this.aegisBuffText]);

    // Top-center container: Score, Best, Wave, Combo
    this.centerHud = this.add.container(cx, 0);

    this.scoreText = this.makeText(0, 14, "SCORE : 0", {
      font: "normal 36px custom",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 5,
    }).setOrigin(0.5, 0);

    this.highScoreText = this.makeText(0, 56, `BEST : ${this.highScore}`, {
      font: "normal 20px custom",
      color: "#cbd5e1",
      stroke: "#000000",
      strokeThickness: 4,
    }).setOrigin(0.5, 0);

    this.waveText = this.makeText(0, 84, "WAVE 1", {
      font: "normal 22px custom",
      color: "#fbbf24",
      stroke: "#000000",
      strokeThickness: 4,
    }).setOrigin(0.5, 0);

    this.comboText = this.makeText(0, 114, "", {
      font: "normal 26px custom",
      color: "#fde047",
      stroke: "#000000",
      strokeThickness: 5,
    })
      .setOrigin(0.5, 0)
      .setVisible(false);

    this.comboBarBg = this.add
      .rectangle(0, 148, 130, 8, 0x0b0f19, 0.85)
      .setOrigin(0.5, 0.5)
      .setVisible(false);
    this.comboBarFill = this.add
      .rectangle(-65, 148, 130, 6, 0xfacc15, 1)
      .setOrigin(0, 0.5)
      .setVisible(false);

    this.centerHud.add([
      this.scoreText,
      this.highScoreText,
      this.waveText,
      this.comboText,
      this.comboBarBg,
      this.comboBarFill,
    ]);

    // Top-right container: SFX, FULL, PAUSE buttons
    this.rightHud = this.add.container(w, 0);

    const muteBg = this.add
      .rectangle(-322, 34, 130, 36, 0x0f172a, 0.85)
      .setStrokeStyle(2, 0x475569)
      .setInteractive({ useHandCursor: true });
    this.muteBtnText = this.makeText(-322, 34, this.getMuteLabel(), {
      font: "normal 15px custom",
      color: "#e2e8f0",
    }).setOrigin(0.5, 0.5);

    muteBg.on("pointerover", () => muteBg.setStrokeStyle(2, 0xfbbf24));
    muteBg.on("pointerout", () => muteBg.setStrokeStyle(2, 0x475569));
    muteBg.on("pointerdown", () => this.toggleSound());

    const fsBg = this.add
      .rectangle(-190, 34, 114, 36, 0x0f172a, 0.85)
      .setStrokeStyle(2, 0x475569)
      .setInteractive({ useHandCursor: true });
    this.hudFsBtnText = this.makeText(-190, 34, this.getFullscreenShortLabel(), {
      font: "normal 15px custom",
      color: "#e2e8f0",
    }).setOrigin(0.5, 0.5);

    fsBg.on("pointerover", () => fsBg.setStrokeStyle(2, 0xfbbf24));
    fsBg.on("pointerout", () => fsBg.setStrokeStyle(2, 0x475569));
    fsBg.on("pointerdown", () => this.toggleFullscreen());

    const pauseBg = this.add
      .rectangle(-70, 34, 108, 36, 0x0f172a, 0.85)
      .setStrokeStyle(2, 0x475569)
      .setInteractive({ useHandCursor: true });
    this.pauseBtnText = this.makeText(-70, 34, "PAUSE", {
      font: "normal 15px custom",
      color: "#e2e8f0",
    }).setOrigin(0.5, 0.5);

    pauseBg.on("pointerover", () => pauseBg.setStrokeStyle(2, 0xfbbf24));
    pauseBg.on("pointerout", () => pauseBg.setStrokeStyle(2, 0x475569));
    pauseBg.on("pointerdown", () => {
      if (this.state === "playing" || this.state === "paused") {
        this.togglePause();
      }
    });

    this.rightHud.add([
      muteBg,
      this.muteBtnText,
      fsBg,
      this.hudFsBtnText,
      pauseBg,
      this.pauseBtnText,
    ]);

    this.hudContainer.add([
      staminaBg,
      this.staminaBarFill,
      this.staminaLabel,
      dashBg,
      this.dashBarFill,
      this.dashLabel,
      this.fireBuffBadge,
      this.aegisBuffBadge,
      this.centerHud,
      this.rightHud,
    ]);
  }

  private createBossBar() {
    const cx = this.cameras.main.centerX;
    this.bossBarContainer = this.add
      .container(cx, 186)
      .setDepth(185)
      .setVisible(false);

    this.bossBarTitle = this.makeText(0, -24, "IRON PALADIN", {
      font: "normal 24px custom",
      color: "#ff6b6b",
      stroke: "#000000",
      strokeThickness: 4,
    }).setOrigin(0.5, 0.5);

    const bg = this.add
      .rectangle(0, 0, 448, 22, 0x11111a, 0.92)
      .setStrokeStyle(3, 0xfbbf24);
    this.bossBarFill = this.add
      .rectangle(-220, 0, 440, 16, 0xef4444, 1)
      .setOrigin(0, 0.5);

    this.bossBarContainer.add([this.bossBarTitle, bg, this.bossBarFill]);
  }

  private createEdgeWarnings() {
    const w = this.cameras.main.width;
    const y = 445;

    this.leftWarning = this.makeText(32, y, "< !", {
      font: "normal 42px custom",
      color: "#ff4444",
      stroke: "#000000",
      strokeThickness: 6,
    })
      .setOrigin(0, 0.5)
      .setDepth(160)
      .setVisible(false);

    this.rightWarning = this.makeText(w - 32, y, "! >", {
      font: "normal 42px custom",
      color: "#ff4444",
      stroke: "#000000",
      strokeThickness: 6,
    })
      .setOrigin(1, 0.5)
      .setDepth(160)
      .setVisible(false);
  }

  private createMenuOverlay() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const cx = this.cameras.main.centerX;

    this.menuOverlay = this.add.container(0, 0).setDepth(210);
    this.menuBackdrop = this.add.rectangle(cx, h / 2, w, h, 0x060913, 0.62);
    this.menuCenter = this.add.container(cx, 0);

    // Top-right fullscreen toggle on title screen
    this.menuFsContainer = this.add.container(w, 0);
    const menuFsBg = this.add
      .rectangle(-96, 34, 160, 38, 0x0f172a, 0.88)
      .setStrokeStyle(2, 0x475569)
      .setInteractive({ useHandCursor: true });
    this.menuFsBtnText = this.makeText(
      -96,
      34,
      this.getFullscreenMenuLabel(),
      {
        font: "normal 15px custom",
        color: "#e2e8f0",
      }
    ).setOrigin(0.5, 0.5);
    menuFsBg.on("pointerover", () => menuFsBg.setStrokeStyle(2, 0xfbbf24));
    menuFsBg.on("pointerout", () => menuFsBg.setStrokeStyle(2, 0x475569));
    menuFsBg.on("pointerdown", () => this.toggleFullscreen());
    this.menuFsContainer.add([menuFsBg, this.menuFsBtnText]);

    const panel = this.add
      .rectangle(0, h / 2, 960, 472, 0x0f172a, 0.9)
      .setStrokeStyle(3, 0xfbbf24);

    const title = this.makeText(0, 104, "KNIGHT BLADE", {
      font: "normal 74px custom",
      color: "#fde047",
      stroke: "#000000",
      strokeThickness: 8,
    }).setOrigin(0.5, 0.5);

    const subtitle = this.makeText(
      0,
      162,
      `BEST SCORE: ${this.highScore}   |   BEST WAVE: ${this.bestWave}`,
      {
        font: "normal 22px custom",
        color: "#94a3b8",
        stroke: "#000000",
        strokeThickness: 4,
      }
    ).setOrigin(0.5, 0.5);

    const playBtnBg = this.add
      .rectangle(0, 230, 290, 64, 0xb45309, 1)
      .setStrokeStyle(3, 0xfde047)
      .setInteractive({ useHandCursor: true });

    const playBtnText = this.makeText(0, 230, "PLAY", {
      font: "normal 42px custom",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 5,
    }).setOrigin(0.5, 0.5);

    playBtnBg.on("pointerover", () => {
      playBtnBg.setFillStyle(0xd97706);
      playBtnText.setColor("#fef08a");
    });
    playBtnBg.on("pointerout", () => {
      playBtnBg.setFillStyle(0xb45309);
      playBtnText.setColor("#ffffff");
    });
    playBtnBg.on("pointerdown", () => {
      this.soundManager.unlock();
      this.soundManager.uiClick();
      this.startGame();
    });

    const controlsBox = this.add
      .rectangle(0, 392, 880, 198, 0x020617, 0.76)
      .setStrokeStyle(2, 0x334155);

    const controlsTitle = this.makeText(0, 314, "CONTROLS", {
      font: "normal 22px custom",
      color: "#38bdf8",
    }).setOrigin(0.5, 0.5);

    const leftRows: [string, string][] = [
      ["A / D, <- / ->", "Move"],
      ["E / CTRL", "Dash (i-frames)"],
      ["ESC / P", "Pause"],
    ];
    const rightRows: [string, string][] = [
      ["SPACE / LMB", "Attack"],
      ["SHIFT / RMB", "Shield & Parry"],
      ["M", "Toggle Sound"],
    ];

    const controlItems: Phaser.GameObjects.GameObject[] = [];
    const rowStartY = 348;
    const rowStepY = 34;

    leftRows.forEach(([keyLabel, desc], idx) => {
      const y = rowStartY + idx * rowStepY;
      controlItems.push(
        this.makeText(-410, y, keyLabel, {
          font: "normal 17px custom",
          color: "#fde047",
        }).setOrigin(0, 0.5),
        this.makeText(-205, y, `:  ${desc}`, {
          font: "normal 17px custom",
          color: "#e2e8f0",
        }).setOrigin(0, 0.5)
      );
    });

    rightRows.forEach(([keyLabel, desc], idx) => {
      const y = rowStartY + idx * rowStepY;
      controlItems.push(
        this.makeText(35, y, keyLabel, {
          font: "normal 17px custom",
          color: "#fde047",
        }).setOrigin(0, 0.5),
        this.makeText(215, y, `:  ${desc}`, {
          font: "normal 17px custom",
          color: "#e2e8f0",
        }).setOrigin(0, 0.5)
      );
    });

    const tipText = this.makeText(
      0,
      464,
      "TIP: Raise Shield right before impact to PARRY & reflect projectiles!",
      {
        font: "normal 15px custom",
        color: "#93c5fd",
      }
    ).setOrigin(0.5, 0.5);

    this.menuCenter.add([
      panel,
      title,
      subtitle,
      playBtnBg,
      playBtnText,
      controlsBox,
      controlsTitle,
      ...controlItems,
      tipText,
    ]);

    this.menuOverlay.add([
      this.menuBackdrop,
      this.menuCenter,
      this.menuFsContainer,
    ]);
  }

  private createPauseOverlay() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const cx = this.cameras.main.centerX;

    this.pauseOverlay = this.add
      .container(0, 0)
      .setDepth(220)
      .setVisible(false);

    this.pauseBackdrop = this.add.rectangle(cx, h / 2, w, h, 0x020617, 0.72);
    this.pauseCenter = this.add.container(cx, 0);

    const panel = this.add
      .rectangle(0, h / 2, 520, 456, 0x0f172a, 0.95)
      .setStrokeStyle(3, 0x38bdf8);

    const title = this.makeText(0, h / 2 - 176, "PAUSED", {
      font: "normal 52px custom",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 6,
    }).setOrigin(0.5, 0.5);

    const makeBtn = (
      y: number,
      label: string,
      onClick: () => void
    ): Phaser.GameObjects.Text => {
      const bg = this.add
        .rectangle(0, y, 380, 48, 0x1e293b, 1)
        .setStrokeStyle(2, 0x64748b)
        .setInteractive({ useHandCursor: true });
      const txt = this.makeText(0, y, label, {
        font: "normal 22px custom",
        color: "#f8fafc",
      }).setOrigin(0.5, 0.5);
      bg.on("pointerover", () => {
        bg.setFillStyle(0x334155);
        bg.setStrokeStyle(2, 0xfbbf24);
      });
      bg.on("pointerout", () => {
        bg.setFillStyle(0x1e293b);
        bg.setStrokeStyle(2, 0x64748b);
      });
      bg.on("pointerdown", onClick);
      this.pauseCenter.add([bg, txt]);
      return txt;
    };

    this.pauseCenter.add([panel, title]);
    makeBtn(h / 2 - 96, "RESUME", () => this.togglePause());
    makeBtn(h / 2 - 34, "RESTART", () => this.restartRun(true));
    this.pauseMuteBtn = makeBtn(
      h / 2 + 28,
      `SOUND: ${this.soundManager.isMuted() ? "OFF" : "ON"}`,
      () => this.toggleSound()
    );
    this.pauseFsBtn = makeBtn(
      h / 2 + 90,
      this.getFullscreenPauseLabel(),
      () => this.toggleFullscreen()
    );
    makeBtn(h / 2 + 152, "MAIN MENU", () => this.restartRun(false));

    this.pauseOverlay.add([this.pauseBackdrop, this.pauseCenter]);
  }

  private showGameOverOverlay() {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;
    const cx = this.cameras.main.centerX;

    this.gameOverOverlay = this.add.container(0, 0).setDepth(230).setAlpha(0);
    this.gameOverBackdrop = this.add.rectangle(cx, h / 2, w, h, 0x09040a, 0.74);
    this.gameOverCenter = this.add.container(cx, 0);

    const panel = this.add
      .rectangle(0, h / 2, 760, 460, 0x111827, 0.95)
      .setStrokeStyle(3, 0xef4444);

    const title = this.makeText(0, h / 2 - 172, "GAME OVER", {
      font: "normal 62px custom",
      color: "#ff4444",
      stroke: "#000000",
      strokeThickness: 7,
    }).setOrigin(0.5, 0.5);

    const recordBadge = this.makeText(
      0,
      h / 2 - 116,
      this.isNewRecord ? "NEW HIGH SCORE!" : `BEST SCORE: ${this.highScore}`,
      {
        font: "normal 24px custom",
        color: this.isNewRecord ? "#fde047" : "#94a3b8",
        stroke: "#000000",
        strokeThickness: 4,
      }
    ).setOrigin(0.5, 0.5);

    const totalSec = Math.floor(this.elapsedRunMs / 1000);
    const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const ss = String(totalSec % 60).padStart(2, "0");

    const statsBox = this.add
      .rectangle(0, h / 2 + 8, 660, 190, 0x020617, 0.78)
      .setStrokeStyle(2, 0x334155);

    const statRows: [string, string][] = [
      ["FINAL SCORE", String(this.score)],
      ["WAVE REACHED", String(this.wave)],
      ["ENEMIES SLAIN", String(this.kills)],
      ["MAX COMBO / PARRIES", `${this.maxCombo}  /  ${this.parryCount}`],
      ["TIME SURVIVED", `${mm}:${ss}`],
    ];

    const statItems: Phaser.GameObjects.GameObject[] = [];
    statRows.forEach(([label, value], idx) => {
      const y = h / 2 - 60 + idx * 34;
      statItems.push(
        this.makeText(-295, y, label, {
          font: "normal 20px custom",
          color: "#cbd5e1",
        }).setOrigin(0, 0.5),
        this.makeText(295, y, value, {
          font: "normal 20px custom",
          color: "#fde047",
        }).setOrigin(1, 0.5)
      );
    });

    // Buttons
    const retryBg = this.add
      .rectangle(-165, h / 2 + 158, 300, 56, 0xb45309, 1)
      .setStrokeStyle(2, 0xfde047)
      .setInteractive({ useHandCursor: true });
    const retryText = this.makeText(-165, h / 2 + 158, "PLAY AGAIN [R]", {
      font: "normal 22px custom",
      color: "#ffffff",
    }).setOrigin(0.5, 0.5);

    retryBg.on("pointerover", () => retryBg.setFillStyle(0xd97706));
    retryBg.on("pointerout", () => retryBg.setFillStyle(0xb45309));
    retryBg.on("pointerdown", () => {
      this.soundManager.uiClick();
      this.restartRun(true);
    });

    const menuBg = this.add
      .rectangle(165, h / 2 + 158, 260, 56, 0x1e293b, 1)
      .setStrokeStyle(2, 0x64748b)
      .setInteractive({ useHandCursor: true });
    const menuText = this.makeText(165, h / 2 + 158, "MAIN MENU", {
      font: "normal 22px custom",
      color: "#e2e8f0",
    }).setOrigin(0.5, 0.5);

    menuBg.on("pointerover", () => menuBg.setFillStyle(0x334155));
    menuBg.on("pointerout", () => menuBg.setFillStyle(0x1e293b));
    menuBg.on("pointerdown", () => {
      this.soundManager.uiClick();
      this.restartRun(false);
    });

    this.gameOverCenter.add([
      panel,
      title,
      recordBadge,
      statsBox,
      ...statItems,
      retryBg,
      retryText,
      menuBg,
      menuText,
    ]);

    this.gameOverOverlay.add([this.gameOverBackdrop, this.gameOverCenter]);

    this.tweens.add({
      targets: this.gameOverOverlay,
      alpha: 1,
      duration: 380,
      ease: "Power2",
    });
  }

  private getFullscreenShortLabel(): string {
    return this.scale.isFullscreen ? "EXIT FS" : "FULL";
  }

  private getFullscreenMenuLabel(): string {
    return this.scale.isFullscreen ? "EXIT FULL" : "FULLSCREEN";
  }

  private getFullscreenPauseLabel(): string {
    return `FULLSCREEN: ${this.scale.isFullscreen ? "ON" : "OFF"}`;
  }

  private updateFullscreenLabels() {
    this.hudFsBtnText?.setText(this.getFullscreenShortLabel());
    this.menuFsBtnText?.setText(this.getFullscreenMenuLabel());
    this.pauseFsBtn?.setText(this.getFullscreenPauseLabel());
  }

  private toggleFullscreen() {
    this.soundManager.unlock();
    this.soundManager.uiClick();
    if (this.scale.isFullscreen) {
      this.scale.stopFullscreen();
    } else {
      this.scale.startFullscreen();
    }
    this.updateFullscreenLabels();
  }

  private handleResize(width: number, height: number) {
    const cx = width / 2;
    this.cameras.main.setViewport(0, 0, width, height);
    this.background?.resize(width, height);
    this.vfx?.resize(width, height);
    this.knight?.recenter(cx);

    this.centerHud?.setX(cx);
    this.rightHud?.setX(width);
    this.bossBarContainer?.setX(cx);
    this.rightWarning?.setX(width - 32);

    this.menuBackdrop?.setPosition(cx, height / 2).setSize(width, height);
    this.menuCenter?.setX(cx);
    this.menuFsContainer?.setX(width);

    this.pauseBackdrop?.setPosition(cx, height / 2).setSize(width, height);
    this.pauseCenter?.setX(cx);

    this.gameOverBackdrop?.setPosition(cx, height / 2).setSize(width, height);
    this.gameOverCenter?.setX(cx);
  }

  // ==================== STATE CONTROL ====================

  private startGame() {
    this.state = "playing";
    this.menuOverlay.setVisible(false);
    this.hudContainer.setVisible(true);
    this.startNextWave();
  }

  private togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.pauseOverlay.setVisible(true);
      this.anims.pauseAll();
      this.tweens.pauseAll();
      this.soundManager.uiClick();
    } else if (this.state === "paused") {
      this.state = "playing";
      this.pauseOverlay.setVisible(false);
      this.anims.resumeAll();
      this.tweens.resumeAll();
      this.soundManager.uiClick();
    }
  }

  private getMuteLabel(): string {
    return this.soundManager.isMuted() ? "SFX: OFF" : "SFX: ON";
  }

  private toggleSound() {
    this.soundManager.toggleMute();
    this.muteBtnText.setText(this.getMuteLabel());
    if (this.pauseMuteBtn) {
      this.pauseMuteBtn.setText(
        `SOUND: ${this.soundManager.isMuted() ? "OFF" : "ON"}`
      );
    }
  }

  private restartRun(autoStart: boolean) {
    this.anims.resumeAll();
    this.tweens.resumeAll();
    this.scene.restart({ autoStart });
  }

  // ==================== WAVE & ENEMY SPAWNING ====================

  private startNextWave() {
    this.wave++;
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
      localStorage.setItem(BEST_WAVE_KEY, String(this.bestWave));
    }

    const isBossWave = this.wave % 5 === 0;
    const bossCycle = Math.floor(this.wave / 5);

    if (this.wave === 2 && !this.unlockedTypes.has("Archer")) {
      this.unlockedTypes.add("Archer");
      this.showBanner("WAVE 2  —  ARCHER UNLEASHED!", "#ffaa33");
    } else if (this.wave === 3 && !this.unlockedTypes.has("Necromancer")) {
      this.unlockedTypes.add("Necromancer");
      this.showBanner("WAVE 3  —  NECROMANCER UNLEASHED!", "#c084fc");
    } else if (this.wave === 4 && !this.unlockedTypes.has("Paladin")) {
      this.unlockedTypes.add("Paladin");
      this.showBanner("WAVE 4  —  PALADIN UNLEASHED!", "#f97316");
    } else if (isBossWave) {
      this.showBanner(`BOSS WAVE ${this.wave}  —  IRON PALADIN!`, "#ff4455");
    } else {
      this.showBanner(`WAVE ${this.wave}`, "#fde047");
    }

    if (isBossWave) {
      this.soundManager.bossWarning();
      const boss = new Paladin(this, true, bossCycle);
      boss.init("right");
      this.enemies.push(boss);
      this.activeBoss = boss;
      this.bossBarTitle.setText(boss.bossName);
      this.bossBarContainer.setVisible(true);

      this.waveRemainingToSpawn = 2 + bossCycle;
      this.waveSpawnDelayMs = Math.max(1500, 2600 - this.wave * 60);
      this.waveSpawnTimerMs = 2000;
    } else {
      this.soundManager.waveStart();
      this.waveRemainingToSpawn = Math.min(20, 3 + this.wave * 2);
      this.waveSpawnDelayMs = Math.max(950, 2350 - this.wave * 115);
      this.waveSpawnTimerMs = 650;
    }
  }

  private spawnWaveEnemy() {
    if (this.knight.dead || this.waveRemainingToSpawn <= 0) return;

    const pool: Array<() => BaseEnemy> = [() => new Ronin(this)];
    if (this.wave >= 2) pool.push(() => new Archer(this));
    if (this.wave >= 3) pool.push(() => new Necromancer(this));
    if (this.wave >= 4) pool.push(() => new Paladin(this, false));

    const factory = Phaser.Utils.Array.GetRandom(pool);
    const enemy = factory();
    enemy.init();
    this.enemies.push(enemy);
    this.waveRemainingToSpawn--;
  }

  private showBanner(text: string, color: string) {
    const cx = this.cameras.main.centerX;
    const banner = this.makeText(cx, 200, text, {
      font: "normal 38px custom",
      color,
      stroke: "#000000",
      strokeThickness: 6,
    })
      .setOrigin(0.5, 0.5)
      .setDepth(170)
      .setAlpha(0)
      .setScale(0.85);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      scale: 1,
      duration: 240,
      ease: "Back.easeOut",
      onComplete: () => {
        this.time.delayedCall(1400, () => {
          this.tweens.add({
            targets: banner,
            alpha: 0,
            y: 175,
            duration: 300,
            onComplete: () => banner.destroy(),
          });
        });
      },
    });
  }

  // ==================== COMBAT, COMBO, DROPS & PROJECTILES ====================

  public spawnProjectile(
    x: number,
    y: number,
    goingLeft: boolean,
    type: ProjectileType
  ) {
    const proj = new Projectile(this, x, y, goingLeft, type);
    this.projectiles.push(proj);
  }

  private getComboMultiplier(): number {
    if (this.combo >= 15) return 5;
    if (this.combo >= 10) return 4;
    if (this.combo >= 6) return 3;
    if (this.combo >= 3) return 2;
    return 1;
  }

  private incrementCombo() {
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimerMs = COMBO_DURATION_MS;

    this.tweens.killTweensOf(this.comboText);
    this.comboText.setScale(1.28);
    this.tweens.add({
      targets: this.comboText,
      scale: 1,
      duration: 180,
      ease: "Back.easeOut",
    });
  }

  private resetCombo() {
    this.combo = 0;
    this.comboTimerMs = 0;
  }

  public onPerfectParry(x: number, y: number) {
    this.parryCount++;
    this.incrementCombo();
    this.addScore(15 * this.getComboMultiplier(), x, y - 20);
  }

  public onEnemyKilled(enemy: BaseEnemy) {
    this.kills++;
    this.incrementCombo();

    const mult = this.getComboMultiplier();
    const earned = enemy.scoreValue * mult;
    const x = enemy.sprite?.x ?? this.cameras.main.centerX;
    const y = enemy.sprite?.y ?? 480;

    this.addScore(earned, x, y - 30, mult > 1 ? ` (x${mult})` : "");

    if (enemy === this.activeBoss) {
      this.activeBoss = null;
      this.bossBarContainer.setVisible(false);
    }

    this.maybeSpawnPickup(x, enemy.isBoss);
  }

  private addScore(
    amount: number,
    x?: number,
    y?: number,
    suffix: string = ""
  ) {
    this.score += amount;

    if (x !== undefined && y !== undefined) {
      this.vfx.floatingText(x, y, `+${amount}${suffix}`, "#ffff55", 34);
    }

    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.isNewRecord = true;
      localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
    }
  }

  private maybeSpawnPickup(x: number, guaranteed: boolean) {
    const chance = guaranteed ? 1 : 0.22;
    if (Math.random() > chance) return;

    let type: PickupType;
    const r = Math.random();
    if (this.knight.lives < 3 && r < 0.52) {
      type = "heart";
    } else if (r < 0.26 && this.knight.lives < KNIGHT_MAX_LIVES) {
      type = "heart";
    } else if (r < 0.65) {
      type = "fire";
    } else {
      type = "aegis";
    }

    this.pickups.push(new Pickup(this, x, 492, type));
  }

  private updateProjectiles(dt: number, worldDeltaX: number) {
    for (const proj of this.projectiles) {
      proj.update(dt, worldDeltaX);
      if (proj.destroyed) continue;

      const projBounds = proj.getBounds();

      if (proj.reflected) {
        // Reflected friendly projectile damages enemies!
        for (const enemy of this.enemies) {
          if (enemy.dead || !enemy.hitbox) continue;
          if (
            Phaser.Geom.Intersects.RectangleToRectangle(
              projBounds,
              enemy.hitbox.getBounds()
            )
          ) {
            this.vfx.floatingText(
              proj.sprite.x,
              proj.sprite.y - 35,
              "REFLECT!",
              "#ffe066",
              28
            );
            enemy.takeHit(3, proj.sprite.x, undefined, true);
            proj.destroy();
            break;
          }
        }
        continue;
      }

      // Enemy projectile vs Knight shield
      if (
        this.knight.shieldHitbox &&
        Phaser.Geom.Intersects.RectangleToRectangle(
          projBounds,
          this.knight.shieldHitbox.getBounds()
        )
      ) {
        const isParry = this.knight.isParryActive();
        this.knight.onBlockedHit(isParry);
        this.vfx.spawnShieldBlock(proj.sprite.x, proj.sprite.y, isParry);
        if (isParry) {
          proj.reflect();
          this.onPerfectParry(proj.sprite.x, proj.sprite.y);
        } else {
          proj.destroy();
        }
        continue;
      }

      // Enemy projectile vs Knight body
      if (
        this.knight.hitbox &&
        this.knight.isVulnerable() &&
        Phaser.Geom.Intersects.RectangleToRectangle(
          projBounds,
          this.knight.hitbox.getBounds()
        )
      ) {
        proj.destroy();
        this.knight.takeDamage();
      }
    }

    this.projectiles = this.projectiles.filter((p) => !p.destroyed);
  }

  private updatePickups(deltaMs: number, worldDeltaX: number) {
    const knightBounds = this.knight.hitbox?.getBounds();

    for (const pickup of this.pickups) {
      pickup.update(deltaMs, worldDeltaX);
      if (pickup.collected || !knightBounds || this.knight.dead) continue;

      if (
        Phaser.Geom.Intersects.RectangleToRectangle(
          knightBounds,
          pickup.getBounds()
        )
      ) {
        this.soundManager.pickup();
        const px = pickup.sprite.x;
        const py = pickup.sprite.y - 35;

        if (pickup.type === "heart") {
          this.knight.heal(1);
          this.vfx.floatingText(px, py, "+1 HP", "#ff5577", 34);
          this.vfx.spawnHitSparks(px, py + 25, 0xff3b5c, 12);
        } else if (pickup.type === "fire") {
          this.knight.applyFireBuff(8500);
          this.vfx.floatingText(px, py, "FIRE BLADE!", "#ff8822", 34);
          this.vfx.spawnHitSparks(px, py + 25, 0xff7b00, 14);
        } else if (pickup.type === "aegis") {
          this.knight.applyAegisBuff(8500);
          this.vfx.floatingText(px, py, "AEGIS SHIELD!", "#38bdf8", 34);
          this.vfx.spawnHitSparks(px, py + 25, 0x38bdf8, 14);
        }

        pickup.destroy();
      }
    }

    this.pickups = this.pickups.filter((p) => !p.collected);
  }

  private getAdjustedWorldSpeed(requestedSpeed: number): number {
    // Allow dashing smoothly right through enemies!
    if (
      requestedSpeed === 0 ||
      !this.knight.hitbox ||
      this.knight.isDashing
    ) {
      return requestedSpeed;
    }

    const knightBounds = this.knight.hitbox.getBounds();

    for (const enemy of this.enemies) {
      if (enemy.dead || !enemy.hitbox) continue;
      const enemyBounds = enemy.hitbox.getBounds();
      if (
        Phaser.Geom.Intersects.RectangleToRectangle(knightBounds, enemyBounds)
      ) {
        const enemyIsLeft = enemyBounds.centerX < knightBounds.centerX;
        if (requestedSpeed > 0 && enemyIsLeft) return 0;
        if (requestedSpeed < 0 && !enemyIsLeft) return 0;
      }
    }

    return requestedSpeed;
  }

  // ==================== HUD REFRESH ====================

  private updateHud(deltaMs: number) {
    // Hearts
    for (let i = 0; i < this.heartIcons.length; i++) {
      this.heartIcons[i].setTexture(
        i < this.knight.lives ? "vfx_heart_full" : "vfx_heart_empty"
      );
    }

    // Stamina bar
    const stamRatio = Phaser.Math.Clamp(
      this.knight.stamina / KNIGHT_MAX_STAMINA,
      0,
      1
    );
    this.staminaBarFill.width = 200 * stamRatio;
    if (this.knight.guardBroken) {
      this.staminaBarFill.setFillStyle(0xef4444);
      this.staminaLabel.setText("GUARD BROKEN").setColor("#f87171");
    } else if (this.knight.aegisBuffRemaining > 0) {
      this.staminaBarFill.setFillStyle(0x7dd3fc);
      this.staminaLabel.setText("AEGIS INF").setColor("#7dd3fc");
    } else {
      this.staminaBarFill.setFillStyle(
        this.knight.isParryActive() ? 0xfde047 : 0x38bdf8
      );
      this.staminaLabel.setText("SHIELD").setColor("#93c5fd");
    }

    // Dash bar
    const dashRatio = this.knight.getDashCooldownRatio();
    this.dashBarFill.width = 200 * dashRatio;
    this.dashBarFill.setFillStyle(dashRatio >= 1 ? 0xfbbf24 : 0x92400e);
    this.dashLabel.setColor(dashRatio >= 1 ? "#fde68a" : "#94a3b8");

    // Buff timers
    if (this.knight.fireBuffRemaining > 0) {
      this.fireBuffBadge.setVisible(true);
      this.fireBuffText.setText(
        `${(this.knight.fireBuffRemaining / 1000).toFixed(1)}s`
      );
    } else {
      this.fireBuffBadge.setVisible(false);
    }

    if (this.knight.aegisBuffRemaining > 0) {
      this.aegisBuffBadge.setVisible(true);
      this.aegisBuffText.setText(
        `${(this.knight.aegisBuffRemaining / 1000).toFixed(1)}s`
      );
    } else {
      this.aegisBuffBadge.setVisible(false);
    }

    // Score & Wave
    this.scoreText.setText(`SCORE : ${this.score}`);
    this.highScoreText.setText(`BEST : ${this.highScore}`);

    const aliveCount =
      this.enemies.filter((e) => !e.dead).length + this.waveRemainingToSpawn;
    this.waveText.setText(
      this.waveBreatherMs > 0
        ? `WAVE ${this.wave} CLEAR!`
        : `WAVE ${this.wave}  |  FOES: ${aliveCount}`
    );

    // Combo
    if (this.combo > 0) {
      this.comboTimerMs -= deltaMs;
      if (this.comboTimerMs <= 0) {
        this.resetCombo();
      }
    }

    if (this.combo >= 2) {
      const mult = this.getComboMultiplier();
      this.comboText
        .setText(`${this.combo} HIT  x${mult}`)
        .setVisible(true);
      this.comboBarBg.setVisible(true);
      this.comboBarFill.setVisible(true);
      this.comboBarFill.width =
        130 * Phaser.Math.Clamp(this.comboTimerMs / COMBO_DURATION_MS, 0, 1);
    } else {
      this.comboText.setVisible(false);
      this.comboBarBg.setVisible(false);
      this.comboBarFill.setVisible(false);
    }

    // Boss HP bar
    if (this.activeBoss && !this.activeBoss.dead) {
      const ratio = Phaser.Math.Clamp(
        this.activeBoss.hp / this.activeBoss.maxHp,
        0,
        1
      );
      this.bossBarFill.width = 440 * ratio;
      this.bossBarContainer.setVisible(true);
    } else {
      this.bossBarContainer.setVisible(false);
    }

    // Offscreen enemy warnings
    const screenW = this.cameras.main.width;
    let enemyOffLeft = false;
    let enemyOffRight = false;
    for (const enemy of this.enemies) {
      if (enemy.dead || !enemy.sprite) continue;
      if (enemy.sprite.x < 10) enemyOffLeft = true;
      if (enemy.sprite.x > screenW - 10) enemyOffRight = true;
    }

    const pulse = 0.55 + Math.sin(this.time.now * 0.012) * 0.45;
    this.leftWarning.setVisible(enemyOffLeft).setAlpha(pulse);
    this.rightWarning.setVisible(enemyOffRight).setAlpha(pulse);
  }

  // ==================== MAIN LOOP ====================

  public update(_time: number, delta: number) {
    const deltaMs = Math.min(delta, 50);
    const dt = deltaMs / 16.6667;

    // Global shortcuts
    if (Phaser.Input.Keyboard.JustDown(this.keyM)) {
      this.toggleSound();
    }

    if (this.state === "menu") {
      this.background.update(0.22 * dt);
      this.updateFireflies(deltaMs, dt, -0.8 * dt);
      this.knight.update(deltaMs, false);
      if (Phaser.Input.Keyboard.JustDown(this.keyEnter)) {
        this.soundManager.unlock();
        this.soundManager.uiClick();
        this.startGame();
      }
      return;
    }

    if (
      (this.state === "playing" || this.state === "paused") &&
      (Phaser.Input.Keyboard.JustDown(this.keyEsc) ||
        Phaser.Input.Keyboard.JustDown(this.keyP))
    ) {
      this.togglePause();
      return;
    }

    if (this.state === "paused") {
      return;
    }

    if (this.state === "gameover") {
      if (
        Phaser.Input.Keyboard.JustDown(this.keyR) ||
        Phaser.Input.Keyboard.JustDown(this.keyEnter)
      ) {
        this.soundManager.uiClick();
        this.restartRun(true);
      }
      return;
    }

    // Hitstop freeze for heavy combat impact!
    if (this.vfx.consumeHitstop(deltaMs)) {
      return;
    }

    if (!this.knight.dead) {
      this.elapsedRunMs += deltaMs;
    }

    // Wave management
    if (!this.knight.dead) {
      if (this.waveBreatherMs > 0) {
        this.waveBreatherMs -= deltaMs;
        if (this.waveBreatherMs <= 0) {
          this.startNextWave();
        }
      } else if (this.waveRemainingToSpawn > 0) {
        this.waveSpawnTimerMs -= deltaMs;
        if (this.waveSpawnTimerMs <= 0) {
          this.spawnWaveEnemy();
          this.waveSpawnTimerMs = this.waveSpawnDelayMs;
        }
      } else {
        const anyAlive = this.enemies.some((e) => !e.dead);
        if (!anyAlive) {
          this.waveBreatherMs = 2200;
        }
      }
    }

    // Update Knight & World Scroll
    let worldSpeed = this.knight.update(deltaMs, !this.knight.dead);
    worldSpeed = this.getAdjustedWorldSpeed(worldSpeed);
    const worldDeltaX = worldSpeed * dt;

    // Update Enemies
    for (const enemy of this.enemies) {
      enemy.update(deltaMs, dt, worldDeltaX);
    }
    this.enemies = this.enemies.filter((e) => !e.isFullyDead);

    // Update Projectiles & Pickups
    this.updateProjectiles(dt, worldDeltaX);
    this.updatePickups(deltaMs, worldDeltaX);

    // Parallax Background & Ambient Fireflies
    this.background.update(worldDeltaX * -0.085);
    this.updateFireflies(deltaMs, dt, worldDeltaX);

    // Update HUD
    this.updateHud(deltaMs);

    // Transition to Game Over once knight dies
    if (this.knight.dead && this.state === "playing") {
      this.state = "gameover";
      this.leftWarning.setVisible(false);
      this.rightWarning.setVisible(false);
      this.bossBarContainer.setVisible(false);
      this.time.delayedCall(650, () => {
        this.showGameOverOverlay();
      });
    }
  }
}
