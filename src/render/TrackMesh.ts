import * as THREE from 'three';
import { PALETTES } from '../core/palettes';
import {
  getHoleCircles,
  getMapHolePolygons,
  getOuterShapePoints,
  getStartS,
  getTrackLength,
  sampleTrack,
} from '../core/track';

export class TrackMesh {
  public readonly group = new THREE.Group();

  private readonly topMat: THREE.MeshStandardMaterial;
  private readonly wallMat: THREE.MeshStandardMaterial;
  private readonly topRimMat: THREE.MeshStandardMaterial;
  private readonly bottomMat: THREE.MeshStandardMaterial;
  private readonly checkerMat: THREE.MeshStandardMaterial;
  private readonly creamMat: THREE.MeshStandardMaterial;
  private readonly cherryMat: THREE.MeshStandardMaterial;
  private readonly stemMat: THREE.MeshStandardMaterial;
  private readonly sprinkleMat: THREE.MeshStandardMaterial;
  private readonly poleMat: THREE.MeshStandardMaterial;
  private readonly finialMat: THREE.MeshStandardMaterial;

  private readonly mapGroup = new THREE.Group();
  private readonly topDecorGroup = new THREE.Group();
  private readonly flagGroup = new THREE.Group();

  private bodyMesh!: THREE.Mesh;
  private topRimMesh!: THREE.Mesh;
  private bottomTrimMesh!: THREE.Mesh;
  private flagClothGeo: THREE.PlaneGeometry | null = null;
  private flagBasePositions: Float32Array | null = null;

  private currentMapNumber = -1;
  private currentHeight = 12;
  private targetTopColor = new THREE.Color(PALETTES[0].trackTop);
  private targetWallColor = new THREE.Color(PALETTES[0].trackWall);

  constructor() {
    this.topMat = new THREE.MeshStandardMaterial({
      color: PALETTES[0].trackTop,
      roughness: 0.26,
      metalness: 0.03,
    });

    const wallTexture = this.createCakeWallTexture();
    this.wallMat = new THREE.MeshStandardMaterial({
      color: PALETTES[0].trackWall,
      map: wallTexture,
      roughness: 0.52,
      metalness: 0.04,
    });

    this.topRimMat = new THREE.MeshStandardMaterial({
      color: 0xfff8f0,
      emissive: 0xfff0e0,
      emissiveIntensity: 0.22,
      roughness: 0.22,
    });

    const hazardTex = this.createHazardTexture();
    this.bottomMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.4,
      emissive: 0xff1e56,
      emissiveIntensity: 0.22,
    });

    const checkerTex = this.createCheckerTexture();
    this.checkerMat = new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    this.creamMat = new THREE.MeshStandardMaterial({
      color: 0xfffaf2,
      roughness: 0.25,
      metalness: 0.02,
    });

    this.cherryMat = new THREE.MeshStandardMaterial({
      color: 0xe6194b,
      roughness: 0.18,
      metalness: 0.08,
    });

    this.stemMat = new THREE.MeshStandardMaterial({
      color: 0x2ec44d,
      roughness: 0.4,
    });

    this.sprinkleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.05,
    });

    this.poleMat = new THREE.MeshStandardMaterial({
      color: 0xf8f9fa,
      roughness: 0.24,
      metalness: 0.35,
    });

    this.finialMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.22,
      metalness: 0.45,
    });

    this.group.add(this.mapGroup);
    this.mapGroup.add(this.topDecorGroup);
    this.topDecorGroup.add(this.flagGroup);

    this.setMapNumber(8);
    this.setWallHeight(12);
  }

  public setMapNumber(mapNumber: number): void {
    const clamped = Math.max(0, Math.min(8, Math.round(mapNumber)));
    if (this.currentMapNumber === clamped) return;
    this.currentMapNumber = clamped;

    this.clearMapGroup();
    this.buildCakeBody(clamped);
    this.buildCakeDecorations(clamped);
    this.buildFinishFlag(clamped);
    this.setWallHeight(this.currentHeight);
  }

  private clearMapGroup(): void {
    if (this.bodyMesh) {
      this.bodyMesh.geometry.dispose();
      this.mapGroup.remove(this.bodyMesh);
    }
    if (this.topRimMesh) {
      this.topRimMesh.geometry.dispose();
      this.mapGroup.remove(this.topRimMesh);
    }
    if (this.bottomTrimMesh) {
      this.bottomTrimMesh.geometry.dispose();
      this.mapGroup.remove(this.bottomTrimMesh);
    }

    // Dispose old topDecorGroup children (except flagGroup)
    for (let i = this.topDecorGroup.children.length - 1; i >= 0; i--) {
      const child = this.topDecorGroup.children[i];
      if (child === this.flagGroup) continue;
      if (child instanceof THREE.Mesh || child instanceof THREE.InstancedMesh) {
        child.geometry.dispose();
      }
      this.topDecorGroup.remove(child);
    }

    // Clear flagGroup
    for (let i = this.flagGroup.children.length - 1; i >= 0; i--) {
      const child = this.flagGroup.children[i];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      this.flagGroup.remove(child);
    }
    this.flagClothGeo = null;
    this.flagBasePositions = null;
  }

  private buildCakeBody(mapNumber: number): void {
    const shape = new THREE.Shape();
    const outerPts = getOuterShapePoints(260, mapNumber);
    shape.moveTo(outerPts[0].x, outerPts[0].y);
    for (let i = 1; i < outerPts.length; i++) {
      shape.lineTo(outerPts[i].x, outerPts[i].y);
    }
    shape.closePath();

    if (mapNumber === 8) {
      for (const h of getHoleCircles()) {
        const hole = new THREE.Path();
        hole.absarc(h.cx, h.cy, h.radius, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      }
    } else {
      for (const h of getMapHolePolygons(mapNumber)) {
        if (h.pts.length < 3) continue;
        const hole = new THREE.Path();
        hole.moveTo(h.pts[0].x, h.pts[0].y);
        for (let i = 1; i < h.pts.length; i++) {
          hole.lineTo(h.pts[i].x, h.pts[i].y);
        }
        hole.closePath();
        shape.holes.push(hole);
      }
    }

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: false,
      curveSegments: 28,
    });

    this.bodyMesh = new THREE.Mesh(extrudeGeo, [this.topMat, this.wallMat]);
    this.bodyMesh.rotation.x = -Math.PI / 2;
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.mapGroup.add(this.bodyMesh);

    const trackLen = getTrackLength(mapNumber);
    const rimPoints: THREE.Vector3[] = [];
    const rimSegs = 220;
    for (let i = 0; i <= rimSegs; i++) {
      const s = (i / rimSegs) * trackLen;
      const sample = sampleTrack(s, mapNumber);
      rimPoints.push(new THREE.Vector3(sample.x, 0, sample.z));
    }
    const rimCurve = new THREE.CatmullRomCurve3(rimPoints, true);

    const rimGeo = new THREE.TubeGeometry(rimCurve, 220, 0.4, 8, true);
    this.topRimMesh = new THREE.Mesh(rimGeo, this.topRimMat);
    this.mapGroup.add(this.topRimMesh);

    const bottomGeo = new THREE.TubeGeometry(rimCurve, 220, 0.34, 8, true);
    this.bottomTrimMesh = new THREE.Mesh(bottomGeo, this.bottomMat);
    this.bottomTrimMesh.position.y = 0.08;
    this.mapGroup.add(this.bottomTrimMesh);
  }

  private buildCakeDecorations(mapNumber: number): void {
    const trackLen = getTrackLength(mapNumber);
    const dummy = new THREE.Object3D();

    // 1. Piped cream dollops along the top frosting edge
    const dollopCount = Math.max(48, Math.round(trackLen / 3.8));
    const dollopGeo = new THREE.SphereGeometry(0.68, 10, 8);
    const dollopMesh = new THREE.InstancedMesh(dollopGeo, this.creamMat, dollopCount);
    dollopMesh.castShadow = true;
    dollopMesh.receiveShadow = true;

    for (let i = 0; i < dollopCount; i++) {
      const s = (i / dollopCount) * trackLen;
      const sample = sampleTrack(s, mapNumber);
      dummy.position.set(sample.x - sample.nx * 1.15, 0.24, sample.z - sample.nz * 1.15);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.1, 0.62, 1.1);
      dummy.updateMatrix();
      dollopMesh.setMatrixAt(i, dummy.matrix);
    }
    dollopMesh.instanceMatrix.needsUpdate = true;
    this.topDecorGroup.add(dollopMesh);

    // 2. Colorful candy sprinkles scattered on top frosting
    const sprinkleCount = 160;
    const sprinkleGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.65, 6);
    sprinkleGeo.rotateZ(Math.PI / 2);
    const sprinkleMesh = new THREE.InstancedMesh(sprinkleGeo, this.sprinkleMat, sprinkleCount);
    const sprinkleColors = [0xff4d6d, 0x00bbf9, 0xffd166, 0x06d6a0, 0x9b5de5, 0xffffff];
    const tmpColor = new THREE.Color();

    for (let i = 0; i < sprinkleCount; i++) {
      const s = ((i * 0.6180339887) % 1) * trackLen;
      const sample = sampleTrack(s, mapNumber);
      const inset = 2.3 + ((i * 37) % 100) * 0.042;
      dummy.position.set(sample.x - sample.nx * inset, 0.08, sample.z - sample.nz * inset);
      dummy.rotation.set(0, ((i * 73) % 360) * (Math.PI / 180), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sprinkleMesh.setMatrixAt(i, dummy.matrix);

      tmpColor.setHex(sprinkleColors[i % sprinkleColors.length]);
      sprinkleMesh.setColorAt(i, tmpColor);
    }
    sprinkleMesh.instanceMatrix.needsUpdate = true;
    if (sprinkleMesh.instanceColor) sprinkleMesh.instanceColor.needsUpdate = true;
    this.topDecorGroup.add(sprinkleMesh);

    // 3. Cherries on cream rosettes along the cake centerline
    const cherryCount = Math.max(8, Math.round(trackLen / 22));
    const cherryGeo = new THREE.SphereGeometry(0.72, 12, 10);
    const cherryMesh = new THREE.InstancedMesh(cherryGeo, this.cherryMat, cherryCount);
    cherryMesh.castShadow = true;

    const rosetteGeo = new THREE.SphereGeometry(0.95, 10, 8);
    const rosetteMesh = new THREE.InstancedMesh(rosetteGeo, this.creamMat, cherryCount);

    const stemGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.65, 6);
    const stemMesh = new THREE.InstancedMesh(stemGeo, this.stemMat, cherryCount);

    for (let i = 0; i < cherryCount; i++) {
      const s = ((i + 0.5) / cherryCount) * trackLen;
      const sample = sampleTrack(s, mapNumber);
      const inset = 4.6;
      const cx = sample.x - sample.nx * inset;
      const cz = sample.z - sample.nz * inset;

      dummy.position.set(cx, 0.25, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.1, 0.45, 1.1);
      dummy.updateMatrix();
      rosetteMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx, 0.85, cz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cherryMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(cx + 0.14, 1.55, cz);
      dummy.rotation.set(0, 0, -0.28);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stemMesh.setMatrixAt(i, dummy.matrix);
    }
    rosetteMesh.instanceMatrix.needsUpdate = true;
    cherryMesh.instanceMatrix.needsUpdate = true;
    stemMesh.instanceMatrix.needsUpdate = true;
    this.topDecorGroup.add(rosetteMesh, cherryMesh, stemMesh);
  }

  private buildFinishFlag(mapNumber: number): void {
    const startS = getStartS(mapNumber);
    const startSample = sampleTrack(startS, mapNumber);

    // Subtle checkered finish strip on the cake top edge
    const stripGeo = new THREE.BoxGeometry(0.95, 0.08, 5.4);
    const strip = new THREE.Mesh(stripGeo, this.checkerMat);
    strip.position.set(0, 0.04, -3.2);
    this.flagGroup.add(strip);

    // Bracket mounted right on the outer edge
    const bracketGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.6, 10);
    const bracket = new THREE.Mesh(bracketGeo, this.finialMat);
    bracket.position.set(0, 0.1, 0.1);
    this.flagGroup.add(bracket);

    // 45-degree angled assembly hanging outward (+Z) and downward/diagonal from the edge
    const angledRig = new THREE.Group();
    // Tilt 45° outward from vertical (hanging out over the abyss at 45°)
    angledRig.rotation.x = Math.PI * 0.25;
    this.flagGroup.add(angledRig);

    // Long flagpole extending at 45°
    const poleLen = 11.2;
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, poleLen, 10);
    const pole = new THREE.Mesh(poleGeo, this.poleMat);
    pole.position.set(0, poleLen * 0.5, 0);
    pole.castShadow = true;
    angledRig.add(pole);

    const finialGeo = new THREE.SphereGeometry(0.36, 12, 10);
    const finial = new THREE.Mesh(finialGeo, this.finialMat);
    finial.position.set(0, poleLen, 0);
    angledRig.add(finial);

    // Elongated waving checkered flag cloth hanging along the 45° pole
    const clothLen = 9.4;
    const clothWidth = 3.2;
    const segX = 24;
    const segY = 6;
    const clothGeo = new THREE.PlaneGeometry(clothWidth, clothLen, segX, segY);
    // Shift so x=0 is attached to the pole and cloth extends toward -X (trailing behind runners)
    clothGeo.translate(-clothWidth * 0.5, 0, 0);
    // Rotate around Y so cloth trails backward along -tangent (-X in local flagGroup)
    this.flagClothGeo = clothGeo;
    this.flagBasePositions = new Float32Array(clothGeo.attributes.position.array);

    const cloth = new THREE.Mesh(clothGeo, this.checkerMat);
    cloth.position.set(0, poleLen - clothLen * 0.5 - 0.35, 0);
    cloth.castShadow = true;
    angledRig.add(cloth);

    // Position right at the outer edge (startSample.x, currentHeight, startSample.z)
    // Local +Z = outward normal (nx, nz), local +X = forward tangent (tx, tz)
    this.flagGroup.position.set(startSample.x, 0, startSample.z);
    this.flagGroup.rotation.y = Math.atan2(startSample.nx, startSample.nz);
  }

  private animateFlag(elapsed: number): void {
    if (!this.flagClothGeo || !this.flagBasePositions) return;
    const pos = this.flagClothGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = this.flagBasePositions;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const bx = base[i3];
      const by = base[i3 + 1];
      // Distance from the pole (bx goes from 0 down to -clothWidth)
      const distFromPole = Math.abs(bx);
      const waveFactor = Math.min(1, distFromPole / 3.2);
      const wave =
        Math.sin(elapsed * 6.5 - distFromPole * 1.9 + by * 0.55) * 0.42 * waveFactor +
        Math.cos(elapsed * 4.2 + by * 0.9) * 0.14 * waveFactor;
      arr[i3 + 2] = base[i3 + 2] + wave;
    }
    pos.needsUpdate = true;
    this.flagClothGeo.computeVertexNormals();
  }

  private createCakeWallTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Sponge cake base (bright so palette tints cleanly)
    ctx.fillStyle = '#fff5e6';
    ctx.fillRect(0, 0, 256, 256);

    // Cake layers + creamy/berry filling stripes
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(0, 0, 256, 36);

    // Frosting drip scallops along the top edge
    ctx.fillStyle = '#ffffff';
    for (let x = 0; x < 256; x += 32) {
      ctx.beginPath();
      ctx.arc(x + 16, 22, 16, 0, Math.PI, false);
      ctx.fill();
    }

    // Middle cream & jam filling bands
    ctx.fillStyle = 'rgba(255, 240, 245, 0.72)';
    ctx.fillRect(0, 88, 256, 20);
    ctx.fillStyle = 'rgba(255, 110, 145, 0.35)';
    ctx.fillRect(0, 108, 256, 10);

    ctx.fillStyle = 'rgba(255, 240, 245, 0.72)';
    ctx.fillRect(0, 174, 256, 20);
    ctx.fillStyle = 'rgba(255, 110, 145, 0.35)';
    ctx.fillRect(0, 194, 256, 10);

    // Subtle sponge crumb texture
    ctx.fillStyle = 'rgba(180, 120, 70, 0.14)';
    for (let i = 0; i < 120; i++) {
      const cx = (i * 53) % 256;
      const cy = 44 + ((i * 97) % 184);
      ctx.fillRect(cx, cy, 4, 3);
    }

    // Bottom danger fade
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(0, 234, 256, 22);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(0.24, 1);
    return tex;
  }

  private createHazardTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ff1e56';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#ffd166';
    for (let x = -64; x < 192; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 16, 64);
      ctx.lineTo(x + 48, 0);
      ctx.lineTo(x + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 1);
    return tex;
  }

  private createCheckerTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const size = 16;
    for (let y = 0; y < 128; y += size) {
      for (let x = 0; x < 256; x += size) {
        const dark = ((x / size + y / size) & 1) === 0;
        ctx.fillStyle = dark ? '#1d1e2c' : '#ffffff';
        ctx.fillRect(x, y, size, size);
      }
    }
    return new THREE.CanvasTexture(canvas);
  }

  public setPalette(paletteIndex: number): void {
    const pal = PALETTES[paletteIndex % PALETTES.length];
    this.targetTopColor.setHex(pal.trackTop);
    this.targetWallColor.setHex(pal.trackWall);
  }

  public setWallHeight(height: number): void {
    this.currentHeight = height;
    this.bodyMesh.scale.z = Math.max(0.5, height);
    this.topRimMesh.position.y = height;
    this.topDecorGroup.position.y = height;
  }

  public getBodyMesh(): THREE.Mesh {
    return this.bodyMesh;
  }

  public update(dt: number, wallHeight: number, elapsed = 0): void {
    this.setWallHeight(wallHeight);
    this.animateFlag(elapsed);
    const blend = Math.min(1, dt * 3.5);
    this.topMat.color.lerp(this.targetTopColor, blend);
    this.wallMat.color.lerp(this.targetWallColor, blend);
  }
}
