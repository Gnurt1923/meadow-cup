// Everything drawn over the stadium: the scoreboard and match clock, the radar of the whole pitch,
// the set-piece and goal banners, the title card with the controls, and the full-time report.
import { MATCH, PITCH } from '../config.js';
import { TEAMS } from '../teams.js';
import { matchMinute, PHASE_FULLTIME, PHASE_HALFTIME } from '../match.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, r = 8, fill = 'rgba(12,16,24,0.82)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Top-left: both clubs, the score, the half and the running clock. */
export function drawScoreboard(ctx, match, ui) {
  const u = ui;
  const x = 16 * u;
  const y = 14 * u;
  const h = 38 * u;
  panel(ctx, x, y, 330 * u, h, 7 * u);
  const teamBox = (team, bx) => {
    ctx.fillStyle = TEAMS[team].shirt;
    ctx.fillRect(bx, y + 6 * u, 6 * u, h - 12 * u);
    ctx.fillStyle = '#f4f1de';
    ctx.font = `800 ${17 * u}px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[team].short, bx + 12 * u, y + h / 2 + 1);
  };
  teamBox(0, x + 10 * u);
  teamBox(1, x + 160 * u);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${22 * u}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score[0]} – ${match.score[1]}`, x + 113 * u, y + h / 2 + 1);
  // Clock.
  const minute = matchMinute(match);
  const secs = Math.floor(((match.clock / MATCH.halfSeconds) * MATCH.minutesPerHalf * 60) % 60);
  const label = match.phase === PHASE_FULLTIME ? 'FT' : match.phase === PHASE_HALFTIME ? 'HT' : `${String(minute).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  panel(ctx, x + 228 * u, y + 5 * u, 94 * u, h - 10 * u, 5 * u, '#f2c14e');
  ctx.fillStyle = '#1d1d24';
  ctx.font = `800 ${17 * u}px ${FONT}`;
  ctx.fillText(label, x + 275 * u, y + h / 2 + 1);
  ctx.fillStyle = 'rgba(244,241,222,0.8)';
  ctx.font = `700 ${10 * u}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(match.half === 1 ? '1ST HALF' : '2ND HALF', x + 2 * u, y + h + 10 * u);
}

/** Bottom centre: the whole pitch in miniature with every player and the ball. */
export function drawRadar(ctx, match, ui, w, h) {
  const rw = 190 * ui;
  const rh = (rw * PITCH.width) / PITCH.length;
  const x = w / 2 - rw / 2;
  const y = h - rh - 14 * ui;
  panel(ctx, x - 6 * ui, y - 6 * ui, rw + 12 * ui, rh + 12 * ui, 6 * ui, 'rgba(12,16,24,0.7)');
  ctx.fillStyle = 'rgba(63,154,69,0.85)';
  ctx.fillRect(x, y, rw, rh);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, rw, rh);
  ctx.beginPath();
  ctx.moveTo(x + rw / 2, y);
  ctx.lineTo(x + rw / 2, y + rh);
  ctx.stroke();
  const bx = (PITCH.boxDepth / PITCH.length) * rw;
  const by = (PITCH.boxWidth / PITCH.width) * rh;
  ctx.strokeRect(x, y + rh / 2 - by / 2, bx, by);
  ctx.strokeRect(x + rw - bx, y + rh / 2 - by / 2, bx, by);
  const gy = (PITCH.goalWidth / PITCH.width) * rh;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x - 3 * ui, y + rh / 2 - gy / 2, 3 * ui, gy);
  ctx.fillRect(x + rw, y + rh / 2 - gy / 2, 3 * ui, gy);
  for (const p of match.players) {
    ctx.fillStyle = p.keeper ? TEAMS[p.team].keeper : TEAMS[p.team].shirt;
    ctx.beginPath();
    ctx.arc(x + (p.x / PITCH.length) * rw, y + (p.y / PITCH.width) * rh, (p === match.active ? 4 : 3) * ui, 0, Math.PI * 2);
    ctx.fill();
    if (p === match.active) {
      ctx.strokeStyle = '#ffe066';
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + (match.ball.x / PITCH.length) * rw, y + (match.ball.y / PITCH.width) * rh, 2.2 * ui, 0, Math.PI * 2);
  ctx.fill();
}

/** A banner across the middle: GOAL!, a set piece's name, HALF-TIME. */
export function drawBanner(ctx, text, sub, t, ui, w, h, color = '#f2c14e') {
  const k = Math.min(1, t * 4);
  const scale = 0.6 + 0.4 * k + Math.sin(t * 6) * 0.02;
  ctx.save();
  ctx.translate(w / 2, h * 0.34);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, t * 5);
  panel(ctx, -260 * ui, -52 * ui, 520 * ui, sub ? 120 * ui : 96 * ui, 12 * ui, 'rgba(12,16,24,0.78)');
  ctx.fillStyle = color;
  ctx.font = `900 ${64 * ui}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -4 * ui);
  if (sub) {
    ctx.fillStyle = '#f4f1de';
    ctx.font = `700 ${20 * ui}px ${FONT}`;
    ctx.fillText(sub, 0, 46 * ui);
  }
  ctx.restore();
}

/** A small tag under the scoreboard for set pieces. */
export function drawTag(ctx, text, ui) {
  panel(ctx, 16 * ui, 74 * ui, 150 * ui, 26 * ui, 5 * ui, 'rgba(242,193,78,0.92)');
  ctx.fillStyle = '#1d1d24';
  ctx.font = `800 ${13 * ui}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 26 * ui, 87 * ui);
}

/** The controls card in the corner during play (fades after the opening minutes). */
export function drawHelp(ctx, ui, w, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  const lines = ['WASD / arrows  run', 'SHIFT  sprint', 'MOUSE  aim', 'CLICK / J  pass', 'RIGHT-CLICK / K  hold to shoot', 'F / L  lofted ball', 'E  tackle (sprinting: slide)', 'SPACE  switch player', 'P  pause'];
  const pw = 236 * ui;
  panel(ctx, w - pw - 16 * ui, 14 * ui, pw, (lines.length * 17 + 14) * ui, 7 * ui);
  ctx.fillStyle = '#f4f1de';
  ctx.font = `600 ${12 * ui}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, w - pw - 4 * ui, (22 + i * 17) * ui));
  ctx.globalAlpha = 1;
}

/** The title card over the attract-mode match. */
export function drawTitle(ctx, ui, w, h, t) {
  ctx.fillStyle = 'rgba(8,12,20,0.45)';
  ctx.fillRect(0, 0, w, h);
  const cy = h * 0.36;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = `900 ${86 * ui}px ${FONT}`;
  ctx.fillText('MEADOW CUP', w / 2, cy);
  ctx.fillStyle = '#f4f1de';
  ctx.font = `700 ${22 * ui}px ${FONT}`;
  ctx.fillText('7-a-side final  ·  Harbor Herons  v  Copperhill Foxes', w / 2, cy + 62 * ui);
  panel(ctx, w / 2 - 300 * ui, cy + 96 * ui, 600 * ui, 128 * ui, 10 * ui);
  ctx.font = `600 ${15 * ui}px ${FONT}`;
  const rows = [
    ['WASD / arrows: run', 'SHIFT: sprint (uses stamina)'],
    ['Mouse: aim  ·  Click or J: pass', 'Right-click or K: hold, release to shoot'],
    ['F or L: lofted ball over the line', 'E: tackle  ·  SPACE: switch player'],
  ];
  rows.forEach(([a, b], i) => {
    ctx.fillText(a, w / 2 - 150 * ui, cy + (124 + i * 34) * ui);
    ctx.fillText(b, w / 2 + 150 * ui, cy + (124 + i * 34) * ui);
  });
  ctx.globalAlpha = 0.6 + Math.sin(t * 4) * 0.4;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${24 * ui}px ${FONT}`;
  ctx.fillText('Click or press ENTER to kick off', w / 2, cy + 262 * ui);
  ctx.globalAlpha = 1;
}

/** The full-time report: the result, the scorers and the stats side by side. */
export function drawFullTime(ctx, match, ui, w, h, t) {
  ctx.fillStyle = `rgba(8,12,20,${Math.min(0.6, t)})`;
  ctx.fillRect(0, 0, w, h);
  const pw = 560 * ui;
  const ph = 470 * ui;
  const x = w / 2 - pw / 2;
  const y = h / 2 - ph / 2;
  panel(ctx, x, y, pw, ph, 14 * ui, 'rgba(12,16,24,0.92)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = `900 ${34 * ui}px ${FONT}`;
  ctx.fillText('FULL-TIME', w / 2, y + 40 * ui);
  for (const team of [0, 1]) {
    const cx = w / 2 + (team === 0 ? -150 : 150) * ui;
    ctx.fillStyle = TEAMS[team].shirt;
    ctx.fillRect(cx - 70 * ui, y + 70 * ui, 140 * ui, 8 * ui);
    ctx.fillStyle = '#f4f1de';
    ctx.font = `800 ${18 * ui}px ${FONT}`;
    ctx.fillText(TEAMS[team].name, cx, y + 98 * ui);
    ctx.font = `900 ${64 * ui}px ${FONT}`;
    ctx.fillText(String(match.score[team]), cx, y + 150 * ui);
    ctx.font = `600 ${13 * ui}px ${FONT}`;
    match.goalTimes
      .filter((g) => g.team === team)
      .slice(0, 4)
      .forEach((g, i) => ctx.fillText(`${g.name} ${g.minute}'`, cx, y + (192 + i * 17) * ui));
  }
  const winner = match.score[0] === match.score[1] ? 'A draw: the cup is shared' : `${TEAMS[match.score[0] > match.score[1] ? 0 : 1].name} lift the Meadow Cup`;
  ctx.fillStyle = '#f2c14e';
  ctx.font = `700 ${16 * ui}px ${FONT}`;
  ctx.fillText(winner, w / 2, y + 268 * ui);
  const st = match.stats;
  const total = st.possession[0] + st.possession[1] || 1;
  const rows = [
    ['Possession', `${Math.round((st.possession[0] / total) * 100)}%`, `${Math.round((st.possession[1] / total) * 100)}%`],
    ['Shots (on target)', `${st.shots[0]} (${st.onTarget[0]})`, `${st.shots[1]} (${st.onTarget[1]})`],
    ['Passes', String(st.passes[0]), String(st.passes[1])],
    ['Tackles won', String(st.tackles[0]), String(st.tackles[1])],
    ['Corners', String(st.corners[0]), String(st.corners[1])],
  ];
  ctx.font = `600 ${14 * ui}px ${FONT}`;
  rows.forEach(([name, a, b], i) => {
    const ry = y + (300 + i * 22) * ui;
    ctx.fillStyle = 'rgba(244,241,222,0.7)';
    ctx.fillText(name, w / 2, ry);
    ctx.fillStyle = '#fff';
    ctx.fillText(a, w / 2 - 150 * ui, ry);
    ctx.fillText(b, w / 2 + 150 * ui, ry);
  });
  ctx.fillStyle = '#f4f1de';
  ctx.font = `700 ${15 * ui}px ${FONT}`;
  ctx.globalAlpha = 0.6 + Math.sin(t * 4) * 0.4;
  ctx.fillText('Press ENTER for a rematch', w / 2, y + ph - 22 * ui);
  ctx.globalAlpha = 1;
}
