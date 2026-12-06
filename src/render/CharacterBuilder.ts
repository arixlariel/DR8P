import * as THREE from 'three';
import {
  getColorOptionByColor,
  getFlameOption,
  type FlameKind,
  type HatKind,
  type PlayerCustomization,
  type SkinPattern,
  type ThrusterStyle,
  type VisorKind,
} from '../core/customization';

export interface BuiltCharacter {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  handTop: THREE.Group;
  handBot: THREE.Group;
  footL: THREE.Group;
  footR: THREE.Group;
  flameGroup: THREE.Group;
  thrusterGroup: THREE.Group;
  accentSpinners: THREE.Object3D[];
}

export interface BuildCharacterOptions {
  mode: 'preview' | 'runner';
  castShadow?: boolean;
}

const skinTextureCache = new Map<string, THREE.CanvasTexture>();

// Shared smooth geometries for reuse across runners and preview
let sharedTorsoGeo: THREE.LatheGeometry | null = null;
let sharedHeadGeo: THREE.SphereGeometry | null = null;
let sharedCollarGeo: THREE.TorusGeometry | null = null;

function getTorsoGeo(): THREE.LatheGeometry {
  if (sharedTorsoGeo) return sharedTorsoGeo;
  // Sculpted PEAK-inspired chubby climber torso profile (y from -0.50 to +0.08)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.50),
    new THREE.Vector2(0.16, -0.49),
    new THREE.Vector2(0.28, -0.44),
    new THREE.Vector2(0.35, -0.35),
    new THREE.Vector2(0.375, -0.23),
    new THREE.Vector2(0.355, -0.11),
    new THREE.Vector2(0.30, -0.01),
    new THREE.Vector2(0.23, 0.06),
    new THREE.Vector2(0.18, 0.08),
    new THREE.Vector2(0.0, 0.08),
  ];
  sharedTorsoGeo = new THREE.LatheGeometry(pts, 32);
  sharedTorsoGeo.computeVertexNormals();
  return sharedTorsoGeo;
}

function getHeadGeo(): THREE.SphereGeometry {
  if (!sharedHeadGeo) {
    sharedHeadGeo = new THREE.SphereGeometry(0.355, 36, 28);
  }
  return sharedHeadGeo;
}

function getCollarGeo(): THREE.TorusGeometry {
  if (!sharedCollarGeo) {
    sharedCollarGeo = new THREE.TorusGeometry(0.215, 0.052, 14, 32);
  }
  return sharedCollarGeo;
}

function hexToCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

function darkenHex(hex: number, factor = 0.62): number {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return c.getHex();
}

function lightenHex(hex: number, amount = 0.35): number {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color(0xffffff), amount);
  return c.getHex();
}

function createSkinTexture(
  baseColor: number,
  pattern: SkinPattern,
  patternColor: number,
  part: 'head' | 'torso',
  fluorescent: boolean
): THREE.CanvasTexture {
  const key = `${baseColor.toString(16)}_${pattern}_${patternColor.toString(16)}_${part}_${fluorescent ? 1 : 0}`;
  const cached = skinTextureCache.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseCss = hexToCss(baseColor);
  const patCss = hexToCss(patternColor);
  const darkBaseCss = hexToCss(darkenHex(baseColor, 0.78));
  const lightBaseCss = hexToCss(lightenHex(baseColor, 0.42));

  // Base coat with subtle vertical soft shading so the character feels sculpted
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, lightenHex(baseColor, 0.12) ? hexToCss(lightenHex(baseColor, 0.1)) : baseCss);
  grad.addColorStop(0.55, baseCss);
  grad.addColorStop(1, darkBaseCss);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // NOTE: Both head (rotY = -PI/2) and torso (rotY = PI) place front (+Z) at u = 0.5 (x = 256).
  // For head: equator (eye/nose level) is around y = 128; cheeks around y = 148; forehead around y = 84.
  // For torso: top (collar) is y = 0, belly front is around x = 256, y = 140.

  ctx.save();
  switch (pattern) {
    case 'freckles': {
      ctx.fillStyle = patCss;
      if (part === 'head') {
        // Organic freckle cluster across cheeks & nose bridge
        const dots: Array<[number, number, number]> = [
          [204, 140, 5.2], [216, 148, 4.4], [226, 138, 4.8], [194, 150, 4.0], [210, 158, 3.8],
          [238, 134, 3.6], [256, 132, 3.8], [274, 134, 3.6],
          [286, 138, 4.8], [296, 148, 4.4], [308, 140, 5.2], [318, 150, 4.0], [302, 158, 3.8],
          [246, 124, 3.0], [266, 124, 3.0],
          // Cute subtle freckles on shoulders/back of head
          [120, 120, 4.2], [140, 135, 3.5], [392, 120, 4.2], [372, 135, 3.5],
        ];
        for (const [x, y, r] of dots) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Soft light cream belly oval + scattered freckles on climber tunic
        ctx.globalAlpha = 0.86;
        ctx.beginPath();
        ctx.ellipse(256, 146, 62, 54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        const bodyDots: Array<[number, number, number]> = [
          [140, 100, 6], [164, 136, 5], [124, 162, 6.5],
          [372, 100, 6], [348, 136, 5], [388, 162, 6.5],
          [60, 130, 5.5], [452, 130, 5.5],
        ];
        for (const [x, y, r] of bodyDots) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'vitiligo': {
      // Bold, organic multi-lobed high-contrast vitiligo patches
      ctx.fillStyle = patCss;
      if (part === 'head') {
        // Patch around left eye & upper cheek
        ctx.beginPath();
        ctx.ellipse(216, 118, 38, 30, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(196, 146, 26, 22, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(240, 92, 22, 16, 0.15, 0, Math.PI * 2);
        ctx.fill();
        // Secondary organic patch on opposite temple/jaw & back
        ctx.beginPath();
        ctx.ellipse(314, 152, 28, 22, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(332, 130, 18, 16, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(86, 112, 42, 30, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(420, 94, 34, 24, -0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Large organic vitiligo patches across chest, hip, and back
        const blobs: Array<[number, number, number, number, number]> = [
          [214, 110, 56, 42, -0.2],
          [184, 148, 38, 32, 0.3],
          [312, 174, 52, 38, 0.25],
          [340, 146, 30, 26, -0.2],
          [78, 134, 48, 36, 0.15],
          [440, 116, 44, 32, -0.25],
        ];
        for (const [x, y, rx, ry, rot] of blobs) {
          ctx.beginPath();
          ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'polka': {
      // Crisp staggered high-contrast polka dots (lunares)
      const cols = 10;
      const rows = 5;
      const stepX = w / cols;
      const stepY = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const offset = (r % 2) * (stepX * 0.5);
          const x = (c * stepX + offset + stepX * 0.25) % w;
          const y = r * stepY + stepY * 0.5;
          // Keep eyes/mouth area slightly cleaner on head
          if (part === 'head' && Math.abs(x - 256) < 42 && Math.abs(y - 134) < 34) continue;
          const radius = part === 'head' ? 11.5 : 13.5;
          ctx.fillStyle = patCss;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
          // Tiny highlight crescent for toy polish
          ctx.fillStyle = lightBaseCss;
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(x - radius * 0.28, y - radius * 0.28, radius * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      break;
    }

    case 'stripes': {
      // Bold high-contrast climber stripes
      ctx.fillStyle = patCss;
      if (part === 'head') {
        // Bold vertical-curved forehead/crown tiger stripes + side stripes
        const stripeYs = [46, 86, 178, 212];
        for (const sy of stripeYs) {
          ctx.fillRect(0, sy, w, 16);
        }
        // Cheek tabby marks on sides of face
        for (const side of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse(256 + side * (78 + i * 16), 120 + i * 16, 22, 6.5, side * 0.18, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        // Crisp bold horizontal rugby/climber stripes around torso
        const bandH = 26;
        for (let y = 18; y < h; y += bandH * 2) {
          ctx.fillRect(0, y, w, bandH);
        }
      }
      break;
    }

    case 'spots': {
      // Playful cow/dalmatian organic blotches
      ctx.fillStyle = patCss;
      const spots: Array<[number, number, number, number, number]> = part === 'head'
        ? [
            [180, 96, 32, 22, -0.35],
            [330, 102, 28, 24, 0.4],
            [260, 62, 34, 18, 0.1],
            [144, 152, 26, 20, 0.25],
            [364, 156, 30, 22, -0.25],
            [74, 118, 36, 28, 0.2],
            [438, 128, 34, 24, -0.3],
            [210, 174, 20, 14, 0.15],
            [302, 174, 22, 15, -0.15],
          ]
        : [
            [256, 116, 44, 30, -0.2],
            [162, 156, 40, 32, 0.35],
            [348, 144, 38, 28, -0.3],
            [230, 192, 34, 24, 0.15],
            [72, 110, 42, 30, -0.15],
            [436, 168, 44, 32, 0.25],
            [116, 76, 32, 22, 0.4],
            [388, 86, 36, 24, -0.35],
          ];
      for (const [x, y, rx, ry, rot] of spots) {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'bandana': {
      if (part === 'head') {
        // Bold dark headband wrapping around the forehead with crisp white trim & knot
        ctx.fillStyle = patCss;
        ctx.fillRect(0, 74, w, 34);
        ctx.fillStyle = '#fff7ed';
        ctx.fillRect(0, 71, w, 4.5);
        ctx.fillRect(0, 106, w, 4.5);
        // Subtle chevron motif on front center of bandana
        ctx.strokeStyle = '#fff7ed';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(240, 96);
        ctx.lineTo(256, 82);
        ctx.lineTo(272, 96);
        ctx.stroke();
      } else {
        // Matching dark explorer sash & lower belt with white trim
        ctx.fillStyle = patCss;
        ctx.fillRect(0, 148, w, 36);
        ctx.fillStyle = '#fff7ed';
        ctx.fillRect(0, 144, w, 5);
        ctx.fillRect(0, 184, w, 5);
        // Crisp diagonal shoulder accent
        ctx.fillStyle = patCss;
        ctx.beginPath();
        ctx.moveTo(190, 20);
        ctx.lineTo(232, 20);
        ctx.lineTo(318, 152);
        ctx.lineTo(276, 152);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'cheeks': {
      if (part === 'head') {
        // Oversized cute rosy cheek blushes + tiny white sparkle dots + forehead leaf/heart accent
        ctx.fillStyle = patCss;
        ctx.beginPath();
        ctx.ellipse(202, 146, 26, 20, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(310, 146, 26, 20, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5f7';
        ctx.beginPath();
        ctx.arc(194, 140, 4.5, 0, Math.PI * 2);
        ctx.arc(302, 140, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Cute light lime-cream tummy oval framed by rosy accent dots
        ctx.fillStyle = '#f7fee7';
        ctx.beginPath();
        ctx.ellipse(256, 144, 68, 56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = patCss;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(256, 144, 68, 56, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'panda': {
      ctx.fillStyle = patCss;
      if (part === 'head') {
        // Iconic panda dark eye patches tilted slightly outward
        ctx.beginPath();
        ctx.ellipse(222, 126, 24, 20, -0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(290, 126, 24, 20, 0.32, 0, Math.PI * 2);
        ctx.fill();
        // Cute dark nape patch at back of head
        ctx.beginPath();
        ctx.ellipse(48, 152, 54, 34, 0, 0, Math.PI * 2);
        ctx.ellipse(464, 152, 54, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Iconic panda black upper chest/shoulder saddle + dark lower shorts band
        ctx.fillRect(0, 0, w, 92);
        ctx.fillRect(0, 198, w, 58);
      }
      break;
    }

    case 'neon_circuit': {
      // Crisp glowing cyan circuit traces & pads
      ctx.strokeStyle = patCss;
      ctx.fillStyle = patCss;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const paths: Array<Array<[number, number]>> = [
        [[20, 70], [90, 70], [120, 100], [180, 100]],
        [[492, 70], [422, 70], [392, 100], [332, 100]],
        [[40, 170], [115, 170], [145, 140], [190, 140]],
        [[472, 170], [397, 170], [367, 140], [322, 140]],
        [[200, 62], [230, 82], [282, 82], [312, 62]],
        [[195, 194], [235, 172], [277, 172], [317, 194]],
      ];
      for (const pts of paths) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        ctx.stroke();
        const end = pts[pts.length - 1];
        ctx.beginPath();
        ctx.arc(end[0], end[1], 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(end[0], end[1], 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = patCss;
      }
      break;
    }

    case 'toxic_splatter': {
      // Bold dark-violet organic paint/acid splatters with drips
      ctx.fillStyle = patCss;
      const splats: Array<[number, number, number]> = part === 'head'
        ? [[178, 92, 22], [334, 96, 20], [256, 62, 18], [136, 152, 18], [376, 148, 22], [72, 118, 26], [440, 122, 24]]
        : [[220, 118, 28], [308, 158, 26], [144, 150, 24], [380, 112, 24], [74, 134, 28], [444, 162, 26], [260, 192, 20]];
      for (const [cx, cy, r] of splats) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        // Drips & satellite drops
        ctx.fillRect(cx - r * 0.22, cy, r * 0.44, r * 1.45);
        ctx.beginPath();
        ctx.arc(cx, cy + r * 1.45, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + r * 1.15, cy - r * 0.65, r * 0.34, 0, Math.PI * 2);
        ctx.arc(cx - r * 1.05, cy + r * 0.55, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'volt_bolts': {
      // Sharp high-contrast lightning bolts with crisp white highlight edge
      const drawBolt = (x: number, y: number, scale: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.moveTo(8, -42);
        ctx.lineTo(-18, 4);
        ctx.lineTo(2, 4);
        ctx.lineTo(-12, 44);
        ctx.lineTo(22, -6);
        ctx.lineTo(2, -6);
        ctx.closePath();
        ctx.fillStyle = patCss;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      };
      if (part === 'head') {
        drawBolt(166, 112, 0.85);
        drawBolt(346, 112, 0.85);
        drawBolt(256, 68, 0.65);
        drawBolt(72, 128, 0.95);
        drawBolt(440, 128, 0.95);
      } else {
        drawBolt(256, 134, 1.15);
        drawBolt(140, 128, 0.95);
        drawBolt(372, 128, 0.95);
        drawBolt(48, 140, 0.9);
        drawBolt(464, 140, 0.9);
      }
      break;
    }
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  skinTextureCache.set(key, tex);
  return tex;
}

function buildMitten(accentMat: THREE.Material, cuffMat: THREE.Material, side: 1 | -1): THREE.Group {
  const g = new THREE.Group();

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), accentMat);
  palm.scale.set(1.02, 0.92, 1.14);
  g.add(palm);

  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), accentMat);
  thumb.position.set(-side * 0.068, 0.035, 0.045);
  thumb.scale.set(0.95, 1.15, 0.95);
  g.add(thumb);

  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.028, 10, 20), cuffMat);
  cuff.rotation.y = Math.PI / 2;
  cuff.position.set(-side * 0.075, 0.0, -0.02);
  g.add(cuff);

  return g;
}

function buildBoot(accentMat: THREE.Material, soleMat: THREE.Material, cuffMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 14), accentMat);
  upper.scale.set(0.95, 0.76, 1.36);
  upper.position.set(0, 0.015, 0.02);
  g.add(upper);

  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.116, 0.052, 18), soleMat);
  sole.scale.set(0.96, 1, 1.38);
  sole.position.set(0, -0.052, 0.02);
  g.add(sole);

  const ankle = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.024, 10, 18), cuffMat);
  ankle.rotation.x = Math.PI / 2;
  ankle.position.set(0, 0.082, -0.02);
  g.add(ankle);

  return g;
}

function buildClassicEyes(parent: THREE.Group): void {
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.02 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111526, roughness: 0.12, metalness: 0.15 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const scleraGeo = new THREE.SphereGeometry(0.068, 18, 14);
  const pupilGeo = new THREE.SphereGeometry(0.044, 14, 12);
  const shineGeo = new THREE.SphereGeometry(0.017, 10, 8);

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.125, 0.345, 0.318);
    eyeGroup.rotation.y = side * 0.24;

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(0.92, 1.12, 0.56);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(0.92, 1.06, 0.52);
    pupil.position.set(0, -0.004, 0.024);
    eyeGroup.add(pupil);

    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(-0.018, 0.022, 0.042);
    eyeGroup.add(shine);

    const shine2 = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), shineMat);
    shine2.position.set(0.016, -0.018, 0.042);
    eyeGroup.add(shine2);

    parent.add(eyeGroup);
  }
}

function buildEyebrows(parent: THREE.Group, browColor: number): void {
  const browMat = new THREE.MeshStandardMaterial({ color: browColor, roughness: 0.55 });
  const browGeo = new THREE.CapsuleGeometry(0.015, 0.062, 6, 10);
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(side * 0.128, 0.435, 0.312);
    brow.rotation.z = Math.PI / 2 - side * 0.2;
    brow.rotation.y = side * 0.22;
    parent.add(brow);
  }
}

function buildVisor(parent: THREE.Group, visor: VisorKind, browColor: number): void {
  if (visor === 'classic') {
    buildClassicEyes(parent);
    buildEyebrows(parent, browColor);
    return;
  }

  if (visor === 'cyclops') {
    // Expressive big goggles-style cyclops eye with metallic rim & strap
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x262b3d, roughness: 0.55, metalness: 0.15 });
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.358, 0.028, 10, 32), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.35, 0);
    parent.add(strap);

    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.72 });
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.155, 0.09, 28), rimMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, 0.355, 0.335);
    parent.add(housing);

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.144, 0.024, 12, 28), rimMat);
    bezel.position.set(0, 0.355, 0.38);
    parent.add(bezel);

    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 22, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14 })
    );
    sclera.scale.set(1, 1, 0.46);
    sclera.position.set(0, 0.355, 0.358);
    parent.add(sclera);

    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.1 })
    );
    iris.scale.set(1, 1, 0.45);
    iris.position.set(0, 0.352, 0.388);
    parent.add(iris);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 })
    );
    pupil.scale.set(1, 1, 0.45);
    pupil.position.set(0, 0.352, 0.402);
    parent.add(pupil);

    const gleam = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    gleam.position.set(-0.036, 0.386, 0.415);
    parent.add(gleam);
    return;
  }

  if (visor === 'shades') {
    // Distinct twin-lens cool sunglasses with dark frames, nose bridge, and tilted temples
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x161925, roughness: 0.25, metalness: 0.55 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.08,
      metalness: 0.82,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.14,
    });
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 });

    for (const side of [-1, 1]) {
      const lensGroup = new THREE.Group();
      lensGroup.position.set(side * 0.142, 0.348, 0.352);
      lensGroup.rotation.y = side * 0.18;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.132, 0.032), frameMat);
      lensGroup.add(frame);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.104, 0.038), lensMat);
      lensGroup.add(lens);

      // Diagonal gleaming reflection stripe on lens
      const glint = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.042), shineMat);
      glint.position.set(-0.038, 0.0, 0.002);
      glint.rotation.z = -0.35;
      lensGroup.add(glint);

      parent.add(lensGroup);

      // Temple arm wrapping back to ear
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.34), frameMat);
      arm.position.set(side * 0.315, 0.365, 0.16);
      arm.rotation.y = -side * 0.18;
      parent.add(arm);
    }

    // Distinct arched nose bridge
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 10), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.37, 0.375);
    parent.add(bridge);

    buildEyebrows(parent, browColor);
    return;
  }

  if (visor === 'monocle') {
    // Classic expressive eyes + ornate golden monocle over one eye + curved golden chain!
    buildClassicEyes(parent);
    buildEyebrows(parent, browColor);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.18,
      metalness: 0.85,
      emissive: 0x92400e,
      emissiveIntensity: 0.14,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.06,
      metalness: 0.2,
      transparent: true,
      opacity: 0.38,
    });

    const monoGroup = new THREE.Group();
    monoGroup.position.set(0.132, 0.345, 0.362);
    monoGroup.rotation.y = 0.22;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.014, 12, 28), goldMat);
    monoGroup.add(rim);

    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.086, 24), glassMat);
    monoGroup.add(glass);

    // Ornate tiny side clasp knob
    const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), goldMat);
    clasp.position.set(0.095, -0.01, 0);
    monoGroup.add(clasp);

    // Subtle gleaming highlight on glass
    const glint = new THREE.Mesh(
      new THREE.CircleGeometry(0.018, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    glint.position.set(-0.032, 0.034, 0.008);
    monoGroup.add(glint);

    parent.add(monoGroup);

    // Delicate curved golden chain draping from the monocle clasp down the cheek to the collar
    const chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.222, 0.335, 0.338),
      new THREE.Vector3(0.285, 0.25, 0.305),
      new THREE.Vector3(0.305, 0.155, 0.245),
      new THREE.Vector3(0.235, 0.085, 0.18),
    ]);
    const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 18, 0.0085, 8, false), goldMat);
    parent.add(chain);
    return;
  }

  if (visor === 'laser') {
    // Unmistakably distinct futuristic holographic cyber-visor wrap with side emitter pods & floating holo-reticle!
    const podMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.24, metalness: 0.78 });
    const magentaGlow = new THREE.MeshBasicMaterial({ color: 0xff00aa });
    const cyanHoloMat = new THREE.MeshStandardMaterial({
      color: 0x00f5d4,
      emissive: 0x00f5d4,
      emissiveIntensity: 0.95,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    // Sleek curved wrap-around holographic visor shield
    const shieldGeo = new THREE.CylinderGeometry(
      0.388,
      0.388,
      0.135,
      32,
      1,
      true,
      -Math.PI * 0.38,
      Math.PI * 0.76
    );
    const shield = new THREE.Mesh(shieldGeo, cyanHoloMat);
    shield.position.set(0, 0.352, 0.02);
    parent.add(shield);

    // Bright scanning laser energy arc across the middle
    const beamGeo = new THREE.CylinderGeometry(
      0.398,
      0.398,
      0.028,
      32,
      1,
      true,
      -Math.PI * 0.35,
      Math.PI * 0.70
    );
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    beam.position.set(0, 0.352, 0.02);
    parent.add(beam);

    // Upper & lower magenta holo trim arcs
    const trimGeo = new THREE.CylinderGeometry(
      0.394,
      0.394,
      0.014,
      28,
      1,
      true,
      -Math.PI * 0.36,
      Math.PI * 0.72
    );
    const topTrim = new THREE.Mesh(trimGeo, magentaGlow);
    topTrim.position.set(0, 0.42, 0.02);
    const botTrim = new THREE.Mesh(trimGeo, magentaGlow);
    botTrim.position.set(0, 0.284, 0.02);
    parent.add(topTrim, botTrim);

    // Side cyber-emitter pods on temples
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.15), podMat);
      pod.position.set(side * 0.355, 0.352, 0.08);
      pod.rotation.y = side * 0.2;
      parent.add(pod);

      const led = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), magentaGlow);
      led.position.set(side * 0.388, 0.352, 0.11);
      parent.add(led);
    }

    // Floating holographic targeting reticle in front of right eye
    const reticleGroup = new THREE.Group();
    reticleGroup.position.set(0.135, 0.352, 0.435);
    reticleGroup.rotation.y = 0.2;
    const reticleRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.007, 8, 24), magentaGlow);
    reticleGroup.add(reticleRing);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.009, 0.006), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.145, 0.006), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    reticleGroup.add(crossH, crossV);
    parent.add(reticleGroup);
  }
}

function buildHat(
  parent: THREE.Group,
  hat: HatKind,
  spinners: THREE.Object3D[]
): void {
  if (hat === 'none') return;

  if (hat === 'cap') {
    // Stylized Military / Tactical Helmet ("Casco") sitting snugly on the head
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x4b6043,
      roughness: 0.46,
      metalness: 0.14,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x263122,
      roughness: 0.55,
      metalness: 0.22,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x2b3328,
      roughness: 0.65,
      metalness: 0.08,
    });
    const badgeMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.25,
      metalness: 0.72,
    });

    const helmetGroup = new THREE.Group();
    helmetGroup.position.set(0, 0.405, 0);

    // Sculpted military helmet shell (slightly wider/flared over ears & back)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.392, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56),
      shellMat
    );
    dome.scale.set(1.06, 0.96, 1.07);
    helmetGroup.add(dome);

    // Flared lower helmet rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.032, 12, 32), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, -0.022, -0.005);
    rim.scale.set(1.03, 1.05, 1);
    helmetGroup.add(rim);

    // Curved front visor brim
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.415, 0.44, 0.026, 24, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
      shellMat
    );
    brim.position.set(0, -0.015, 0.045);
    brim.rotation.x = 0.12;
    helmetGroup.add(brim);

    // Tactical band strapped around the helmet
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.382, 0.022, 10, 32), strapMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.065, 0);
    band.scale.set(1.05, 1.06, 1);
    helmetGroup.add(band);

    // Side buckle clips
    for (const side of [-1, 1]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.075), rimMat);
      clip.position.set(side * 0.405, 0.065, 0.02);
      helmetGroup.add(clip);
    }

    // Golden tactical chevron/star emblem on the front forehead
    const emblemBack = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.022, 16), rimMat);
    emblemBack.rotation.x = Math.PI / 2 - 0.25;
    emblemBack.position.set(0, 0.145, 0.375);
    helmetGroup.add(emblemBack);

    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), badgeMat);
    star.scale.set(1, 1, 0.42);
    star.position.set(0, 0.15, 0.392);
    star.rotation.x = -0.25;
    helmetGroup.add(star);

    parent.add(helmetGroup);
    return;
  }

  if (hat === 'antenna') {
    // Spectacular sci-fi antenna: stepped base mount, multi-ring telescopic mast, mini dish, glowing orb + angled energy ring!
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.72 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.65 });
    const orbCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const orbGlowMat = new THREE.MeshStandardMaterial({
      color: 0x06d6a0,
      emissive: 0x06d6a0,
      emissiveIntensity: 1.1,
      roughness: 0.1,
      transparent: true,
      opacity: 0.85,
    });
    const ringGlowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

    const antGroup = new THREE.Group();
    antGroup.position.set(0, 0.64, 0);

    // Sculpted sci-fi stepped base mount
    const baseOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.155, 0.055, 24), darkMetalMat);
    baseOuter.position.y = 0.025;
    antGroup.add(baseOuter);

    const baseGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 8, 24), ringGlowMat);
    baseGlowRing.rotation.x = Math.PI / 2;
    baseGlowRing.position.y = 0.052;
    antGroup.add(baseGlowRing);

    // Tapered telescopic mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.042, 0.34, 16), metalMat);
    mast.position.y = 0.21;
    antGroup.add(mast);

    // Multi-ring telescopic collars + mini parabolic dish
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.036, 0.05, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.25,
        metalness: 0.6,
        side: THREE.DoubleSide,
      })
    );
    dish.position.y = 0.165;
    antGroup.add(dish);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 20), darkMetalMat);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = 0.245;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 8, 20), ringGlowMat);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.31;
    antGroup.add(ring1, ring2);

    // Glowing energy orb at tip + angled orbital ring
    const orbGroup = new THREE.Group();
    orbGroup.position.y = 0.415;

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.054, 16, 12), orbCoreMat);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 16), orbGlowMat);
    orbGroup.add(core, shell);

    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.013, 10, 28), ringGlowMat);
    orbitRing.rotation.x = Math.PI * 0.36;
    orbitRing.rotation.z = 0.28;
    orbGroup.add(orbitRing);
    spinners.push(orbitRing);

    antGroup.add(orbGroup);
    parent.add(antGroup);
    return;
  }

  if (hat === 'horns') {
    // Smooth curved & banded stylized climber horns
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.28,
      metalness: 0.18,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.38,
      metalness: 0.25,
    });

    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.19, 0.57, 0.02),
        new THREE.Vector3(side * 0.31, 0.69, 0.03),
        new THREE.Vector3(side * 0.34, 0.84, 0.06),
        new THREE.Vector3(side * 0.27, 0.94, 0.09),
      ]);

      // Build tapered curved horn from smooth segments
      const segments = 14;
      for (let i = 0; i < segments; i++) {
        const t0 = i / segments;
        const t1 = (i + 1) / segments;
        const p0 = curve.getPoint(t0);
        const p1 = curve.getPoint(t1);
        const r0 = 0.072 * (1 - t0 * 0.84);
        const r1 = 0.072 * (1 - t1 * 0.84);
        const dir = new THREE.Vector3().subVectors(p1, p0);
        const len = dir.length();
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(r1, r0, len + 0.008, 14),
          i === 2 || i === 5 || i === 8 ? bandMat : hornMat
        );
        seg.position.copy(p0).addScaledVector(dir, 0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        parent.add(seg);
      }

      // Rounded horn base collar
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 10, 18), bandMat);
      collar.position.set(side * 0.20, 0.58, 0.02);
      collar.rotation.x = Math.PI / 2;
      collar.rotation.y = side * 0.45;
      parent.add(collar);
    }
    return;
  }

  if (hat === 'halo') {
    // Glowing golden halo hovering close to head (~y=0.74)
    const haloCore = new THREE.Mesh(
      new THREE.TorusGeometry(0.285, 0.034, 14, 36),
      new THREE.MeshStandardMaterial({
        color: 0xffe066,
        emissive: 0xffc300,
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.65,
      })
    );
    haloCore.rotation.x = Math.PI / 2;
    haloCore.position.set(0, 0.74, 0);

    const haloAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.285, 0.056, 12, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.28,
      })
    );
    haloAura.rotation.x = Math.PI / 2;
    haloAura.position.set(0, 0.74, 0);

    parent.add(haloCore, haloAura);
  }
}

function buildMultiLayerFlame(
  outerColor: number,
  innerColor: number,
  radius: number,
  length: number
): THREE.Group {
  const g = new THREE.Group();

  const outerMat = new THREE.MeshBasicMaterial({
    color: outerColor,
    transparent: true,
    opacity: 0.92,
  });
  const midMat = new THREE.MeshBasicMaterial({
    color: lightenHex(outerColor, 0.35),
    transparent: true,
    opacity: 0.95,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: innerColor,
  });

  const outer = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 14), outerMat);
  outer.rotation.x = Math.PI;
  outer.position.y = -length * 0.46;

  const mid = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.72, length * 0.78, 12), midMat);
  mid.rotation.x = Math.PI;
  mid.position.y = -length * 0.36;

  const inner = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.44, length * 0.54, 10), innerMat);
  inner.rotation.x = Math.PI;
  inner.position.y = -length * 0.24;

  g.add(outer, mid, inner);
  return g;
}

function buildThruster(
  flameKind: FlameKind,
  spinners: THREE.Object3D[]
): { thrusterGroup: THREE.Group; flameGroup: THREE.Group } {
  const flameDef = getFlameOption(flameKind);
  const style: ThrusterStyle = flameDef.thrusterStyle;

  const thrusterGroup = new THREE.Group();
  const flameGroup = new THREE.Group();
  thrusterGroup.add(flameGroup);

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.55 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x262b3d, roughness: 0.34, metalness: 0.68 });

  if (style === 'rocket') {
    // Classic twin-tank retro rocket pack with red/metallic bands & bell nozzles
    const redBandMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.32, metalness: 0.22 });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.12), darkMetalMat);
    bridge.position.set(0, 0.04, 0.03);
    thrusterGroup.add(bridge);

    for (const side of [-1, 1]) {
      const tx = side * 0.115;
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.22, 10, 18), silverMat);
      tank.position.set(tx, 0.05, 0);
      thrusterGroup.add(tank);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.072, 18), redBandMat);
      band.position.set(tx, 0.1, 0);
      thrusterGroup.add(band);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), redBandMat);
      cap.position.set(tx, 0.23, 0);
      thrusterGroup.add(cap);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.088, 0.11, 16), darkMetalMat);
      nozzle.position.set(tx, -0.17, 0);
      thrusterGroup.add(nozzle);

      const f = buildMultiLayerFlame(flameDef.outer, flameDef.inner, 0.092, 0.48);
      f.position.set(tx, -0.22, 0);
      flameGroup.add(f);
    }
  } else if (style === 'turbine') {
    // Sleek aerodynamic twin-wing cryo/ion turbine pack with glowing blue intakes
    const cryoWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.35 });
    const cryoBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.45 });
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Streamlined central fuselage
    const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 10, 18), cryoWhite);
    core.scale.set(1.0, 1.0, 0.85);
    core.position.set(0, 0.04, 0.02);
    thrusterGroup.add(core);

    const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.14), cryoBlue);
    dorsalFin.position.set(0, 0.08, -0.08);
    thrusterGroup.add(dorsalFin);

    for (const side of [-1, 1]) {
      // Swept aerodynamic wing
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.12), cryoBlue);
      wing.position.set(side * 0.2, 0.09, -0.02);
      wing.rotation.z = -side * 0.34;
      wing.rotation.y = side * 0.18;
      thrusterGroup.add(wing);

      // Sleek turbine pod
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.28, 18), cryoWhite);
      pod.position.set(side * 0.155, 0.0, -0.01);
      thrusterGroup.add(pod);

      // Glowing top intake ring
      const intake = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 20), glowCyan);
      intake.rotation.x = Math.PI / 2;
      intake.position.set(side * 0.155, 0.135, -0.01);
      thrusterGroup.add(intake);

      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.07, 16), darkMetalMat);
      exhaust.position.set(side * 0.155, -0.17, -0.01);
      thrusterGroup.add(exhaust);

      const f = buildMultiLayerFlame(flameDef.outer, flameDef.inner, 0.084, 0.52);
      f.position.set(side * 0.155, -0.20, -0.01);
      flameGroup.add(f);
    }
  } else if (style === 'cyber') {
    // Angular cyber twin-booster with glowing neon side vents & hexagonal nozzles
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1a1829, roughness: 0.28, metalness: 0.72 });
    const neonGlow = new THREE.MeshBasicMaterial({ color: 0xff4d6d });
    const neonTrim = new THREE.MeshBasicMaterial({ color: 0xffb3c1 });

    // Angular armored backplate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.14), chassisMat);
    plate.position.set(0, 0.05, 0.01);
    thrusterGroup.add(plate);

    // Glowing cyber chevron bar on back
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.02), neonGlow);
    bar1.position.set(0, 0.11, -0.068);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.02), neonTrim);
    bar2.position.set(0, 0.04, -0.068);
    thrusterGroup.add(bar1, bar2);

    for (const side of [-1, 1]) {
      const bx = side * 0.135;
      const booster = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.085, 0.3, 6), chassisMat);
      booster.position.set(bx, 0.02, -0.02);
      thrusterGroup.add(booster);

      // Glowing neon side vent strip
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.18, 0.055), neonGlow);
      vent.position.set(side * 0.215, 0.04, -0.02);
      thrusterGroup.add(vent);

      // Hexagonal cyber nozzle
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.088, 0.095, 6), darkMetalMat);
      nozzle.position.set(bx, -0.17, -0.02);
      thrusterGroup.add(nozzle);

      const f = buildMultiLayerFlame(flameDef.outer, flameDef.inner, 0.092, 0.5);
      f.position.set(bx, -0.21, -0.02);
      flameGroup.add(f);
    }
  } else if (style === 'royal') {
    // Ornate royal winged golden thruster with sculpted wing fins
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.2,
      metalness: 0.78,
      emissive: 0x92400e,
      emissiveIntensity: 0.14,
    });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.26, metalness: 0.2 });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.55,
      roughness: 0.12,
    });

    // Central golden-ivory royal core
    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.32, 20), ivoryMat);
    canister.position.set(0, 0.05, 0);
    thrusterGroup.add(canister);

    const topCrown = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 10, 24), goldMat);
    topCrown.rotation.x = Math.PI / 2;
    topCrown.position.set(0, 0.2, 0);
    const botCrown = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.022, 10, 24), goldMat);
    botCrown.rotation.x = Math.PI / 2;
    botCrown.position.set(0, -0.1, 0);
    thrusterGroup.add(topCrown, botCrown);

    // Center ruby jewel emblem
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.054, 0), gemMat);
    gem.scale.set(0.9, 1.2, 0.55);
    gem.position.set(0, 0.06, -0.11);
    thrusterGroup.add(gem);

    // Sculpted layered golden wings fanning outward on both sides
    for (const side of [-1, 1]) {
      const featherSpecs: Array<[number, number, number, number]> = [
        [0.22, 0.16, 0.24, -0.45],
        [0.24, 0.06, 0.2, -0.22],
        [0.19, -0.04, 0.15, 0.05],
      ];
      for (const [fx, fy, len, rot] of featherSpecs) {
        const feather = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, len, 6, 12), goldMat);
        feather.scale.set(1, 1, 0.45);
        feather.position.set(side * fx, fy, -0.03);
        feather.rotation.z = side * (Math.PI / 2 + rot);
        feather.rotation.y = side * 0.24;
        thrusterGroup.add(feather);
      }
    }

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.11, 0.11, 18), goldMat);
    nozzle.position.set(0, -0.17, 0);
    thrusterGroup.add(nozzle);

    const f = buildMultiLayerFlame(flameDef.outer, flameDef.inner, 0.135, 0.58);
    f.position.set(0, -0.22, 0);
    flameGroup.add(f);
  } else {
    // 'plasma_ring' (5th Round 0 unlock): Futuristic floating plasma-ring / magnetic coil thruster with glowing core!
    const darkVioletMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.24, metalness: 0.78 });
    const plasmaGlowMat = new THREE.MeshStandardMaterial({
      color: 0x9b5de5,
      emissive: 0x9b5de5,
      emissiveIntensity: 0.95,
      roughness: 0.12,
    });
    const cyanCoreMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });

    // Compact magnetic spine mount
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.09), darkVioletMat);
    spine.position.set(0, 0.04, 0.05);
    thrusterGroup.add(spine);

    // Floating magnetic containment ring
    const ringGroup = new THREE.Group();
    ringGroup.position.set(0, 0.04, -0.08);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.028, 14, 32), darkVioletMat);
    const energyRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.015, 10, 32), cyanCoreMat);
    ringGroup.add(outerRing, energyRing);

    // 3 glowing magnetic coil pylons around the ring
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.082, 0.068), plasmaGlowMat);
      coil.position.set(Math.cos(a) * 0.205, Math.sin(a) * 0.205, 0);
      coil.rotation.z = a;
      ringGroup.add(coil);
    }

    // Levitating plasma core orb in the center
    const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), cyanCoreMat);
    const coreAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.102, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x9b5de5, transparent: true, opacity: 0.45 })
    );
    ringGroup.add(coreOrb, coreAura);
    spinners.push(ringGroup);

    thrusterGroup.add(ringGroup);

    // Multi-layer plasma thrust plume + energy ring below
    const f = buildMultiLayerFlame(flameDef.outer, flameDef.inner, 0.14, 0.62);
    f.position.set(0, -0.18, -0.08);
    const thrustRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 24), cyanCoreMat);
    thrustRing.rotation.x = Math.PI / 2;
    thrustRing.position.set(0, -0.26, -0.08);
    flameGroup.add(f, thrustRing);
  }

  return { thrusterGroup, flameGroup };
}

export function buildCharacter(
  custom: PlayerCustomization,
  options: BuildCharacterOptions
): BuiltCharacter {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinDef = getColorOptionByColor(custom.color);
  const pattern: SkinPattern = custom.skinPattern ?? skinDef.pattern;
  const patternColor = custom.patternColor ?? skinDef.patternColor;
  const noseColor = custom.noseColor ?? skinDef.noseColor ?? darkenHex(custom.color, 0.6);
  const isFluorescent = Boolean(custom.fluorescent);

  const headTex = createSkinTexture(custom.color, pattern, patternColor, 'head', isFluorescent);
  const torsoTex = createSkinTexture(custom.color, pattern, patternColor, 'torso', isFluorescent);

  const headMat = new THREE.MeshStandardMaterial({
    map: headTex,
    roughness: 0.42,
    metalness: 0.04,
    emissive: isFluorescent ? custom.color : 0x000000,
    emissiveMap: isFluorescent ? headTex : null,
    emissiveIntensity: isFluorescent ? 0.46 : 0,
  });

  const torsoMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    roughness: 0.44,
    metalness: 0.04,
    emissive: isFluorescent ? custom.color : 0x000000,
    emissiveMap: isFluorescent ? torsoTex : null,
    emissiveIntensity: isFluorescent ? 0.44 : 0,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: custom.accentColor,
    roughness: 0.36,
    metalness: 0.06,
    emissive: isFluorescent ? custom.accentColor : 0x000000,
    emissiveIntensity: isFluorescent ? 0.28 : 0,
  });

  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x262b3d,
    roughness: 0.55,
    metalness: 0.18,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x1e2230,
    roughness: 0.72,
    metalness: 0.08,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    roughness: 0.25,
    metalness: 0.72,
  });

  // 1. Sculpted PEAK-inspired chubby climber torso
  const torso = new THREE.Mesh(getTorsoGeo(), torsoMat);
  torso.rotation.y = Math.PI; // places u=0.5 directly at front (+Z)
  torso.castShadow = Boolean(options.castShadow);
  bodyGroup.add(torso);

  // 2. Soft climber collar / neck transition
  const collar = new THREE.Mesh(getCollarGeo(), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.06, 1.02, 0.85);
  collar.position.set(0, 0.065, 0.01);
  bodyGroup.add(collar);

  // 3. Chest harness straps for the jetpack + cute central clasp
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 10, 26), strapMat);
    strap.rotation.y = Math.PI / 2 + side * 0.14;
    strap.scale.set(1.05, 0.92, 1);
    strap.position.set(side * 0.155, -0.17, -0.01);
    bodyGroup.add(strap);
  }
  const chestBelt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.044, 0.045), strapMat);
  chestBelt.position.set(0, -0.125, 0.345);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.064, 0.058), buckleMat);
  buckle.position.set(0, -0.125, 0.352);
  bodyGroup.add(chestBelt, buckle);

  // 4. Distinct rounded expressive head
  const head = new THREE.Mesh(getHeadGeo(), headMat);
  head.scale.set(1.05, 0.96, 1.02);
  head.position.set(0, 0.34, 0);
  head.rotation.y = -Math.PI / 2; // places u=0.5 directly at front (+Z)
  head.castShadow = Boolean(options.castShadow);
  bodyGroup.add(head);

  // Cute rounded ears
  const earMat = new THREE.MeshStandardMaterial({
    color: pattern === 'panda' ? patternColor : custom.color,
    roughness: 0.44,
    metalness: 0.04,
    emissive: isFluorescent ? custom.color : 0x000000,
    emissiveIntensity: isFluorescent ? 0.38 : 0,
  });
  const earGeo = new THREE.SphereGeometry(0.072, 16, 12);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, earMat);
    ear.scale.set(0.65, 1.0, 0.85);
    ear.position.set(side * 0.365, 0.335, -0.015);
    bodyGroup.add(ear);
  }

  // Cute sculpted nose
  const noseMat = new THREE.MeshStandardMaterial({
    color: noseColor,
    roughness: 0.32,
    metalness: 0.06,
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), noseMat);
  nose.scale.set(1.18, 0.84, 0.92);
  nose.position.set(0, 0.282, 0.356);
  bodyGroup.add(nose);

  // Soft rosy cheeks (subtle warm blush on all skins, extra charming on cheeks skin)
  const cheekMat = new THREE.MeshStandardMaterial({
    color: pattern === 'cheeks' ? patternColor : 0xff758f,
    roughness: 0.6,
    transparent: true,
    opacity: pattern === 'cheeks' ? 0.72 : 0.36,
  });
  const cheekGeo = new THREE.SphereGeometry(0.056, 14, 10);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.scale.set(1.15, 0.72, 0.35);
    cheek.position.set(side * 0.215, 0.242, 0.295);
    cheek.rotation.y = side * 0.56;
    bodyGroup.add(cheek);
  }

  // Charming curved smile mouth
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x241926, roughness: 0.5 });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 10, 20, Math.PI * 0.78), mouthMat);
  mouth.rotation.z = Math.PI + Math.PI * 0.11;
  mouth.position.set(0, 0.242, 0.346);
  bodyGroup.add(mouth);

  // 5. Expressive Visor / Eyes
  const browColor = pattern === 'panda' ? patternColor : darkenHex(custom.color, 0.42);
  buildVisor(bodyGroup, custom.visor, browColor);

  // 6. Upgraded Hat
  const accentSpinners: THREE.Object3D[] = [];
  buildHat(bodyGroup, custom.hat, accentSpinners);

  // 7. Rounded Mittens / Hands with Wrist Cuffs
  const handTop = buildMitten(accentMat, strapMat, 1);
  const handBot = buildMitten(accentMat, strapMat, -1);
  if (options.mode === 'preview') {
    handTop.position.set(0.43, -0.08, 0.13);
    handTop.rotation.set(0.15, -0.25, -0.18);
    handBot.position.set(-0.43, -0.12, 0.13);
    handBot.rotation.set(0.15, 0.25, 0.18);
  } else {
    handTop.position.set(0.36, 0.08, 0.16);
    handBot.position.set(0.36, -0.14, -0.1);
  }
  bodyGroup.add(handTop, handBot);

  // 8. Cute Climbing Boots / Feet with Soles
  const footL = buildBoot(accentMat, soleMat, strapMat);
  const footR = buildBoot(accentMat, soleMat, strapMat);
  if (options.mode === 'preview') {
    footL.position.set(-0.15, -0.57, 0.06);
    footL.rotation.y = -0.14;
    footR.position.set(0.15, -0.57, 0.06);
    footR.rotation.y = 0.14;
  } else {
    footL.position.set(0.12, -0.57, 0.13);
    footR.position.set(0.12, -0.57, -0.13);
  }
  bodyGroup.add(footL, footR);

  // 9. Distinct 3D Jetpack / Thruster & Multi-Layer Flame
  const { thrusterGroup, flameGroup } = buildThruster(custom.flame, accentSpinners);
  if (options.mode === 'preview') {
    thrusterGroup.position.set(0, -0.1, -0.37);
  } else {
    // Mounted on the outward-back side while clinging to the wall on +X
    thrusterGroup.position.set(-0.32, -0.08, -0.21);
    thrusterGroup.rotation.y = Math.PI * 0.28;
  }
  bodyGroup.add(thrusterGroup);

  return {
    root,
    bodyGroup,
    handTop,
    handBot,
    footL,
    footR,
    flameGroup,
    thrusterGroup,
    accentSpinners,
  };
}
