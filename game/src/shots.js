// The screenshot scenes behind ?shot=cover|attack|goal|fulltime. Each plays a real computer-vs-
// computer match forward from a seed with the game's own rules, stops at the moment the scene
// asks for, and draws that frame with the game's own renderer: nothing is painted in by hand.
import { PITCH, STEP } from './config.js';
import { createGame, updateGame } from './game.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, teamPlayers } from './match.js';
import { updateCamera } from './render/camera.js';

const LIMIT = 60 * 60 * 6;

function run(game, until) {
  for (let i = 0; i < LIMIT; i += 1) {
    updateGame(game, null);
    if (until(game.match)) return true;
  }
  return false;
}

/** For the drawing only: show the Herons player nearest the ball as the one "you" control. */
function markHuman(game) {
  const m = game.match;
  let best = null;
  for (const p of teamPlayers(m, 0)) {
    if (p.keeper) continue;
    if (!best || Math.hypot(p.x - m.ball.x, p.y - m.ball.y) < Math.hypot(best.x - m.ball.x, best.y - m.ball.y)) best = p;
  }
  m.active = m.ball.owner && m.ball.owner.team === 0 ? m.ball.owner : best;
}

/** Build the named scene and return the game to draw. */
export function stageShot(name, seed) {
  for (let s = seed; s < seed + 40; s += 1) {
    const game = createGame(s, 'play');
    game.match.human = -1;
    const m = game.match;
    let ok = false;
    if (name === 'attack') {
      ok = run(game, (mm) => mm.clock > 50 && mm.phase === PHASE_PLAY && mm.ball.owner && mm.ball.owner.team === 0 && mm.ball.owner.fx > 0.6 && mm.ball.x > PITCH.length - 30 && mm.ball.x < PITCH.length - 18);
      if (ok) {
        markHuman(game);
        game.view.aim = { x: PITCH.length - 0.5, y: PITCH.width / 2 - 2.6 };
        game.view.charge = 0.72;
        game.helpAlpha = 0;
      }
    } else if (name === 'goal') {
      ok = run(game, (mm) => mm.phase === PHASE_GOAL && mm.lastGoalTeam === 0 && mm.phaseTime > 0.9);
      if (ok) markHuman(game);
    } else if (name === 'fulltime') {
      ok = run(game, (mm) => mm.phase === PHASE_FULLTIME && mm.phaseTime > 1.2) && m.score[0] + m.score[1] >= 2;
      game.forceOverview = true;
    } else {
      ok = run(game, (mm) => mm.clock > 40 && mm.phase === PHASE_PLAY && mm.score[0] + mm.score[1] >= 1 && !mm.ball.owner && mm.ball.z > 0.6 && Math.hypot(mm.ball.vx, mm.ball.vy) > 14 && (mm.ball.x < 22 || mm.ball.x > PITCH.length - 22));
      if (ok) {
        markHuman(game);
        game.helpAlpha = 0;
        updateCamera(game.cam, PITCH.length / 2, PITCH.width / 2, 'overview', STEP, true);
        game.forceOverview = true;
      }
    }
    if (ok) return game;
  }
  return createGame(seed, 'play');
}
