// A footballer: running with acceleration and stamina, keeping the ball at their feet, and the
// three ways to strike it (a pass along the grass, a lofted ball, a shot that rises with power).
import { BALL, KICK, PITCH, PLAYER } from './config.js';
import { kickBall } from './ball.js';
import { clamp } from './vec.js';

export function createPlayer(team, index, slot, name) {
  return {
    team,
    index,
    role: slot.role,
    keeper: slot.role === 'keeper',
    name,
    number: index === 0 ? 1 : index + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    fx: team === 0 ? 1 : -1,
    fy: 0,
    stamina: 1,
    sprinting: false,
    kickCd: 0,
    tackleCd: 0,
    stun: 0,
    slide: 0,
    holdTime: 0,
    stride: 0,
    target: { x: 0, y: 0 },
  };
}

/** The player's top speed now: sprinting costs stamina, and a tired player slows down. */
export function topSpeed(p) {
  const base = p.keeper ? PLAYER.keeperSpeed : p.sprinting && p.stamina > 0.05 ? PLAYER.sprintSpeed : PLAYER.speed;
  const tired = p.stamina < 0.35 ? PLAYER.tiredFactor + (1 - PLAYER.tiredFactor) * (p.stamina / 0.35) : 1;
  return base * tired;
}

/**
 * Steer toward a wanted velocity (wx, wy) with limited acceleration, update stamina and facing,
 * and move. `withBall` slows the player a little: dribbling is never as quick as running.
 */
export function runPlayer(p, wx, wy, dt, withBall) {
  if (p.stun > 0) {
    p.stun -= dt;
    wx = 0;
    wy = 0;
  }
  if (p.slide > 0) {
    p.slide -= dt;
    p.vx *= Math.exp(-2.2 * dt);
    p.vy *= Math.exp(-2.2 * dt);
  } else {
    const cap = topSpeed(p) * (withBall ? 0.88 : 1);
    const w = Math.hypot(wx, wy);
    if (w > cap) {
      wx = (wx / w) * cap;
      wy = (wy / w) * cap;
    }
    const ax = wx - p.vx;
    const ay = wy - p.vy;
    const a = Math.hypot(ax, ay);
    const step = PLAYER.accel * dt;
    if (a <= step) {
      p.vx = wx;
      p.vy = wy;
    } else {
      p.vx += (ax / a) * step;
      p.vy += (ay / a) * step;
    }
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (p.sprinting && speed > PLAYER.speed * 0.9) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(1, p.stamina + PLAYER.staminaRegen * dt * (speed < 2 ? 1.6 : 1));
  if (speed > 0.4) {
    const t = 1 - Math.exp(-10 * dt);
    p.fx += (p.vx / speed - p.fx) * t;
    p.fy += (p.vy / speed - p.fy) * t;
    const f = Math.hypot(p.fx, p.fy) || 1;
    p.fx /= f;
    p.fy /= f;
  }
  p.stride += speed * dt;
  p.x = clamp(p.x + p.vx * dt, -2, PITCH.length + 2);
  p.y = clamp(p.y + p.vy * dt, -1.5, PITCH.width + 1.5);
  if (p.kickCd > 0) p.kickCd -= dt;
  if (p.tackleCd > 0) p.tackleCd -= dt;
}

/** Keep the owned ball just ahead of the player's feet, rolling with them. */
export function carryBall(p, ball) {
  ball.x = p.x + p.fx * PLAYER.dribbleOffset;
  ball.y = p.y + p.fy * PLAYER.dribbleOffset;
  ball.z = 0;
  ball.vx = p.vx;
  ball.vy = p.vy;
  ball.vz = 0;
}

/** Turn the player to face a point (used just before a strike, so the ball leaves from the right side). */
export function face(p, x, y) {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 1e-3) {
    p.fx = dx / d;
    p.fy = dy / d;
  }
}

/** A pass along the grass that arrives at (tx, ty) still rolling at a comfortable pace. */
export function passGround(p, ball, tx, ty) {
  face(p, tx, ty);
  const d = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = clamp(d * BALL.rollFriction + 5.5, KICK.passMin, KICK.passMax);
  kickBall(ball, tx - ball.x, ty - ball.y, speed, 0, p);
  p.kickCd = PLAYER.kickCooldown;
}

/** A lofted ball that drops near (tx, ty): over the heads of a defence. */
export function passLofted(p, ball, tx, ty) {
  face(p, tx, ty);
  const d = Math.hypot(tx - ball.x, ty - ball.y);
  const flight = 0.75 + d / 32;
  const lift = (BALL.gravity * flight) / 2;
  const speed = (d / flight) * (1 + BALL.airDrag * flight * 0.5);
  kickBall(ball, tx - ball.x, ty - ball.y, speed, lift, p);
  p.kickCd = PLAYER.kickCooldown;
}

/** A shot toward (tx, ty) with power 0..1: harder shots fly faster and rise higher. */
export function shoot(p, ball, tx, ty, power, rand) {
  face(p, tx, ty);
  const pw = clamp(power, 0, 1);
  const tiredWobble = (1 - p.stamina) * 0.06 + pw * pw * 0.05;
  const spread = rand ? rand.range(-tiredWobble, tiredWobble) : 0;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const ang = Math.atan2(dy, dx) + spread;
  const speed = KICK.shotMin + (KICK.shotMax - KICK.shotMin) * pw;
  const lift = KICK.shotLiftMin + (KICK.shotLiftMax - KICK.shotLiftMin) * pw * pw;
  kickBall(ball, Math.cos(ang), Math.sin(ang), speed, lift, p);
  p.kickCd = PLAYER.kickCooldown;
}

/** Start a sliding tackle along the player's facing. */
export function startSlide(p) {
  p.slide = 0.45;
  p.tackleCd = PLAYER.tackleCooldown;
  p.vx = p.fx * (PLAYER.sprintSpeed + 1.5);
  p.vy = p.fy * (PLAYER.sprintSpeed + 1.5);
  p.stamina = Math.max(0, p.stamina - 0.05);
}
