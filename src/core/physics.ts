import {
  AIR_CLEARANCE_OFFSET,
  BOTTOM_DEATH_Y,
  CLIMB_ACCEL,
  GRAVITY_AIR,
  GRAVITY_WALL,
  MAX_CLIMB_VY,
  MAX_FALL_VY,
  RUNNER_RADIUS,
} from './constants';
import { evaluateObstacleY } from './obstacles';
import { TRACK_LENGTH, signedDeltaS, wrapS } from './track';
import type { EliminationReason, ObstacleDef, RunnerState } from './types';

export interface RunnerStepResult {
  grabbed: boolean;
  launchedParabola: boolean;
  regrabbed: boolean;
  eliminatedReason: EliminationReason | null;
}

export function stepRunner(
  runner: RunnerState,
  holdInput: boolean,
  dt: number,
  wallHeight: number,
  speed: number,
  obstacles: ObstacleDef[],
  simTime: number,
  graceTimer: number,
  trackLength = TRACK_LENGTH
): RunnerStepResult {
  const result: RunnerStepResult = {
    grabbed: false,
    launchedParabola: false,
    regrabbed: false,
    eliminatedReason: null,
  };

  runner.holdingInput = holdInput;
  // Relax squash-and-stretch back to 1
  runner.squashY += (1 - runner.squashY) * Math.min(1, dt * 12);

  if (runner.status === 'eliminated') {
    runner.elimTime += dt;
    runner.vy -= GRAVITY_AIR * dt;
    runner.y += runner.vy * dt;
    runner.outOffset += runner.outVel * dt;
    runner.tumbleRotX += dt * 7.5;
    runner.tumbleRotZ += dt * 5.2;
    const ds = speed * runner.speedFactor * 0.45 * dt;
    runner.s = wrapS(runner.s + ds, trackLength);
    return result;
  }

  // Advance along the perimeter
  const advance = speed * runner.speedFactor * dt;
  runner.s = wrapS(runner.s + advance, trackLength);
  runner.lapProgress += advance;
  if (runner.status === 'clinging' || runner.status === 'airborne') {
    runner.distanceTraveled += advance;
  }

  if (runner.status === 'dropping') {
    runner.vy = Math.max(-28, runner.vy - GRAVITY_AIR * 1.15 * dt);
    runner.y += runner.vy * dt;
    const grabY = wallHeight * 0.72;
    if (runner.y <= grabY) {
      runner.y = grabY;
      runner.vy = 0;
      runner.outOffset = 0;
      runner.outVel = 0;
      runner.status = 'clinging';
      runner.squashY = 0.68;
      result.grabbed = true;
    }
    return result;
  }

  if (runner.status === 'clinging') {
    if (graceTimer > 0) {
      // Brief post-drop stabilization so nobody drops into abyss frame 1
      const targetY = wallHeight * 0.62;
      if (holdInput) {
        runner.vy = Math.min(MAX_CLIMB_VY, runner.vy + (CLIMB_ACCEL - GRAVITY_WALL) * dt);
      } else {
        runner.vy += (targetY - runner.y) * 6 * dt;
        runner.vy *= Math.max(0, 1 - 6 * dt);
      }
      runner.y += runner.vy * dt;
    } else {
      if (holdInput) {
        const accel = runner.vy < 0 ? CLIMB_ACCEL * 1.45 - GRAVITY_WALL : CLIMB_ACCEL - GRAVITY_WALL;
        runner.vy = Math.min(MAX_CLIMB_VY, runner.vy + accel * dt);
      } else {
        runner.vy = Math.max(MAX_FALL_VY, runner.vy - GRAVITY_WALL * dt);
      }
      runner.y += runner.vy * dt;
    }

    // Smoothly pull any residual outOffset to 0 while clinging
    runner.outOffset = Math.max(0, runner.outOffset - 12 * dt);

    // Top-edge launch into airborne parabola!
    if (runner.y > wallHeight) {
      runner.status = 'airborne';
      runner.vy = Math.max(runner.vy * 0.92, 7.6);
      runner.outVel = 4.6;
      runner.squashY = 1.28;
      result.launchedParabola = true;
    } else if (runner.y < BOTTOM_DEATH_Y && graceTimer <= 0) {
      eliminateRunner(runner, 'abyss', result);
      return result;
    }
  } else if (runner.status === 'airborne') {
    // No wall grip in mid-air: pure parabolic gravity arc outward & downward
    runner.vy -= GRAVITY_AIR * dt;
    runner.y += runner.vy * dt;

    runner.outVel -= 10.5 * dt;
    runner.outOffset = Math.max(0, runner.outOffset + runner.outVel * dt);

    if (runner.y <= wallHeight && runner.vy < 0) {
      runner.y = wallHeight;
      // Retain landing momentum: holding the button catches ~48% better than freefall
      runner.vy = runner.vy * (holdInput ? 0.52 : 0.85);
      runner.outOffset = 0;
      runner.outVel = 0;
      runner.status = 'clinging';
      runner.squashY = 0.72;
      result.regrabbed = true;
    }
  }

  // Obstacle collisions (skipped during drop grace window or when high in an outward parabola arc)
  if (graceTimer <= 0 && runner.outOffset < AIR_CLEARANCE_OFFSET) {
    const rRadius = RUNNER_RADIUS * 0.82;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const ds = Math.abs(signedDeltaS(runner.s, obs.s, trackLength));
      if (ds <= obs.halfWidthS + rRadius) {
        const obsY = evaluateObstacleY(obs, simTime);
        if (Math.abs(runner.y - obsY) <= obs.halfHeightY + rRadius) {
          eliminateRunner(runner, 'obstacle', result);
          return result;
        }
      }
    }
  }

  return result;
}

function eliminateRunner(
  runner: RunnerState,
  reason: EliminationReason,
  result: RunnerStepResult
): void {
  runner.status = 'eliminated';
  runner.elimReason = reason;
  runner.elimTime = 0;
  runner.vy = reason === 'obstacle' ? 7.5 : -6.5;
  runner.outVel = reason === 'obstacle' ? 9.5 : 4.2;
  runner.squashY = 0.6;
  result.eliminatedReason = reason;
}
