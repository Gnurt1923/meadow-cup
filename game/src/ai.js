// The computer's football brain: where each player stands in the shape, who chases and who presses,
// when the ball carrier passes, lofts, dribbles or shoots, how the keeper narrows the angle, and
// how set pieces are taken. Both clubs use it; on the human's side it runs everyone but the player
// the human controls.
import { PITCH, PLAYER, PLAYERS_PER_TEAM } from './config.js';
import { FORMATION, ROLE_SHIFT } from './teams.js';
import { predictBall } from './ball.js';
import { attackSide, goalX, strike, tackle, teamPlayers, PHASE_PLAY } from './match.js';
import { clamp, segmentDistance } from './vec.js';

const MID_Y = PITCH.width / 2;

/** Where `p` belongs in the team's shape right now (at a kick-off, inside its own half). */
export function homeSpot(match, p, kickoff = false) {
  const slot = FORMATION[p.index];
  const shift = ROLE_SHIFT[slot.role];
  const ball = match.ball;
  const dir = p.team === 0 ? 1 : -1;
  let x = p.team === 0 ? slot.x * PITCH.length : (1 - slot.x) * PITCH.length;
  let y = slot.y * PITCH.width;
  if (!kickoff) {
    const owner = ball.owner;
    const inPossession = owner ? owner.team === p.team : ball.lastTeam === p.team;
    x += (ball.x - PITCH.length / 2) * shift.follow;
    x += dir * PITCH.length * (inPossession ? shift.attack : -0.05);
    y += (ball.y - MID_Y) * (p.keeper ? 0.05 : 0.28);
    // The striker hangs on the shoulder of the last defender rather than running offside-deep.
    if (slot.role === 'striker' && inPossession) x = p.team === 0 ? Math.min(x, PITCH.length - 9) : Math.max(x, 9);
  } else {
    x = p.team === 0 ? Math.min(x * 0.92, PITCH.length / 2 - 1.5) : Math.max(PITCH.length - (PITCH.length - x) * 0.92, PITCH.length / 2 + 1.5);
  }
  if (p.keeper) x = clamp(x, p.team === 0 ? 0.8 : PITCH.length - 6, p.team === 0 ? 6 : PITCH.length - 0.8);
  return { x: clamp(x, 1.5, PITCH.length - 1.5), y: clamp(y, 2, PITCH.width - 2) };
}

/** Seconds for `p` to reach the free ball, and where: the first predicted spot it can get to in time. */
function intercept(p, ball) {
  const speed = PLAYER.sprintSpeed * 0.92;
  for (let t = 0.1; t <= 3; t += 0.1) {
    const at = predictBall(ball, t);
    if (Math.hypot(at.x - p.x, at.y - p.y) / speed <= t) return { t, x: at.x, y: at.y };
  }
  const at = predictBall(ball, 3);
  return { t: 3 + Math.hypot(at.x - p.x, at.y - p.y) / speed, x: at.x, y: at.y };
}

/** Once a step: each side's chaser for a free ball, and its presser and cover against a carrier. */
function teamRoles(match) {
  if (match.rolesAt === match.time) return match.roles;
  const ball = match.ball;
  const roles = [{}, {}];
  for (let team = 0; team < 2; team += 1) {
    const mates = teamPlayers(match, team).filter((p) => !p.keeper && p.stun <= 0);
    if (!ball.owner) {
      let best = null;
      for (const p of mates) {
        const it = intercept(p, ball);
        if (!best || it.t < best.t) best = { ...it, p };
      }
      roles[team].chaser = best;
    } else if (ball.owner.team !== team) {
      const sorted = mates.slice().sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
      roles[team].presser = sorted[0];
      roles[team].cover = sorted[1];
    }
  }
  match.roles = roles;
  match.rolesAt = match.time;
  return roles;
}

const toward = (p, x, y, speed) => {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.15) return { vx: 0, vy: 0 };
  const s = d < 1.5 ? speed * (d / 1.5) : speed;
  return { vx: (dx / d) * s, vy: (dy / d) * s };
};

/** The order for an AI player this step: a wanted velocity, whether to sprint; it may also strike or tackle. */
export function aiThink(match, p, dt) {
  const ball = match.ball;
  if (match.phase === 'goal') return celebrate(match, p);
  if (ball.owner === p) {
    if (match.phase === PHASE_PLAY) return onBall(match, p, dt);
    return { vx: 0, vy: 0, sprint: false };
  }
  if (p.keeper) return keeper(match, p);
  if (match.phase !== PHASE_PLAY) {
    const spot = homeSpot(match, p);
    return { ...toward(p, spot.x, spot.y, 6), sprint: false };
  }
  const roles = teamRoles(match)[p.team];
  if (roles.chaser && roles.chaser.p === p) {
    const near = Math.hypot(roles.chaser.x - p.x, roles.chaser.y - p.y);
    return { ...toward(p, roles.chaser.x, roles.chaser.y, 9), sprint: near > 3 };
  }
  if (roles.presser === p && ball.owner) {
    const carrier = ball.owner;
    const d = Math.hypot(carrier.x - p.x, carrier.y - p.y);
    if (d < 1.35 && p.tackleCd <= 0 && match.rand.chance(dt * 2.2)) tackle(match, p);
    // Close down goal-side of the carrier.
    const own = goalX(p.team === 0 ? 0 : 1);
    const gx = carrier.x + Math.sign(own - carrier.x) * 0.8;
    return { ...toward(p, gx, carrier.y, 9), sprint: d > 2.5 && d < 18 };
  }
  if (roles.cover === p && ball.owner) {
    const carrier = ball.owner;
    const own = goalX(p.team === 0 ? 0 : 1);
    const t = 7 / Math.max(7, Math.hypot(own - carrier.x, MID_Y - carrier.y));
    return { ...toward(p, carrier.x + (own - carrier.x) * t, carrier.y + (MID_Y - carrier.y) * t, 7.5), sprint: false };
  }
  const spot = homeSpot(match, p);
  // Defenders tuck in goal-side of the nearest attacker in their zone.
  const owner = ball.owner;
  if (owner && owner.team !== p.team && p.role !== 'striker') {
    let mark = null;
    let md = 11;
    for (const q of teamPlayers(match, 1 - p.team)) {
      const d = Math.hypot(q.x - spot.x, q.y - spot.y);
      if (q !== owner && !q.keeper && d < md) {
        md = d;
        mark = q;
      }
    }
    if (mark) {
      const own = goalX(p.team === 0 ? 0 : 1);
      spot.x = mark.x + Math.sign(own - mark.x) * 1.8;
      spot.y = mark.y + (MID_Y - mark.y) * 0.1;
    }
  }
  const far = Math.hypot(spot.x - p.x, spot.y - p.y);
  return { ...toward(p, spot.x, spot.y, far > 8 ? 8 : 6.2), sprint: far > 12 && p.stamina > 0.5 };
}

function celebrate(match, p) {
  if (p.team === match.lastGoalTeam && match.lastScorer) {
    const s = match.lastScorer;
    if (p === s) {
      const cx = s.team === 0 ? PITCH.length - 6 : 6;
      return { ...toward(p, cx, s.y < MID_Y ? -0.5 : PITCH.width + 0.5, 7), sprint: false };
    }
    return { ...toward(p, s.x - s.fx * 2, s.y - s.fy * 2, 6), sprint: false };
  }
  return { vx: -p.vx * 0.5, vy: -p.vy * 0.5, sprint: false };
}

/** The keeper: narrow the angle on the line from goal to ball, and come for a ball loose in the box. */
function keeper(match, p) {
  const ball = match.ball;
  const own = p.team === 0 ? 0 : 1;
  const gx = goalX(own);
  const dir = own === 0 ? 1 : -1;
  const inBox = Math.abs(ball.x - gx) < PITCH.boxDepth && Math.abs(ball.y - MID_Y) < PITCH.boxWidth / 2;
  if (!ball.owner && inBox) {
    const it = intercept(p, ball);
    const roles = teamRoles(match)[p.team];
    if (!roles.chaser || it.t < roles.chaser.t + 0.3) return { ...toward(p, it.x, it.y, 9), sprint: true };
  }
  // A shot heading for goal: get across to where it will cross the keeper's line.
  if (!ball.owner && ball.vx * dir < -6) {
    const lineX = gx + dir * 1.2;
    const t = (lineX - ball.x) / ball.vx;
    if (t > 0 && t < 1.6) {
      const y = clamp(ball.y + ball.vy * t, MID_Y - PITCH.goalWidth / 2 - 0.6, MID_Y + PITCH.goalWidth / 2 + 0.6);
      return { ...toward(p, lineX, y, 10), sprint: true };
    }
  }
  const bx = ball.x - gx;
  const by = ball.y - MID_Y;
  const d = Math.hypot(bx, by) || 1;
  const off = clamp(d * 0.12, 1, 4.5);
  const x = gx + (bx / d) * off;
  const y = MID_Y + clamp((by / d) * off, -PITCH.goalWidth / 2 + 0.4, PITCH.goalWidth / 2 - 0.4);
  return { ...toward(p, x, y, 6), sprint: false };
}

/** Rate a pass from `p` to `q`: forward progress, how open the lane is and how free the receiver is. */
function ratePass(match, p, q) {
  const ball = match.ball;
  const dir = attackSide(p.team) === 1 ? 1 : -1;
  const lead = { x: q.x + q.vx * 0.5, y: q.y + q.vy * 0.5 };
  const d = Math.hypot(lead.x - ball.x, lead.y - ball.y);
  if (d < 4 || d > 42 || lead.x < 0.5 || lead.x > PITCH.length - 0.5 || lead.y < 0.8 || lead.y > PITCH.width - 0.8) return null;
  let lane = 99;
  let free = 99;
  for (const o of teamPlayers(match, 1 - p.team)) {
    const s = segmentDistance(o, ball, lead);
    lane = Math.min(lane, s.d + s.t * 1.2);
    free = Math.min(free, Math.hypot(o.x - lead.x, o.y - lead.y));
  }
  const progress = (lead.x - ball.x) * dir;
  const score = progress * 0.07 + Math.min(lane, 5) * 0.55 + Math.min(free, 8) * 0.2 - (d > 30 ? 0.8 : 0);
  return { q, lead, d, lane, free, score };
}

/** The AI ball carrier: shoot when it is on, else pass to the best option, else dribble at goal. */
function onBall(match, p, dt) {
  const ball = match.ball;
  const rand = match.rand;
  const side = attackSide(p.team);
  const gx = goalX(side);
  const dir = side === 1 ? 1 : -1;
  if (p.keeper) {
    if (p.holdTime < 0.9) return { vx: 0, vy: 0, sprint: false };
    let best = null;
    for (const q of teamPlayers(match, p.team)) {
      if (q === p) continue;
      const r = ratePass(match, p, q);
      if (r && (!best || r.score > best.score)) best = r;
    }
    if (best) strike(match, p, best.lane < 2.5 || best.d > 25 ? 'lob' : 'pass', best.lead.x, best.lead.y);
    else strike(match, p, 'lob', PITCH.length / 2, rand.range(10, PITCH.width - 10));
    return { vx: 0, vy: 0, sprint: false };
  }
  let pressure = 99;
  let nearest = null;
  for (const o of teamPlayers(match, 1 - p.team)) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < pressure) {
      pressure = d;
      nearest = o;
    }
  }
  const dGoal = Math.hypot(gx - p.x, MID_Y - p.y);
  p.think = (p.think ?? 0) - dt;
  if (p.think <= 0) {
    p.think = rand.range(0.18, 0.45);
    // Shoot?
    if (dGoal < 25 && Math.abs(p.y - MID_Y) < 17) {
      const keeperP = match.players[(1 - p.team) * PLAYERS_PER_TEAM];
      const farPost = keeperP.y > MID_Y ? -1 : 1;
      const ty = MID_Y + farPost * (PITCH.goalWidth / 2 - rand.range(0.5, 1.2));
      let blocked = 0;
      for (const o of teamPlayers(match, 1 - p.team)) {
        if (o.keeper) continue;
        if (segmentDistance(o, p, { x: gx, y: ty }).d < 1.2) blocked += 1;
      }
      const urge = dGoal < 14 ? 0.95 : dGoal < 20 ? 0.6 : 0.3;
      if (rand.chance(blocked ? urge * 0.35 : urge)) {
        strike(match, p, 'shot', gx, ty, clamp(0.45 + dGoal / 40 + rand.range(-0.08, 0.12), 0.4, 1));
        return { vx: p.vx, vy: p.vy, sprint: false };
      }
    }
    // Pass?
    let best = null;
    for (const q of teamPlayers(match, p.team)) {
      if (q === p || q.keeper) continue;
      const r = ratePass(match, p, q);
      if (r && (!best || r.score > best.score)) best = r;
    }
    if (best) {
      const mine = Math.min(pressure, 8) * 0.25 + 0.6;
      const wantPass = pressure < 2.6 ? best.score > 0.9 : best.score > mine + 1.6 || rand.chance(0.12);
      if (wantPass) {
        const lob = best.lane < 1.4 && best.free > 3 && best.d > 12;
        strike(match, p, lob ? 'lob' : 'pass', best.lead.x, best.lead.y);
        return { vx: p.vx, vy: p.vy, sprint: false };
      }
    }
  }
  // Dribble: head for goal, bending away from the nearest defender.
  let tx = gx - dir * 6;
  let ty = MID_Y + (p.y - MID_Y) * 0.55;
  if (nearest && pressure < 6) {
    const away = Math.sign(p.y - nearest.y) || 1;
    ty = p.y + away * 6;
  }
  ty = clamp(ty, 3, PITCH.width - 3);
  tx = clamp(tx, 3, PITCH.length - 3);
  const open = pressure > 5;
  return { ...toward(p, tx, ty, 9), sprint: open && p.stamina > 0.45 };
}

/** Take a set piece: kick-off back to a midfielder, kick-in short, corner into the box, goal kick long. */
export function aiTakeRestart(match, p) {
  const r = match.restart;
  const rand = match.rand;
  const side = attackSide(p.team);
  const gx = goalX(side);
  const dir = side === 1 ? 1 : -1;
  if (r.kind === 'corner') {
    strike(match, p, 'lob', gx - dir * rand.range(6, 11), MID_Y + rand.range(-6, 6));
    return;
  }
  let best = null;
  for (const q of teamPlayers(match, p.team)) {
    if (q === p || (q.keeper && r.kind !== 'kickin')) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (r.kind === 'kickoff' && (q.x - p.x) * dir > 0) continue;
    if (d < 4 || d > (r.kind === 'goalkick' ? 40 : 24)) continue;
    let free = 99;
    for (const o of teamPlayers(match, 1 - p.team)) free = Math.min(free, Math.hypot(o.x - q.x, o.y - q.y));
    const score = free - d * 0.05 + (r.kind === 'goalkick' ? (q.x - p.x) * dir * 0.08 : 0);
    if (!best || score > best.score) best = { q, score };
  }
  if (!best) {
    strike(match, p, 'lob', PITCH.length / 2, MID_Y + rand.range(-12, 12));
    return;
  }
  strike(match, p, r.kind === 'goalkick' ? 'lob' : 'pass', best.q.x, best.q.y);
}
