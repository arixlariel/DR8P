import { describe, expect, it } from 'vitest';
import { stepRunner } from '../core/physics';
import type { ObstacleDef, RunnerState } from '../core/types';

function makeRunner(overrides: Partial<RunnerState> = {}): RunnerState {
  return {
    id: 'p1',
    name: 'Test',
    isBot: false,
    playerIndex: 0,
    color: 0xff4d6d,
    accentColor: 0xffffff,
    keyLabel: 'Q',
    status: 'clinging',
    elimReason: null,
    elimTime: 0,
    s: 40,
    y: 5,
    vy: 0,
    outOffset: 0,
    outVel: 0,
    lapProgress: 0,
    distanceTraveled: 0,
    lateralJitter: 0,
    speedFactor: 1,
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
    ...overrides,
  };
}

describe('Runner Physics & Top-Edge Parabola', () => {
  it('drops from above and grabs onto the wall cleanly', () => {
    const r = makeRunner({ status: 'dropping', y: 20, vy: -10 });
    let grabbed = false;

    for (let i = 0; i < 180; i++) {
      const res = stepRunner(r, false, 1 / 120, 10, 25, [], i / 120, 0);
      if (res.grabbed) {
        grabbed = true;
        break;
      }
    }

    expect(grabbed).toBe(true);
    expect(r.status).toBe('clinging');
    expect(r.y).toBeCloseTo(7.2, 1);
  });

  it('falls into the abyss when releasing input until y < -0.35', () => {
    const r = makeRunner({ status: 'clinging', y: 3, vy: 0 });
    let reason = null;

    for (let i = 0; i < 180; i++) {
      const res = stepRunner(r, false, 1 / 120, 10, 25, [], i / 120, 0);
      if (res.eliminatedReason) {
        reason = res.eliminatedReason;
        break;
      }
    }

    expect(reason).toBe('abyss');
    expect(r.status).toBe('eliminated');
  });

  it('launches an airborne parabola above wallHeight, ignores climb mid-air, and re-grabs with momentum retention', () => {
    const rHold = makeRunner({ status: 'clinging', y: 9.8, vy: 12 });
    let launched = false;
    let regrabbed = false;
    let peakY = 0;
    let peakOutOffset = 0;

    for (let i = 0; i < 240; i++) {
      const res = stepRunner(rHold, true, 1 / 120, 10, 25, [], i / 120, 0);
      if (res.launchedParabola) launched = true;
      peakY = Math.max(peakY, rHold.y);
      peakOutOffset = Math.max(peakOutOffset, rHold.outOffset);
      if (res.regrabbed) {
        regrabbed = true;
        break;
      }
    }

    expect(launched).toBe(true);
    expect(peakY).toBeGreaterThan(10.8);
    expect(peakOutOffset).toBeGreaterThan(0.5);
    expect(regrabbed).toBe(true);
    expect(rHold.status).toBe('clinging');
    // Still has downward landing momentum on re-grab
    expect(rHold.vy).toBeLessThan(0);

    // Compare re-grab velocity when NOT holding vs holding
    const rRelease = makeRunner({ status: 'airborne', y: 10.05, vy: -10, outOffset: 0.2, outVel: -1 });
    const rCatch = makeRunner({ status: 'airborne', y: 10.05, vy: -10, outOffset: 0.2, outVel: -1 });
    stepRunner(rRelease, false, 1 / 120, 10, 25, [], 0, 0);
    stepRunner(rCatch, true, 1 / 120, 10, 25, [], 0, 0);

    expect(rRelease.status).toBe('clinging');
    expect(rCatch.status).toBe('clinging');
    expect(Math.abs(rRelease.vy)).toBeGreaterThan(Math.abs(rCatch.vy));
  });

  it('vaults over wall-mounted obstacles during a high parabola, but collides when clinging directly into them', () => {
    const obs: ObstacleDef = {
      id: 1,
      kind: 'saw',
      s: 42,
      baseY: 5,
      amplitude: 0,
      frequency: 0,
      phase: 0,
      halfWidthS: 1.1,
      halfHeightY: 0.9,
      protrusion: 1.2,
    };

    // Direct hit on wall
    const rHit = makeRunner({ status: 'clinging', s: 41.5, y: 5 });
    const hitRes = stepRunner(rHit, false, 1 / 60, 10, 30, [obs], 0, 0);
    expect(hitRes.eliminatedReason).toBe('obstacle');
    expect(rHit.status).toBe('eliminated');

    // High parabola arc clears obstacle
    const rVault = makeRunner({
      status: 'airborne',
      s: 41.5,
      y: 7.2,
      vy: 4,
      outOffset: 1.6,
      outVel: 0,
    });
    const vaultRes = stepRunner(rVault, false, 1 / 60, 10, 30, [obs], 0, 0);
    expect(vaultRes.eliminatedReason).toBeNull();
    expect(rVault.status).toBe('airborne');
  });
});
