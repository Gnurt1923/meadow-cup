// The crowd: a grandstand along the far touchline, a low stand on the near side and terraces behind
// both goals, each seat a fan in a club colour. Fans sway with the noise, rise as the ball nears a
// goal, and leap with scarves up when their side scores; flashbulbs pop on a big moment.
import { PITCH } from '../config.js';
import { TEAMS } from '../teams.js';
import { createRandom } from '../random.js';
import { toScreen } from './camera.js';

const SKIN = ['#f1c9a5', '#d9a47a', '#a8714a', '#7a4b2c', '#e8b892', '#5c3a22'];

/** Lay out every seat once: position, club (0 or 1, or -1 neutral), colours and a phase for the sway. */
export function createCrowd() {
  const rand = createRandom(1907);
  const fans = [];
  const add = (x, y, z, homeShare) => {
    const club = rand.chance(0.12) ? -1 : rand.chance(homeShare) ? 0 : 1;
    const shirt = club < 0 ? ['#d8d8d8', '#5a6b7c', '#c0392b', '#2c3e50'][Math.floor(rand.next() * 4)] : TEAMS[club].fans[Math.floor(rand.next() * 3)];
    fans.push({ x, y, z, club, shirt, skin: SKIN[Math.floor(rand.next() * SKIN.length)], phase: rand.range(0, Math.PI * 2), jump: rand.range(0.7, 1.3), scarf: rand.chance(0.35) });
  };
  // The far grandstand: rows climb away from the pitch and up.
  for (let row = 0; row < 11; row += 1) {
    for (let x = -10; x <= PITCH.length + 10; x += 0.95) {
      const homeShare = x < PITCH.length / 2 ? 0.82 : 0.2;
      add(x + (row % 2) * 0.45, -4.6 - row * 0.9, row * 0.75, homeShare);
    }
  }
  // Terraces behind each goal: each end mostly one club's, with a pocket of travelling fans.
  for (let row = 0; row < 7; row += 1) {
    for (let y = -2; y <= PITCH.width + 2; y += 0.95) {
      const pocket = y > PITCH.width * 0.7;
      add(-9.5 - row * 0.9, y + (row % 2) * 0.45, row * 0.6, pocket ? 0.15 : 0.9);
      add(PITCH.length + 9.5 + row * 0.9, y + (row % 2) * 0.45, row * 0.6, pocket ? 0.85 : 0.1);
    }
  }
  // The near stand: a few low rows below the pitch.
  for (let row = 0; row < 4; row += 1) {
    for (let x = -10; x <= PITCH.length + 10; x += 0.95) {
      add(x + (row % 2) * 0.45, PITCH.width + 4.2 + row * 0.9, 0, x < PITCH.length / 2 ? 0.75 : 0.25);
    }
  }
  fans.sort((a, b) => a.y - b.y || a.z - b.z);
  return { fans, cheer: [0, 0], flashes: [] };
}

/** A goal for `team`: their fans erupt, the others slump. */
export function crowdGoal(crowd, team) {
  crowd.cheer[team] = 1;
}

export function updateCrowd(crowd, dt, rand) {
  crowd.cheer[0] = Math.max(0, crowd.cheer[0] - dt * 0.22);
  crowd.cheer[1] = Math.max(0, crowd.cheer[1] - dt * 0.22);
  const big = Math.max(crowd.cheer[0], crowd.cheer[1]);
  if (big > 0.2 && rand.chance(dt * 30 * big)) crowd.flashes.push({ i: Math.floor(rand.next() * crowd.fans.length), life: 0.12 });
  for (const f of crowd.flashes) f.life -= dt;
  crowd.flashes = crowd.flashes.filter((f) => f.life > 0);
}

/** The stand behind the fans: concrete steps and a roof edge, then every fan. `near` picks the near stand. */
export function drawCrowd(ctx, cam, crowd, excitement, time, near) {
  const s = cam.scale;
  if (!near) {
    // Concrete terraces.
    const a = toScreen(cam, -14, -4.2, 0);
    const b = toScreen(cam, PITCH.length + 14, -4.2 - 11 * 0.9, 11 * 0.75);
    ctx.fillStyle = '#3a3f4b';
    ctx.fillRect(a.sx, b.sy - s * 2, b.sx - a.sx, a.sy - b.sy + s * 2);
    for (const side of [0, 1]) {
      const x0 = side === 0 ? -9 : PITCH.length + 9;
      const x1 = side === 0 ? -16 : PITCH.length + 16;
      const q = [toScreen(cam, x0, -4, 0), toScreen(cam, x1, -4, 4), toScreen(cam, x1, PITCH.width + 3, 4), toScreen(cam, x0, PITCH.width + 3, 0)];
      ctx.fillStyle = '#343946';
      ctx.beginPath();
      q.forEach((p, i) => (i ? ctx.lineTo(p.sx, p.sy) : ctx.moveTo(p.sx, p.sy)));
      ctx.fill();
    }
    // The roof's front edge, with the floodlight glow beneath it.
    ctx.fillStyle = '#1b1e26';
    ctx.fillRect(a.sx, b.sy - s * 3.2, b.sx - a.sx, s * 1.3);
    for (let x = 0; x <= PITCH.length; x += 15) {
      const l = toScreen(cam, x, -4.2 - 11 * 0.9, 11 * 0.75 + 2.4);
      const g = ctx.createRadialGradient(l.sx, l.sy, 0, l.sx, l.sy, s * 5);
      g.addColorStop(0, 'rgba(255,250,220,0.55)');
      g.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = g;
      ctx.fillRect(l.sx - s * 5, l.sy - s * 5, s * 10, s * 10);
    }
  } else {
    const a = toScreen(cam, -14, PITCH.width + 3.6, 0);
    const b = toScreen(cam, PITCH.length + 14, PITCH.width + 8.5, 0);
    ctx.fillStyle = '#343946';
    ctx.fillRect(a.sx, a.sy, b.sx - a.sx, b.sy - a.sy + s * 3);
  }
  const head = Math.max(1.2, s * 0.2);
  const flashSet = new Set(crowd.flashes.map((f) => f.i));
  for (let i = 0; i < crowd.fans.length; i += 1) {
    const f = crowd.fans[i];
    const isNear = f.y > PITCH.width;
    if (isNear !== near) continue;
    const p = toScreen(cam, f.x, f.y, f.z);
    if (p.sx < -10 || p.sx > cam.w + 10 || p.sy < -10 || p.sy > cam.h + 20) continue;
    const cheer = f.club >= 0 ? crowd.cheer[f.club] : Math.max(crowd.cheer[0], crowd.cheer[1]) * 0.4;
    const sway = Math.sin(time * (2 + excitement * 4) + f.phase) * (0.04 + excitement * 0.12);
    const hop = cheer > 0 ? Math.abs(Math.sin(time * 9 * f.jump + f.phase)) * cheer * 0.55 : 0;
    const stand = excitement > 0.55 ? (excitement - 0.55) * 0.5 : 0;
    const y = p.sy - (sway + hop + stand) * s;
    ctx.fillStyle = f.shirt;
    ctx.fillRect(p.sx - head * 1.1, y - head * 0.2, head * 2.2, head * 2.4);
    ctx.fillStyle = f.skin;
    ctx.fillRect(p.sx - head * 0.75, y - head * 1.7, head * 1.5, head * 1.5);
    if (f.scarf && (cheer > 0.15 || excitement > 0.7)) {
      ctx.fillStyle = f.club >= 0 ? TEAMS[f.club].shirt : '#f4f1de';
      const wave = Math.sin(time * 8 + f.phase) * head;
      ctx.fillRect(p.sx - head * 2 + wave, y - head * 4.2, head * 4, head * 0.9);
    }
    if (flashSet.has(i)) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(p.sx, y - head, head * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
