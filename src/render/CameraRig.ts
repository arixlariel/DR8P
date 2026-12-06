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
  private readonly raycaster = new THREE.Raycaster();
  private readonly rayDir = new THREE.Vector3();
  private readonly runnerAnchor = new THREE.Vector3();
  private readonly probePos = new THREE.Vector3();
  private occlusionBoost = 0;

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
    mapNumber = 8,
    occluderMesh?: THREE.Object3D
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
      const racingUpY = Math.max(wallHeight * 0.72, 5.5) + 4.2;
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

      // Prevent the cake mesh from occluding the runners on tight inner curves (e.g. map 6, 8, 4)
      let neededBoost = 0;
      if (occluderMesh) {
        occluderMesh.updateMatrixWorld();
        this.runnerAnchor.set(
          sample.x + sample.nx * 1.15,
          Math.max(1.5, wallHeight * 0.55),
          sample.z + sample.nz * 1.15
        );
        for (const extraY of [0, 8, 16, 24, 32]) {
          this.probePos.set(targetPos.x, targetPos.y + extraY, targetPos.z);
          this.rayDir.subVectors(this.probePos, this.runnerAnchor);
          const dist = this.rayDir.length();
          if (dist < 0.1) break;
          this.rayDir.divideScalar(dist);
          this.raycaster.set(this.runnerAnchor, this.rayDir);
          this.raycaster.near = 0.2;
          this.raycaster.far = dist - 0.4;
          const hits = this.raycaster.intersectObject(occluderMesh, false);
          if (hits.length === 0) {
            neededBoost = extraY;
            break;
          }
          neededBoost = 34;
        }
      }

      const boostRate = neededBoost > this.occlusionBoost ? 14 : 4.2;
      this.occlusionBoost += (neededBoost - this.occlusionBoost) * (1 - Math.exp(-dt * boostRate));
      targetPos.y += this.occlusionBoost;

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
