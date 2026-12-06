import * as THREE from 'three';
import { sampleTrack, wrapS } from '../core/track';
import type { GamePhase } from '../core/types';

export class CameraRig {
  private readonly pos = new THREE.Vector3(82, 26, 0);
  private readonly lookAtPos = new THREE.Vector3(50, 6, 0);
  private shakeIntensity = 0;
  private initialized = false;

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
    elapsed: number
  ): void {
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();

    if (phase === 'menu') {
      // Sweeping scenic orbit showcasing the 3D lying figure-8 with its two holes
      const angle = elapsed * 0.22;
      targetPos.set(Math.cos(angle) * 84, 52 + Math.sin(elapsed * 0.4) * 5, Math.sin(angle) * 74);
      targetLook.set(0, 4, 0);
    } else {
      const sample = sampleTrack(pelotonS);
      const aheadSample = sampleTrack(wrapS(pelotonS + 14));

      const portraitScale = camera.aspect < 1 ? 0.9 : 1;
      const outDist = (phase === 'drop_in' ? 23 : phase === 'round_clear' ? 25 : 19.5) * portraitScale;
      const backDist = phase === 'drop_in' ? 14 : 11.5;
      const upY =
        phase === 'drop_in'
          ? wallHeight + 16
          : phase === 'round_clear'
            ? wallHeight + 13
            : Math.max(wallHeight * 0.68, 5.2) + 3.2;

      targetPos.set(
        sample.x + sample.nx * outDist - sample.tx * backDist,
        upY,
        sample.z + sample.nz * outDist - sample.tz * backDist
      );

      const lookY =
        phase === 'drop_in' ? wallHeight * 0.85 : Math.max(wallHeight * 0.5, 1.8);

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
      const posSmooth = 1 - Math.exp(-dt * (phase === 'menu' ? 3 : 7.5));
      const lookSmooth = 1 - Math.exp(-dt * (phase === 'menu' ? 3 : 9.5));
      this.pos.lerp(targetPos, posSmooth);
      this.lookAtPos.lerp(targetLook, lookSmooth);
    }

    // Subtle speed FOV kick + portrait aspect framing boost
    const portraitBoost = camera.aspect < 1 ? Math.min(18, (1 - camera.aspect) * 28) : 0;
    const baseFov = phase === 'menu' ? 50 : Math.min(70, 56 + Math.max(0, speed - 24) * 0.55);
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
