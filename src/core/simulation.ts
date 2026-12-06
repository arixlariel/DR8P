import { computeBotInput } from './bots';
import {
  BOT_NAMES,
  BOT_PALETTE,
  DROP_IN_DURATION,
  EMOTES,
  LOCAL_PLAYER_PRESETS,
  MAX_ROUNDS,
  ROUND_CLEAR_DURATION,
  TOURNAMENT_BOT_TOTAL,
  getDropGraceDuration,
  getMapNumber,
  getRound0Stage,
  getRoundConfig,
} from './constants';
import {
  getDefaultCustomization,
  loadCustomization,
  saveCustomization,
  unlockNextRound0Reward,
  type PlayerCustomization,
} from './customization';
import { generateRoundObstacles } from './obstacles';
import { stepRunner } from './physics';
import { getStartS, getTrackLength, wrapS } from './track';
import type {
  BotStyle,
  BotTier,
  GameMode,
  GamePhase,
  GameSnapshot,
  HighScores,
  ObstacleDef,
  ParticipantInput,
  RunnerState,
  SimEvent,
} from './types';

const STORAGE_KEY = 'dr8p_highscores_v2';
const LEGACY_V1_STORAGE_KEY = 'dr8p_highscores_v1';
const LEGACY_STORAGE_KEY = 'eight_drop_highscores_v1';

const BOT_STYLES: BotStyle[] = ['surfer', 'hopper', 'lowrider', 'weaver'];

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
  public isTie = false;
  public tieNames: string[] = [];

  public highScores: HighScores = {
    tournamentWins: 0,
    bestRound: 8,
  };
  public p1Customization: PlayerCustomization = getDefaultCustomization();

  private events: SimEvent[] = [];
  private lastDeadHumanName: string | null = null;
  private lastDeadHumanColor: number | null = null;
  private botEmoteGlobalCooldown = 0.8;
  private round0RewardedThisMatch = false;
  public unlockedSecretColorLabel: string | null = null;

  constructor(loadStorage = true) {
    if (loadStorage) {
      this.highScores = this.loadHighScores();
      this.p1Customization = loadCustomization();
    }
    this.startMenuDemo();
  }

  public setP1Customization(custom: PlayerCustomization, save = true): void {
    this.p1Customization = { ...custom };
    if (save) {
      saveCustomization(this.p1Customization);
    }
    const p1 = this.runners.find((r) => !r.isBot && r.playerIndex === 0);
    if (p1) {
      p1.color = this.p1Customization.color;
      p1.accentColor = this.p1Customization.accentColor;
      if (this.mode === 'tournament' || this.p1Customization.name !== 'Tú') {
        p1.name = this.p1Customization.name;
      }
    }
  }

  public startMenuDemo(): void {
    this.mode = 'tournament';
    this.phase = 'menu';
    this.round = 1;
    this.endlessAfterWin = false;
    this.winnerName = null;
    this.winnerColor = null;
    this.isTie = false;
    this.tieNames = [];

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
    options?: { localPlayerCount?: number; localFillBots?: boolean; startMapNumber?: number }
  ): void {
    this.mode = mode;
    if (options?.localPlayerCount !== undefined) {
      this.localPlayerCount = Math.max(2, Math.min(8, options.localPlayerCount));
    }
    if (options?.localFillBots !== undefined) {
      this.localFillBots = options.localFillBots;
    }

    const startRound =
      options?.startMapNumber !== undefined
        ? Math.max(1, Math.min(MAX_ROUNDS, 9 - Math.max(0, Math.min(8, options.startMapNumber))))
        : 1;

    this.round = startRound;
    this.endlessAfterWin = false;
    this.winnerName = null;
    this.winnerColor = null;
    this.isTie = false;
    this.tieNames = [];
    this.lastDeadHumanName = null;
    this.lastDeadHumanColor = null;
    this.simTime = 0;
    this.botEmoteGlobalCooldown = 1.0;
    this.round0RewardedThisMatch = false;
    this.unlockedSecretColorLabel = null;

    const cfg = getRoundConfig(startRound);
    this.wallHeight = cfg.wallHeight;
    this.targetWallHeight = cfg.wallHeight;
    this.startShrinkHeight = cfg.wallHeight;
    this.speed = cfg.speed;
    this.paletteIndex = cfg.paletteIndex;

    this.runners = [];
    if (mode === 'tournament') {
      const total = TOURNAMENT_BOT_TOTAL;
      this.runners.push(this.createHumanRunner(0, total, cfg.wallHeight, this.p1Customization.name));
      for (let i = 1; i < total; i++) {
        this.runners.push(this.createBotRunner(i, i, total, cfg.wallHeight, true));
      }
    } else {
      // Local 2-8P (+ optional bots up to 20 total)
      const total = this.localFillBots ? TOURNAMENT_BOT_TOTAL : this.localPlayerCount;
      for (let i = 0; i < this.localPlayerCount; i++) {
        const override = i === 0 && this.p1Customization.name !== 'Tú' ? this.p1Customization.name : undefined;
        this.runners.push(this.createHumanRunner(i, total, cfg.wallHeight, override));
      }
      for (let i = this.localPlayerCount; i < total; i++) {
        this.runners.push(this.createBotRunner(i, i, total, cfg.wallHeight, true));
      }
    }

    this.beginDropInForRound(startRound);
  }

  public continueEndless(): void {
    if (this.phase !== 'game_over' || this.round >= MAX_ROUNDS) return;
    this.endlessAfterWin = true;
    this.winnerName = null;
    this.winnerColor = null;
    this.isTie = false;
    this.tieNames = [];
    this.beginRoundTransition(this.round + 1);
  }

  /**
   * Triggers an emoji reaction from a specific participant (human or bot).
   */
  public sendEmote(runnerId: string, emoteIndex: number): boolean {
    const emote = EMOTES[emoteIndex];
    if (!emote) return false;
    const runner = this.runners.find((r) => r.id === runnerId);
    if (!runner || runner.emoteCooldown > 0) return false;

    runner.activeEmote = emote.emoji;
    runner.activeEmoteTimer = 1.55;
    runner.emoteCooldown = 0.28;

    this.events.push({
      type: 'emote',
      runnerId: runner.id,
      senderName: runner.name,
      emoji: emote.emoji,
      color: runner.color,
      isHuman: !runner.isBot,
    });
    return true;
  }

  private tryBotEmote(runner: RunnerState, emoteIndex: number, minGlobalGap = 1.1): void {
    if (this.phase === 'menu' || this.botEmoteGlobalCooldown > 0) return;
    if (runner.emoteCooldown > 0) return;
    if (this.sendEmote(runner.id, emoteIndex)) {
      this.botEmoteGlobalCooldown = minGlobalGap;
    }
  }

  private beginDropInForRound(roundNum: number): void {
    const cfg = getRoundConfig(roundNum);
    const mapNumber = getMapNumber(roundNum);
    const trackLength = getTrackLength(mapNumber);
    const startS = getStartS(mapNumber);

    this.round = roundNum;
    this.wallHeight = cfg.wallHeight;
    this.targetWallHeight = cfg.wallHeight;
    this.speed = cfg.speed;
    this.paletteIndex = cfg.paletteIndex;
    this.obstacles = generateRoundObstacles(roundNum, cfg.wallHeight, cfg.speed, undefined, mapNumber);

    // Record bestRound ONLY if J1 (playerIndex === 0) is still alive in this round
    this.recordP1Round(mapNumber);

    const aliveRunners = this.runners.filter((r) => r.status !== 'eliminated');
    const count = aliveRunners.length;

    aliveRunners.forEach((r, idx) => {
      const slotOffset = ((idx - (count - 1) * 0.5) / Math.max(1, count)) * 10.5;
      r.status = 'dropping';
      r.s = wrapS(startS + slotOffset, trackLength);
      r.y = cfg.wallHeight + 17 + (idx % 4) * 1.9 + Math.random() * 1.6;
      r.vy = -8 - (idx % 3) * 1.5;
      r.outOffset = 0;
      r.outVel = 0;
      r.lapProgress = slotOffset;
      r.squashY = 1.15;
    });

    this.phase = 'drop_in';
    this.phaseTimer = DROP_IN_DURATION;
    this.graceTimer = getDropGraceDuration(cfg.speed);
  }

  private beginRoundTransition(nextRound: number): void {
    const nextCfg = getRoundConfig(nextRound);
    this.startShrinkHeight = this.wallHeight;
    this.targetWallHeight = nextCfg.wallHeight;
    this.paletteIndex = nextCfg.paletteIndex;
    this.phase = 'round_clear';
    this.phaseTimer = ROUND_CLEAR_DURATION;

    this.events.push({
      type: 'round_clear',
      round: this.round,
      nextRound,
      nextWallHeight: nextCfg.wallHeight,
    });

    // Celebratory bot emote on round clear
    const aliveBots = this.runners.filter((r) => r.isBot && r.status !== 'eliminated');
    if (aliveBots.length > 0 && Math.random() < 0.7) {
      const lucky = aliveBots[Math.floor(Math.random() * aliveBots.length)];
      this.tryBotEmote(lucky, Math.random() < 0.5 ? 0 : 3, 0.9);
    }
  }

  public step(dt: number, inputs: ParticipantInput[]): SimEvent[] {
    this.events = [];
    this.simTime += dt;
    this.botEmoteGlobalCooldown = Math.max(0, this.botEmoteGlobalCooldown - dt);

    for (const r of this.runners) {
      if (r.activeEmoteTimer > 0) {
        r.activeEmoteTimer = Math.max(0, r.activeEmoteTimer - dt);
        if (r.activeEmoteTimer === 0) r.activeEmote = null;
      }
      if (r.emoteCooldown > 0) {
        r.emoteCooldown = Math.max(0, r.emoteCooldown - dt);
      }
    }

    const inputMap = new Map<string, boolean>();
    for (let i = 0; i < inputs.length; i++) {
      inputMap.set(inputs[i].id, inputs[i].hold);
    }

    const mapNumber = getMapNumber(this.round);
    const trackLength = getTrackLength(mapNumber);

    if (this.phase === 'menu') {
      for (const r of this.runners) {
        const hold = computeBotInput(
          r,
          this.wallHeight,
          this.speed,
          this.obstacles,
          this.simTime,
          dt,
          1,
          4,
          trackLength
        );
        stepRunner(r, hold, dt, this.wallHeight, this.speed, this.obstacles, this.simTime, 0, trackLength);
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

      for (const r of this.runners) {
        if (r.status !== 'eliminated') {
          const coastAdvance = this.speed * 0.52 * r.speedFactor * dt;
          r.s = wrapS(r.s + coastAdvance, trackLength);
          r.lapProgress = trackLength;
          r.status = 'clinging';
          r.outOffset = Math.max(0, r.outOffset - 10 * dt);
          r.outVel = 0;
          const targetY = this.wallHeight * 0.65;
          r.y += (targetY - r.y) * Math.min(1, dt * 6.5);
          r.vy = 0;
        } else if (r.elimTime < 3.0) {
          stepRunner(r, false, dt, this.wallHeight, this.speed, this.obstacles, this.simTime, 0, trackLength);
        }
      }

      if (this.phaseTimer <= 0) {
        this.beginDropInForRound(this.round + 1);
      }
      return this.events;
    }

    if (this.phase === 'game_over') {
      for (const r of this.runners) {
        if (r.status === 'eliminated') {
          if (r.elimTime < 3.5) {
            stepRunner(r, false, dt, this.wallHeight, this.speed, this.obstacles, this.simTime, 0, trackLength);
          }
        } else if (r.isBot) {
          const hold = computeBotInput(
            r,
            this.wallHeight,
            this.speed,
            this.obstacles,
            this.simTime,
            dt,
            this.round,
            this.highScores.bestRound,
            trackLength
          );
          stepRunner(r, hold, dt, this.wallHeight, this.speed, this.obstacles, this.simTime, 0, trackLength);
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
        ? computeBotInput(
            r,
            this.wallHeight,
            this.speed,
            this.obstacles,
            this.simTime,
            dt,
            this.round,
            this.highScores.bestRound,
            trackLength
          )
        : Boolean(inputMap.get(r.id));

      const res = stepRunner(
        r,
        hold,
        dt,
        this.wallHeight,
        this.speed,
        this.obstacles,
        this.simTime,
        this.graceTimer,
        trackLength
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
        if (r.isBot && Math.random() < 0.28) {
          this.tryBotEmote(r, Math.random() < 0.65 ? 5 : 0, 1.35);
        }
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
        } else if (Math.random() < 0.4) {
          this.tryBotEmote(r, res.eliminatedReason === 'abyss' ? 2 : 4, 1.15);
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

    // Occasional playful mid-race emote from a bot
    if (this.phase === 'racing' && this.botEmoteGlobalCooldown <= 0 && Math.random() < dt * 0.45) {
      const aliveBots = this.runners.filter((r) => r.isBot && r.status !== 'eliminated');
      if (aliveBots.length > 0) {
        const picker = aliveBots[Math.floor(Math.random() * aliveBots.length)];
        this.tryBotEmote(picker, Math.random() < 0.5 ? 1 : 0, 2.2);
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

    const mapNumber = getMapNumber(this.round);
    const trackLength = getTrackLength(mapNumber);
    const leadProgress = Math.max(...alive.map((r) => r.lapProgress));
    if (leadProgress >= trackLength) {
      this.recordP1Round(mapNumber);
      if (this.round >= MAX_ROUNDS) {
        this.maybeUnlockRound0SecretColor();
        if (alive.length === 1 && aliveHumans.length === 1) {
          this.finishMatch(aliveHumans[0].name, aliveHumans[0].color, true);
        } else {
          const tieNames = alive.map((r) => r.name);
          this.finishMatch(null, aliveHumans[0]?.color ?? null, aliveHumans.length > 0, true, tieNames);
        }
      } else {
        this.beginRoundTransition(this.round + 1);
      }
    }
  }

  private finishMatch(
    winnerName: string | null,
    winnerColor: number | null,
    isVictory: boolean,
    isTie = false,
    tieNames: string[] = []
  ): void {
    this.phase = 'game_over';
    this.winnerName = winnerName;
    this.winnerColor = winnerColor;
    this.isTie = isTie;
    this.tieNames = tieNames;
    const mapNumber = getMapNumber(this.round);
    this.recordP1Round(mapNumber);
    if (isVictory && mapNumber === 0) {
      this.maybeUnlockRound0SecretColor();
    }

    if (this.mode === 'tournament' && isVictory && !isTie) {
      this.highScores.tournamentWins += 1;
      this.saveHighScores();
    }

    if (isVictory && winnerName) {
      this.events.push({ type: 'victory', round: this.round, winnerName });
    } else {
      this.events.push({ type: 'game_over', round: this.round, winnerName });
    }
  }

  /**
   * Updates `bestRound` (map number 8 down to 0) only if J1 (playerIndex === 0) is currently alive.
   * In Local multiplayer, J2-J6 continuing after J1 dies does NOT advance `bestRound`.
   */
  private recordP1Round(mapNumber: number): void {
    const p1 = this.runners.find((r) => !r.isBot && r.playerIndex === 0);
    if (!p1 || p1.status === 'eliminated') return;

    if (mapNumber < this.highScores.bestRound) {
      this.highScores.bestRound = mapNumber;
      this.saveHighScores();
    }
  }

  private maybeUnlockRound0SecretColor(): void {
    if (this.round0RewardedThisMatch) return;
    const p1 = this.runners.find((r) => !r.isBot && r.playerIndex === 0);
    if (!p1 || p1.status === 'eliminated') return;

    this.round0RewardedThisMatch = true;
    const res = unlockNextRound0Reward();
    if (res.newlyUnlockedLabel) {
      this.unlockedSecretColorLabel = res.newlyUnlockedLabel;
    }
  }

  public getSnapshot(): GameSnapshot {
    const mapNumber = getMapNumber(this.round);
    const trackLength = getTrackLength(mapNumber);
    const alive = this.runners.filter((r) => r.status !== 'eliminated');
    const aliveHumans = alive.filter((r) => !r.isBot);
    const humansList = this.runners.filter((r) => !r.isBot);

    let lapRatio = 0;
    if (this.phase === 'round_clear') {
      lapRatio = 1;
    } else if (this.phase === 'game_over' && aliveHumans.length === 0 && humansList.length > 0) {
      const bestHumanProgress = Math.max(...humansList.map((h) => h.lapProgress));
      lapRatio = Math.max(0, Math.min(1, bestHumanProgress / trackLength));
    } else {
      const leadProgress = alive.length > 0 ? Math.max(...alive.map((r) => r.lapProgress)) : 0;
      lapRatio = Math.max(0, Math.min(1, leadProgress / trackLength));
    }

    const humans = humansList.map((r) => ({
      id: r.id,
      name: r.name,
      playerIndex: r.playerIndex,
      keyLabel: r.keyLabel,
      cssColor:
        r.playerIndex === 0
          ? this.p1Customization.cssColor
          : (LOCAL_PLAYER_PRESETS[r.playerIndex]?.cssColor ?? '#ffffff'),
      alive: r.status !== 'eliminated',
      status: r.status,
      elimReason: r.elimReason,
      roundReached: mapNumber,
    }));

    const totalDistance =
      humansList.length > 0
        ? Math.max(...humansList.map((h) => h.distanceTraveled))
        : 0;

    return {
      mode: this.mode,
      phase: this.phase,
      round: this.round,
      mapNumber,
      round0Stage: getRound0Stage(this.round),
      wallHeight: this.wallHeight,
      targetWallHeight: this.targetWallHeight,
      speed: this.speed,
      paletteIndex: this.paletteIndex,
      aliveCount: alive.length,
      totalCount: this.runners.length,
      totalDistance,
      lapRatio,
      graceTimer: this.graceTimer,
      phaseTimer: this.phaseTimer,
      endlessAfterWin: this.endlessAfterWin,
      winnerName: this.winnerName,
      winnerColor: this.winnerColor,
      isTie: this.isTie,
      tieNames: [...this.tieNames],
      humans,
      highScores: { ...this.highScores },
      unlockedSecretColorLabel: this.unlockedSecretColorLabel,
    };
  }

  public getPelotonCenterS(): number {
    const mapNumber = getMapNumber(this.round);
    const trackLength = getTrackLength(mapNumber);
    const startS = getStartS(mapNumber);
    const aliveHumans = this.runners.filter((r) => !r.isBot && r.status !== 'eliminated');
    const group =
      aliveHumans.length > 0
        ? aliveHumans
        : this.runners.filter((r) => r.status !== 'eliminated');

    if (group.length === 0) {
      return this.runners[0]?.s ?? startS;
    }

    let sumProgress = 0;
    for (const r of group) {
      sumProgress += r.lapProgress;
    }
    return wrapS(startS + sumProgress / group.length, trackLength);
  }

  private createHumanRunner(
    playerIndex: number,
    totalCount: number,
    wallHeight: number,
    overrideName?: string
  ): RunnerState {
    const preset = LOCAL_PLAYER_PRESETS[playerIndex] ?? LOCAL_PLAYER_PRESETS[0];
    const color = playerIndex === 0 ? this.p1Customization.color : preset.color;
    const accentColor = playerIndex === 0 ? this.p1Customization.accentColor : preset.accentColor;
    const slotOffset = ((playerIndex - (totalCount - 1) * 0.5) / Math.max(1, totalCount)) * 10.5;
    return {
      id: `p${playerIndex + 1}`,
      name: overrideName ?? preset.name,
      isBot: false,
      playerIndex,
      color,
      accentColor,
      keyLabel: preset.keyDisplay,
      status: 'dropping',
      elimReason: null,
      elimTime: 0,
      s: wrapS(getStartS(8) + slotOffset, getTrackLength(8)),
      y: wallHeight + 18,
      vy: -8,
      outOffset: 0,
      outVel: 0,
      lapProgress: slotOffset,
      distanceTraveled: 0,
      lateralJitter: (playerIndex % 2 === 0 ? 1 : -1) * 0.08,
      speedFactor: 1.0,
      tumbleRotX: 0,
      tumbleRotZ: 0,
      squashY: 1,
      holdingInput: false,
      activeEmote: null,
      activeEmoteTimer: 0,
      emoteCooldown: 0,
      aiTier: 'ace',
      aiStyle: 'surfer',
      aiSkill: 1,
      aiHeightPref: 0.5,
      aiWanderPhase: 0,
      aiWanderFreq: 1,
      aiWanderAmp: 0,
      aiPlayfulHopTimer: 0,
      aiLapseTimer: 99,
      aiLapseDuration: 0,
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

    // Distribute bots across tiers so early rounds feel lively and 3-4 rounds are competitive by default
    let aiTier: BotTier = 'mid';
    let baseSkill = 0.68;
    const tierRoll = idx % 10;
    if (tierRoll < 3) {
      aiTier = 'rookie';
      baseSkill = 0.44 + (idx % 3) * 0.045;
    } else if (tierRoll < 7) {
      aiTier = 'mid';
      baseSkill = 0.64 + (idx % 4) * 0.035;
    } else {
      aiTier = 'ace';
      baseSkill = 0.84 + (idx % 3) * 0.035;
    }

    const aiStyle = BOT_STYLES[idx % BOT_STYLES.length];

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
      s: wrapS(getStartS(8) + slotOffset + (isMenu ? (idx - 8) * 1.4 : 0), getTrackLength(8)),
      y: startDropping ? wallHeight + 18 + (idx % 5) * 1.4 : wallHeight * (0.35 + (idx % 5) * 0.1),
      vy: startDropping ? -8 : 0,
      outOffset: 0,
      outVel: 0,
      lapProgress: slotOffset,
      distanceTraveled: 0,
      lateralJitter: ((idx % 5) - 2) * 0.14,
      speedFactor: 0.986 + (idx % 7) * 0.0045,
      tumbleRotX: 0,
      tumbleRotZ: 0,
      squashY: 1,
      holdingInput: false,
      activeEmote: null,
      activeEmoteTimer: 0,
      emoteCooldown: 0.5 + (idx % 5) * 0.25,
      aiTier,
      aiStyle,
      aiSkill: baseSkill,
      aiHeightPref: 0.34 + ((idx * 23) % 10) * 0.04,
      aiWanderPhase: idx * 1.37,
      aiWanderFreq: 1.4 + (idx % 5) * 0.32,
      aiWanderAmp: aiStyle === 'weaver' ? 0.24 : 0.15,
      aiPlayfulHopTimer: 0,
      aiLapseTimer: 1.2 + (idx % 6) * 0.45,
      aiLapseDuration: 0,
      aiDecisionTimer: (idx % 5) * 0.02,
      aiCachedHold: false,
    };
  }

  private loadHighScores(): HighScores {
    try {
      if (typeof localStorage === 'undefined') {
        return { tournamentWins: 0, bestRound: 8 };
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<HighScores>;
        return {
          tournamentWins: Number(parsed.tournamentWins) || 0,
          bestRound: Math.max(0, Math.min(8, Number(parsed.bestRound ?? 8))),
        };
      }
      // Migrate from v1 key if present (where 1 was start and higher was better)
      const v1Raw = localStorage.getItem(LEGACY_V1_STORAGE_KEY);
      if (v1Raw) {
        const v1 = JSON.parse(v1Raw) as Partial<HighScores>;
        const oldBest = Math.max(1, Number(v1.bestRound) || 1);
        return {
          tournamentWins: Number(v1.tournamentWins) || 0,
          bestRound: Math.max(0, Math.min(8, 9 - oldBest)),
        };
      }
      // Migrate from legacy key if present
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as {
          tournamentWins?: number;
          bestSurvivalRound?: number;
          bestTournamentRound?: number;
        };
        const oldBest = Math.max(
          1,
          Number(legacy.bestSurvivalRound) || 1,
          Number(legacy.bestTournamentRound) || 1
        );
        return {
          tournamentWins: Number(legacy.tournamentWins) || 0,
          bestRound: Math.max(0, Math.min(8, 9 - oldBest)),
        };
      }
      return { tournamentWins: 0, bestRound: 8 };
    } catch {
      return { tournamentWins: 0, bestRound: 8 };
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
