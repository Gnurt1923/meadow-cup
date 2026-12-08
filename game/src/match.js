// The match: the clock and the two halves, kick-offs, goals, kick-ins, corners and goal kicks,
// who has the ball, tackles, and the stats the full-time screen shows. One step is STEP seconds.
import { BALL, MATCH, PITCH, PLAYER, PLAYERS_PER_TEAM } from './config.js';
import { createBall, placeBall, stepBall, ballSpeed, kickBall } from './ball.js';
import { createPlayer, runPlayer, carryBall, passGround, passLofted, shoot, startSlide, face } from './player.js';
import { FORMATION, TEAMS } from './teams.js';
import { createRandom } from './random.js';
import { aiThink, aiTakeRestart, homeSpot } from './ai.js';
import { dist } from './vec.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_RESTART = 'restart';
export const PHASE_GOAL = 'goal';
export const PHASE_HALFTIME = 'halftime';
export const PHASE_FULLTIME = 'fulltime';

/** Which goal (0 left, 1 right) a team attacks: the Herons attack right, the Foxes left. */
export const attackSide = (team) => (team === 0 ? 1 : 0);
export const goalX = (side) => (side === 0 ? 0 : PITCH.length);

/**
 * A new match. `human` is the team the keyboard and mouse control (0 or 1), or -1 for a match the
 * computer plays both sides of (the attract mode behind the title screen, and the screenshots).
 */
export function createMatch(seed, human = 0) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < PLAYERS_PER_TEAM; i += 1) players.push(createPlayer(team, i, FORMATION[i], TEAMS[team].squad[i]));
  }
  const match = {
    rand: createRandom(seed),
    players,
    ball: createBall(),
    human,
    active: null,
    switchCd: 0,
    score: [0, 0],
    half: 1,
    clock: 0,
    phase: PHASE_KICKOFF,
    phaseTime: 0,
    restart: null,
    events: [],
    excitement: 0.2,
    lastScorer: null,
    lastGoalTeam: -1,
    goalTimes: [],
    stats: { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], possession: [0, 0], tackles: [0, 0], corners: [0, 0] },
    time: 0,
  };
  setKickoff(match, 0);
  return match;
}

export const teamPlayers = (match, team) => match.players.filter((p) => p.team === team);
export const keeperOf = (match, team) => match.players[team * PLAYERS_PER_TEAM];

/** The minute the scoreboard shows: 0' to 45' in the first half, 45' to 90' in the second. */
export function matchMinute(match) {
  const m = Math.floor((match.clock / MATCH.halfSeconds) * MATCH.minutesPerHalf);
  return Math.min(MATCH.minutesPerHalf, m) + (match.half === 2 ? MATCH.minutesPerHalf : 0);
}

function emit(match, type, data = {}) {
  match.events.push({ type, ...data, t: match.time });
}

/** Line both sides up in their own halves, ball on the spot, `team` to kick off. */
function setKickoff(match, team) {
  for (const p of match.players) {
    const spot = homeSpot(match, p, true);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = p.vy = 0;
    p.stun = p.slide = 0;
    p.fx = p.team === 0 ? 1 : -1;
    p.fy = 0;
  }
  placeBall(match.ball, PITCH.length / 2, PITCH.width / 2);
  const taker = match.players[team * PLAYERS_PER_TEAM + 6];
  taker.x = PITCH.length / 2 + (team === 0 ? -0.7 : 0.7);
  taker.y = PITCH.width / 2;
  match.restart = { kind: 'kickoff', team, x: PITCH.length / 2, y: PITCH.width / 2, taker };
  match.ball.owner = taker;
  carryBall(taker, match.ball);
  match.phase = PHASE_KICKOFF;
  match.phaseTime = 0;
  if (match.human === team) match.active = taker;
}

/** Stop play for a set piece: kick-in, corner or goal kick, taken by the nearest player of `team`. */
function setRestart(match, kind, team, x, y) {
  const ball = match.ball;
  placeBall(ball, x, y);
  let taker = null;
  if (kind === 'goalkick') taker = keeperOf(match, team);
  else {
    let best = Infinity;
    for (const p of teamPlayers(match, team)) {
      if (p.keeper) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < best) {
        best = d;
        taker = p;
      }
    }
  }
  match.restart = { kind, team, x, y, taker };
  match.phase = PHASE_RESTART;
  match.phaseTime = 0;
  if (kind === 'corner') match.stats.corners[team] += 1;
  if (match.human === team) match.active = taker;
  emit(match, 'whistle', { short: true });
}

function lineCall(match, ev) {
  const lastTeam = match.ball.lastTeam;
  const other = 1 - lastTeam;
  if (ev.line === 'touch') {
    setRestart(match, 'kickin', other, Math.min(PITCH.length - 1, Math.max(1, ev.x)), ev.y < 1 ? 0.3 : PITCH.width - 0.3);
    return;
  }
  // Goal line: the defending side of that goal is the team whose own goal it is.
  const defending = ev.side === 0 ? 0 : 1;
  if (lastTeam === defending) {
    const cy = ev.y < PITCH.width / 2 ? 0.6 : PITCH.width - 0.6;
    setRestart(match, 'corner', 1 - defending, ev.side === 0 ? 0.6 : PITCH.length - 0.6, cy);
  } else {
    const gx = ev.side === 0 ? PITCH.sixDepth : PITCH.length - PITCH.sixDepth;
    setRestart(match, 'goalkick', defending, gx, PITCH.width / 2 + (ev.y < PITCH.width / 2 ? -4 : 4));
  }
  emit(match, 'nearmiss', { side: ev.side });
}

/** Strike the ball for `p`: kind is 'pass', 'lob' or 'shot'; (tx, ty) the aim. Counts the stats. */
export function strike(match, p, kind, tx, ty, power = 0.6) {
  const ball = match.ball;
  if (kind === 'shot') {
    shoot(p, ball, tx, ty, power, match.rand);
    match.stats.shots[p.team] += 1;
    const side = attackSide(p.team);
    // On target if the line of the shot crosses the goal mouth.
    const gx = goalX(side);
    const t = (gx - ball.x) / (ball.vx || 1e-6);
    const yAt = ball.y + ball.vy * t;
    if (t > 0 && Math.abs(yAt - PITCH.width / 2) < PITCH.goalWidth / 2) match.stats.onTarget[p.team] += 1;
    emit(match, 'shot', { team: p.team, power });
  } else {
    if (kind === 'lob') passLofted(p, ball, tx, ty);
    else passGround(p, ball, tx, ty);
    match.stats.passes[p.team] += 1;
    emit(match, 'kick', { soft: kind === 'pass' });
  }
  if (match.phase === PHASE_RESTART || match.phase === PHASE_KICKOFF) {
    match.phase = PHASE_PLAY;
    match.restart = null;
  }
}

/** A standing tackle (close) or a slide (when sprinting): returns true when it was started. */
export function tackle(match, p) {
  if (p.tackleCd > 0 || p.stun > 0 || p.slide > 0) return false;
  const ball = match.ball;
  if (p.sprinting && p.stamina > 0.1) {
    startSlide(p);
    emit(match, 'slide');
    return true;
  }
  p.tackleCd = PLAYER.tackleCooldown * 0.6;
  const owner = ball.owner;
  if (owner && owner.team !== p.team && dist(p, ball) < PLAYER.tackleReach) {
    const odds = 0.55 + (owner.stamina < 0.3 ? 0.15 : 0) - (owner.keeper ? 0.5 : 0);
    if (match.rand.chance(odds)) winBall(match, p, owner);
    else emit(match, 'kick', { soft: true });
  }
  return true;
}

function winBall(match, p, owner) {
  const ball = match.ball;
  ball.owner = null;
  owner.stun = PLAYER.stunTime;
  const ang = Math.atan2(p.fy, p.fx) + match.rand.range(-0.6, 0.6);
  kickBall(ball, Math.cos(ang), Math.sin(ang), 5 + match.rand.range(0, 3), 0.5, p);
  p.kickCd = 0.08;
  match.stats.tackles[p.team] += 1;
  emit(match, 'tackle', { team: p.team });
}

/** Who gets the free ball this step, if anyone: the keeper may catch it, others control or deflect it. */
function resolveLooseBall(match) {
  const ball = match.ball;
  const speed = ballSpeed(ball);
  let taker = null;
  let best = Infinity;
  for (const p of match.players) {
    if (p.kickCd > 0 || p.stun > 0) continue;
    const inBox = p.keeper && Math.abs(p.x - goalX(p.team === 0 ? 0 : 1)) < PITCH.boxDepth && Math.abs(p.y - PITCH.width / 2) < PITCH.boxWidth / 2;
    const reach = inBox ? PLAYER.reach + 0.75 : p.slide > 0 ? PLAYER.reach + 0.3 : PLAYER.reach;
    const height = inBox ? 2.6 : BALL.controlHeight;
    if (ball.z > height) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < reach && d < best) {
      best = d;
      taker = p;
    }
  }
  if (!taker) return;
  const inBox = taker.keeper;
  if (taker.slide > 0) {
    // A slide pokes the ball away rather than winning it cleanly.
    const ang = Math.atan2(taker.fy, taker.fx) + match.rand.range(-0.4, 0.4);
    kickBall(ball, Math.cos(ang), Math.sin(ang), 7 + match.rand.range(0, 4), 0.4, taker);
    taker.kickCd = 0.2;
    emit(match, 'tackle', { team: taker.team });
    return;
  }
  const friendly = ball.lastTeam === taker.team;
  const hard = inBox ? 30 : friendly ? 20 : 15;
  if (speed > hard || (speed > hard * 0.7 && !match.rand.chance(inBox ? 0.9 : 0.6))) {
    // Too hot to hold: it comes off the body or the gloves.
    const ang = Math.atan2(-ball.vy, -ball.vx) + match.rand.range(-1.1, 1.1);
    kickBall(ball, Math.cos(ang), Math.sin(ang), speed * 0.35, inBox ? 2.5 : 0.8, taker);
    taker.kickCd = 0.25;
    emit(match, inBox ? 'save' : 'block', { team: taker.team, parry: true });
    return;
  }
  const wasShot = speed > 14 && ball.lastTeam !== taker.team;
  ball.owner = taker;
  ball.lastTeam = taker.team;
  ball.lastPlayer = taker;
  if (taker.keeper) {
    taker.holdTime = 0;
    if (wasShot) emit(match, 'save', { team: taker.team });
  } else emit(match, 'touch');
}

/** Keep players from standing inside each other. */
function separate(match) {
  const ps = match.players;
  const min = PLAYER.radius * 2;
  for (let i = 0; i < ps.length; i += 1) {
    for (let j = i + 1; j < ps.length; j += 1) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }
}

/** Keep the defending side 5 m from a set piece until it is taken. */
function holdDistance(match) {
  const r = match.restart;
  if (!r) return;
  for (const p of match.players) {
    if (p.team === r.team) continue;
    const d = Math.hypot(p.x - r.x, p.y - r.y);
    if (d < MATCH.kickInDistance && d > 0) {
      p.x = r.x + ((p.x - r.x) / d) * MATCH.kickInDistance;
      p.y = r.y + ((p.y - r.y) / d) * MATCH.kickInDistance;
    }
  }
}

/** Pick the human side's player nearest the ball (on Space, or automatically when the ball moves on). */
export function switchActive(match, force) {
  if (match.human < 0) return;
  const ball = match.ball;
  if (ball.owner && ball.owner.team === match.human) {
    match.active = ball.owner;
    return;
  }
  let best = null;
  let bestD = Infinity;
  for (const p of teamPlayers(match, match.human)) {
    if (p.keeper || (force && p === match.active)) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return;
  const current = match.active;
  const currentD = current ? Math.hypot(current.x - ball.x, current.y - ball.y) : Infinity;
  if (force || !current || current.keeper || bestD < currentD - 4) {
    match.active = best;
    match.switchCd = 0.5;
  }
}

/**
 * Advance the match by one step. `control` is the human's input this step (see input.js), or null.
 */
export function stepMatch(match, dt, control) {
  match.time += dt;
  match.phaseTime += dt;
  const ball = match.ball;

  if (match.phase === PHASE_FULLTIME) {
    for (const p of match.players) runPlayer(p, -p.vx * 2, -p.vy * 2, dt, false);
    return;
  }
  if (match.phase === PHASE_HALFTIME) {
    if (match.phaseTime > 2.6) {
      match.half = 2;
      match.clock = 0;
      setKickoff(match, 1);
      emit(match, 'whistle', { short: false });
    }
    return;
  }

  // The clock runs in play and at set pieces; a goal stops it while the scorers celebrate.
  if (match.phase !== PHASE_GOAL) {
    match.clock += dt;
    if (match.clock >= MATCH.halfSeconds && match.phase === PHASE_PLAY) {
      emit(match, 'whistle', { short: false, end: true });
      if (match.half === 1) {
        match.phase = PHASE_HALFTIME;
        match.phaseTime = 0;
      } else {
        match.phase = PHASE_FULLTIME;
        match.phaseTime = 0;
        ball.owner = null;
      }
      return;
    }
  }

  // The human's player.
  if (match.switchCd > 0) match.switchCd -= dt;
  if (match.human >= 0) {
    if (ball.owner && ball.owner.team === match.human) match.active = ball.owner;
    else if (control && control.switchPressed) switchActive(match, true);
    else if (match.switchCd <= 0 && match.phase === PHASE_PLAY) switchActive(match, false);
  }

  // Everyone moves.
  for (const p of match.players) {
    const human = control && p === match.active && match.human === p.team;
    let wx = 0;
    let wy = 0;
    if (human) {
      const r = match.restart;
      const frozen = r && r.taker === p;
      wx = frozen ? 0 : control.move.x * 9;
      wy = frozen ? 0 : control.move.y * 9;
      p.sprinting = control.sprint;
      if (frozen && control.aim) face(p, control.aim.x, control.aim.y);
      humanActions(match, p, control);
    } else {
      const order = aiThink(match, p, dt);
      wx = order.vx;
      wy = order.vy;
      p.sprinting = order.sprint;
    }
    runPlayer(p, wx, wy, dt, ball.owner === p);
  }
  separate(match);

  if (match.phase === PHASE_KICKOFF || match.phase === PHASE_RESTART) {
    const r = match.restart;
    holdDistance(match);
    if (r && r.taker) {
      r.taker.x = r.x - r.taker.fx * PLAYER.dribbleOffset;
      r.taker.y = r.y - r.taker.fy * PLAYER.dribbleOffset;
      r.taker.vx = r.taker.vy = 0;
      ball.owner = r.taker;
      ball.x = r.x;
      ball.y = r.y;
      if (match.human !== r.team || match.phaseTime > 6) {
        if (match.phaseTime > MATCH.restartDelay) aiTakeRestart(match, r.taker);
      }
    }
    return;
  }

  if (match.phase === PHASE_GOAL) {
    stepBall(ball, dt);
    if (match.phaseTime > MATCH.goalPause) setKickoff(match, 1 - match.lastGoalTeam);
    return;
  }

  // Play.
  if (ball.owner) {
    const owner = ball.owner;
    match.stats.possession[owner.team] += dt;
    if (owner.stun > 0) ball.owner = null;
    else {
      carryBall(owner, ball);
      if (owner.keeper) owner.holdTime += dt;
    }
  } else {
    const ev = stepBall(ball, dt);
    if (ev) {
      if (ev.type === 'goal') {
        const team = ev.side === 0 ? 1 : 0;
        match.score[team] += 1;
        match.lastGoalTeam = team;
        match.lastScorer = ball.lastPlayer && ball.lastPlayer.team === team ? ball.lastPlayer : null;
        match.goalTimes.push({ team, minute: matchMinute(match), name: match.lastScorer ? match.lastScorer.name : 'own goal' });
        match.phase = PHASE_GOAL;
        match.phaseTime = 0;
        match.excitement = 1;
        emit(match, 'goal', { team, side: ev.side });
        return;
      }
      if (ev.type === 'out') {
        lineCall(match, ev);
        return;
      }
      if (ev.type === 'woodwork') emit(match, 'woodwork');
    }
    if (ball.owner === null) resolveLooseBall(match);
  }

  // How loud the crowd is: it builds as the ball nears either goal.
  const nearGoal = Math.min(ball.x, PITCH.length - ball.x);
  const want = nearGoal < 20 ? 0.45 + (20 - nearGoal) / 36 : 0.22;
  match.excitement += (want - match.excitement) * Math.min(1, dt * 1.5);
}

/** Pass, lob, shot, tackle for the human's player, from this step's control. */
function humanActions(match, p, control) {
  const ball = match.ball;
  const aim = control.aim;
  if (ball.owner === p) {
    if (control.passPressed) {
      const target = aim ? pickPassTarget(match, p, aim) : null;
      if (target) strike(match, p, 'pass', target.x + target.vx * 0.4, target.y + target.vy * 0.4);
      else if (aim) strike(match, p, 'pass', aim.x, aim.y);
    } else if (control.lobPressed && aim) strike(match, p, 'lob', aim.x, aim.y);
    else if (control.shotReleased && aim) strike(match, p, 'shot', aim.x, aim.y, control.shotPower);
  } else if (control.tacklePressed) tackle(match, p);
}

/** The team-mate best placed along the aim: near the line from the passer toward the cursor. */
export function pickPassTarget(match, p, aim) {
  const ax = aim.x - p.x;
  const ay = aim.y - p.y;
  const al = Math.hypot(ax, ay) || 1;
  let best = null;
  let bestScore = -Infinity;
  for (const q of teamPlayers(match, p.team)) {
    if (q === p) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) continue;
    const cos = (dx * ax + dy * ay) / (d * al);
    if (cos < 0.8) continue;
    const score = cos * 3 - Math.abs(d - al) / 25;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}
