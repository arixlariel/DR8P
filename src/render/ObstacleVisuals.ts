import * as THREE from 'three';
import { evaluateObstacleY } from '../core/obstacles';
import { sampleTrack } from '../core/track';
import type { ObstacleDef } from '../core/types';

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
    color: 0xf8f9fa,
    roughness: 0.2,
    metalness: 0.75,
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

  public rebuild(obstacles: ObstacleDef[], wallHeight: number, roundKey: string, mapNumber = 8): void {
    if (this.currentKey === roundKey) return;
    this.currentKey = roundKey;
    this.spawnProgress = 0;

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
