// Keyboard and mouse, turned into one control record per simulation step: a run direction, sprint,
// the aim point on the grass, and the one-shot presses (pass, lob, shot release, tackle, switch).
import { KICK } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, moved: -99, left: false, right: false },
    leftClick: false,
    shotHeld: 0,
    shooting: false,
    any: false,
  };
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
    input.any = true;
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    input.mouse.x = e.clientX;
    input.mouse.y = e.clientY;
    input.mouse.moved = performance.now() / 1000;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.any = true;
    input.mouse.x = e.clientX;
    input.mouse.y = e.clientY;
    input.mouse.moved = performance.now() / 1000;
    if (e.button === 0) input.leftClick = true;
    if (e.button === 2) input.mouse.right = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) input.mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** Was this key pressed since the last step? (Consumes the press.) */
export function took(input, ...codes) {
  let hit = false;
  for (const c of codes) {
    if (input.pressed.has(c)) {
      input.pressed.delete(c);
      hit = true;
    }
  }
  return hit;
}

/**
 * Build this step's control. `toWorld` maps screen pixels to the grass; `player` is the human's
 * player (for aiming without a mouse); `attackX` is the x of the goal the human attacks.
 */
export function readControl(input, dt, toWorld, player, attackX, pitchMidY) {
  const k = input.keys;
  let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  let my = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
  const m = Math.hypot(mx, my);
  if (m > 0) {
    mx /= m;
    my /= m;
  }
  const mouseFresh = performance.now() / 1000 - input.mouse.moved < 3;
  let aim = null;
  if (mouseFresh) aim = toWorld(input.mouse.x, input.mouse.y);
  else if (player) {
    // Keyboard only: aim where the player runs or faces.
    const fx = m > 0 ? mx : player.fx;
    const fy = m > 0 ? my : player.fy;
    aim = { x: player.x + fx * 18, y: player.y + fy * 18 };
  }
  const shotDown = k.has('KeyK') || input.mouse.right;
  let shotReleased = false;
  let shotPower = 0;
  if (shotDown) input.shotHeld += dt;
  else if (input.shotHeld > 0) {
    shotReleased = true;
    shotPower = Math.min(1, input.shotHeld / KICK.chargeTime);
    input.shotHeld = 0;
    // Without a mouse, a shot goes at goal, steered by the run direction.
    if (!mouseFresh && player) aim = { x: attackX, y: pitchMidY + my * 2.5 };
  }
  const control = {
    move: { x: mx, y: my },
    sprint: k.has('ShiftLeft') || k.has('ShiftRight'),
    aim,
    passPressed: took(input, 'KeyJ') || input.leftClick,
    lobPressed: took(input, 'KeyF', 'KeyL'),
    shotReleased,
    shotPower,
    charge: shotDown ? Math.min(1, input.shotHeld / KICK.chargeTime) : 0,
    tacklePressed: took(input, 'KeyE'),
    switchPressed: took(input, 'Space'),
  };
  input.leftClick = false;
  return control;
}
