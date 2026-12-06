import { describe, expect, it } from 'vitest';
import { GameSimulation } from '../core/simulation';
import { TRACK_LENGTH } from '../core/track';

describe('GameSimulation DR8P Mechanics', () => {
  it('tracks bestRound for J1 across modes and ignores J2-J6 in Local when J1 is eliminated', () => {
    const sim = new GameSimulation(false);
    sim.startGame('local', { localPlayerCount: 2, localFillBots: false });
    expect(sim.highScores.bestRound).toBe(1);

    const p1 = sim.runners.find((r) => r.id === 'p1')!;
    const p2 = sim.runners.find((r) => r.id === 'p2')!;

    // Eliminate J1 in Round 1 while J2 survives and finishes the lap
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
    expect(sim.winnerName).toBe('J2');
    expect(sim.highScores.bestRound).toBe(1);
  });

  it('advances bestRound when J1 stays alive into Round 2', () => {
    const sim = new GameSimulation(false);
    sim.startGame('tournament');
    const p1 = sim.runners.find((r) => r.id === 'p1')!;
    p1.status = 'clinging';
    p1.y = 6;
    p1.lapProgress = TRACK_LENGTH + 1;

    sim.step(1 / 120, [{ id: 'p1', hold: false }]);
    expect(sim.phase).toBe('round_clear');

    // Step through round_clear transition into Round 2 drop_in
    for (let i = 0; i < 200; i++) {
      sim.step(1 / 60, [{ id: 'p1', hold: true }]);
      if (sim.round === 2) break;
    }

    expect(sim.round).toBe(2);
    expect(sim.highScores.bestRound).toBe(2);
    expect(sim.getSnapshot().totalDistance).toBeGreaterThan(0);
  });

  it('accumulates totalDistance across multiple rounds without resetting', () => {
    const sim = new GameSimulation(false);
    sim.startGame('tournament');
    const p1 = sim.runners.find((r) => r.id === 'p1')!;

    p1.status = 'clinging';
    p1.y = 6;
    p1.distanceTraveled = 250;
    p1.lapProgress = TRACK_LENGTH + 1;

    sim.step(1 / 120, [{ id: 'p1', hold: false }]);
    for (let i = 0; i < 200; i++) {
      sim.step(1 / 60, [{ id: 'p1', hold: true }]);
      if (sim.round === 2) break;
    }

    expect(sim.round).toBe(2);
    expect(sim.getSnapshot().totalDistance).toBeGreaterThan(250);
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
});
