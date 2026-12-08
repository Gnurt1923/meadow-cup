// The ball: flight with height, bounce and spin-free drag, rolling friction, the posts and the
// crossbar, the net that catches it, and the line calls (goal, touchline, goal line).
import { BALL, PITCH } from './config.js';

export function createBall() {
  return { x: PITCH.length / 2, y: PITCH.width / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, inNet: -1, lastTeam: 0, lastPlayer: null, trail: [] };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = ball.vy = ball.vz = 0;
  ball.owner = null;
  ball.inNet = -1;
  ball.trail.length = 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Kick the ball along (dx, dy) at `speed` with an upward speed `lift`. */
export function kickBall(ball, dx, dy, speed, lift, player) {
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
  ball.owner = null;
  if (player) {
    ball.lastTeam = player.team;
    ball.lastPlayer = player;
  }
}

const half = PITCH.goalWidth / 2;
const mid = PITCH.width / 2;

/** Bounce off a post at (px, py) if the ball touches it below the bar. */
function hitPost(ball, px, py) {
  const dx = ball.x - px;
  const dy = ball.y - py;
  const d = Math.hypot(dx, dy);
  const r = PITCH.postRadius + BALL.radius;
  if (d >= r || ball.z > PITCH.goalHeight) return false;
  const nx = dx / (d || 1);
  const ny = dy / (d || 1);
  const along = ball.vx * nx + ball.vy * ny;
  if (along < 0) {
    ball.vx -= 1.7 * along * nx;
    ball.vy -= 1.7 * along * ny;
  }
  ball.x = px + nx * r;
  ball.y = py + ny * r;
  return true;
}

/**
 * Advance a free ball by dt. Returns null or an event: {type: 'goal', side} where side is the goal
 * (0 left, 1 right) it went into, {type: 'out', line: 'touch' | 'goal', x, y}, or {type: 'woodwork'}.
 */
export function stepBall(ball, dt) {
  const px = ball.x;
  // Height.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -1.6 ? -ball.vz * BALL.bounce : 0;
    }
  }
  const drag = ball.z > 0.05 ? BALL.airDrag : BALL.rollFriction;
  const keep = Math.exp(-drag * dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.z <= 0.05 && Math.hypot(ball.vx, ball.vy) < 0.25) ball.vx = ball.vy = 0;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  // In the net: the netting soaks the ball up and holds it.
  if (ball.inNet >= 0) {
    const back = ball.inNet === 0 ? -PITCH.goalDepth : PITCH.length + PITCH.goalDepth;
    if ((ball.inNet === 0 && ball.x < back + 0.2) || (ball.inNet === 1 && ball.x > back - 0.2)) {
      ball.x = ball.inNet === 0 ? back + 0.2 : back - 0.2;
      ball.vx *= -0.15;
      ball.vy *= 0.5;
    }
    const mouth = ball.inNet === 0 ? -0.3 : PITCH.length + 0.3;
    if ((ball.inNet === 0 && ball.x > mouth) || (ball.inNet === 1 && ball.x < mouth)) {
      ball.x = mouth;
      ball.vx = -ball.vx * 0.2;
    }
    if (Math.abs(ball.y - mid) > half - 0.2) {
      ball.y = mid + Math.sign(ball.y - mid) * (half - 0.2);
      ball.vy *= -0.2;
    }
    if (ball.z > PITCH.goalHeight - 0.2) {
      ball.z = PITCH.goalHeight - 0.2;
      ball.vz = -Math.abs(ball.vz) * 0.2;
    }
    return null;
  }

  // Woodwork: the four posts and the two crossbars.
  let woodwork = false;
  for (const gx of [0, PITCH.length]) {
    woodwork = hitPost(ball, gx, mid - half) || woodwork;
    woodwork = hitPost(ball, gx, mid + half) || woodwork;
    const crossing = (px > gx) !== (ball.x > gx) || (px < gx) !== (ball.x < gx);
    if (crossing && Math.abs(ball.y - mid) < half && ball.z > PITCH.goalHeight - 0.1 && ball.z < PITCH.goalHeight + BALL.radius + 0.1) {
      ball.x = px;
      ball.vx *= -0.55;
      ball.vz = -Math.abs(ball.vz) * 0.4 - 1;
      woodwork = true;
    }
  }
  if (woodwork) return { type: 'woodwork' };

  // Line calls.
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : PITCH.length;
    const over = side === 0 ? ball.x < gx : ball.x > gx;
    if (!over) continue;
    if (Math.abs(ball.y - mid) < half - BALL.radius * 0.5 && ball.z < PITCH.goalHeight) {
      ball.inNet = side;
      return { type: 'goal', side };
    }
    return { type: 'out', line: 'goal', x: gx, y: ball.y, side };
  }
  if (ball.y < 0 || ball.y > PITCH.width) return { type: 'out', line: 'touch', x: ball.x, y: ball.y < 0 ? 0 : PITCH.width };
  return null;
}

/** Where a rolling ball will be after t seconds, ignoring players (for intercepts). */
export function predictBall(ball, t) {
  const drag = ball.z > 0.3 ? BALL.airDrag : BALL.rollFriction;
  const f = (1 - Math.exp(-drag * t)) / drag;
  return { x: ball.x + ball.vx * f, y: ball.y + ball.vy * f };
}
