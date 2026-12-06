import { getStartS, getTrackLength, wrapS } from './track';
import type { ObstacleDef, ObstacleKind } from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Evaluates the vertical center Y of an obstacle at simulation time `simTime`.
 */
export function evaluateObstacleY(obs: ObstacleDef, simTime: number): number {
  if (obs.amplitude <= 0 || obs.frequency <= 0) {
    return obs.baseY;
  }
  return obs.baseY + Math.sin(simTime * obs.frequency + obs.phase) * obs.amplitude;
}

/**
 * Generates fair, readable rhythmic obstacles for a round.
 * Moving saws and pistons dominate; early rounds (1-3) mix in simple static bumpers.
 */
export function generateRoundObstacles(
  round: number,
  wallHeight: number,
  speed: number,
  seed = round * 7919 + 1337,
  mapNumber = Math.max(0, 9 - Math.max(1, round))
): ObstacleDef[] {
  const rng = mulberry32(seed);
  const obstacles: ObstacleDef[] = [];
  const trackLength = getTrackLength(mapNumber);
  const startS = getStartS(mapNumber);

  const safeStart = Math.min(62, Math.max(36, speed * 1.48));
  const safeEnd = 20;
  const usableLength = Math.max(20, trackLength - safeStart - safeEnd);
  const minGap = Math.max(18, speed * 0.72);
  const maxFit = Math.floor(usableLength / minGap);
  const targetCount = Math.min(maxFit, Math.min(20, 6 + Math.floor((round - 1) * 1.45)));

  if (targetCount <= 0) return obstacles;

  const slotSize = usableLength / targetCount;

  // Build available obstacle pool unlocked by map number (6: laser, 4: pendulum, 2: spike_bar)
  const pool: ObstacleKind[] = ['saw', 'piston'];
  if (mapNumber >= 5) pool.push('bumper');
  if (mapNumber <= 6) pool.push('laser');
  if (mapNumber <= 4) pool.push('pendulum');
  if (mapNumber <= 2) pool.push('spike_bar');

  for (let i = 0; i < targetCount; i++) {
    const jitter = (rng() - 0.5) * slotSize * 0.34;
    const progressS = safeStart + (i + 0.5) * slotSize + jitter;
    const s = wrapS(startS + progressS, trackLength);

    const kind = pool[Math.floor(rng() * pool.length)];

    // Scale obstacle size proportionally on thin walls so a passable gap or parabola vault always exists
    const maxAllowedHalfH = Math.max(0.45, wallHeight * 0.22);

    if (kind === 'bumper') {
      const halfHeightY = Math.min(0.75, maxAllowedHalfH);
      const lowOrHigh = rng() < 0.5 ? 0.28 : 0.72;
      const baseY = Math.max(halfHeightY + 0.35, Math.min(wallHeight - halfHeightY - 0.35, wallHeight * lowOrHigh));
      obstacles.push({
        id: i + 1,
        kind,
        s,
        baseY,
        amplitude: 0,
        frequency: 0,
        phase: 0,
        halfWidthS: 1.55,
        halfHeightY,
        protrusion: 1.15,
      });
    } else if (kind === 'saw') {
      const halfHeightY = Math.min(0.95, maxAllowedHalfH * 1.05);
      const margin = halfHeightY + 0.3;
      const usableH = Math.max(0.4, wallHeight - margin * 2);
      const baseY = wallHeight * 0.5;
      const amplitude = usableH * (0.36 + rng() * 0.14);
      const frequency = (1.9 + Math.min(2.2, (round - 1) * 0.24)) * (0.85 + rng() * 0.3);
      obstacles.push({
        id: i + 1,
        kind,
        s,
        baseY,
        amplitude,
        frequency,
        phase: rng() * Math.PI * 2,
        halfWidthS: 1.05,
        halfHeightY,
        protrusion: 1.18,
      });
    } else if (kind === 'laser') {
      // Wide neon laser bar unlocked at Round 2 (Map 7)
      const halfHeightY = Math.min(0.45, maxAllowedHalfH * 0.68);
      const margin = halfHeightY + 0.35;
      const usableH = Math.max(0.4, wallHeight - margin * 2);
      obstacles.push({
        id: i + 1,
        kind,
        s,
        baseY: wallHeight * 0.5,
        amplitude: usableH * (0.35 + rng() * 0.14),
        frequency: (1.5 + Math.min(1.8, (round - 1) * 0.18)) * (0.85 + rng() * 0.3),
        phase: rng() * Math.PI * 2,
        halfWidthS: 2.35,
        halfHeightY,
        protrusion: 1.15,
      });
    } else if (kind === 'pendulum') {
      // Fast swinging spiked mace unlocked at Round 3 (Map 6)
      const halfHeightY = Math.min(0.95, maxAllowedHalfH);
      const margin = halfHeightY + 0.28;
      const usableH = Math.max(0.4, wallHeight - margin * 2);
      obstacles.push({
        id: i + 1,
        kind,
        s,
        baseY: wallHeight * 0.52,
        amplitude: usableH * (0.42 + rng() * 0.12),
        frequency: (2.3 + Math.min(2.4, (round - 1) * 0.22)) * (0.9 + rng() * 0.25),
        phase: rng() * Math.PI * 2,
        halfWidthS: 1.15,
        halfHeightY,
        protrusion: 1.25,
      });
    } else if (kind === 'spike_bar') {
      // Heavy rotating spiked barrel unlocked at Round 4 (Map 5)
      const halfHeightY = Math.min(0.78, maxAllowedHalfH * 0.92);
      const margin = halfHeightY + 0.3;
      const usableH = Math.max(0.4, wallHeight - margin * 2);
      obstacles.push({
        id: i + 1,
        kind,
        s,
        baseY: wallHeight * 0.5,
        amplitude: usableH * (0.36 + rng() * 0.14),
        frequency: (1.7 + Math.min(1.9, (round - 1) * 0.2)) * (0.85 + rng() * 0.3),
        phase: rng() * Math.PI * 2,
        halfWidthS: 1.85,
        halfHeightY,
        protrusion: 1.24,
      });
    } else {
      // Piston: wider block oscillating vertically
      const halfHeightY = Math.min(0.85, maxAllowedHalfH);
      const margin = halfHeightY + 0.3;
      const usableH = Math.max(0.4, wallHeight - margin * 2);
      const baseY = wallHeight * 0.5;
      const amplitude = usableH * (0.38 + rng() * 0.12);
      const frequency = (1.6 + Math.min(2.0, (round - 1) * 0.22)) * (0.85 + rng() * 0.3);
      obstacles.push({
        id: i + 1,
        kind,
        s,
        baseY,
        amplitude,
        frequency,
        phase: rng() * Math.PI * 2,
        halfWidthS: 1.7,
        halfHeightY,
        protrusion: 1.22,
      });
    }
  }

  return obstacles;
}
