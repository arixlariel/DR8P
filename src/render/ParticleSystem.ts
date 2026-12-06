import * as THREE from 'three';
import { RUNNER_RADIUS } from '../core/constants';
import { sampleTrack } from '../core/track';
import type { SimEvent } from '../core/types';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export class ParticleSystem {
  public readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private readonly geo = new THREE.SphereGeometry(0.18, 6, 5);

  public emitFromEvents(events: SimEvent[], mapNumber = 8): void {
    for (const ev of events) {
      if (ev.type === 'grab' || ev.type === 'regrab') {
        this.spawnBurst(ev.s, ev.y, 0xffffff, ev.isHuman ? 8 : 3, 4.5, mapNumber);
      } else if (ev.type === 'launch') {
        this.spawnBurst(ev.s, ev.y, 0xffe066, ev.isHuman ? 10 : 4, 6.0, mapNumber);
      } else if (ev.type === 'eliminated') {
        this.spawnBurst(ev.s, ev.y, ev.color, ev.isHuman ? 18 : 7, 9.5, mapNumber);
      } else if (ev.type === 'round_clear' || ev.type === 'victory') {
        // Confetti shower at random s around peloton
        for (let i = 0; i < 24; i++) {
          const colors = [0xff4d6d, 0xffd166, 0x06d6a0, 0x00bbf9, 0x9b5de5];
          this.spawnBurst(
            Math.random() * 200,
            10 + Math.random() * 6,
            colors[i % colors.length],
            2,
            11,
            mapNumber
          );
        }
      }
    }
  }

  public spawnBurst(
    s: number,
    y: number,
    color: number,
    count: number,
    speedScale: number,
    mapNumber = 8
  ): void {
    if (this.particles.length > 220) return;
    const sample = sampleTrack(s, mapNumber);
    const originX = sample.x + sample.nx * (RUNNER_RADIUS + 0.3);
    const originZ = sample.z + sample.nz * (RUNNER_RADIUS + 0.3);

    const mat = new THREE.MeshBasicMaterial({ color });

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.set(originX, y, originZ);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speedScale;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vx: sample.nx * spd * 0.65 + Math.cos(a) * spd * 0.45,
        vy: (Math.random() - 0.15) * spd,
        vz: sample.nz * spd * 0.65 + Math.sin(a) * spd * 0.45,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.35,
        gravity: 16,
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const scale = Math.max(0.01, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(scale);
    }
  }
}
