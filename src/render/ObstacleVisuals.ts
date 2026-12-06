import * as THREE from 'three';
import { evaluateObstacleY } from '../core/obstacles';
import { PALETTES } from '../core/palettes';
import { sampleTrack } from '../core/track';
import type { ObstacleDef } from '../core/types';

function colorDistanceSq(a: number, b: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const dr = ar - br;
  const dg = ag - bg;
  const db = ab - bb;
  return dr * dr + dg * dg + db * db;
}

function pickContrastingColor(preferred: number, avoid: number[]): number {
  const minAllowedSq = 115 * 115;
  let minDistSq = Infinity;
  for (const a of avoid) {
    minDistSq = Math.min(minDistSq, colorDistanceSq(preferred, a));
  }
  if (minDistSq >= minAllowedSq) return preferred;

  const candidates = [0xff1744, 0x00e5ff, 0x76ff03, 0xd500f9, 0xffea00, 0xff6d00, 0x2b2d42];
  let best = candidates[0];
  let bestDist = -1;
  for (const c of candidates) {
    let d = Infinity;
    for (const a of avoid) {
      d = Math.min(d, colorDistanceSq(c, a));
    }
    if (d > bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

interface ObstacleMeshEntry {
  root: THREE.Group;
  mover: THREE.Group;
  spinner: THREE.Object3D | null;
  def: ObstacleDef;
}

export class ObstacleVisuals {
  public readonly group = new THREE.Group();
  private entries: ObstacleMeshEntry[] = [];
  private currentKey = '';
  private spawnProgress = 1;
  private lastSimTime = 0;

  private readonly railMat = new THREE.MeshStandardMaterial({
    color: 0x2b2d42,
    roughness: 0.4,
    metalness: 0.6,
  });
  private readonly sawMetalMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.25,
    metalness: 0.72,
  });
  private readonly sawCoreMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff004c,
    emissiveIntensity: 0.3,
    roughness: 0.3,
  });
  private readonly pistonMat = new THREE.MeshStandardMaterial({
    color: 0xffbe0b,
    roughness: 0.3,
    metalness: 0.1,
  });
  private readonly pistonStripeMat = new THREE.MeshStandardMaterial({
    color: 0x1d1e2c,
    roughness: 0.4,
  });
  private readonly bumperMat = new THREE.MeshStandardMaterial({
    color: 0xff4d6d,
    roughness: 0.3,
    emissive: 0xd90429,
    emissiveIntensity: 0.18,
  });
  private readonly laserMat = new THREE.MeshStandardMaterial({
    color: 0x00f5d4,
    emissive: 0x00f5d4,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  private readonly maceMat = new THREE.MeshStandardMaterial({
    color: 0x9b5de5,
    roughness: 0.25,
    metalness: 0.35,
  });
  private readonly spikeBarMat = new THREE.MeshStandardMaterial({
    color: 0xff7b00,
    roughness: 0.28,
    metalness: 0.25,
  });

  public rebuild(
    obstacles: ObstacleDef[],
    wallHeight: number,
    roundKey: string,
    mapNumber = 8,
    paletteIndex = 0
  ): void {
    if (this.currentKey === roundKey) return;
    this.currentKey = roundKey;
    this.spawnProgress = 0;

    const pal = PALETTES[paletteIndex % PALETTES.length];
    const avoid = [pal.topRim, pal.trackTop, pal.trackWall];
    this.sawCoreMat.color.setHex(pickContrastingColor(0xff2a6d, avoid));
    this.pistonMat.color.setHex(pickContrastingColor(0xffbe0b, avoid));
    this.bumperMat.color.setHex(pickContrastingColor(0xff4d6d, avoid));
    const laserHex = pickContrastingColor(0x00f5d4, avoid);
    this.laserMat.color.setHex(laserHex);
    this.laserMat.emissive.setHex(laserHex);
    this.maceMat.color.setHex(pickContrastingColor(0x9b5de5, avoid));
    this.spikeBarMat.color.setHex(pickContrastingColor(0xff7b00, avoid));

    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.entries = [];

    for (const obs of obstacles) {
      const sample = sampleTrack(obs.s, mapNumber);
      const root = new THREE.Group();
      root.position.set(sample.x, 0, sample.z);
      // Orient local +Z outward along normal (nx, nz), local +X along tangent
      root.rotation.y = Math.atan2(sample.nx, sample.nz);

      // Vertical guide rail mounted onto the wall for moving obstacles
      if (obs.amplitude > 0) {
        const railGeo = new THREE.CylinderGeometry(0.12, 0.12, Math.max(1.2, wallHeight - 0.3), 8);
        const rail = new THREE.Mesh(railGeo, this.railMat);
        rail.position.set(0, wallHeight * 0.5, 0.14);
        root.add(rail);
      }

      const mover = new THREE.Group();
      let spinner: THREE.Object3D | null = null;

      if (obs.kind === 'saw') {
        const sawGroup = new THREE.Group();
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(obs.halfHeightY, obs.halfHeightY, 0.24, 16),
          this.sawMetalMat
        );
        disc.rotation.x = Math.PI / 2;
        disc.castShadow = true;
        sawGroup.add(disc);

        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(obs.halfHeightY * 0.42, obs.halfHeightY * 0.42, 0.34, 12),
          this.sawCoreMat
        );
        core.rotation.x = Math.PI / 2;
        sawGroup.add(core);

        // Teeth around perimeter
        const toothGeo = new THREE.BoxGeometry(0.28, 0.28, 0.22);
        const teethCount = 8;
        for (let t = 0; t < teethCount; t++) {
          const a = (t / teethCount) * Math.PI * 2;
          const tooth = new THREE.Mesh(toothGeo, this.sawCoreMat);
          tooth.position.set(Math.cos(a) * obs.halfHeightY, Math.sin(a) * obs.halfHeightY, 0);
          tooth.rotation.z = a + Math.PI * 0.25;
          sawGroup.add(tooth);
        }

        sawGroup.position.set(0, 0, obs.protrusion * 0.62);
        mover.add(sawGroup);
        spinner = sawGroup;
      } else if (obs.kind === 'piston') {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(obs.halfWidthS * 2, obs.halfHeightY * 2, obs.protrusion * 1.15),
          this.pistonMat
        );
        block.position.set(0, 0, obs.protrusion * 0.52);
        block.castShadow = true;
        mover.add(block);

        const band = new THREE.Mesh(
          new THREE.BoxGeometry(obs.halfWidthS * 2.04, obs.halfHeightY * 0.55, obs.protrusion * 1.18),
          this.pistonStripeMat
        );
        band.position.copy(block.position);
        mover.add(band);
      } else if (obs.kind === 'laser') {
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(obs.halfHeightY * 0.65, obs.halfHeightY * 0.65, obs.halfWidthS * 2, 10),
          this.laserMat
        );
        beam.rotation.z = Math.PI / 2;
        beam.position.set(0, 0, obs.protrusion * 0.55);
        mover.add(beam);

        const capGeo = new THREE.BoxGeometry(0.45, obs.halfHeightY * 1.6, 0.7);
        const capL = new THREE.Mesh(capGeo, this.railMat);
        capL.position.set(-obs.halfWidthS, 0, obs.protrusion * 0.52);
        const capR = new THREE.Mesh(capGeo, this.railMat);
        capR.position.set(obs.halfWidthS, 0, obs.protrusion * 0.52);
        mover.add(capL, capR);
      } else if (obs.kind === 'pendulum') {
        const maceGroup = new THREE.Group();
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(obs.halfHeightY * 0.85, 14, 12),
          this.maceMat
        );
        ball.castShadow = true;
        maceGroup.add(ball);

        const spikeGeo = new THREE.ConeGeometry(0.18, 0.5, 6);
        const dirs = [
          [1, 0, 0],
          [-1, 0, 0],
          [0, 1, 0],
          [0, -1, 0],
          [0, 0, 1],
          [0, 0, -1],
        ];
        for (const [dx, dy, dz] of dirs) {
          const sp = new THREE.Mesh(spikeGeo, this.sawMetalMat);
          const r = obs.halfHeightY * 0.82;
          sp.position.set(dx * r, dy * r, dz * r);
          if (dx !== 0) sp.rotation.z = dx > 0 ? -Math.PI / 2 : Math.PI / 2;
          if (dy < 0) sp.rotation.z = Math.PI;
          if (dz !== 0) sp.rotation.x = dz > 0 ? Math.PI / 2 : -Math.PI / 2;
          maceGroup.add(sp);
        }
        maceGroup.position.set(0, 0, obs.protrusion * 0.62);
        mover.add(maceGroup);
        spinner = maceGroup;
      } else if (obs.kind === 'spike_bar') {
        const rollerGroup = new THREE.Group();
        const cyl = new THREE.Mesh(
          new THREE.CylinderGeometry(obs.halfHeightY * 0.65, obs.halfHeightY * 0.65, obs.halfWidthS * 1.9, 12),
          this.spikeBarMat
        );
        cyl.rotation.z = Math.PI / 2;
        cyl.castShadow = true;
        rollerGroup.add(cyl);

        const spikeGeo = new THREE.ConeGeometry(0.16, 0.45, 6);
        for (let k = -2; k <= 2; k++) {
          for (let a = 0; a < 4; a++) {
            const ang = (a / 4) * Math.PI * 2;
            const sp = new THREE.Mesh(spikeGeo, this.sawMetalMat);
            const r = obs.halfHeightY * 0.65;
            sp.position.set(k * (obs.halfWidthS * 0.36), Math.cos(ang) * r, Math.sin(ang) * r);
            sp.rotation.x = ang;
            rollerGroup.add(sp);
          }
        }
        rollerGroup.position.set(0, 0, obs.protrusion * 0.56);
        mover.add(rollerGroup);
        spinner = rollerGroup;
      } else {
        // Static bumper bar
        const bar = new THREE.Mesh(
          new THREE.CapsuleGeometry(obs.halfHeightY * 0.72, obs.halfWidthS * 1.45, 6, 10),
          this.bumperMat
        );
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, 0, obs.protrusion * 0.5);
        bar.castShadow = true;
        mover.add(bar);
      }

      root.scale.setScalar(0.01);
      root.add(mover);
      this.group.add(root);
      this.entries.push({ root, mover, spinner, def: obs });
    }
  }

  public update(simTime: number): void {
    const dt = Math.max(0, Math.min(0.05, simTime - this.lastSimTime));
    this.lastSimTime = simTime;
    if (this.spawnProgress < 1) {
      this.spawnProgress = Math.min(1, this.spawnProgress + dt * 2.4);
    }
    const t = this.spawnProgress;
    // Smooth easeOutBack for obstacle pop-in
    const c1 = 1.4;
    const c3 = c1 + 1;
    const scale = t >= 1 ? 1 : Math.max(0.01, 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2));

    for (const entry of this.entries) {
      entry.root.scale.setScalar(scale);
      entry.mover.position.y = evaluateObstacleY(entry.def, simTime);
      if (entry.spinner) {
        entry.spinner.rotation.z = simTime * 9.5;
      }
    }
  }
}
