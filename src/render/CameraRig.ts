import * as THREE from 'three';
import { DROP_IN_DURATION } from '../core/constants';
import { getTrackLength, sampleTrack, wrapS } from '../core/track';
import type { GamePhase } from '../core/types';

export class CameraRig {
  private readonly pos = new THREE.Vector3(82, 26, 0);
  private readonly lookAtPos = new THREE.Vector3(50, 6, 0);
  private shakeIntensity = 0;
  private initialized = false;
  private prevPhase: GamePhase = 'menu';
  private phaseElapsed = 1;

  public triggerShake(amount: number): void {
    this.shakeIntensity = Math.min(1.2, this.shakeIntensity + amount);
  }

  public update(
    camera: THREE.PerspectiveCamera,
    phase: GamePhase,
    pelotonS: number,
    wallHeight: number,
    speed: number,
    dt: number,
    elapsed: number,
    phaseTimer = 0,
    mapNumber = 8
  ): void {
    if (phase !== this.prevPhase) {
      if (this.prevPhase === 'menu' && phase === 'drop_in') {
        this.phaseElapsed = 0;
      } else if (phase === 'menu') {
        this.phaseElapsed = 0;
      } else {
        this.phaseElapsed = 1;
      }
      this.prevPhase = phase;
    } else {
      this.phaseElapsed = Math.min(1, this.phaseElapsed + dt * 1.15);
    }

    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    if (phase === 'menu') {
      // Sweeping scenic orbit showcasing the 3D lying figure-8 with its two holes
      const angle = elapsed * 0.22;
      targetPos.set(Math.cos(angle) * 84, 52 + Math.sin(elapsed * 0.4) * 5, Math.sin(angle) * 74);
      targetLook.set(0, 4, 0);
    } else {
      const trackLength = getTrackLength(mapNumber);
      const sample = sampleTrack(pelotonS, mapNumber);
      const aheadSample = sampleTrack(wrapS(pelotonS + 14, trackLength), mapNumber);

      const portraitScale = camera.aspect < 1 ? 1.04 : 1;
      const racingOut = 19.5;
      const racingBack = 11.5;
      const racingUpY = Math.max(wallHeight * 0.68, 5.2) + 3.2;
      const racingLookY = Math.max(wallHeight * 0.5, 1.8);

      let rawOut = racingOut;
      let rawBack = racingBack;
      let upY = racingUpY;
      let lookY = racingLookY;

      if (phase === 'drop_in') {
        const t = 1 - Math.max(0, Math.min(1, phaseTimer / DROP_IN_DURATION));
        const ease = t * t * (3 - 2 * t);
        rawOut = 23.5 + (racingOut - 23.5) * ease;
        rawBack = 14.0 + (racingBack - 14.0) * ease;
        upY = wallHeight + 14.5 + (racingUpY - (wallHeight + 14.5)) * ease;
        lookY = wallHeight * 0.82 + (racingLookY - wallHeight * 0.82) * ease;
      } else if (phase === 'round_clear') {
        rawOut = 23.5;
        rawBack = 13.5;
        upY = wallHeight + 13;
        lookY = Math.max(wallHeight * 0.65, 2.2);
      }

      const outDist = rawOut * portraitScale;

      targetPos.set(
        sample.x + sample.nx * outDist - sample.tx * rawBack,
        upY,
        sample.z + sample.nz * outDist - sample.tz * rawBack
      );

      targetLook.set(
        aheadSample.x + aheadSample.nx * 1.4,
        lookY,
        aheadSample.z + aheadSample.nz * 1.4
      );
    }

    if (!this.initialized) {
      this.pos.copy(targetPos);
      this.lookAtPos.copy(targetLook);
      this.initialized = true;
    } else {
      const swoopRamp = 0.42 + 0.58 * (this.phaseElapsed * this.phaseElapsed * (3 - 2 * this.phaseElapsed));
      const basePosRate = phase === 'menu' ? 2.6 : 7.5 * swoopRamp;
      const baseLookRate = phase === 'menu' ? 2.8 : 9.5 * swoopRamp;
      const posSmooth = 1 - Math.exp(-dt * basePosRate);
      const lookSmooth = 1 - Math.exp(-dt * baseLookRate);
      this.pos.lerp(targetPos, posSmooth);
      this.lookAtPos.lerp(targetLook, lookSmooth);
    }

    // Subtle speed FOV kick + gentle portrait aspect framing boost (avoids fisheye on mobile)
    const portraitBoost = camera.aspect < 1 ? Math.min(10, (1 - camera.aspect) * 16) : 0;
    const baseFov = phase === 'menu' ? 50 : Math.min(68, 56 + Math.max(0, speed - 24) * 0.5);
    const targetFov = baseFov + portraitBoost;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();

    // Micro screen shake
    camera.position.copy(this.pos);
    if (this.shakeIntensity > 0.005) {
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-dt * 12);
    }

    camera.lookAt(this.lookAtPos);
  }
}
