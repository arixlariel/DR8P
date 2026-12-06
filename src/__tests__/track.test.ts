import { describe, expect, it } from 'vitest';
import {
  BOUNDARY_1,
  BOUNDARY_2,
  BOUNDARY_3,
  TRACK_LENGTH,
  getTrackLength,
  sampleTrack,
  signedDeltaS,
} from '../core/track';

describe('Analytical Figure-8 Track', () => {
  it('closes cleanly at s = 0 and s = TRACK_LENGTH', () => {
    const a = sampleTrack(0);
    const b = sampleTrack(TRACK_LENGTH - 1e-6);

    expect(a.x).toBeCloseTo(b.x, 3);
    expect(a.z).toBeCloseTo(b.z, 3);
    expect(a.nx).toBeCloseTo(b.nx, 3);
    expect(a.nz).toBeCloseTo(b.nz, 3);
    expect(a.tx).toBeCloseTo(b.tx, 3);
    expect(a.tz).toBeCloseTo(b.tz, 3);
  });

  it('maintains G1 continuity across all 4 arc boundaries', () => {
    const boundaries = [BOUNDARY_1, BOUNDARY_2, BOUNDARY_3, TRACK_LENGTH];
    const eps = 1e-4;

    for (const b of boundaries) {
      const before = sampleTrack(b - eps);
      const after = sampleTrack(b + eps);

      expect(before.x).toBeCloseTo(after.x, 2);
      expect(before.z).toBeCloseTo(after.z, 2);
      expect(before.nx).toBeCloseTo(after.nx, 2);
      expect(before.nz).toBeCloseTo(after.nz, 2);
      expect(before.tx).toBeCloseTo(after.tx, 2);
      expect(before.tz).toBeCloseTo(after.tz, 2);
    }
  });

  it('produces unit-length orthogonal tangents and outward normals everywhere', () => {
    const steps = 120;
    for (let i = 0; i < steps; i++) {
      const s = (i / steps) * TRACK_LENGTH;
      const sample = sampleTrack(s);
      const nLen = Math.hypot(sample.nx, sample.nz);
      const tLen = Math.hypot(sample.tx, sample.tz);
      const dot = sample.nx * sample.tx + sample.nz * sample.tz;

      expect(nLen).toBeCloseTo(1, 5);
      expect(tLen).toBeCloseTo(1, 5);
      expect(dot).toBeCloseTo(0, 5);
    }
  });

  it('computes shortest signedDeltaS across wrap-around', () => {
    expect(signedDeltaS(TRACK_LENGTH - 5, 5)).toBeCloseTo(10, 5);
    expect(signedDeltaS(5, TRACK_LENGTH - 5)).toBeCloseTo(-10, 5);
  });

  it('produces valid closed loops with unit orthogonal tangents/normals for maps 0..8', () => {
    for (let mapNumber = 0; mapNumber <= 8; mapNumber++) {
      const len = getTrackLength(mapNumber);
      expect(len).toBeGreaterThan(150);

      const start = sampleTrack(0, mapNumber);
      const end = sampleTrack(len - 1e-4, mapNumber);
      expect(start.x).toBeCloseTo(end.x, 1);
      expect(start.z).toBeCloseTo(end.z, 1);

      for (let i = 0; i < 60; i++) {
        const s = (i / 60) * len;
        const sample = sampleTrack(s, mapNumber);
        const nLen = Math.hypot(sample.nx, sample.nz);
        const tLen = Math.hypot(sample.tx, sample.tz);
        const dot = sample.nx * sample.tx + sample.nz * sample.tz;

        expect(nLen).toBeCloseTo(1, 4);
        expect(tLen).toBeCloseTo(1, 4);
        expect(dot).toBeCloseTo(0, 4);
      }
    }
  });
});
