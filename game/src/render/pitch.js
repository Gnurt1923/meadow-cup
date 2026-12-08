// The ground: a mown meadow with stripes, every line of a real pitch (halfway line, centre circle,
// penalty areas, six-yard boxes, spots, arcs and corner quarter-circles), advertising boards, and
// the two goals with posts, crossbar and a net that bulges when the ball hits it.
import { PITCH } from '../config.js';
import { TILT, toScreen } from './camera.js';

const MID = PITCH.width / 2;

/** A polyline through world points at height 0. */
function path(ctx, cam, points, close = false) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const { sx, sy } = toScreen(cam, x, y);
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  if (close) ctx.closePath();
}

/** A circle (or arc) on the grass, flattened by the tilt. */
function ellipse(ctx, cam, x, y, r, a0 = 0, a1 = Math.PI * 2) {
  const { sx, sy } = toScreen(cam, x, y);
  ctx.beginPath();
  ctx.ellipse(sx, sy, r * cam.scale, r * cam.scale * TILT, 0, a0, a1);
}

export function drawGrass(ctx, cam, time) {
  // The run-off around the pitch.
  ctx.fillStyle = '#2f7a3a';
  path(ctx, cam, [[-7, -4], [PITCH.length + 7, -4], [PITCH.length + 7, PITCH.width + 4], [-7, PITCH.width + 4]], true);
  ctx.fill();
  // Mown stripes, 9 m wide.
  const stripe = PITCH.length / 10;
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9a45' : '#378c3e';
    path(ctx, cam, [[i * stripe, 0], [(i + 1) * stripe, 0], [(i + 1) * stripe, PITCH.width], [i * stripe, PITCH.width]], true);
    ctx.fill();
  }
  // A soft sheen that drifts across the grass like cloud shadow.
  const a = toScreen(cam, 0, 0);
  const b = toScreen(cam, PITCH.length, PITCH.width);
  const g = ctx.createLinearGradient(a.sx, a.sy, b.sx, b.sy);
  const s = (Math.sin(time * 0.05) + 1) / 2;
  g.addColorStop(0, 'rgba(255,255,230,0.05)');
  g.addColorStop(Math.min(0.95, 0.2 + s * 0.6), 'rgba(255,255,230,0)');
  g.addColorStop(1, 'rgba(0,30,0,0.10)');
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(a.sx, b.sx), Math.min(a.sy, b.sy), Math.abs(b.sx - a.sx), Math.abs(b.sy - a.sy));
}

export function drawLines(ctx, cam) {
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = Math.max(1.5, cam.scale * 0.12);
  ctx.lineJoin = 'round';
  const L = PITCH.length;
  const W = PITCH.width;
  path(ctx, cam, [[0, 0], [L, 0], [L, W], [0, W]], true);
  ctx.stroke();
  path(ctx, cam, [[L / 2, 0], [L / 2, W]]);
  ctx.stroke();
  ellipse(ctx, cam, L / 2, MID, PITCH.centreRadius);
  ctx.stroke();
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : L;
    const d = side === 0 ? 1 : -1;
    const bw = PITCH.boxWidth / 2;
    const sw = PITCH.sixWidth / 2;
    path(ctx, cam, [[gx, MID - bw], [gx + d * PITCH.boxDepth, MID - bw], [gx + d * PITCH.boxDepth, MID + bw], [gx, MID + bw]]);
    ctx.stroke();
    path(ctx, cam, [[gx, MID - sw], [gx + d * PITCH.sixDepth, MID - sw], [gx + d * PITCH.sixDepth, MID + sw], [gx, MID + sw]]);
    ctx.stroke();
    // The arc outside the box: the part of the 8 m circle round the spot beyond the box edge.
    const spot = gx + d * PITCH.penaltySpot;
    const reach = Math.acos((PITCH.boxDepth - PITCH.penaltySpot) / PITCH.centreRadius);
    if (side === 0) ellipse(ctx, cam, spot, MID, PITCH.centreRadius, -reach, reach);
    else ellipse(ctx, cam, spot, MID, PITCH.centreRadius, Math.PI - reach, Math.PI + reach);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ellipse(ctx, cam, spot, MID, 0.22);
    ctx.fill();
    // Corner arcs.
    for (const cy of [0, W]) {
      const start = side === 0 ? (cy === 0 ? 0 : -Math.PI / 2) : cy === 0 ? Math.PI / 2 : Math.PI;
      ellipse(ctx, cam, gx, cy, PITCH.cornerRadius, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ellipse(ctx, cam, L / 2, MID, 0.25);
  ctx.fill();
}

/** Corner flags, drawn with the players so they stand up off the grass. */
export function drawFlags(ctx, cam, time) {
  for (const [x, y] of [[0, 0], [PITCH.length, 0], [0, PITCH.width], [PITCH.length, PITCH.width]]) {
    const a = toScreen(cam, x, y, 0);
    const b = toScreen(cam, x, y, 1.5);
    ctx.strokeStyle = '#f4f1de';
    ctx.lineWidth = Math.max(1, cam.scale * 0.06);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
    const wave = Math.sin(time * 4 + x) * 0.15;
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(b.sx, b.sy);
    ctx.lineTo(b.sx + cam.scale * (0.7 + wave), b.sy + cam.scale * 0.2);
    ctx.lineTo(b.sx, b.sy + cam.scale * 0.45);
    ctx.fill();
  }
}

/** The boards round the pitch, lit with the clubs' and the tournament's own messages. */
export function drawBoards(ctx, cam, far, time) {
  const y = far ? -2.4 : PITCH.width + 2.4;
  const h = 0.9;
  const words = ['MEADOW CUP', 'HARBOR HERONS', 'FRESH-CUT GRASS CO.', 'COPPERHILL FOXES', 'PLAY FAIR', 'MEADOW CUP'];
  const seg = (PITCH.length + 12) / words.length;
  for (let i = 0; i < words.length; i += 1) {
    const x0 = -6 + i * seg;
    const a = toScreen(cam, x0, y, 0);
    const b = toScreen(cam, x0 + seg - 0.4, y, h);
    const pulse = (Math.sin(time * 1.3 + i) + 1) / 2;
    ctx.fillStyle = i % 2 === 0 ? `rgb(${20 + pulse * 12},${40 + pulse * 10},${70 + pulse * 20})` : '#1d1d24';
    ctx.fillRect(a.sx, b.sy, b.sx - a.sx, a.sy - b.sy);
    ctx.fillStyle = i % 2 === 0 ? '#f2c14e' : '#f4f1de';
    ctx.font = `700 ${Math.max(7, (a.sy - b.sy) * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(words[i], (a.sx + b.sx) / 2, (a.sy + b.sy) / 2);
  }
}

function netLines(ctx, cam, pts, steps, dirA, dirB) {
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const p = pts(t);
    ctx.beginPath();
    p.forEach((q, j) => {
      const s = toScreen(cam, q[0], q[1], q[2]);
      if (j === 0) ctx.moveTo(s.sx, s.sy);
      else ctx.lineTo(s.sx, s.sy);
    });
    ctx.stroke();
  }
}

/**
 * One goal (side 0 left, 1 right). `part` is 'back' (net, drawn before the players) or 'front'
 * (posts and bar, drawn after the players behind the line). `ripple` makes the net bulge.
 */
export function drawGoal(ctx, cam, side, part, ripple) {
  const gx = side === 0 ? 0 : PITCH.length;
  const back = gx + (side === 0 ? -PITCH.goalDepth : PITCH.goalDepth);
  const h = PITCH.goalHeight;
  const y0 = MID - PITCH.goalWidth / 2;
  const y1 = MID + PITCH.goalWidth / 2;
  const bulge = ripple * (side === 0 ? -0.7 : 0.7);
  if (part === 'back') {
    ctx.fillStyle = 'rgba(230,240,235,0.10)';
    const q = [[gx, y0, h], [back + bulge, y0 + 0.3, h * 0.85], [back + bulge, y1 - 0.3, h * 0.85], [gx, y1, h]].map(([x, y, z]) => toScreen(cam, x, y, z));
    ctx.beginPath();
    q.forEach((s, i) => (i ? ctx.lineTo(s.sx, s.sy) : ctx.moveTo(s.sx, s.sy)));
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,245,240,0.55)';
    ctx.lineWidth = 1;
    // The back of the net: vertical and horizontal strings.
    netLines(ctx, cam, (t) => [[back + bulge * Math.sin(t * Math.PI), y0 + 0.3 + (y1 - y0 - 0.6) * t, 0], [back + bulge * Math.sin(t * Math.PI), y0 + 0.3 + (y1 - y0 - 0.6) * t, h * 0.85]], 14);
    netLines(ctx, cam, (t) => [[back + bulge, y0 + 0.3, h * 0.85 * t], [back + bulge, y1 - 0.3, h * 0.85 * t]], 6);
    // The roof and the sides.
    netLines(ctx, cam, (t) => [[gx, y0 + (y1 - y0) * t, h], [back + bulge, y0 + 0.3 + (y1 - y0 - 0.6) * t, h * 0.85]], 14);
    netLines(ctx, cam, (t) => [[gx + (back - gx) * t, y0, h * (1 - t * 0.15)], [gx + (back - gx) * t, y0, 0]], 5);
    return;
  }
  ctx.strokeStyle = 'rgba(240,245,240,0.55)';
  ctx.lineWidth = 1;
  netLines(ctx, cam, (t) => [[gx + (back - gx) * t, y1, h * (1 - t * 0.15)], [gx + (back - gx) * t, y1, 0]], 5);
  // Posts and crossbar, with a shadow line on the grass.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = Math.max(2, cam.scale * 0.14);
  ctx.beginPath();
  const s0 = toScreen(cam, gx + (side === 0 ? -0.4 : 0.4), y0 + 0.3, 0);
  const s1 = toScreen(cam, gx + (side === 0 ? -0.4 : 0.4), y1 + 0.3, 0);
  ctx.moveTo(s0.sx, s0.sy);
  ctx.lineTo(s1.sx, s1.sy);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.5, cam.scale * 0.17);
  ctx.lineCap = 'round';
  const p0 = toScreen(cam, gx, y0, 0);
  const p1 = toScreen(cam, gx, y0, h);
  const p2 = toScreen(cam, gx, y1, h);
  const p3 = toScreen(cam, gx, y1, 0);
  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy);
  ctx.lineTo(p1.sx, p1.sy);
  ctx.lineTo(p2.sx, p2.sy);
  ctx.lineTo(p3.sx, p3.sy);
  ctx.stroke();
  ctx.lineCap = 'butt';
}
