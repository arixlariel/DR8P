export type GameMode = 'tournament' | 'local';

export type GamePhase = 'menu' | 'drop_in' | 'racing' | 'round_clear' | 'game_over';

export type RunnerStatus = 'dropping' | 'clinging' | 'airborne' | 'eliminated';

export type EliminationReason = 'abyss' | 'obstacle';

export type ObstacleKind = 'saw' | 'piston' | 'bumper' | 'laser' | 'pendulum' | 'spike_bar';

export type BotTier = 'rookie' | 'mid' | 'ace';

export type BotStyle = 'surfer' | 'hopper' | 'lowrider' | 'weaver';

export interface TrackSample {
  x: number;
  z: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  curvature: number;
}

export interface RunnerState {
  id: string;
  name: string;
  isBot: boolean;
  playerIndex: number; // 0..5 for human players, -1 for bots
  color: number;
  accentColor: number;
  keyLabel: string;

  status: RunnerStatus;
  elimReason: EliminationReason | null;
  elimTime: number;

  s: number; // arc-length position along outer figure-8 perimeter
  y: number; // vertical position relative to wall bottom (y = 0)
  vy: number;
  outOffset: number; // distance outward from wall surface (0 while clinging)
  outVel: number;

  lapProgress: number; // 0 .. TRACK_LENGTH within current round
  distanceTraveled: number; // cumulative meters across all rounds
  lateralJitter: number; // tiny visual offset so co-located runners remain distinct
  speedFactor: number; // subtle peloton spread (0.985 .. 1.015)

  // Visual animation state
  tumbleRotX: number;
  tumbleRotZ: number;
  squashY: number;
  holdingInput: boolean;

  // Emote state
  activeEmote: string | null;
  activeEmoteTimer: number;
  emoteCooldown: number;

  // Bot AI state
  aiTier: BotTier;
  aiStyle: BotStyle;
  aiSkill: number;
  aiHeightPref: number;
  aiWanderPhase: number;
  aiWanderFreq: number;
  aiWanderAmp: number;
  aiPlayfulHopTimer: number;
  aiLapseTimer: number;
  aiLapseDuration: number;
  aiDecisionTimer: number;
  aiCachedHold: boolean;
}

export interface ObstacleDef {
  id: number;
  kind: ObstacleKind;
  s: number;
  baseY: number;
  amplitude: number;
  frequency: number; // radians/sec
  phase: number;
  halfWidthS: number; // collision half-width along track s
  halfHeightY: number; // collision half-height along y
  protrusion: number; // how far out from wall it sticks
}

export interface RoundConfig {
  round: number;
  wallHeight: number;
  speed: number;
  obstacleCount: number;
  paletteIndex: number;
}

export interface Palette {
  name: string;
  skyTop: number;
  skyHorizon: number;
  skyBottom: number;
  trackTop: number;
  trackWall: number;
  trackWallAccent: number;
  topRim: number;
  bottomHazard: number;
  cloudTint: number;
  sunColor: number;
}

export interface ParticipantInput {
  id: string;
  hold: boolean;
}

export type SimEvent =
  | { type: 'grab'; runnerId: string; s: number; y: number; color: number; isHuman: boolean }
  | { type: 'launch'; runnerId: string; s: number; y: number; color: number; isHuman: boolean }
  | { type: 'regrab'; runnerId: string; s: number; y: number; color: number; isHuman: boolean }
  | {
      type: 'eliminated';
      runnerId: string;
      reason: EliminationReason;
      s: number;
      y: number;
      color: number;
      isHuman: boolean;
    }
  | {
      type: 'emote';
      runnerId: string;
      senderName: string;
      emoji: string;
      color: number;
      isHuman: boolean;
    }
  | { type: 'round_clear'; round: number; nextRound: number; nextWallHeight: number }
  | { type: 'victory'; round: number; winnerName: string }
  | { type: 'game_over'; round: number; winnerName: string | null };

export interface HighScores {
  tournamentWins: number;
  bestRound: number; // Highest round reached across all modes (Local counts only J1)
}

export interface PlayerPreset {
  index: number;
  label: string;
  name: string;
  code: string;
  keyDisplay: string;
  color: number;
  accentColor: number;
  cssColor: string;
}

export interface GameSnapshot {
  mode: GameMode;
  phase: GamePhase;
  round: number;
  mapNumber: number;
  round0Stage: number; // 0 if map > 0, else 1..3 for the 3 tiebreaker rounds of map 0
  wallHeight: number;
  targetWallHeight: number;
  speed: number;
  paletteIndex: number;
  aliveCount: number;
  totalCount: number;
  totalDistance: number;
  lapRatio: number;
  graceTimer: number;
  phaseTimer: number;
  endlessAfterWin: boolean;
  winnerName: string | null;
  winnerColor: number | null;
  isTie: boolean;
  tieNames: string[];
  humans: Array<{
    id: string;
    name: string;
    playerIndex: number;
    keyLabel: string;
    cssColor: string;
    alive: boolean;
    status: RunnerStatus;
    elimReason: EliminationReason | null;
    roundReached: number;
  }>;
  highScores: HighScores;
  unlockedSecretColorLabel: string | null;
}
