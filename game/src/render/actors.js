// Players and the ball, drawn back to front: shadows on the grass, running legs, kits with numbers,
// the keeper's gloves, the human's player ringed with a stamina bar, and a ball whose shadow parts
// from it as it rises and which leaves a streak when struck hard.
import { BALL, PITCH } from '../config.js';
import { TEAMS } from '../teams.js';
import { TILT, toScreen } from './camera.js';
import { drawFlags, drawGoal } from './pitch.js';

const SKINS = ['#f1c9a5', '#c98b5e', '#8d5a36', '#e3b08b', '#6b4127', '#d9a47a', '#b37a50'];

function drawShadow(ctx, cam, x, y, r, alpha) {
  const { sx, sy } = toScreen(cam, x, y, 0);
  ctx.fillStyle = `rgba(0,25,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(sx + r * cam.scale * 0.25, sy, r * cam.scale, r * cam.scale * TILT * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** One footballer standing at (p.x, p.y): legs, shorts, shirt with number, arms, head. */
export function drawPlayer(ctx, cam, p, opts) {
  const s = cam.scale;
  const team = TEAMS[p.team];
  const foot = toScreen(cam, p.x, p.y, 0);
  const speed = Math.hypot(p.vx, p.vy);
  const swing = Math.sin(p.stride * 2.4) * Math.min(1, speed / 5);
  const lean = p.slide > 0 ? 0.55 : 0;
  const bodyW = 0.62 * s;
  const shirtH = 0.62 * s;
  const hip = foot.sy - 0.85 * s * (1 - lean * 0.6);
  const face = p.fx >= 0 ? 1 : -1;

  if (opts.active) {
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = Math.max(2, s * 0.12);
    ctx.beginPath();
    ctx.ellipse(foot.sx, foot.sy, s * 0.85, s * 0.85 * TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
    // A pointer for the facing.
    ctx.fillStyle = '#ffe066';
    const tip = toScreen(cam, p.x + p.fx * 1.35, p.y + p.fy * 1.35, 0);
    const l = toScreen(cam, p.x + p.fx * 0.95 - p.fy * 0.3, p.y + p.fy * 0.95 + p.fx * 0.3, 0);
    const r = toScreen(cam, p.x + p.fx * 0.95 + p.fy * 0.3, p.y + p.fy * 0.95 - p.fx * 0.3, 0);
    ctx.beginPath();
    ctx.moveTo(tip.sx, tip.sy);
    ctx.lineTo(l.sx, l.sy);
    ctx.lineTo(r.sx, r.sy);
    ctx.fill();
  }

  // Legs.
  ctx.strokeStyle = SKINS[(p.index + p.team * 3) % SKINS.length];
  ctx.lineWidth = Math.max(1.5, s * 0.16);
  ctx.lineCap = 'round';
  const legSpread = 0.16 * s;
  ctx.beginPath();
  ctx.moveTo(foot.sx - legSpread * 0.5, hip);
  ctx.lineTo(foot.sx - legSpread + swing * 0.3 * s * face + lean * s * face, foot.sy - 0.05 * s);
  ctx.moveTo(foot.sx + legSpread * 0.5, hip);
  ctx.lineTo(foot.sx + legSpread - swing * 0.3 * s * face + lean * s * 0.7 * face, foot.sy - 0.05 * s);
  ctx.stroke();
  // Boots.
  ctx.fillStyle = '#111';
  ctx.fillRect(foot.sx - legSpread + swing * 0.3 * s * face + lean * s * face - s * 0.1, foot.sy - s * 0.12, s * 0.2, s * 0.12);
  ctx.fillRect(foot.sx + legSpread - swing * 0.3 * s * face + lean * s * 0.7 * face - s * 0.1, foot.sy - s * 0.12, s * 0.2, s * 0.12);
  // Shorts.
  const shirt = p.keeper ? team.keeper : team.shirt;
  ctx.fillStyle = team.shorts;
  ctx.fillRect(foot.sx - bodyW / 2 + lean * s * 0.3 * face, hip - 0.25 * s, bodyW, 0.3 * s);
  // Shirt.
  const top = hip - 0.25 * s - shirtH;
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(foot.sx - bodyW / 2 + lean * s * 0.5 * face, top, bodyW, shirtH, s * 0.12);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(foot.sx - bodyW / 2 + lean * s * 0.5 * face, top + shirtH * 0.78, bodyW, shirtH * 0.12);
  // Arms.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = Math.max(1.5, s * 0.14);
  ctx.beginPath();
  ctx.moveTo(foot.sx - bodyW / 2, top + s * 0.12);
  ctx.lineTo(foot.sx - bodyW / 2 - s * 0.12 - swing * s * 0.15, top + s * 0.5);
  ctx.moveTo(foot.sx + bodyW / 2, top + s * 0.12);
  ctx.lineTo(foot.sx + bodyW / 2 + s * 0.12 + swing * s * 0.15, top + s * 0.5);
  ctx.stroke();
  if (p.keeper) {
    ctx.fillStyle = '#f4f1de';
    ctx.fillRect(foot.sx - bodyW / 2 - s * 0.24 - swing * s * 0.15, top + s * 0.45, s * 0.2, s * 0.2);
    ctx.fillRect(foot.sx + bodyW / 2 + s * 0.04 + swing * s * 0.15, top + s * 0.45, s * 0.2, s * 0.2);
  }
  // Number.
  if (s > 9) {
    ctx.fillStyle = p.keeper ? '#1d1d24' : team.trim;
    ctx.font = `800 ${Math.round(s * 0.42)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), foot.sx + lean * s * 0.5 * face, top + shirtH * 0.42);
  }
  // Head and hair.
  const hx = foot.sx + lean * s * 0.8 * face;
  const hy = top - s * 0.2;
  ctx.fillStyle = SKINS[(p.index * 5 + p.team) % SKINS.length];
  ctx.beginPath();
  ctx.arc(hx, hy, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ['#2b1d14', '#5b3a1e', '#d9b45f', '#111', '#7a2e12'][(p.index + p.team * 2) % 5];
  ctx.beginPath();
  ctx.arc(hx, hy - s * 0.06, s * 0.24, Math.PI, Math.PI * 2);
  ctx.fill();
  if (p.stun > 0) {
    ctx.fillStyle = '#ffe066';
    ctx.font = `700 ${Math.round(s * 0.5)}px system-ui, sans-serif`;
    ctx.fillText('✶', hx + s * 0.35, hy - s * 0.45);
  }

  if (opts.active) {
    // Stamina bar over the head, and the name.
    const w = s * 1.4;
    const y = hy - s * 0.65;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(hx - w / 2 - 1, y - 1, w + 2, s * 0.18 + 2);
    ctx.fillStyle = p.stamina > 0.35 ? '#7bd389' : '#f25f5c';
    ctx.fillRect(hx - w / 2, y, w * p.stamina, s * 0.18);
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.max(10, Math.round(s * 0.42))}px system-ui, sans-serif`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(p.name.toUpperCase(), hx, y - 3);
    if (opts.charge > 0) {
      const ch = Math.min(1, opts.charge);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(hx + w / 2 + 4, y - s * 1.2, s * 0.3, s * 1.4);
      ctx.fillStyle = ch > 0.85 ? '#f25f5c' : '#ffe066';
      ctx.fillRect(hx + w / 2 + 4, y - s * 1.2 + s * 1.4 * (1 - ch), s * 0.3, s * 1.4 * ch);
    }
  }
}

/** The ball: shadow on the grass, a streak when it flies, then the ball lifted by its height. */
export function drawBall(ctx, cam, ball) {
  const s = cam.scale;
  const r = Math.max(3.2, BALL.radius * s * 1.55);
  drawShadow(ctx, cam, ball.x, ball.y, BALL.radius * 1.4, Math.max(0.12, 0.4 - ball.z * 0.06));
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 12 && ball.trail.length > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i += 1) {
      const a = toScreen(cam, ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z + BALL.radius);
      const b = toScreen(cam, ball.trail[i].x, ball.trail[i].y, ball.trail[i].z + BALL.radius);
      ctx.lineWidth = r * 1.6 * (i / ball.trail.length);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
  }
  const p = toScreen(cam, ball.x, ball.y, ball.z + BALL.radius);
  ctx.fillStyle = '#fbfbf7';
  ctx.strokeStyle = '#1d1d24';
  ctx.lineWidth = Math.max(1, r * 0.18);
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Panels that spin with the distance rolled.
  const spin = (ball.x + ball.y) * 2.2;
  ctx.fillStyle = '#1d1d24';
  for (let k = 0; k < 3; k += 1) {
    const a = spin + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(p.sx + Math.cos(a) * r * 0.5, p.sy + Math.sin(a) * r * 0.5, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Every standing thing in depth order: far goal net, players, ball, flags, then posts in front. */
export function drawActors(ctx, cam, match, view) {
  drawGoal(ctx, cam, 0, 'back', view.ripple[0]);
  drawGoal(ctx, cam, 1, 'back', view.ripple[1]);
  for (const p of match.players) drawShadow(ctx, cam, p.x, p.y, 0.5, 0.28);
  const items = match.players.map((p) => ({ y: p.y, p }));
  items.push({ y: match.ball.y + 0.01, ball: true });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.ball) drawBall(ctx, cam, match.ball);
    else drawPlayer(ctx, cam, it.p, { active: it.p === view.active, charge: it.p === view.active ? view.charge : 0 });
  }
  drawFlags(ctx, cam, match.time);
  drawGoal(ctx, cam, 0, 'front', view.ripple[0]);
  drawGoal(ctx, cam, 1, 'front', view.ripple[1]);
}

