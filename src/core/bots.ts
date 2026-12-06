import { evaluateObstacleY } from './obstacles';
import { signedDeltaS } from './track';
import type { ObstacleDef, RunnerState } from './types';

/**
 * Computes AI hold input for a bot runner.
 * Looks ahead for the nearest obstacle, picks the safest lane (under, over, or parabola),
 * and introduces realistic skill variation so rounds naturally thin out the pack.
 */
export function computeBotInput(
  bot: RunnerState,
  wallHeight: number,
  speed: number,
  obstacles: ObstacleDef[],
  simTime: number,
  dt: number
): boolean {
  if (bot.status === 'eliminated' || bot.status === 'dropping') {
    return false;
  }

  bot.aiDecisionTimer -= dt;
  if (bot.aiDecisionTimer > 0) {
    return bot.aiCachedHold;
  }
  bot.aiDecisionTimer = 0.045 + (1 - bot.aiSkill) * 0.065;

  const mySpeed = speed * bot.speedFactor;
  let targetY = wallHeight * bot.aiHeightPref;

  // Find closest obstacle ahead within lookahead window (needs ~1.1-1.5s to climb/drop safely)
  let nearestObs: ObstacleDef | null = null;
  let nearestDist = Infinity;
  const lookAheadDist = mySpeed * (1.0 + bot.aiSkill * 0.45);

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const ds = signedDeltaS(bot.s, obs.s);
    if (ds > -0.5 && ds < lookAheadDist && ds < nearestDist) {
      nearestDist = ds;
      nearestObs = obs;
    }
  }

  if (nearestObs) {
    const timeToHit = Math.max(0, nearestDist / mySpeed);
    const futureObsY = evaluateObstacleY(nearestObs, simTime + timeToHit);
    const safeClear = nearestObs.halfHeightY + 1.25;

    const topClearY = futureObsY + safeClear;
    const bottomClearY = futureObsY - safeClear;

    const canGoUnder = bottomClearY >= 0.75;
    const canGoOverOnWall = topClearY <= wallHeight - 0.35;

    if (canGoUnder && canGoOverOnWall) {
      targetY =
        Math.abs(bot.y - topClearY) <= Math.abs(bot.y - bottomClearY) ? topClearY : bottomClearY;
    } else if (canGoOverOnWall) {
      targetY = topClearY;
    } else if (canGoUnder) {
      targetY = bottomClearY;
    } else {
      // Thin wall: skilled bots intentionally launch a parabola over the top!
      targetY = bot.aiSkill > 0.68 ? wallHeight + 1.15 : wallHeight * 0.78;
    }
  }

  // Clamp safe wall bounds unless aiming for parabola
  if (targetY < 0.85) targetY = 0.85;

  // Imperfect perception based on aiSkill
  const noise = (1 - bot.aiSkill) * 0.7 * Math.sin(simTime * 3.7 + bot.aiHeightPref * 10);
  const desiredY = targetY + noise;

  // Predictive PD-like hold decision accounting for current vy
  const projectedY = bot.y + bot.vy * 0.18;
  const hold = projectedY < desiredY;

  bot.aiCachedHold = hold;
  return hold;
}
