import type { PlayerPreset, RoundConfig } from './types';

// Analytical Figure-8 dimensions
export const R_LOBE = 32;
export const D_LOBE = 31;
export const R_FILLET = 10;
export const R_HOLE = 13;

// Physics constants
export const GRAVITY_WALL = 38;
export const CLIMB_ACCEL = 82;
export const MAX_CLIMB_VY = 16.5;
export const MAX_FALL_VY = -18.5;
export const GRAVITY_AIR = 34;
export const RUNNER_RADIUS = 0.55;
export const BOTTOM_DEATH_Y = -0.35;
export const AIR_CLEARANCE_OFFSET = 1.32;

// Round timing
export const MAX_ROUNDS = 11; // Round 1..8 = maps 8..1, Round 9..11 = map 0 (3 tiebreaker rounds)
export const DROP_IN_DURATION = 1.45;
export const ROUND_CLEAR_DURATION = 1.65;
export const DROP_GRACE_DURATION = 0.42;
export const TOURNAMENT_BOT_TOTAL = 20;

export function getMapNumber(round: number): number {
  return Math.max(0, 9 - Math.max(1, round));
}

export function getRound0Stage(round: number): number {
  return round >= 9 ? Math.min(3, round - 8) : 0;
}

export function getDropGraceDuration(speed: number): number {
  return Math.max(0.18, Math.min(0.45, 9.5 / Math.max(18, speed)));
}

export interface EmoteDef {
  keyNum: number;
  code: string;
  numpadCode: string;
  emoji: string;
  label: string;
}

export const EMOTES: EmoteDef[] = [
  { keyNum: 1, code: 'Digit1', numpadCode: 'Numpad1', emoji: '🔥', label: 'Fuego' },
  { keyNum: 2, code: 'Digit2', numpadCode: 'Numpad2', emoji: '😂', label: 'Risa' },
  { keyNum: 3, code: 'Digit3', numpadCode: 'Numpad3', emoji: '😱', label: 'Susto' },
  { keyNum: 4, code: 'Digit4', numpadCode: 'Numpad4', emoji: '👑', label: 'Corona' },
  { keyNum: 5, code: 'Digit5', numpadCode: 'Numpad5', emoji: '💀', label: 'Calavera' },
  { keyNum: 6, code: 'Digit6', numpadCode: 'Numpad6', emoji: '🚀', label: 'Cohete' },
];

export const LOCAL_PLAYER_PRESETS: PlayerPreset[] = [
  {
    index: 0,
    label: 'P1',
    name: 'P1',
    code: 'KeyQ',
    keyDisplay: 'Q',
    color: 0xff4d6d,
    accentColor: 0xffb3c1,
    cssColor: '#ff4d6d',
  },
  {
    index: 1,
    label: 'P2',
    name: 'P2',
    code: 'KeyP',
    keyDisplay: 'P',
    color: 0x00bbf9,
    accentColor: 0x90e0ef,
    cssColor: '#00bbf9',
  },
  {
    index: 2,
    label: 'P3',
    name: 'P3',
    code: 'KeyX',
    keyDisplay: 'X',
    color: 0x00f5d4,
    accentColor: 0xb5fff4,
    cssColor: '#00d9b8',
  },
  {
    index: 3,
    label: 'P4',
    name: 'P4',
    code: 'KeyM',
    keyDisplay: 'M',
    color: 0xfee440,
    accentColor: 0xfff3b0,
    cssColor: '#f5b700',
  },
  {
    index: 4,
    label: 'P5',
    name: 'P5',
    code: 'Space',
    keyDisplay: 'ESPACIO',
    color: 0x9b5de5,
    accentColor: 0xd9b8ff,
    cssColor: '#9b5de5',
  },
  {
    index: 5,
    label: 'P6',
    name: 'P6',
    code: 'MouseAny',
    keyDisplay: 'CLIC',
    color: 0xff7b00,
    accentColor: 0xffc38a,
    cssColor: '#ff7b00',
  },
  {
    index: 6,
    label: 'P7',
    name: 'P7',
    code: 'ArrowRight',
    keyDisplay: '→',
    color: 0x8ac926,
    accentColor: 0xd9f99d,
    cssColor: '#8ac926',
  },
  {
    index: 7,
    label: 'P8',
    name: 'P8',
    code: 'Digit6',
    keyDisplay: '6',
    color: 0xf15bb5,
    accentColor: 0xffb3e1,
    cssColor: '#f15bb5',
  },
];

export const BOT_PALETTE: Array<{ color: number; accent: number }> = [
  { color: 0xff595e, accent: 0xffca3a },
  { color: 0x1982c4, accent: 0x8ac926 },
  { color: 0x6a4c93, accent: 0xff924c },
  { color: 0x2ec4b6, accent: 0xcbf3f0 },
  { color: 0xff9f1c, accent: 0xffffff },
  { color: 0xef476f, accent: 0xffd166 },
  { color: 0x06d6a0, accent: 0x118ab2 },
  { color: 0x8338ec, accent: 0xffbe0b },
];

export const BOT_NAMES = [
  'Nube', 'Chispa', 'Bloop', 'Turbo', 'Mochi', 'Zuzu', 'Pipa', 'Kiko',
  'Bombo', 'Lumi', 'Taco', 'Pixel', 'Brio', 'Nori', 'Rulo', 'Soda',
  'Goma', 'Yoyo', 'Fizz', 'Bola',
];

export function getRoundConfig(round: number): RoundConfig {
  const r = Math.max(1, round);
  // Wall starts tall (12.0) and shrinks rapidly each round down to a razor-thin 2.75m
  const wallHeight = Math.max(2.75, 2.5 + 9.5 * Math.pow(0.82, r - 1));
  // Speed starts accessible (25 u/s) and ramps up frenetically toward 46 u/s
  const speed = Math.min(46, 24.5 + (r - 1) * 2.25);
  // Obstacle density climbs with rounds
  const obstacleCount = Math.min(20, 6 + Math.floor((r - 1) * 1.45));
  const paletteIndex = (r - 1) % 8;

  return {
    round: r,
    wallHeight: Number(wallHeight.toFixed(2)),
    speed: Number(speed.toFixed(2)),
    obstacleCount,
    paletteIndex,
  };
}
