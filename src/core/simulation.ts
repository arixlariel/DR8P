import { computeBotInput } from './bots';
import {
  BOT_NAMES,
  BOT_PALETTE,
  DROP_GRACE_DURATION,
  DROP_IN_DURATION,
  LOCAL_PLAYER_PRESETS,
  ROUND_CLEAR_DURATION,
  TOURNAMENT_BOT_TOTAL,
  getRoundConfig,
} from './constants';
import { generateRoundObstacles } from './obstacles';
import { stepRunner } from './physics';
import { START_S, TRACK_LENGTH, wrapS } from './track';
import type {
  GameMode,
  GamePhase,
  GameSnapshot,
  HighScores,
  ObstacleDef,
  ParticipantInput,
  RunnerState,
  SimEvent,
} from './types';

const STORAGE_KEY = 'eight_drop_highscores_v1';

export class GameSimulation {
  public mode: GameMode = 'tournament';
  public phase: GamePhase = 'menu';
  public round = 1;
  public wallHeight = 12.0;
  public targetWallHeight = 12.0;
  public startShrinkHeight = 12.0;
  public speed = 24.5;
  public paletteIndex = 0;

  public runners: RunnerState[] = [];
  public obstacles: ObstacleDef[] = [];
  public simTime = 0;
  public phaseTimer = 0;
  public graceTimer = 0;

  public localPlayerCount = 2;
  public localFillBots = true;
  public endlessAfterWin = false;
  public winnerName: string | null = null;
  public winnerColor: number | null = null;

  public highScores: HighScores = {
    bestSurvivalRound: 1,
    tournamentWins: 0,
    bestTournamentRound: 1,
  };

  private events: SimEvent[] = [];
  private lastDeadHumanName: string | null = null;
  private lastDeadHumanColor: number | null = null;

  constructor(loadStorage = true) {
    if (loadStorage) {
      this.highScores = this.loadHighScores();
    }
    this.startMenuDemo();
  }

  public startMenuDemo(): void {
    this.mode = 'tournament';
    this.phase = 'menu';
    this.round = 1;
    this.endlessAfterWin = false;
    this.winnerName = null;
    this.winnerColor = null;

    const cfg = getRoundConfig(1);
    this.wallHeight = cfg.wallHeight;
    this.targetWallHeight = cfg.wallHeight;
    this.speed = cfg.speed;
    this.paletteIndex = 0;
    this.simTime = 0;
    this.graceTimer = 0;
    this.obstacles = generateRoundObstacles(1, cfg.wallHeight, cfg.speed, 4242);

    this.runners = [];
    for (let i = 0; i < 16; i++) {
      this.runners.push(this.createBotRunner(i, i, 16, cfg.wallHeight, false));
    }
  }

  public startGame(
    mode: GameMode,
    options?: { localPlayerCount?: number; localFillBots?: boolean }
  ): void {
    this.mode = mode;
    if (options?.localPlayerCount !== undefined) {
      this.localPlayerCount = Math.max(2, Math.min(6, options.localPlayerCount));
    }
    if (options?.localFillBots !== undefined) {
      this.localFillBots = options.localFillBots;
    }

    this.round = 1;
    this.endlessAfterWin = false;
    this.winnerName = null;
    this.winnerColor = null;
    this.lastDeadHumanName = null;
    this.lastDeadHumanColor = null;
    this.simTime = 0;

    const cfg = getRoundConfig(1);
    this.wallHeight = cfg.wallHeight;
    this.targetWallHeight = cfg.wallHeight;
    this.startShrinkHeight = cfg.wallHeight;
    this.speed = cfg.speed;
    this.paletteIndex = cfg.paletteIndex;

    this.runners = [];
    if (mode === 'survival') {
      this.runners.push(this.createHumanRunner(0, 1, cfg.wallHeight, 'TÚ'));
    } else if (mode === 'tournament') {
      const total = TOURNAMENT_BOT_TOTAL;
      this.runners.push(this.createHumanRunner(0, total, cfg.wallHeight, 'TÚ'));
      for (let i = 1; i < total; i++) {
        this.runners.push(this.createBotRunner(i, i, total, cfg.wallHeight, true));
      }
    } else {
      // Local 2-6P (+ optional bots up to 20 total)
      const total = this.localFillBots ? TOURNAMENT_BOT_TOTAL : this.localPlayerCount;
      for (let i = 0; i < this.localPlayerCount; i++) {
        this.runners.push(this.createHumanRunner(i, total, cfg.wallHeight));
      }
      for (let i = this.localPlayerCount; i < total; i++) {
        this.runners.push(this.createBotRunner(i, i, total, cfg.wallHeight, true));
      }
    }

    this.beginDropInForRound(1);
  }

  public continueEndless(): void {
    if (this.phase !== 'game_over') return;
    this.endlessAfterWin = true;
    this.winnerName = null;
    this.winnerColor = null;
    this.beginRoundTransition(this.round + 1);
  }

  private beginDropInForRound(roundNum: number): void {
    const cfg = getRoundConfig(roundNum);
    this.round = roundNum;
    this.wallHeight = cfg.wallHeight;
    this.targetWallHeight = cfg.wallHeight;
    this.speed = cfg.speed;
    this.paletteIndex = cfg.paletteIndex;
    this.obstacles = generateRoundObstacles(roundNum, cfg.wallHeight, cfg.speed);

    const aliveRunners = this.runners.filter((r) => r.status !== 'eliminated');
    const count = aliveRunners.length;

    aliveRunners.forEach((r, idx) => {
      const slotOffset = ((idx - (count - 1) * 0.5) / Math.max(1, count)) * 10.5;
      r.status = 'dropping';
      r.s = wrapS(START_S + slotOffset);
      r.y = cfg.wallHeight + 17 + (idx % 4) * 1.9 + Math.random() * 1.6;
      r.vy = -8 - (idx % 3) * 1.5;
      r.outOffset = 0;
      r.outVel = 0;
      r.lapProgress = slotOffset;
      r.squashY = 1.15;
    });

    this.phase = 'drop_in';
    this.phaseTimer = DROP_IN_DURATION;
    this.graceTimer = DROP_GRACE_DURATION;
  }

  private beginRoundTransition(nextRound: number): void {
    const nextCfg = getRoundConfig(nextRound);
    this.startShrinkHeight = this.wallHeight;
    this.targetWallHeight = nextCfg.wallHeight;
    this.phase = 'round_clear';
    this.phaseTimer = ROUND_CLEAR_DURATION;

    this.events.push({
      type: 'round_clear',
      round: this.round,
      nextRound,
      nextWallHeight: nextCfg.wallHeight,
    });
  }

  public step(dt: number, inputs: ParticipantInput[]): SimEvent[] {
    this.events = [];
    this.simTime += dt;

    const inputMap = new Map<string, boolean>();
    for (let i = 0; i < inputs.length; i++) {
      inputMap.set(inputs[i].id, inputs[i].hold);
    }

    if (this.phase === 'menu') {
      // Attract mode: bots race endlessly around the figure-8, respawning if eliminated
      for (const r of this.runners) {
        const hold = computeBotInput(r, this.wallHeight, this.speed, this.obstacles, this.simTime, dt);
        stepRunner(r, hold, dt, this.wallHeight, this.speed, this.obstacles, this.simTime, 0);
        if (r.status === 'eliminated' && r.elimTime > 1.8) {
          r.status = 'dropping';
          r.elimReason = null;
          r.y = this.wallHeight + 16;
          r.vy = -8;
          r.outOffset = 0;
          r.outVel = 0;
          r.tumbleRotX = 0;
          r.tumbleRotZ = 0;
        }
      }
      return this.events;
    }

    if (this.phase === 'round_clear') {
      this.phaseTimer -= dt;
      const t = 1 - Math.max(0, this.phaseTimer) / ROUND_CLEAR_DURATION;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.wallHeight = this.startShrinkHeight + (this.targetWallHeight - this.startShrinkHeight) * eased;

      // Keep alive runners coasting forward smoothly while wall compresses
      for (const r of this.runners) {
        if (r.status !== 'eliminated') {
          r.s = wrapS(r.s + this.speed * 0.5 * r.speedFactor * dt);
          r.y = Math.min(r.y, this.wallHeight * 0.78);
        } else if (r.elimTime < 3.0) {
          stepRunner(r, false, dt, this.wallHeight, this.speed, this.obstacles, this.simTime, 0);
        }
      }

      if (this.phaseTimer <= 0) {
        this.beginDropInForRound(this.round + 1);
      }
      return this.events;
    }

    if (this.phase === 'game_over') {
      // Let remaining ragdolls finish tumbling
      for (const r of this.runners) {
        if (r.status === 'eliminated' && r.elimTime < 3.5) {
          stepRunner(r, false, dt, this.wallHeight, this.speed, this.obstacles, this.simTime, 0);
        }
      }
      return this.events;
    }

    // drop_in or racing
    if (this.phase === 'drop_in') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'racing';
      }
    } else if (this.graceTimer > 0) {
      this.graceTimer = Math.max(0, this.graceTimer - dt);
    }

    for (const r of this.runners) {
      const hold = r.isBot
        ? computeBotInput(r, this.wallHeight, this.speed, this.obstacles, this.simTime, dt)
        : Boolean(inputMap.get(r.id));

      const res = stepRunner(
        r,
        hold,
        dt,
        this.wallHeight,
        this.speed,
        this.obstacles,
        this.simTime,
        this.graceTimer
      );

      if (res.grabbed) {
        this.events.push({
          type: 'grab',
          runnerId: r.id,
          s: r.s,
          y: r.y,
          color: r.color,
          isHuman: !r.isBot,
        });
      }
      if (res.launchedParabola) {
        this.events.push({
          type: 'launch',
          runnerId: r.id,
          s: r.s,
          y: r.y,
          color: r.color,
          isHuman: !r.isBot,
        });
      }
      if (res.regrabbed) {
        this.events.push({
          type: 'regrab',
          runnerId: r.id,
          s: r.s,
          y: r.y,
          color: r.color,
          isHuman: !r.isBot,
        });
      }
      if (res.eliminatedReason) {
        if (!r.isBot) {
          this.lastDeadHumanName = r.name;
          this.lastDeadHumanColor = r.color;
        }
        this.events.push({
          type: 'eliminated',
          runnerId: r.id,
          reason: res.eliminatedReason,
          s: r.s,
          y: r.y,
          color: r.color,
          isHuman: !r.isBot,
        });
      }
    }

    this.evaluateRoundOrMatchEnd();
    return this.events;
  }

  private evaluateRoundOrMatchEnd(): void {
    const alive = this.runners.filter((r) => r.status !== 'eliminated');
    const aliveHumans = alive.filter((r) => !r.isBot);

    if (aliveHumans.length === 0) {
      this.finishMatch(
        this.mode === 'local' ? this.lastDeadHumanName : null,
        this.mode === 'local' ? this.lastDeadHumanColor : null,
        false
      );
      return;
    }

    if (this.mode === 'tournament' && !this.endlessAfterWin && alive.length === 1 && aliveHumans.length === 1) {
      this.finishMatch(aliveHumans[0].name, aliveHumans[0].color, true);
      return;
    }

    if (this.mode === 'local') {
      const shouldWinNoBots = !this.localFillBots && aliveHumans.length === 1;
      const shouldWinWithBots = this.localFillBots && alive.length === 1 && aliveHumans.length === 1;
      if (shouldWinNoBots || shouldWinWithBots) {
        this.finishMatch(aliveHumans[0].name, aliveHumans[0].color, true);
        return;
      }
    }

    // Check if the peloton completed 1 full lap around the figure-8
    const leadProgress = Math.max(...alive.map((r) => r.lapProgress));
    if (leadProgress >= TRACK_LENGTH) {
      this.recordProgressScores();
      this.beginRoundTransition(this.round + 1);
    }
  }

  private finishMatch(winnerName: string | null, winnerColor: number | null, isVictory: boolean): void {
    this.phase = 'game_over';
    this.winnerName = winnerName;
    this.winnerColor = winnerColor;
    this.recordProgressScores(isVictory);

    if (isVictory && winnerName) {
      this.events.push({ type: 'victory', round: this.round, winnerName });
    } else {
      this.events.push({ type: 'game_over', round: this.round, winnerName });
    }
  }

  private recordProgressScores(isVictory = false): void {
    let changed = false;
    if (this.mode === 'survival' && this.round > this.highScores.bestSurvivalRound) {
      this.highScores.bestSurvivalRound = this.round;
      changed = true;
    }
    if (this.mode === 'tournament') {
      if (this.round > this.highScores.bestTournamentRound) {
        this.highScores.bestTournamentRound = this.round;
        changed = true;
      }
      if (isVictory) {
        this.highScores.tournamentWins += 1;
        changed = true;
      }
    }
    if (changed) {
      this.saveHighScores();
    }
  }

  public getSnapshot(): GameSnapshot {
    const alive = this.runners.filter((r) => r.status !== 'eliminated');
    const leadProgress = alive.length > 0 ? Math.max(...alive.map((r) => r.lapProgress)) : 0;
    const lapRatio = Math.max(0, Math.min(1, leadProgress / TRACK_LENGTH));

    const humans = this.runners
      .filter((r) => !r.isBot)
      .map((r) => ({
        id: r.id,
        name: r.name,
        playerIndex: r.playerIndex,
        keyLabel: r.keyLabel,
        cssColor: LOCAL_PLAYER_PRESETS[r.playerIndex]?.cssColor ?? '#ffffff',
        alive: r.status !== 'eliminated',
        status: r.status,
        elimReason: r.elimReason,
        roundReached: this.round,
      }));

    return {
      mode: this.mode,
      phase: this.phase,
      round: this.round,
      wallHeight: this.wallHeight,
      targetWallHeight: this.targetWallHeight,
      speed: this.speed,
      paletteIndex: this.paletteIndex,
      aliveCount: alive.length,
      totalCount: this.runners.length,
      lapRatio,
      graceTimer: this.graceTimer,
      phaseTimer: this.phaseTimer,
      endlessAfterWin: this.endlessAfterWin,
      winnerName: this.winnerName,
      winnerColor: this.winnerColor,
      humans,
      highScores: { ...this.highScores },
    };
  }

  public getPelotonCenterS(): number {
    const aliveHumans = this.runners.filter((r) => !r.isBot && r.status !== 'eliminated');
    const group =
      aliveHumans.length > 0
        ? aliveHumans
        : this.runners.filter((r) => r.status !== 'eliminated');

    if (group.length === 0) {
      return this.runners[0]?.s ?? START_S;
    }

    // Circular mean via average lapProgress mapped onto START_S
    let sumProgress = 0;
    for (const r of group) {
      sumProgress += r.lapProgress;
    }
    return wrapS(START_S + sumProgress / group.length);
  }

  private createHumanRunner(
    playerIndex: number,
    totalCount: number,
    wallHeight: number,
    overrideName?: string
  ): RunnerState {
    const preset = LOCAL_PLAYER_PRESETS[playerIndex] ?? LOCAL_PLAYER_PRESETS[0];
    const slotOffset = ((playerIndex - (totalCount - 1) * 0.5) / Math.max(1, totalCount)) * 10.5;
    return {
      id: `p${playerIndex + 1}`,
      name: overrideName ?? preset.name,
      isBot: false,
      playerIndex,
      color: preset.color,
      accentColor: preset.accentColor,
      keyLabel: preset.keyDisplay,
      status: 'dropping',
      elimReason: null,
      elimTime: 0,
      s: wrapS(START_S + slotOffset),
      y: wallHeight + 18,
      vy: -8,
      outOffset: 0,
      outVel: 0,
      lapProgress: slotOffset,
      lateralJitter: (playerIndex % 2 === 0 ? 1 : -1) * 0.08,
      speedFactor: 1.0,
      tumbleRotX: 0,
      tumbleRotZ: 0,
      squashY: 1,
      holdingInput: false,
      aiSkill: 1,
      aiHeightPref: 0.5,
      aiDecisionTimer: 0,
      aiCachedHold: false,
    };
  }

  private createBotRunner(
    idx: number,
    slotIndex: number,
    totalCount: number,
    wallHeight: number,
    startDropping: boolean
  ): RunnerState {
    const pal = BOT_PALETTE[idx % BOT_PALETTE.length];
    const slotOffset = ((slotIndex - (totalCount - 1) * 0.5) / Math.max(1, totalCount)) * 11;
    const isMenu = !startDropping;
    return {
      id: `bot_${idx}`,
      name: BOT_NAMES[idx % BOT_NAMES.length],
      isBot: true,
      playerIndex: -1,
      color: pal.color,
      accentColor: pal.accent,
      keyLabel: '',
      status: startDropping ? 'dropping' : 'clinging',
      elimReason: null,
      elimTime: 0,
      s: wrapS(START_S + slotOffset + (isMenu ? (idx - 8) * 1.4 : 0)),
      y: startDropping ? wallHeight + 18 + (idx % 5) * 1.4 : wallHeight * (0.35 + (idx % 5) * 0.1),
      vy: startDropping ? -8 : 0,
      outOffset: 0,
      outVel: 0,
      lapProgress: slotOffset,
      lateralJitter: ((idx % 5) - 2) * 0.14,
      speedFactor: 0.988 + (idx % 7) * 0.004,
      tumbleRotX: 0,
      tumbleRotZ: 0,
      squashY: 1,
      holdingInput: false,
      aiSkill: 0.58 + ((idx * 17) % 100) / 260, // range ~0.58 .. 0.96
      aiHeightPref: 0.32 + ((idx * 23) % 10) * 0.04,
      aiDecisionTimer: (idx % 5) * 0.02,
      aiCachedHold: false,
    };
  }

  private loadHighScores(): HighScores {
    try {
      if (typeof localStorage === 'undefined') {
        return { bestSurvivalRound: 1, tournamentWins: 0, bestTournamentRound: 1 };
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { bestSurvivalRound: 1, tournamentWins: 0, bestTournamentRound: 1 };
      const parsed = JSON.parse(raw) as Partial<HighScores>;
      return {
        bestSurvivalRound: Number(parsed.bestSurvivalRound) || 1,
        tournamentWins: Number(parsed.tournamentWins) || 0,
        bestTournamentRound: Number(parsed.bestTournamentRound) || 1,
      };
    } catch {
      return { bestSurvivalRound: 1, tournamentWins: 0, bestTournamentRound: 1 };
    }
  }

  private saveHighScores(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.highScores));
      }
    } catch {
      // Ignore storage quota / privacy errors
    }
  }
}
