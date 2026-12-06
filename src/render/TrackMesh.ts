import * as THREE from 'three';
import { PALETTES } from '../core/palettes';
import {
  START_S,
  TRACK_LENGTH,
  getHoleCircles,
  getOuterShapePoints,
  sampleTrack,
} from '../core/track';

export class TrackMesh {
  public readonly group = new THREE.Group();

  private readonly bodyMesh: THREE.Mesh;
  private readonly topMat: THREE.MeshStandardMaterial;
  private readonly wallMat: THREE.MeshStandardMaterial;
  private readonly topRimMesh: THREE.Mesh;
  private readonly topRimMat: THREE.MeshStandardMaterial;
  private readonly bottomTrimMesh: THREE.Mesh;
  private readonly archGroup = new THREE.Group();

  private currentHeight = 12;
  private targetTopColor = new THREE.Color(PALETTES[0].trackTop);
  private targetWallColor = new THREE.Color(PALETTES[0].trackWall);

  constructor() {
    // Build Figure-8 shape in XY (CCW outer contour, CW holes)
    const shape = new THREE.Shape();
    const outerPts = getOuterShapePoints(240);
    shape.moveTo(outerPts[0].x, outerPts[0].y);
    for (let i = 1; i < outerPts.length; i++) {
      shape.lineTo(outerPts[i].x, outerPts[i].y);
    }
    shape.closePath();

    for (const h of getHoleCircles()) {
      const hole = new THREE.Path();
      hole.absarc(h.cx, h.cy, h.radius, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: false,
      curveSegments: 32,
    });

    this.topMat = new THREE.MeshStandardMaterial({
      color: PALETTES[0].trackTop,
      roughness: 0.42,
      metalness: 0.05,
    });

    const wallTexture = this.createWallTexture();
    this.wallMat = new THREE.MeshStandardMaterial({
      color: PALETTES[0].trackWall,
      map: wallTexture,
      roughness: 0.55,
      metalness: 0.08,
    });

    // Rotate -PI/2 around X so shape(x, y, extrudeZ) -> world(x, extrudeZ, -y)
    this.bodyMesh = new THREE.Mesh(extrudeGeo, [this.topMat, this.wallMat]);
    this.bodyMesh.rotation.x = -Math.PI / 2;
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.group.add(this.bodyMesh);

    // Top rim glowing coping along outer perimeter (parabola launch border)
    const rimPoints: THREE.Vector3[] = [];
    const rimSegs = 200;
    for (let i = 0; i <= rimSegs; i++) {
      const s = (i / rimSegs) * TRACK_LENGTH;
      const sample = sampleTrack(s);
      rimPoints.push(new THREE.Vector3(sample.x, 0, sample.z));
    }
    const rimCurve = new THREE.CatmullRomCurve3(rimPoints, true);
    const rimGeo = new THREE.TubeGeometry(rimCurve, 220, 0.36, 8, true);
    this.topRimMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    });
    this.topRimMesh = new THREE.Mesh(rimGeo, this.topRimMat);
    this.group.add(this.topRimMesh);

    // Bottom hazard trim along outer perimeter (abyss warning line)
    const hazardTex = this.createHazardTexture();
    const bottomGeo = new THREE.TubeGeometry(rimCurve, 220, 0.34, 8, true);
    const bottomMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.4,
      emissive: 0xff1e56,
      emissiveIntensity: 0.22,
    });
    this.bottomTrimMesh = new THREE.Mesh(bottomGeo, bottomMat);
    this.bottomTrimMesh.position.y = 0.08;
    this.group.add(this.bottomTrimMesh);

    this.buildStartArch();
    this.setWallHeight(12);
  }

  private buildStartArch(): void {
    const startSample = sampleTrack(START_S);
    const checkerTex = this.createCheckerTexture();

    const pillarGeo = new THREE.BoxGeometry(0.95, 1, 0.95);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.08,
    });

    const plinthGeo = new THREE.BoxGeometry(1.45, 0.36, 1.45);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1d1e2c,
      roughness: 0.35,
      metalness: 0.25,
    });

    const bannerGeo = new THREE.BoxGeometry(0.9, 2.0, 6.8);
    const bannerMat = new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.35,
    });

    const lineStripGeo = new THREE.BoxGeometry(0.95, 0.06, 5.4);
    const lineStripMat = new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.4,
    });

    const pillarSpan = 2.6;

    const innerPlinth = new THREE.Mesh(plinthGeo, plinthMat);
    innerPlinth.position.set(0, 0.18, -pillarSpan);

    const outerPlinth = new THREE.Mesh(plinthGeo, plinthMat);
    outerPlinth.position.set(0, 0.18, pillarSpan);

    const innerPillar = new THREE.Mesh(pillarGeo, pillarMat);
    innerPillar.position.set(0, 3.2, -pillarSpan);
    innerPillar.scale.y = 6.2;
    innerPillar.castShadow = true;

    const outerPillar = new THREE.Mesh(pillarGeo, pillarMat);
    outerPillar.position.set(0, 3.2, pillarSpan);
    outerPillar.scale.y = 6.2;
    outerPillar.castShadow = true;

    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 6.1, 0);
    banner.castShadow = true;

    const lineStrip = new THREE.Mesh(lineStripGeo, lineStripMat);
    lineStrip.position.set(0, 0.03, 0);

    this.archGroup.add(innerPlinth, outerPlinth, innerPillar, outerPillar, banner, lineStrip);
    // Offset inward (-nx, -nz) so both pillars rest solidly on the track top surface
    this.archGroup.position.set(
      startSample.x - startSample.nx * 3.4,
      this.currentHeight,
      startSample.z - startSample.nz * 3.4
    );
    // Align banner perpendicular to track tangent (local +Z = outward normal)
    this.archGroup.rotation.y = Math.atan2(-startSample.tz, startSample.tx);
    this.group.add(this.archGroup);
  }

  private createWallTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Base bright surface tinted by material.color
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle horizontal arcade grip bands
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, 256, 32);
    }

    // Vertical grid dividers & subtle speed chevrons
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }

    // Top highlight stripe & bottom danger fade
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 232, 256, 24);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(0.22, 1);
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
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const size = 16;
    for (let y = 0; y < 64; y += size) {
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
    // bodyMesh was rotated -PI/2 around X, so its local Z axis is world Y!
    this.bodyMesh.scale.z = Math.max(0.5, height);
    this.topRimMesh.position.y = height;
    this.archGroup.position.y = height;
  }

  public update(dt: number, wallHeight: number): void {
    this.setWallHeight(wallHeight);
    const blend = Math.min(1, dt * 3.5);
    this.topMat.color.lerp(this.targetTopColor, blend);
    this.wallMat.color.lerp(this.targetWallColor, blend);
  }
}
