// Meadow Cup: every tuning number in one place. Units are metres, seconds and metres per second.

/** The fixed simulation step: 60 updates a second, whatever the display's refresh rate. */
export const STEP = 1 / 60;

/** The pitch: a 7-a-side meadow, touchlines along y = 0 and y = PITCH.width, goal lines at x = 0 and x = PITCH.length. */
export const PITCH = {
  length: 90,
  width: 58,
  goalWidth: 7,
  goalHeight: 2.3,
  goalDepth: 2,
  boxDepth: 15,
  boxWidth: 32,
  sixDepth: 5,
  sixWidth: 16,
  penaltySpot: 10,
  centreRadius: 8,
  cornerRadius: 1,
  postRadius: 0.12,
};

/** The ball: rolling friction, air drag, gravity and bounce. */
export const BALL = {
  radius: 0.22,
  rollFriction: 0.85,
  airDrag: 0.12,
  gravity: 9.8,
  bounce: 0.52,
  controlHeight: 1.1,
};

/** Players: pace, sprint, stamina and how close they must be to play the ball. */
export const PLAYER = {
  radius: 0.45,
  speed: 6.4,
  sprintSpeed: 8.6,
  accel: 22,
  keeperSpeed: 6.8,
  staminaDrain: 0.16,
  staminaRegen: 0.07,
  tiredFactor: 0.72,
  reach: 0.95,
  dribbleOffset: 0.62,
  kickCooldown: 0.32,
  tackleReach: 1.7,
  tackleCooldown: 0.9,
  stunTime: 0.55,
};

/** Kicks: pass and shot speeds, lofts and the charge time of a full-power shot. */
export const KICK = {
  passMin: 9,
  passMax: 30,
  shotMin: 17,
  shotMax: 33,
  shotLiftMin: 1.2,
  shotLiftMax: 6.5,
  chargeTime: 0.9,
  lobLift: 9,
  lobSpeedFactor: 0.55,
};

/** The match: two halves of 150 real seconds each, shown on the clock as 45 minutes. */
export const MATCH = {
  halfSeconds: 150,
  minutesPerHalf: 45,
  restartDelay: 1.1,
  goalPause: 3.2,
  kickInDistance: 5,
};

/** The camera: how many metres of the pitch fit across the screen while play goes on. */
export const CAMERA = {
  viewWidth: 62,
  overviewMargin: 6,
  follow: 3.2,
};

export const PLAYERS_PER_TEAM = 7;
