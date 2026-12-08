// The two clubs of Meadow Cup, their kits and squads, and the 1-2-3-1 shape they line up in.
// Both clubs and every name here are invented for this game.

export const HOME = 0;
export const AWAY = 1;

export const TEAMS = [
  {
    name: 'Harbor Herons',
    short: 'HER',
    shirt: '#1fb5a6',
    trim: '#f4f1de',
    shorts: '#f4f1de',
    keeper: '#f2c14e',
    fans: ['#1fb5a6', '#f4f1de', '#14786f'],
    squad: ['Mabry', 'Okon', 'Velde', 'Ashby', 'Quill', 'Tarr', 'Brisco'],
  },
  {
    name: 'Copperhill Foxes',
    short: 'FOX',
    shirt: '#e8682a',
    trim: '#1d1d24',
    shorts: '#1d1d24',
    keeper: '#9b5de5',
    fans: ['#e8682a', '#1d1d24', '#f6a26b'],
    squad: ['Kettle', 'Haldane', 'Pruitt', 'Soren', 'Wexley', 'Dunmore', 'Ravel'],
  },
];

/**
 * Home spots as fractions of the pitch for a side attacking toward +x: x from its own goal line,
 * y across the pitch. Index 0 is the keeper; the rest are two backs, three midfielders and a striker.
 * `role` drives how far each one pushes up and how eagerly it presses.
 */
export const FORMATION = [
  { x: 0.03, y: 0.5, role: 'keeper' },
  { x: 0.2, y: 0.3, role: 'back' },
  { x: 0.2, y: 0.7, role: 'back' },
  { x: 0.42, y: 0.18, role: 'wide' },
  { x: 0.38, y: 0.5, role: 'mid' },
  { x: 0.42, y: 0.82, role: 'wide' },
  { x: 0.6, y: 0.5, role: 'striker' },
];

/** How far each role's spot slides toward the ball's x, and how far up the pitch the whole shape shifts in possession. */
export const ROLE_SHIFT = {
  keeper: { follow: 0.04, attack: 0.0 },
  back: { follow: 0.35, attack: 0.12 },
  wide: { follow: 0.5, attack: 0.24 },
  mid: { follow: 0.55, attack: 0.18 },
  striker: { follow: 0.45, attack: 0.2 },
};
