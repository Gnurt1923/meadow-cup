// The camera: a tilted top-down view (the far touchline sits higher on screen, heights rise up the
// screen), following the ball in play or showing the whole stadium at kick-off and on the menus.
import { CAMERA, PITCH } from '../config.js';
import { clamp } from '../vec.js';

/** How much the pitch is squashed vertically to suggest a raised grandstand view. */
export const TILT = 0.68;

export function createCamera() {
  return { x: PITCH.length / 2, y: PITCH.width / 2, scale: 12, w: 1280, h: 720, shake: 0, shakeX: 0, shakeY: 0 };
}

/** The scale that fits the whole pitch and its stands into the view. */
function overviewScale(cam) {
  const m = CAMERA.overviewMargin;
  return Math.min(cam.w / (PITCH.length + m * 2), cam.h / ((PITCH.width + m * 2.6) * TILT));
}

/**
 * Move the camera toward (tx, ty) in metres. `mode` is 'follow' (play) or 'overview'. `snap` jumps
 * straight there (the screenshots and the first frame).
 */
export function updateCamera(cam, tx, ty, mode, dt, snap = false) {
  const over = overviewScale(cam);
  const wantScale = mode === 'overview' ? over : Math.max(over, cam.w / CAMERA.viewWidth);
  const halfW = cam.w / wantScale / 2;
  const halfH = cam.h / (wantScale * TILT) / 2;
  const minX = -15 + halfW;
  const maxX = PITCH.length + 15 - halfW;
  const minY = -13 + halfH;
  const maxY = PITCH.width + 6 - halfH;
  const wx = mode === 'overview' || minX > maxX ? PITCH.length / 2 : clamp(tx, minX, maxX);
  const wy = mode === 'overview' || minY > maxY ? PITCH.width / 2 - 1.5 : clamp(ty, minY, maxY);
  const k = snap ? 1 : 1 - Math.exp(-CAMERA.follow * dt);
  cam.x += (wx - cam.x) * k;
  cam.y += (wy - cam.y) * k;
  cam.scale += (wantScale - cam.scale) * (snap ? 1 : 1 - Math.exp(-2.5 * dt));
  if (cam.shake > 0) {
    cam.shake = Math.max(0, cam.shake - dt * 2.2);
    cam.shakeX = Math.sin(cam.shake * 91) * cam.shake * 9;
    cam.shakeY = Math.cos(cam.shake * 77) * cam.shake * 7;
  } else cam.shakeX = cam.shakeY = 0;
}

/** World (x, y, height z) in metres to screen pixels. */
export function toScreen(cam, x, y, z = 0) {
  return {
    sx: cam.w / 2 + (x - cam.x) * cam.scale + cam.shakeX,
    sy: cam.h / 2 + ((y - cam.y) * TILT - z) * cam.scale + cam.shakeY,
  };
}

/** Screen pixels to a point on the grass (height 0). */
export function toWorld(cam, sx, sy) {
  return {
    x: cam.x + (sx - cam.w / 2 - cam.shakeX) / cam.scale,
    y: cam.y + (sy - cam.h / 2 - cam.shakeY) / (cam.scale * TILT),
  };
}
