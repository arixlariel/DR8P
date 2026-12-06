import { D_LOBE, R_FILLET, R_HOLE, R_LOBE } from './constants';
import type { TrackSample } from './types';

// Distance from origin to each waist fillet center along Z/Y (Map 8)
const CENTER_SUM = R_LOBE + R_FILLET; // 42
export const Y_FILLET = Math.sqrt(CENTER_SUM * CENTER_SUM - D_LOBE * D_LOBE); // ~28.33725
export const THETA_JOIN = Math.atan2(Y_FILLET, D_LOBE); // ~0.74056 rad

const LOBE_SWEEP = 2 * (Math.PI - THETA_JOIN);
const FILLET_SWEEP = Math.PI - 2 * THETA_JOIN;

export const L_LOBE = R_LOBE * LOBE_SWEEP;
export const L_FILLET = R_FILLET * FILLET_SWEEP;

export const BOUNDARY_1 = L_LOBE;
export const BOUNDARY_2 = L_LOBE + L_FILLET;
export const BOUNDARY_3 = 2 * L_LOBE + L_FILLET;
export const TRACK_LENGTH = 2 * L_LOBE + 2 * L_FILLET;

// Start at the outer apex of the Right Lobe (+X, 0) for Map 8
export const START_S = L_LOBE * 0.5;

export interface HoleDef {
  pts: Array<{ x: number; y: number }>;
}

interface TrackLoop {
  length: number;
  startS: number;
  samples: TrackSample[];
  outerPts: Array<{ x: number; y: number }>;
  holes: HoleDef[];
}

interface Pt2 {
  x: number;
  y: number;
}

function buildRoundedPolygonPoints(
  vertices: Pt2[],
  defaultRadius: number,
  arcSubdivisions = 12
): Pt2[] {
  const n = vertices.length;
  const dense: Pt2[] = [];

  for (let i = 0; i < n; i++) {
    const prev = vertices[(i - 1 + n) % n];
    const curr = vertices[i];
    const next = vertices[(i + 1) % n];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 < 1e-5 || len2 < 1e-5) {
      dense.push({ x: curr.x, y: curr.y });
      continue;
    }

    const ux1 = dx1 / len1;
    const uy1 = dy1 / len1;
    const ux2 = dx2 / len2;
    const uy2 = dy2 / len2;

    const cross = ux1 * uy2 - uy1 * ux2;
    if (Math.abs(cross) < 1e-4) {
      dense.push({ x: curr.x, y: curr.y });
      continue;
    }

    const dot = Math.max(-1, Math.min(1, -ux1 * ux2 - uy1 * uy2));
    const alpha = Math.acos(dot);
    const halfTan = Math.tan(alpha * 0.5);
    if (halfTan < 1e-4) {
      dense.push({ x: curr.x, y: curr.y });
      continue;
    }

    const maxTrim = Math.min(len1 * 0.44, len2 * 0.44);
    let r = defaultRadius;
    let trim = r / halfTan;
    if (trim > maxTrim) {
      trim = maxTrim;
      r = trim * halfTan;
    }

    const t1x = curr.x - ux1 * trim;
    const t1y = curr.y - uy1 * trim;
    const t2x = curr.x + ux2 * trim;
    const t2y = curr.y + uy2 * trim;

    const turnSign = cross > 0 ? 1 : -1;
    // Perpendicular to u1 pointing toward turn center
    const perpX = -uy1 * turnSign;
    const perpY = ux1 * turnSign;
    const cx = t1x + perpX * r;
    const cy = t1y + perpY * r;

    const a1 = Math.atan2(t1y - cy, t1x - cx);
    let a2 = Math.atan2(t2y - cy, t2x - cx);
    let sweep = a2 - a1;
    if (turnSign > 0) {
      while (sweep <= 0) sweep += Math.PI * 2;
    } else {
      while (sweep >= 0) sweep -= Math.PI * 2;
    }

    for (let k = 0; k <= arcSubdivisions; k++) {
      const a = a1 + (sweep * k) / arcSubdivisions;
      dense.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
  }

  return dense;
}

function buildTrackLoop(
  outerVertices: Pt2[],
  cornerRadius: number,
  holeSpecs: Array<{ vertices: Pt2[]; radius: number }> = [],
  startFraction = 0.25
): TrackLoop {
  const poly = buildRoundedPolygonPoints(outerVertices, cornerRadius, 14);
  const m = poly.length;

  const cumLen = new Float64Array(m + 1);
  for (let i = 0; i < m; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % m];
    cumLen[i + 1] = cumLen[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLength = cumLen[m];

  const sampleCount = 360;
  const rawPts: Pt2[] = [];
  let seg = 0;
  for (let i = 0; i < sampleCount; i++) {
    const target = (i / sampleCount) * totalLength;
    while (seg < m - 1 && cumLen[seg + 1] < target) {
      seg++;
    }
    const segLen = Math.max(1e-8, cumLen[seg + 1] - cumLen[seg]);
    const t = Math.max(0, Math.min(1, (target - cumLen[seg]) / segLen));
    const a = poly[seg];
    const b = poly[(seg + 1) % m];
    rawPts.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
  }

  const samples: TrackSample[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const prev = rawPts[(i - 1 + sampleCount) % sampleCount];
    const curr = rawPts[i];
    const next = rawPts[(i + 1) % sampleCount];
    const txRaw = next.x - prev.x;
    const tyRaw = next.y - prev.y;
    const tLen = Math.max(1e-8, Math.hypot(txRaw, tyRaw));
    const tx = txRaw / tLen;
    const tShapeY = tyRaw / tLen;
    // CCW in shapeXY -> outward normal is (tShapeY, -tx)
    const nx = tShapeY;
    const nShapeY = -tx;

    samples.push({
      x: curr.x,
      z: -curr.y,
      nx,
      nz: -nShapeY,
      tx,
      tz: -tShapeY,
      curvature: 0,
    });
  }

  const holes: HoleDef[] = holeSpecs.map((h) => ({
    pts: buildRoundedPolygonPoints(h.vertices, h.radius, 12),
  }));

  return {
    length: totalLength,
    startS: totalLength * startFraction,
    samples,
    outerPts: rawPts,
    holes,
  };
}

const DIGIT_LOOPS: Record<number, TrackLoop> = {
  // 0: Oval ring with central hole
  0: buildTrackLoop(
    [
      { x: -30, y: -43 },
      { x: 30, y: -43 },
      { x: 30, y: 43 },
      { x: -30, y: 43 },
    ],
    26,
    [
      {
        vertices: [
          { x: -12, y: 24 },
          { x: 12, y: 24 },
          { x: 12, y: -24 },
          { x: -12, y: -24 },
        ],
        radius: 10,
      },
    ],
    0.375
  ),
  // 1: Bold 1 with top flag and pedestal base
  1: buildTrackLoop(
    [
      { x: -24, y: -43 },
      { x: 24, y: -43 },
      { x: 24, y: -27 },
      { x: 10, y: -27 },
      { x: 10, y: 43 },
      { x: -8, y: 43 },
      { x: -24, y: 24 },
      { x: -12, y: 12 },
      { x: -8, y: 17 },
      { x: -8, y: -27 },
      { x: -24, y: -27 },
    ],
    4.5,
    [],
    0.32
  ),
  // 2: Bold arcade 2
  2: buildTrackLoop(
    [
      { x: -28, y: -43 },
      { x: 28, y: -43 },
      { x: 28, y: -26 },
      { x: -4, y: -26 },
      { x: 26, y: 6 },
      { x: 26, y: 28 },
      { x: 14, y: 43 },
      { x: -16, y: 43 },
      { x: -28, y: 28 },
      { x: -14, y: 18 },
      { x: -8, y: 27 },
      { x: 8, y: 27 },
      { x: 10, y: 12 },
      { x: -28, y: -25 },
    ],
    5.5,
    [],
    0.3
  ),
  // 3: Bold 3
  3: buildTrackLoop(
    [
      { x: -22, y: -43 },
      { x: 14, y: -43 },
      { x: 28, y: -28 },
      { x: 28, y: -8 },
      { x: 16, y: 0 },
      { x: 28, y: 8 },
      { x: 28, y: 28 },
      { x: 14, y: 43 },
      { x: -22, y: 43 },
      { x: -22, y: 26 },
      { x: 8, y: 26 },
      { x: 10, y: 10 },
      { x: -8, y: 10 },
      { x: -8, y: -8 },
      { x: 10, y: -8 },
      { x: 8, y: -26 },
      { x: -22, y: -26 },
    ],
    6,
    [],
    0.15
  ),
  // 4: Bold closed 4 with inner triangular hole
  4: buildTrackLoop(
    [
      { x: 2, y: -43 },
      { x: 20, y: -43 },
      { x: 20, y: -24 },
      { x: 30, y: -24 },
      { x: 30, y: -8 },
      { x: 20, y: -8 },
      { x: 20, y: 43 },
      { x: 0, y: 43 },
      { x: -30, y: -8 },
      { x: -30, y: -24 },
      { x: 2, y: -24 },
    ],
    5,
    [
      {
        vertices: [
          { x: 2, y: 16 },
          { x: 2, y: -8 },
          { x: -12, y: -8 },
        ],
        radius: 3,
      },
    ],
    0.45
  ),
  // 5: Bold 5
  5: buildTrackLoop(
    [
      { x: -26, y: -43 },
      { x: 14, y: -43 },
      { x: 28, y: -28 },
      { x: 28, y: -2 },
      { x: 14, y: 12 },
      { x: -8, y: 12 },
      { x: -8, y: 26 },
      { x: 24, y: 26 },
      { x: 24, y: 43 },
      { x: -25, y: 43 },
      { x: -25, y: -4 },
      { x: 8, y: -4 },
      { x: 10, y: -26 },
      { x: -26, y: -26 },
    ],
    6,
    [],
    0.22
  ),
  // 6: Bold 6 with bottom loop hole
  6: buildTrackLoop(
    [
      { x: -12, y: -43 },
      { x: 14, y: -43 },
      { x: 28, y: -28 },
      { x: 28, y: -2 },
      { x: 14, y: 12 },
      { x: -8, y: 12 },
      { x: -8, y: 26 },
      { x: 18, y: 26 },
      { x: 18, y: 43 },
      { x: -12, y: 43 },
      { x: -26, y: 28 },
      { x: -26, y: -28 },
    ],
    6.5,
    [
      {
        vertices: [
          { x: -8, y: -6 },
          { x: 10, y: -6 },
          { x: 10, y: -26 },
          { x: -8, y: -26 },
        ],
        radius: 5,
      },
    ],
    0.2
  ),
  // 7: Bold 7
  7: buildTrackLoop(
    [
      { x: -16, y: -43 },
      { x: 4, y: -43 },
      { x: 28, y: 26 },
      { x: 28, y: 43 },
      { x: -28, y: 43 },
      { x: -28, y: 25 },
      { x: 6, y: 25 },
    ],
    5.5,
    [],
    0.25
  ),
};

export function getTrackLength(mapNumber = 8): number {
  if (mapNumber === 8) return TRACK_LENGTH;
  return DIGIT_LOOPS[mapNumber]?.length ?? TRACK_LENGTH;
}

export function getStartS(mapNumber = 8): number {
  if (mapNumber === 8) return START_S;
  return DIGIT_LOOPS[mapNumber]?.startS ?? START_S;
}

export function wrapS(s: number, trackLength = TRACK_LENGTH): number {
  const m = s % trackLength;
  return m < 0 ? m + trackLength : m;
}

/**
 * Shortest signed arc-length delta from `fromS` to `toS` on the closed loop.
 */
export function signedDeltaS(fromS: number, toS: number, trackLength = TRACK_LENGTH): number {
  let d = wrapS(toS, trackLength) - wrapS(fromS, trackLength);
  if (d > trackLength * 0.5) d -= trackLength;
  if (d < -trackLength * 0.5) d += trackLength;
  return d;
}

function sampleTrack8(sInput: number): TrackSample {
  const s = wrapS(sInput, TRACK_LENGTH);

  let x = 0;
  let shapeY = 0;
  let tx = 0;
  let tShapeY = 0;
  let nx = 0;
  let nShapeY = 0;
  let curvature = 0;

  if (s < BOUNDARY_1) {
    const phi = -(Math.PI - THETA_JOIN) + s / R_LOBE;
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    x = D_LOBE + R_LOBE * c;
    shapeY = R_LOBE * sn;
    tx = -sn;
    tShapeY = c;
    nx = c;
    nShapeY = sn;
    curvature = 1 / R_LOBE;
  } else if (s < BOUNDARY_2) {
    const u = s - BOUNDARY_1;
    const psi = -THETA_JOIN - u / R_FILLET;
    const c = Math.cos(psi);
    const sn = Math.sin(psi);
    x = R_FILLET * c;
    shapeY = Y_FILLET + R_FILLET * sn;
    tx = sn;
    tShapeY = -c;
    nx = -c;
    nShapeY = -sn;
    curvature = -1 / R_FILLET;
  } else if (s < BOUNDARY_3) {
    const u = s - BOUNDARY_2;
    const phi = THETA_JOIN + u / R_LOBE;
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    x = -D_LOBE + R_LOBE * c;
    shapeY = R_LOBE * sn;
    tx = -sn;
    tShapeY = c;
    nx = c;
    nShapeY = sn;
    curvature = 1 / R_LOBE;
  } else {
    const u = s - BOUNDARY_3;
    const psi = Math.PI - THETA_JOIN - u / R_FILLET;
    const c = Math.cos(psi);
    const sn = Math.sin(psi);
    x = R_FILLET * c;
    shapeY = -Y_FILLET + R_FILLET * sn;
    tx = sn;
    tShapeY = -c;
    nx = -c;
    nShapeY = -sn;
    curvature = -1 / R_FILLET;
  }

  return {
    x,
    z: -shapeY,
    nx,
    nz: -nShapeY,
    tx,
    tz: -tShapeY,
    curvature,
  };
}

/**
 * Samples the continuous perimeter wall in XZ (lying flat horizontally) for `mapNumber` (8..0).
 */
export function sampleTrack(sInput: number, mapNumber = 8): TrackSample {
  if (mapNumber === 8) {
    return sampleTrack8(sInput);
  }
  const loop = DIGIT_LOOPS[mapNumber];
  if (!loop) {
    return sampleTrack8(sInput);
  }

  const s = wrapS(sInput, loop.length);
  const n = loop.samples.length;
  const fIdx = (s / loop.length) * n;
  const i0 = Math.floor(fIdx) % n;
  const i1 = (i0 + 1) % n;
  const t = fIdx - Math.floor(fIdx);

  const a = loop.samples[i0];
  const b = loop.samples[i1];

  const txRaw = a.tx + (b.tx - a.tx) * t;
  const tzRaw = a.tz + (b.tz - a.tz) * t;
  const tLen = Math.max(1e-8, Math.hypot(txRaw, tzRaw));
  const tx = txRaw / tLen;
  const tz = tzRaw / tLen;

  // In world XZ, shapeXY = (x, -z) -> outward normal in XZ is (-tz, tx)
  const nx = -tz;
  const nz = tx;

  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    nx,
    nz,
    tx,
    tz,
    curvature: 0,
  };
}

/**
 * Returns outer contour points in shapeXY coordinates (CCW winding for THREE.Shape).
 */
export function getOuterShapePoints(segments = 240, mapNumber = 8): Array<{ x: number; y: number }> {
  if (mapNumber !== 8 && DIGIT_LOOPS[mapNumber]) {
    const len = DIGIT_LOOPS[mapNumber].length;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < segments; i++) {
      const s = (i / segments) * len;
      const sample = sampleTrack(s, mapNumber);
      pts.push({ x: sample.x, y: -sample.z });
    }
    return pts;
  }

  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < segments; i++) {
    const s = (i / segments) * TRACK_LENGTH;
    const sample = sampleTrack8(s);
    pts.push({ x: sample.x, y: -sample.z });
  }
  return pts;
}

/**
 * Returns circular hole definitions for Map 8 (kept for compatibility).
 */
export function getHoleCircles(): Array<{ cx: number; cy: number; radius: number }> {
  return [
    { cx: D_LOBE, cy: 0, radius: R_HOLE },
    { cx: -D_LOBE, cy: 0, radius: R_HOLE },
  ];
}

/**
 * Returns polygon hole contours (CW winding in shapeXY) for maps 0..7.
 */
export function getMapHolePolygons(mapNumber: number): HoleDef[] {
  if (mapNumber === 8) return [];
  return DIGIT_LOOPS[mapNumber]?.holes ?? [];
}
