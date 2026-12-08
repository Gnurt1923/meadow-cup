// One frame of Meadow Cup, back to front: the far stand, the boards, the meadow and its lines, the
// players, ball and goals, the near stand, the confetti, the aim marker and the overlays.
import { PITCH } from '../config.js';
import { TEAMS } from '../teams.js';
import { PHASE_FULLTIME, PHASE_HALFTIME, PHASE_PLAY } from '../match.js';
import { toScreen, TILT } from './camera.js';
import { drawBoards, drawGrass, drawLines } from './pitch.js';
import { drawCrowd } from './crowd.js';
import { drawActors } from './actors.js';
import { drawParticles } from '../effects.js';
import { drawBanner, drawFullTime, drawHelp, drawRadar, drawScoreboard, drawTag, drawTitle } from './hud.js';

function drawSky(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#202838');
  g.addColorStop(1, '#141820');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** The aim marker on the grass and, with the ball at the human's feet, a dotted line to it. */
function drawAim(ctx, cam, game) {
  const aim = game.view.aim;
  const p = game.match.active;
  if (!aim || !p) return;
  const a = toScreen(cam, aim.x, aim.y, 0);
  ctx.strokeStyle = 'rgba(255,224,102,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(a.sx, a.sy, cam.scale * 0.9, cam.scale * 0.9 * TILT, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (game.match.ball.owner === p) {
    const b = toScreen(cam, p.x, p.y, 0);
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255,224,102,0.6)';
    ctx.beginPath();
    ctx.moveTo(b.sx, b.sy);
    ctx.lineTo(a.sx, a.sy);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawScene(ctx, game) {
  const { cam, match, crowd, fx } = game;
  const w = cam.w;
  const h = cam.h;
  const ui = Math.max(0.6, Math.min(w / 1280, h / 720));
  drawSky(ctx, w, h);
  drawCrowd(ctx, cam, crowd, match.excitement, match.time, false);
  drawBoards(ctx, cam, true, match.time);
  drawGrass(ctx, cam, match.time);
  drawLines(ctx, cam);
  drawActors(ctx, cam, match, { active: game.screen === 'title' ? null : match.active, charge: game.view.charge, ripple: fx.ripple });
  drawBoards(ctx, cam, false, match.time);
  drawCrowd(ctx, cam, crowd, match.excitement, match.time, true);
  drawParticles(ctx, cam, fx, match.time);
  if (game.screen === 'title') {
    drawTitle(ctx, ui, w, h, game.screenTime);
    return;
  }
  if (game.screen === 'play' && match.phase === PHASE_PLAY) drawAim(ctx, cam, game);
  drawScoreboard(ctx, match, ui);
  if (match.phase !== PHASE_FULLTIME) drawRadar(ctx, match, ui, w, h);
  if (fx.tag) drawTag(ctx, fx.tag, ui);
  if (fx.banner) drawBanner(ctx, fx.banner.text, fx.banner.sub, fx.banner.t, ui, w, h, fx.banner.color);
  if (match.phase === PHASE_HALFTIME) drawBanner(ctx, 'HALF-TIME', `${TEAMS[0].name} ${match.score[0]} – ${match.score[1]} ${TEAMS[1].name}`, match.phaseTime, ui, w, h);
  if (game.screen === 'play') drawHelp(ctx, ui, w, game.helpAlpha);
  if (match.phase === PHASE_FULLTIME) drawFullTime(ctx, match, ui, w, h, match.phaseTime);
  if (game.screen === 'paused') {
    ctx.fillStyle = 'rgba(8,12,20,0.55)';
    ctx.fillRect(0, 0, w, h);
    drawBanner(ctx, 'PAUSED', 'Press P to play on', 1, ui, w, h, '#f4f1de');
  }
}

