import { D_LOBE, R_FILLET, R_HOLE, R_LOBE } from './constants';
import type { TrackSample } from './types';

// Distance from origin to each waist fillet center along Z/Y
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

// Start at the outer apex of the Right Lobe (+X, 0)
export const START_S = L_LOBE * 0.5;

export function wrapS(s: number): number {
  const m = s % TRACK_LENGTH;
  return m < 0 ? m + TRACK_LENGTH : m;
}

/**
 * Shortest signed arc-length delta from `fromS` to `toS` on the closed loop.
 */
export function signedDeltaS(fromS: number, toS: number): number {
  let d = wrapS(toS) - wrapS(fromS);
  if (d > TRACK_LENGTH * 0.5) d -= TRACK_LENGTH;
  if (d < -TRACK_LENGTH * 0.5) d += TRACK_LENGTH;
  return d;
}

/**
 * Samples the continuous figure-8 outer perimeter wall in XZ (lying flat horizontally).
 * Coordinates use shapeXY = (x, -z) rotated -PI/2 around X so world = (x, extrudeY, z).
 */
export function sampleTrack(sInput: number): TrackSample {
  const s = wrapS(sInput);

  let x = 0;
  let shapeY = 0;
  let tx = 0;
  let tShapeY = 0;
  let nx = 0;
  let nShapeY = 0;
  let curvature = 0;

  if (s < BOUNDARY_1) {
    // Arc 1: Right lobe around (+D_LOBE, 0), sweeping CCW in shapeXY from -(PI - theta) to +(PI - theta)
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
    // Arc 2: Top waist fillet around (0, +Y_FILLET), sweeping CW in shapeXY from -theta to -(PI - theta)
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
    // Arc 3: Left lobe around (-D_LOBE, 0), sweeping CCW in shapeXY from +theta to (2*PI - theta)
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
    // Arc 4: Bottom waist fillet around (0, -Y_FILLET), sweeping CW in shapeXY from (PI - theta) to +theta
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
 * Returns outer contour points in shapeXY coordinates (CCW winding for THREE.Shape).
 */
export function getOuterShapePoints(segments = 240): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < segments; i++) {
    const s = (i / segments) * TRACK_LENGTH;
    const sample = sampleTrack(s);
    pts.push({ x: sample.x, y: -sample.z });
  }
  return pts;
}

/**
 * Returns the two circular hole definitions in shapeXY coordinates.
 */
export function getHoleCircles(): Array<{ cx: number; cy: number; radius: number }> {
  return [
    { cx: D_LOBE, cy: 0, radius: R_HOLE },
    { cx: -D_LOBE, cy: 0, radius: R_HOLE },
  ];
}
