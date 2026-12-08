// Match events turned into feel: confetti over the scoring end, turf kicked up by slides, the net
// bulging, the camera shaking on a thumping strike, and the banner text with how long it has shown.
import { PITCH } from './config.js';
import { TEAMS } from './teams.js';
import { crowdGoal } from './render/crowd.js';
import { toScreen } from './render/camera.js';

export function createEffects() {
  return { particles: [], ripple: [0, 0], banner: null, tag: null };
}

/** React to the match's new events (goal, shot, save, woodwork, slide, restart whistle). */
export function applyEvents(fx, events, match, crowd, cam) {
  for (const e of events) {
    if (e.type === 'goal') {
      fx.ripple[e.side] = 1;
      crowdGoal(crowd, e.team);
      cam.shake = 1;
      const scorer = match.lastScorer ? `${match.lastScorer.name.toUpperCase()} ${matchMinuteOf(match)}'` : 'OWN GOAL';
      fx.banner = { text: 'GOAL!', sub: `${scorer}  ·  ${TEAMS[0].short} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].short}`, t: 0, color: TEAMS[e.team].shirt, life: 3.1 };
      const gx = e.side === 0 ? -6 : PITCH.length + 6;
      for (let i = 0; i < 220; i += 1) {
        const team = e.team;
        fx.particles.push({
          x: gx + match.rand.range(-6, 6),
          y: match.rand.range(-12, PITCH.width + 6),
          z: match.rand.range(4, 12),
          vx: match.rand.range(-3, 3),
          vy: match.rand.range(-2, 2),
          vz: match.rand.range(1, 6),
          color: [TEAMS[team].shirt, '#f2c14e', TEAMS[team].trim, '#ffffff'][i % 4],
          life: match.rand.range(2, 4),
          kind: 'confetti',
        });
      }
    } else if (e.type === 'shot' && e.power > 0.75) cam.shake = Math.max(cam.shake, 0.25);
    else if (e.type === 'woodwork') {
      cam.shake = Math.max(cam.shake, 0.4);
      fx.banner = { text: 'OFF THE POST!', sub: null, t: 0, color: '#f4f1de', life: 1.4 };
    } else if (e.type === 'save' && !e.parry) fx.banner = { text: 'SAVED!', sub: null, t: 0, color: TEAMS[e.team].keeper, life: 1.2 };
    else if (e.type === 'slide' || e.type === 'tackle') {
      const p = match.ball;
      for (let i = 0; i < 10; i += 1) {
        fx.particles.push({ x: p.x, y: p.y, z: 0.1, vx: match.rand.range(-2, 2), vy: match.rand.range(-2, 2), vz: match.rand.range(1, 3), color: i % 2 ? '#2f6b2f' : '#5a3d22', life: 0.6, kind: 'turf' });
      }
    }
  }
  const r = match.restart;
  fx.tag = match.phase === 'restart' && r ? { kickin: 'KICK-IN', corner: 'CORNER', goalkick: 'GOAL KICK' }[r.kind] + ` · ${TEAMS[r.team].short}` : null;
}

function matchMinuteOf(match) {
  return match.goalTimes.length ? match.goalTimes[match.goalTimes.length - 1].minute : 0;
}

export function updateEffects(fx, dt) {
  fx.ripple[0] = Math.max(0, fx.ripple[0] - dt * 0.9);
  fx.ripple[1] = Math.max(0, fx.ripple[1] - dt * 0.9);
  if (fx.banner) {
    fx.banner.t += dt;
    if (fx.banner.t > fx.banner.life) fx.banner = null;
  }
  for (const p of fx.particles) {
    p.life -= dt;
    p.vz -= (p.kind === 'confetti' ? 2.2 : 9.8) * dt;
    if (p.kind === 'confetti') {
      p.vx *= 0.99;
      p.vz = Math.max(p.vz, -1.6);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z = Math.max(0, p.z + p.vz * dt);
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
}

export function drawParticles(ctx, cam, fx, time) {
  for (const p of fx.particles) {
    const s = toScreen(cam, p.x, p.y, p.z);
    const size = Math.max(2, cam.scale * (p.kind === 'confetti' ? 0.3 : 0.18));
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.min(1, p.life * 2);
    const w = p.kind === 'confetti' ? size * Math.abs(Math.sin(time * 9 + p.x)) + 1 : size;
    ctx.fillRect(s.sx - w / 2, s.sy - size / 2, w, size);
  }
  ctx.globalAlpha = 1;
}
