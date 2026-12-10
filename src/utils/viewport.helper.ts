import Phaser from "phaser";

export const RENDER_SCALE = 2;
export const LOGICAL_HEIGHT = 580;

export function getViewWidth(scene: Phaser.Scene): number {
  return scene.cameras.main.width / RENDER_SCALE;
}

export function getViewHeight(scene: Phaser.Scene): number {
  return scene.cameras.main.height / RENDER_SCALE;
}

export function getViewCenterX(scene: Phaser.Scene): number {
  return getViewWidth(scene) / 2;
}

export function configureHdCamera(
  scene: Phaser.Scene,
  canvasWidth: number,
  canvasHeight: number
) {
  const cam = scene.cameras.main;
  cam.setViewport(0, 0, canvasWidth, canvasHeight);
  cam.setZoom(RENDER_SCALE);
  cam.centerOn(
    canvasWidth / (2 * RENDER_SCALE),
    canvasHeight / (2 * RENDER_SCALE)
  );
}
