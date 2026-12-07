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
  private flagClothGeo: THREE.BufferGeometry | null = null;
  private flagBasePositions: Float32Array | null = null;
  private flagPinWeights: Float32Array | null = null;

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
    this.flagPinWeights = null;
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

  private isPointInPolygon(x: number, y: number, pts: Array<{ x: number; y: number }>): boolean {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x;
      const yi = pts[i].y;
      const xj = pts[j].x;
      const yj = pts[j].y;
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  private sampleInteriorCakePoints(mapNumber: number, step: number, seedOffset: number): Array<{ x: number; z: number }> {
    const outerPts = getOuterShapePoints(140, mapNumber);
    const holeCircles = mapNumber === 8 ? getHoleCircles() : [];
    const holePolys = mapNumber !== 8 ? getMapHolePolygons(mapNumber) : [];

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of outerPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const result: Array<{ x: number; z: number }> = [];
    let idx = 0;
    for (let gx = minX + 2.2; gx <= maxX - 2.2; gx += step) {
      for (let gy = minY + 2.2; gy <= maxY - 2.2; gy += step) {
        idx++;
        const jx = gx + ((((idx * 37 + seedOffset) % 100) / 100) - 0.5) * step * 0.7;
        const jy = gy + ((((idx * 73 + seedOffset) % 100) / 100) - 0.5) * step * 0.7;

        if (!this.isPointInPolygon(jx, jy, outerPts)) continue;

        let inHole = false;
        for (const hc of holeCircles) {
          if (Math.hypot(jx - hc.cx, jy - hc.cy) <= hc.radius + 1.6) {
            inHole = true;
            break;
          }
        }
        if (inHole) continue;

        for (const hp of holePolys) {
          if (this.isPointInPolygon(jx, jy, hp.pts)) {
            inHole = true;
            break;
          }
        }
        if (inHole) continue;

        // Also ensure slight inset from outer boundary so decorations stay cleanly on top
        let nearEdge = false;
        for (let k = 0; k < outerPts.length; k += 2) {
          if (Math.hypot(jx - outerPts[k].x, jy - outerPts[k].y) < 2.0) {
            nearEdge = true;
            break;
          }
        }
        if (nearEdge) continue;

        result.push({ x: jx, z: -jy });
      }
    }
    return result;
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

    // 2. Colorful candy sprinkles across the entire interior top frosting
    const interiorSprinklePts = this.sampleInteriorCakePoints(mapNumber, 4.4, 17);
    const sprinkleCount = interiorSprinklePts.length;
    const sprinkleColors = [0xff4d6d, 0x00bbf9, 0xffd166, 0x06d6a0, 0x9b5de5, 0xffffff];
    const tmpColor = new THREE.Color();

    if (sprinkleCount > 0) {
      const sprinkleGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.72, 6);
      sprinkleGeo.rotateZ(Math.PI / 2);
      const sprinkleMesh = new THREE.InstancedMesh(sprinkleGeo, this.sprinkleMat, sprinkleCount);

      for (let i = 0; i < sprinkleCount; i++) {
        const pt = interiorSprinklePts[i];
        dummy.position.set(pt.x, 0.08, pt.z);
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
    }

    // 3. Interior cherries on cream rosettes & colorful candy pearls across the cake top
    const interiorFeaturePts = this.sampleInteriorCakePoints(mapNumber, 11.5, 91);
    const cherryPts: Array<{ x: number; z: number }> = [];
    const candyPts: Array<{ x: number; z: number }> = [];
    interiorFeaturePts.forEach((pt, idx) => {
      if (idx % 2 === 0) cherryPts.push(pt);
      else candyPts.push(pt);
    });

    if (cherryPts.length > 0) {
      const cherryGeo = new THREE.SphereGeometry(0.72, 12, 10);
      const cherryMesh = new THREE.InstancedMesh(cherryGeo, this.cherryMat, cherryPts.length);
      cherryMesh.castShadow = true;

      const rosetteGeo = new THREE.SphereGeometry(0.95, 10, 8);
      const rosetteMesh = new THREE.InstancedMesh(rosetteGeo, this.creamMat, cherryPts.length);

      const stemGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.65, 6);
      const stemMesh = new THREE.InstancedMesh(stemGeo, this.stemMat, cherryPts.length);

      for (let i = 0; i < cherryPts.length; i++) {
        const pt = cherryPts[i];

        dummy.position.set(pt.x, 0.25, pt.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.1, 0.45, 1.1);
        dummy.updateMatrix();
        rosetteMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(pt.x, 0.85, pt.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        cherryMesh.setMatrixAt(i, dummy.matrix);

        dummy.position.set(pt.x + 0.14, 1.55, pt.z);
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

    if (candyPts.length > 0) {
      const candyGeo = new THREE.SphereGeometry(0.55, 10, 8);
      const candyMesh = new THREE.InstancedMesh(candyGeo, this.sprinkleMat, candyPts.length);
      candyMesh.castShadow = true;
      for (let i = 0; i < candyPts.length; i++) {
        const pt = candyPts[i];
        dummy.position.set(pt.x, 0.28, pt.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.15, 0.65, 1.15);
        dummy.updateMatrix();
        candyMesh.setMatrixAt(i, dummy.matrix);

        tmpColor.setHex(sprinkleColors[(i + 2) % sprinkleColors.length]);
        candyMesh.setColorAt(i, tmpColor);
      }
      candyMesh.instanceMatrix.needsUpdate = true;
      if (candyMesh.instanceColor) candyMesh.instanceColor.needsUpdate = true;
      this.topDecorGroup.add(candyMesh);
    }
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

    // 45-degree angled assembly hanging outward (+Z) over the abyss
    const angledRig = new THREE.Group();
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

    // Natural gravity-draped finish flag sewn directly along the upper 45° flagpole,
    // hanging straight DOWN (-Y) in the EXACT same vertical plane (x = 0) as the flagpole!
    const poleStart = 3.0;
    const poleEnd = poleLen - 0.35;
    const clothDrop = 4.4;
    const segU = 24;
    const segV = 14;
    const vertCount = (segU + 1) * (segV + 1);

    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const pinWeights = new Float32Array(vertCount);
    const indices: number[] = [];

    const cos45 = Math.cos(Math.PI * 0.25);
    const sin45 = Math.sin(Math.PI * 0.25);

    let vi = 0;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV; // 0 = top edge sewn to the 45° pole, 1 = free bottom edge
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU; // 0 = lower attachment on pole, 1 = near pole finial
        const s = poleStart + u * (poleEnd - poleStart);
        const yTop = s * cos45;
        const zTop = s * sin45;
        const y = yTop - v * clothDrop;
        const z = zTop;

        positions[vi * 3] = 0;
        positions[vi * 3 + 1] = y;
        positions[vi * 3 + 2] = z;

        // World-proportional planar UVs matching 256×128 (2:1) checker texture -> crisp un-stretched square checkers!
        uvs[vi * 2] = z / (clothDrop * 2);
        uvs[vi * 2 + 1] = y / clothDrop;

        pinWeights[vi] = v;
        vi++;
      }
    }

    const rowStride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * rowStride + iu;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const clothGeo = new THREE.BufferGeometry();
    clothGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    clothGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    clothGeo.setIndex(indices);
    clothGeo.computeVertexNormals();

    this.flagClothGeo = clothGeo;
    this.flagBasePositions = new Float32Array(positions);
    this.flagPinWeights = pinWeights;

    const cloth = new THREE.Mesh(clothGeo, this.checkerMat);
    cloth.castShadow = true;
    this.flagGroup.add(cloth);

    // Position right at the outer edge (startSample.x, currentHeight, startSample.z)
    // Local +Z = outward normal (nx, nz), local +X = forward tangent (tx, tz)
    this.flagGroup.position.set(startSample.x, 0, startSample.z);
    this.flagGroup.rotation.y = Math.atan2(startSample.nx, startSample.nz);
  }

  private animateFlag(elapsed: number): void {
    if (!this.flagClothGeo || !this.flagBasePositions || !this.flagPinWeights) return;
    const pos = this.flagClothGeo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = this.flagBasePositions;
    const weights = this.flagPinWeights;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const by = base[i3 + 1];
      const bz = base[i3 + 2];
      // Strictly 0 along top edge sewn to the 45° pole (v = 0); waves progressively toward free bottom edge
      const v = weights[i];
      const w = v * Math.pow(v, 0.15);
      const waveX =
        (Math.sin(elapsed * 5.4 - bz * 0.95 + by * 0.45) * 0.52 +
          Math.cos(elapsed * 3.7 + bz * 0.65) * 0.16) *
        w;
      const swayZ = Math.sin(elapsed * 3.2 - v * 2.2 + bz * 0.4) * 0.16 * w;
      const swayY = Math.cos(elapsed * 4.1 - bz * 0.7) * 0.08 * w;

      arr[i3] = waveX;
      arr[i3 + 1] = by + swayY;
      arr[i3 + 2] = bz + swayZ;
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
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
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
