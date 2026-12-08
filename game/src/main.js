// Meadow Cup boots here: size the canvas, read the keyboard and mouse, run the fixed-step loop and
// draw. With ?shot=<scene> it stages that screenshot scene instead and draws it once.
import { PITCH, STEP } from './config.js';
import { createGame, startMatch, updateGame } from './game.js';
import { createInput, readControl, took } from './input.js';
import { createAudio, startAudio } from './audio.js';
import { drawScene } from './render/scene.js';
import { toWorld, updateCamera } from './render/camera.js';
import { attackSide, goalX, PHASE_FULLTIME } from './match.js';
import { stageShot } from './shots.js';
import { TEAMS } from './teams.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);

function fit(game) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game.cam.w = w;
  game.cam.h = h;
}

function shotMode(name) {
  const seed = Number(params.get('seed')) || 1;
  const probe = createGame(seed, 'play');
  fit(probe);
  const game = stageShot(name, seed);
  fit(game);
  if (game.forceOverview) updateCamera(game.cam, PITCH.length / 2, PITCH.width / 2, 'overview', STEP, true);
  else updateCamera(game.cam, game.cam.x, game.cam.y, 'follow', STEP, true);
  drawScene(ctx, game);
  document.body.dataset.ready = '1';
}

function play() {
  const game = createGame(Number(params.get('seed')) || Math.floor(Math.random() * 1e9), 'title');
  game.audio = createAudio();
  const input = createInput(canvas);
  fit(game);
  window.addEventListener('resize', () => fit(game));
  let last = performance.now();
  let acc = 0;
  let announced = '';
  const frame = (now) => {
    acc = Math.min(0.25, acc + (now - last) / 1000);
    last = now;
    // Screen changes.
    const confirm = took(input, 'Enter', 'NumpadEnter') || (game.screen === 'title' && input.leftClick);
    if (game.screen === 'title' && confirm) {
      startAudio(game.audio);
      input.leftClick = false;
      startMatch(game, Math.floor(Math.random() * 1e9));
    } else if (game.screen === 'play' && game.match.phase === PHASE_FULLTIME && confirm) {
      startMatch(game, Math.floor(Math.random() * 1e9));
    } else if ((game.screen === 'play' || game.screen === 'paused') && took(input, 'KeyP', 'Escape')) {
      game.screen = game.screen === 'play' ? 'paused' : 'play';
    }
    if (input.any && game.audio.ctx === null && game.screen === 'play') startAudio(game.audio);
    while (acc >= STEP) {
      acc -= STEP;
      const m = game.match;
      const control =
        game.screen === 'play'
          ? readControl(input, STEP, (sx, sy) => toWorld(game.cam, sx, sy), m.active, goalX(attackSide(0)), PITCH.width / 2)
          : null;
      updateGame(game, control);
    }
    drawScene(ctx, game);
    const m = game.match;
    const line = `${TEAMS[0].name} ${m.score[0]}, ${TEAMS[1].name} ${m.score[1]}`;
    if (line !== announced && game.screen === 'play') {
      announced = line;
      status.textContent = line;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) shotMode(shot);
else play();
