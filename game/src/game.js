// The game session: which screen shows (title with a computer-played match behind it, the match
// itself, paused), and one update that steps the match, the camera, the crowd, the effects and
// the sound together. The screenshots drive this same update.
import { PITCH, STEP } from './config.js';
import { createMatch, stepMatch, attackSide, goalX, PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF } from './match.js';
import { createCamera, updateCamera } from './render/camera.js';
import { createCrowd, updateCrowd } from './render/crowd.js';
import { applyEvents, createEffects, updateEffects } from './effects.js';
import { playEvents, setCrowdLevel } from './audio.js';

export function createGame(seed, screen = 'title') {
  const game = {
    seed,
    screen,
    screenTime: 0,
    match: createMatch(seed, screen === 'title' ? -1 : 0),
    cam: createCamera(),
    crowd: createCrowd(),
    fx: createEffects(),
    audio: null,
    view: { aim: null, charge: 0 },
    helpAlpha: 1,
    playTime: 0,
  };
  return game;
}

/** Kick off a fresh match with the human on the Herons. */
export function startMatch(game, seed) {
  game.match = createMatch(seed, 0);
  game.fx = createEffects();
  game.screen = 'play';
  game.screenTime = 0;
  game.playTime = 0;
}

/** Where the camera looks: the ball in play, a touch ahead of it toward the goal being attacked. */
function cameraMode(game) {
  const m = game.match;
  if (game.screen === 'title' || m.phase === PHASE_FULLTIME) return 'overview';
  if (m.phase === PHASE_KICKOFF && m.phaseTime < 0.8) return 'overview';
  return 'follow';
}

/** One simulation step of STEP seconds. `control` is the human's input, or null. */
export function updateGame(game, control, snap = false) {
  const dt = STEP;
  game.screenTime += dt;
  if (game.screen === 'paused') return;
  const m = game.match;
  stepMatch(m, dt, game.screen === 'play' ? control : null);
  const ball = m.ball;
  const lead = ball.owner ? (attackSide(ball.owner.team) === 1 ? 6 : -6) : ball.vx * 0.25;
  const goalFocus = m.phase === PHASE_GOAL ? goalX(ball.inNet >= 0 ? ball.inNet : 0) : null;
  updateCamera(game.cam, goalFocus ?? ball.x + lead, m.phase === PHASE_GOAL ? PITCH.width / 2 : ball.y, cameraMode(game), dt, snap);
  applyEvents(game.fx, m.events, m, game.crowd, game.cam);
  if (game.audio) {
    playEvents(game.audio, m.events);
    setCrowdLevel(game.audio, m.excitement);
  }
  m.events.length = 0;
  updateCrowd(game.crowd, dt, m.rand);
  updateEffects(game.fx, dt);
  if (game.screen === 'play') {
    game.playTime += dt;
    game.helpAlpha = game.playTime < 20 ? 1 : Math.max(0, 1 - (game.playTime - 20) / 2);
    game.view.aim = control ? control.aim : null;
    game.view.charge = control ? control.charge : 0;
  }
  // The attract match behind the title restarts once it ends.
  if (game.screen === 'title' && m.phase === PHASE_FULLTIME && m.phaseTime > 4) {
    game.match = createMatch(m.rand.next() * 1e9, -1);
  }
}
