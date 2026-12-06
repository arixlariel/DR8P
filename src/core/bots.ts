import { evaluateObstacleY } from './obstacles';
import { TRACK_LENGTH, signedDeltaS } from './track';
import type { ObstacleDef, RunnerState } from './types';

/**
 * Computes lively, expressive AI input for a bot runner.
 * - Each bot follows a distinct cruising style (surfer, hopper, lowrider, weaver) and rides inertia
 *   in waves rather than a flat line.
 * - Bots deliberately use top-edge airborne parabolas to vault obstacles or show off on clear stretches.
 * - Overall bot tenacity adapts to the player's `bestRound`: default pace thins bots around R3-R4,
 *   scaling up smoothly as `bestRound` climbs.
 */
export function computeBotInput(
  bot: RunnerState,
  wallHeight: number,
  speed: number,
  obstacles: ObstacleDef[],
  simTime: number,
  dt: number,
  round = 1,
  bestRound = 8,
  trackLength = TRACK_LENGTH
): boolean {
  if (bot.status === 'eliminated' || bot.status === 'dropping') {
    return false;
  }

  // Adaptive boost: scales from 0 (best map >= 6) up to 1 (best map === 0)
  const bestInternalRound = 9 - Math.max(0, Math.min(8, bestRound));
  const adaptive = Math.min(1, Math.max(0, bestInternalRound - 3) / 6);
  const tierBoost =
    bot.aiTier === 'rookie'
      ? adaptive * 0.22
      : bot.aiTier === 'mid'
        ? adaptive * 0.18
        : adaptive * 0.055;
  const effectiveSkill = Math.min(0.985, bot.aiSkill + tierBoost);

  // Timers tick smoothly every frame
  if (bot.aiPlayfulHopTimer > 0) {
    bot.aiPlayfulHopTimer = Math.max(0, bot.aiPlayfulHopTimer - dt);
  }
  if (bot.aiLapseDuration > 0) {
    bot.aiLapseDuration = Math.max(0, bot.aiLapseDuration - dt);
  } else {
    bot.aiLapseTimer -= dt;
    if (bot.aiLapseTimer <= 0) {
      // Higher round & lower skill increase chance of a brief human-like misread
      const lapseChance = Math.max(0.04, (1 - effectiveSkill) * 0.42 + (round - 1) * 0.065);
      if (Math.random() < lapseChance * 0.4) {
        bot.aiLapseDuration = 0.12 + (1 - effectiveSkill) * 0.2;
      }
      bot.aiLapseTimer = 2.4 + Math.random() * 2.5;
    }
  }

  // While airborne, skilled bots hold input on descent to cushion landing momentum
  if (bot.status === 'airborne') {
    if (bot.vy < -1.5 && effectiveSkill > 0.55) {
      bot.aiCachedHold = true;
      return true;
    }
    bot.aiCachedHold = false;
    return false;
  }

  bot.aiDecisionTimer -= dt;
  if (bot.aiDecisionTimer > 0) {
    return bot.aiCachedHold;
  }
  bot.aiDecisionTimer = 0.04 + (1 - effectiveSkill) * 0.055;

  const mySpeed = speed * bot.speedFactor;

  // Dynamic wave-surfing base target (no robotic flat line!)
  const styleBase =
    bot.aiStyle === 'surfer'
      ? 0.66
      : bot.aiStyle === 'hopper'
        ? 0.72
        : bot.aiStyle === 'lowrider'
          ? 0.34
          : 0.52;
  const wave =
    Math.sin(simTime * bot.aiWanderFreq + bot.aiWanderPhase) * bot.aiWanderAmp * wallHeight;
  let targetY = wallHeight * styleBase + wave;

  // Find closest obstacle ahead within lookahead window
  let nearestObs: ObstacleDef | null = null;
  let nearestDist = Infinity;
  const lookAheadDist = mySpeed * (0.95 + effectiveSkill * 0.52);

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const ds = signedDeltaS(bot.s, obs.s, trackLength);
    if (ds > -0.4 && ds < lookAheadDist && ds < nearestDist) {
      nearestDist = ds;
      nearestObs = obs;
    }
  }

  // Trigger playful parabola hops on clear stretches (evaluated on decision cadence)
  if (!nearestObs || nearestDist > mySpeed * 1.35) {
    if (
      bot.aiPlayfulHopTimer <= 0 &&
      (bot.aiStyle === 'hopper' || (bot.aiStyle === 'surfer' && Math.random() < 0.15)) &&
      Math.random() < (bot.aiStyle === 'hopper' ? 0.032 : 0.012)
    ) {
      bot.aiPlayfulHopTimer = 0.48;
    }
  }

  if (bot.aiPlayfulHopTimer > 0 && (!nearestObs || nearestDist > mySpeed * 0.85)) {
    // Climb deliberately over the top rim for a fun parabola!
    targetY = wallHeight + 1.35;
  } else if (nearestObs) {
    const timeToHit = Math.max(0, (nearestDist - nearestObs.halfWidthS * 0.5) / mySpeed);
    const futureObsY = evaluateObstacleY(nearestObs, simTime + timeToHit);
    const safeClear = nearestObs.halfHeightY + 1.45;

    const topClearY = futureObsY + safeClear;
    const bottomClearY = futureObsY - safeClear;

    const canGoUnder = bottomClearY >= 0.85;
    const canGoOverOnWall = topClearY <= wallHeight - 0.35;
    const predictedY = bot.y + bot.vy * 0.12;

    // Style bias: lowriders love ducking under, hoppers/surfers love going over or vaulting
    if (canGoUnder && canGoOverOnWall) {
      if (bot.aiStyle === 'lowrider' && bottomClearY >= 1.0) {
        targetY = bottomClearY;
      } else if (bot.aiStyle === 'hopper' && topClearY > wallHeight * 0.68 && nearestDist < mySpeed * 0.68) {
        targetY = wallHeight + 1.25; // Parabola vault!
      } else {
        targetY =
          Math.abs(predictedY - topClearY) <= Math.abs(predictedY - bottomClearY)
            ? topClearY
            : bottomClearY;
      }
    } else if (canGoOverOnWall) {
      targetY = topClearY;
    } else if (canGoUnder) {
      if ((bot.aiStyle === 'hopper' || effectiveSkill > 0.82) && bot.y > wallHeight * 0.58 && Math.random() < 0.25) {
        targetY = wallHeight + 1.25;
      } else {
        targetY = bottomClearY;
      }
    } else {
      // Thin wall: skilled/hopper bots vault over via parabola!
      targetY = effectiveSkill > 0.54 ? wallHeight + 1.25 : wallHeight * 0.76;
    }
  }

  // Clamp bottom safety margin so cruising waves never casually fall off
  if (targetY < 0.85) targetY = 0.85;

  // Brief human-like lapse: momentarily drift or react slightly off-target
  if (bot.aiLapseDuration > 0) {
    const lapseDir = Math.sin(bot.aiWanderPhase * 3 + simTime * 2) >= 0 ? 1 : -1;
    targetY += lapseDir * (1.2 + (1 - effectiveSkill) * 1.4);
  }

  const jitter = (1 - effectiveSkill) * 0.55 * Math.sin(simTime * 4.3 + bot.aiWanderPhase);
  const desiredY = targetY + jitter;

  // Predictive inertia hold decision
  const projectedY = bot.y + bot.vy * 0.17;
  const hold = projectedY < desiredY;

  bot.aiCachedHold = hold;
  return hold;
}
