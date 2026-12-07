import { describe, expect, it } from 'vitest';
import { SoundEngine } from '../audio/SoundEngine';
import { LOCAL_PLAYER_PRESETS } from '../core/constants';
import {
  ALL_CUSTOM_COLORS,
  ALL_CUSTOM_FLAMES,
  CUSTOM_VISORS,
  getDefaultCustomization,
  loadCustomization,
  saveCustomization,
} from '../core/customization';
import { GameSimulation } from '../core/simulation';
import { TRACK_LENGTH, getTrackLength } from '../core/track';

describe('GameSimulation DR8P Mechanics', () => {
  it('tracks bestRound as decreasing map number (8 -> 0) for P1 and ignores P2-P8 in Local when P1 is eliminated', () => {
    const sim = new GameSimulation(false);
    sim.startGame('local', { localPlayerCount: 2, localFillBots: false });
    expect(sim.highScores.bestRound).toBe(8);

    const p1 = sim.runners.find((r) => r.id === 'p1')!;
    const p2 = sim.runners.find((r) => r.id === 'p2')!;
    expect(p1.name).toBe('P1');

    // Eliminate P1 in Round 1 (map 8) while P2 survives and finishes the lap
    p1.status = 'eliminated';
    p2.status = 'clinging';
    p2.y = 6;
    p2.lapProgress = TRACK_LENGTH + 1;

    // Step once to evaluate match/round end
    sim.step(1 / 120, [
      { id: 'p1', hold: false },
      { id: 'p2', hold: false },
    ]);

    expect(sim.phase).toBe('game_over');
    expect(sim.winnerName).toBe('P2');
    expect(sim.highScores.bestRound).toBe(8);
  });

  it('decreases mapNumber to 7 in Round 2 and stops adding distance during round_clear', () => {
    const sim = new GameSimulation(false);
    sim.startGame('tournament');
    const p1 = sim.runners.find((r) => r.id === 'p1')!;
    expect(p1.name).toBe('Tú');
    expect(sim.getSnapshot().mapNumber).toBe(8);

    p1.status = 'clinging';
    p1.y = 6;
    p1.distanceTraveled = 250;
    p1.lapProgress = TRACK_LENGTH + 1;

    sim.step(1 / 120, [{ id: 'p1', hold: false }]);
    expect(sim.phase).toBe('round_clear');
    const distAtFinish = sim.getSnapshot().totalDistance;

    // Step through round_clear: distance must not increase after crossing finish line
    for (let i = 0; i < 30; i++) {
      sim.step(1 / 60, [{ id: 'p1', hold: false }]);
    }
    expect(sim.getSnapshot().totalDistance).toBe(distAtFinish);
    expect(sim.getSnapshot().lapRatio).toBe(1);

    // Step into Round 2 drop_in
    for (let i = 0; i < 200; i++) {
      sim.step(1 / 60, [{ id: 'p1', hold: true }]);
      if (sim.round === 2) break;
    }

    expect(sim.round).toBe(2);
    expect(sim.getSnapshot().mapNumber).toBe(7);
    expect(sim.highScores.bestRound).toBe(7);
  });

  it('keeps bots advancing in tournament mode after the human dies', () => {
    const sim = new GameSimulation(false);
    sim.startGame('tournament');
    const p1 = sim.runners.find((r) => r.id === 'p1')!;
    const bot = sim.runners.find((r) => r.isBot)!;

    p1.status = 'eliminated';
    bot.status = 'clinging';
    bot.y = 6;
    const initialBotS = bot.s;

    sim.step(1 / 120, [{ id: 'p1', hold: false }]);
    expect(sim.phase).toBe('game_over');

    for (let i = 0; i < 30; i++) {
      sim.step(1 / 60, [{ id: 'p1', hold: false }]);
    }
    expect(bot.s).not.toBe(initialBotS);
  });

  it('runs 3 tiebreaker stages in Round 0 and ends in a tie after stage 3', () => {
    const sim = new GameSimulation(false);
    sim.startGame('local', { localPlayerCount: 2, localFillBots: false, startMapNumber: 0 });
    expect(sim.round).toBe(9);
    expect(sim.getSnapshot().round0Stage).toBe(1);

    const p1 = sim.runners.find((r) => r.id === 'p1')!;
    const p2 = sim.runners.find((r) => r.id === 'p2')!;
    p1.status = 'clinging';
    p1.y = 6;
    p1.lapProgress = getTrackLength(0) + 1;
    p2.status = 'clinging';
    p2.y = 6;
    p2.lapProgress = getTrackLength(0) - 5;

    // Stage 1 of Round 0 transitions to round_clear (not game_over)
    sim.step(1 / 120, [
      { id: 'p1', hold: false },
      { id: 'p2', hold: false },
    ]);
    expect(sim.phase).toBe('round_clear');

    // Stage 3 (round = 11) finishes the match in a tie
    sim.round = 11;
    sim.phase = 'racing';
    p1.lapProgress = getTrackLength(0) + 1;
    sim.step(1 / 120, [
      { id: 'p1', hold: false },
      { id: 'p2', hold: false },
    ]);

    const snap = sim.getSnapshot();
    expect(snap.phase).toBe('game_over');
    expect(snap.mapNumber).toBe(0);
    expect(snap.round0Stage).toBe(3);
    expect(snap.isTie).toBe(true);
    expect(snap.tieNames).toEqual(['P1', 'P2']);
  });

  it('emits emote events and enforces per-runner cooldown', () => {
    const sim = new GameSimulation(false);
    sim.startGame('tournament');

    const first = sim.sendEmote('p1', 0);
    const immediateSecond = sim.sendEmote('p1', 1);

    expect(first).toBe(true);
    expect(immediateSecond).toBe(false);

    const p1 = sim.runners.find((r) => r.id === 'p1')!;
    expect(p1.activeEmote).toBe('🔥');
    expect(p1.activeEmoteTimer).toBeGreaterThan(1.0);
  });

  it('keeps lively varied bots alive through Round 1 and uses parabolas', () => {
    const sim = new GameSimulation(false);
    sim.startGame('tournament');

    let botParabolas = 0;
    const p1 = sim.runners.find((r) => r.id === 'p1')!;

    for (let i = 0; i < 60 * 14; i++) {
      // Keep J1 safely hovering mid-wall so Round 1 finishes
      if (p1.status === 'clinging' && p1.y < 4) {
        p1.y = 6;
        p1.vy = 0;
      }
      const events = sim.step(1 / 60, [{ id: 'p1', hold: p1.y < 6 }]);
      for (const ev of events) {
        if (ev.type === 'launch' && !ev.isHuman) botParabolas++;
      }
      if (sim.round >= 2) break;
    }

    const aliveBots = sim.runners.filter((r) => r.isBot && r.status !== 'eliminated').length;
    expect(aliveBots).toBeGreaterThanOrEqual(8);
    expect(botParabolas).toBeGreaterThanOrEqual(1);
  });

  it('uses customized player name and unlocks 3 secret fluorescent colors on Round 0 completions', () => {
    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => {
          store.clear();
        },
        key: () => null,
        length: 0,
      },
    });

    try {
      const sim = new GameSimulation(false);
      sim.setP1Customization({ ...sim.p1Customization, name: 'Arix' }, false);
      sim.startGame('tournament', { startMapNumber: 0 });
      expect(sim.runners.find((r) => r.id === 'p1')?.name).toBe('Arix');

      const completeRound0 = () => {
        sim.startGame('tournament', { startMapNumber: 0 });
        for (const r of sim.runners) {
          if (r.isBot) r.status = 'eliminated';
        }
        sim.phase = 'racing';
        sim.step(1 / 60, [{ id: 'p1', hold: false }]);
        return sim.getSnapshot().unlockedSecretColorLabel;
      };

      const first = completeRound0();
      const second = completeRound0();
      const third = completeRound0();
      const fourth = completeRound0();
      const fifth = completeRound0();
      const sixth = completeRound0();

      expect(first).toBe('Skin Fluor');
      expect(second).toBe('Skin Eléctrico');
      expect(third).toBe('Skin Tóxico');
      expect(new Set([first, second, third]).size).toBe(3);
      expect(fourth).toBe('Gafas Cyborg');
      expect(fifth).toBe('Propulsor Agujero Negro');
      expect(sixth).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it('defines 11 unique skin patterns, monocle visor fallback from legacy star, and 5 distinct thruster styles', () => {
    expect(ALL_CUSTOM_COLORS.length).toBe(11);
    const patterns = new Set(ALL_CUSTOM_COLORS.map((c) => c.pattern));
    expect(patterns.size).toBe(11);
    for (const skin of ALL_CUSTOM_COLORS) {
      expect(skin.swatchCss.length).toBeGreaterThan(0);
      expect(skin.patternCssColor.length).toBeGreaterThan(0);
      expect(typeof skin.patternColor).toBe('number');
    }

    expect(CUSTOM_VISORS.some((v) => v.id === 'classic' && v.label === 'Ninguno')).toBe(true);
    expect(CUSTOM_VISORS.some((v) => v.id === 'shades' && v.label === 'Ski')).toBe(true);
    expect(CUSTOM_VISORS.some((v) => v.id === 'monocle' && v.label === 'Monóculo')).toBe(true);
    expect(CUSTOM_VISORS.some((v) => (v.id as string) === 'star')).toBe(false);

    const thrusterStyles = new Set(ALL_CUSTOM_FLAMES.map((f) => f.thrusterStyle));
    expect(thrusterStyles).toEqual(new Set(['volcano', 'hose', 'cyber', 'trumpet', 'black_hole']));

    const def = getDefaultCustomization();
    expect(def.skinPattern).toBe(ALL_CUSTOM_COLORS[0].pattern);
    expect(def.patternColor).toBe(ALL_CUSTOM_COLORS[0].patternColor);

    const store = new Map<string, string>();
    store.set(
      'dr8p_custom_p1_v1',
      JSON.stringify({
        name: 'Scout',
        color: ALL_CUSTOM_COLORS[1].color,
        visor: 'star',
        hat: 'cap',
        flame: 'cyan',
      })
    );
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
        key: () => null,
        length: 0,
      },
    });
    try {
      const loaded = loadCustomization();
      expect(loaded.visor).toBe('classic');
      expect(loaded.skinPattern).toBe(ALL_CUSTOM_COLORS[1].pattern);
      expect(loaded.patternColor).toBe(ALL_CUSTOM_COLORS[1].patternColor);
      expect(loaded.noseColor).toBe(ALL_CUSTOM_COLORS[1].noseColor);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it('supports 8-player local mode with P1..P8 names and exact controls', () => {
    expect(LOCAL_PLAYER_PRESETS.map((p) => p.label)).toEqual([
      'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8',
    ]);
    expect(LOCAL_PLAYER_PRESETS.map((p) => p.name)).toEqual([
      'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8',
    ]);
    expect(LOCAL_PLAYER_PRESETS.map((p) => p.keyDisplay)).toEqual([
      'Q', 'P', 'X', 'M', 'ESPACIO', 'CLIC', '→', '6',
    ]);

    const sim = new GameSimulation(false);
    sim.setP1Customization({ ...sim.p1Customization, name: 'Arix' }, false);
    sim.startGame('local', { localPlayerCount: 8, localFillBots: false });
    const humans = sim.runners.filter((r) => !r.isBot);
    expect(humans.length).toBe(8);
    expect(humans.map((r) => r.name)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
    expect(humans.map((r) => r.keyLabel)).toEqual(['Q', 'P', 'X', 'M', 'ESPACIO', 'CLIC', '→', '6']);

    // Customizing P1 mid-local-match keeps P1's name as 'P1', while tournament uses custom name
    sim.setP1Customization({ ...sim.p1Customization, name: 'Arix' }, false);
    expect(sim.runners.find((r) => r.id === 'p1')?.name).toBe('P1');

    sim.startGame('tournament');
    expect(sim.runners.find((r) => r.id === 'p1')?.name).toBe('Arix');
  });

  it('mutes at 0% volume, unmutes from 0% to 50%, and preserves non-zero volume on mute/unmute', () => {
    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
        key: () => null,
        length: 0,
      },
    });
    try {
      const sound = new SoundEngine();
      expect(sound.getVolume()).toBe(0.5);
      expect(sound.isMuted()).toBe(false);

      sound.setVolume(0.8);
      expect(sound.isMuted()).toBe(false);
      expect(sound.getVolume()).toBe(0.8);

      // Mute from 80% preserves 80%, unmute restores 80%
      expect(sound.toggleMute()).toBe(true);
      expect(sound.isMuted()).toBe(true);
      expect(sound.getVolume()).toBe(0.8);
      expect(sound.toggleMute()).toBe(false);
      expect(sound.isMuted()).toBe(false);
      expect(sound.getVolume()).toBe(0.8);

      // Dragging slider to 0% mutes at 0%, unmuting restores to 50%
      sound.setVolume(0);
      expect(sound.isMuted()).toBe(true);
      expect(sound.getVolume()).toBe(0);
      expect(sound.toggleMute()).toBe(false);
      expect(sound.isMuted()).toBe(false);
      expect(sound.getVolume()).toBe(0.5);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it('persists and restores all customization fields cleanly via localStorage', () => {
    const store = new Map<string, string>();
    store.set('dr8p_secret_colors_v1', '5');
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
        key: () => null,
        length: 0,
      },
    });
    try {
      const skin = ALL_CUSTOM_COLORS[9]; // Eléctrico
      saveCustomization({
        name: 'Arix',
        color: skin.color,
        accentColor: skin.accentColor,
        cssColor: skin.cssColor,
        fluorescent: true,
        skinPattern: skin.pattern,
        patternColor: skin.patternColor,
        noseColor: skin.noseColor,
        hat: 'antenna',
        visor: 'laser',
        flame: 'plasma',
      });

      const restored = loadCustomization();
      expect(restored).toEqual({
        name: 'Arix',
        color: skin.color,
        accentColor: skin.accentColor,
        cssColor: skin.cssColor,
        fluorescent: true,
        skinPattern: skin.pattern,
        patternColor: skin.patternColor,
        noseColor: skin.noseColor,
        hat: 'antenna',
        visor: 'laser',
        flame: 'plasma',
      });
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });
});
