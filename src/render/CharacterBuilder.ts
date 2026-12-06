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

interface StylePersonality {
  earStyle: 'normal' | 'bear' | 'large' | 'compact';
  earColorOverride?: number;
  noseScale: [number, number, number];
  eyeScale: number;
  eyeGlowColor?: number;
  browStyle: 'friendly' | 'determined' | 'mischievous';
  mouthStyle: 'smile' | 'big_open' | 'smirk' | 'cheeky' | 'gentle' | 'mischievous';
  mittenColors?: [number, number]; // [handTop, handBot]
  bootColorOverride?: number;
  cuffColorOverride?: number;
}

const STYLE_PERSONALITIES: Record<SkinPattern, StylePersonality> = {
  freckles: {
    earStyle: 'normal',
    noseScale: [1.08, 0.82, 0.92],
    eyeScale: 1.0,
    browStyle: 'friendly',
    mouthStyle: 'smile',
  },
  vitiligo: {
    earStyle: 'normal',
    noseScale: [1.12, 0.84, 0.92],
    eyeScale: 1.02,
    browStyle: 'friendly',
    mouthStyle: 'gentle',
    mittenColors: [0xf8fafc, 0x90e0ef],
  },
  polka: {
    earStyle: 'normal',
    noseScale: [1.14, 0.86, 0.94],
    eyeScale: 1.04,
    browStyle: 'friendly',
    mouthStyle: 'cheeky',
    cuffColorOverride: 0x0b2545,
  },
  stripes: {
    // Abejita
    earStyle: 'compact',
    noseScale: [0.96, 0.84, 0.9],
    eyeScale: 1.04,
    browStyle: 'friendly',
    mouthStyle: 'cheeky',
    mittenColors: [0x1e293b, 0x1e293b],
    bootColorOverride: 0x1e293b,
    cuffColorOverride: 0xffd166,
  },
  spots: {
    // Pitufo
    earStyle: 'large',
    noseScale: [1.46, 1.16, 1.32],
    eyeScale: 1.08,
    browStyle: 'friendly',
    mouthStyle: 'big_open',
    mittenColors: [0xf8fafc, 0xf8fafc],
    bootColorOverride: 0xf8fafc,
  },
  bandana: {
    // Bandana
    earStyle: 'normal',
    noseScale: [1.12, 0.86, 0.96],
    eyeScale: 0.96,
    browStyle: 'determined',
    mouthStyle: 'smirk',
    mittenColors: [0x1f2937, 0x1f2937],
    cuffColorOverride: 0xff7b00,
  },
  cheeks: {
    // Lima
    earStyle: 'normal',
    noseScale: [1.05, 0.82, 0.9],
    eyeScale: 1.16,
    browStyle: 'friendly',
    mouthStyle: 'big_open',
  },
  panda: {
    // Panda
    earStyle: 'bear',
    earColorOverride: 0x18181b,
    noseScale: [1.34, 0.92, 0.96],
    eyeScale: 1.0,
    browStyle: 'friendly',
    mouthStyle: 'gentle',
    mittenColors: [0x18181b, 0x18181b],
    bootColorOverride: 0x18181b,
    cuffColorOverride: 0x3f3f46,
  },
  neon_circuit: {
    // Flúor (pink circuit)
    earStyle: 'normal',
    noseScale: [1.08, 0.82, 0.92],
    eyeScale: 1.04,
    eyeGlowColor: 0x00f5ff,
    browStyle: 'determined',
    mouthStyle: 'smirk',
    cuffColorOverride: 0x00f5ff,
  },
  volt_bolts: {
    // Eléctrico (electric cyan + lightning bolts)
    earStyle: 'compact',
    noseScale: [1.05, 0.8, 0.92],
    eyeScale: 1.08,
    eyeGlowColor: 0x00f0ff,
    browStyle: 'determined',
    mouthStyle: 'cheeky',
    mittenColors: [0x0f172a, 0x0f172a],
    bootColorOverride: 0x0f172a,
    cuffColorOverride: 0x00f0ff,
  },
  toxic_splatter: {
    // Tóxico (radioactive green + deep purple rings/splatter)
    earStyle: 'large',
    earColorOverride: 0x2e1065,
    noseScale: [1.18, 0.88, 0.98],
    eyeScale: 1.1,
    eyeGlowColor: 0x39ff14,
    browStyle: 'mischievous',
    mouthStyle: 'mischievous',
    mittenColors: [0x2e1065, 0x2e1065],
    bootColorOverride: 0x2e1065,
    cuffColorOverride: 0x39ff14,
  },
};

const skinTextureCache = new Map<string, THREE.CanvasTexture>();

let sharedTorsoGeo: THREE.LatheGeometry | null = null;
let sharedHeadGeo: THREE.SphereGeometry | null = null;
let sharedCollarGeo: THREE.TorusGeometry | null = null;
let sharedTrumpetBellGeo: THREE.LatheGeometry | null = null;

function getTorsoGeo(): THREE.LatheGeometry {
  if (sharedTorsoGeo) return sharedTorsoGeo;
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

function getTrumpetBellGeo(): THREE.LatheGeometry {
  if (sharedTrumpetBellGeo) return sharedTrumpetBellGeo;
  // Flared brass trumpet bell pointing downward (-Y)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.036, 0.16),
    new THREE.Vector2(0.038, 0.06),
    new THREE.Vector2(0.048, -0.02),
    new THREE.Vector2(0.072, -0.09),
    new THREE.Vector2(0.118, -0.145),
    new THREE.Vector2(0.185, -0.185),
    new THREE.Vector2(0.195, -0.195),
    new THREE.Vector2(0.175, -0.195),
    new THREE.Vector2(0.105, -0.14),
    new THREE.Vector2(0.032, 0.02),
  ];
  sharedTrumpetBellGeo = new THREE.LatheGeometry(pts, 28);
  sharedTrumpetBellGeo.computeVertexNormals();
  return sharedTrumpetBellGeo;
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
  const key = `v2_${baseColor.toString(16)}_${pattern}_${patternColor.toString(16)}_${part}_${fluorescent ? 1 : 0}`;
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

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, hexToCss(lightenHex(baseColor, 0.1)));
  grad.addColorStop(0.55, baseCss);
  grad.addColorStop(1, darkBaseCss);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  switch (pattern) {
    case 'freckles': {
      ctx.fillStyle = patCss;
      if (part === 'head') {
        const dots: Array<[number, number, number]> = [
          [204, 140, 5.2], [216, 148, 4.4], [226, 138, 4.8], [194, 150, 4.0], [210, 158, 3.8],
          [238, 134, 3.6], [256, 132, 3.8], [274, 134, 3.6],
          [286, 138, 4.8], [296, 148, 4.4], [308, 140, 5.2], [318, 150, 4.0], [302, 158, 3.8],
          [246, 124, 3.0], [266, 124, 3.0],
          [120, 120, 4.2], [140, 135, 3.5], [392, 120, 4.2], [372, 135, 3.5],
        ];
        for (const [x, y, r] of dots) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.ellipse(256, 144, 62, 54, 0, 0, Math.PI * 2);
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
      ctx.fillStyle = patCss;
      if (part === 'head') {
        ctx.beginPath();
        ctx.ellipse(216, 118, 38, 30, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(196, 146, 26, 22, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(240, 92, 22, 16, 0.15, 0, Math.PI * 2);
        ctx.fill();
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
      const cols = 10;
      const rows = 5;
      const stepX = w / cols;
      const stepY = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const offset = (r % 2) * (stepX * 0.5);
          const x = (c * stepX + offset + stepX * 0.25) % w;
          const y = r * stepY + stepY * 0.5;
          if (part === 'head' && Math.abs(x - 256) < 42 && Math.abs(y - 134) < 34) continue;
          const radius = part === 'head' ? 11.5 : 13.5;
          ctx.fillStyle = patCss;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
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
      // Abejita bold bee stripes
      ctx.fillStyle = patCss;
      if (part === 'head') {
        const stripeYs = [42, 82, 182, 214];
        for (const sy of stripeYs) {
          ctx.fillRect(0, sy, w, 16);
        }
        for (const side of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse(256 + side * (78 + i * 16), 120 + i * 16, 22, 6.5, side * 0.18, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        const bandH = 28;
        for (let y = 16; y < h; y += bandH * 2) {
          ctx.fillRect(0, y, w, bandH);
        }
      }
      break;
    }

    case 'spots': {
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
        ctx.fillStyle = patCss;
        ctx.fillRect(0, 74, w, 34);
        ctx.fillStyle = '#fff7ed';
        ctx.fillRect(0, 71, w, 4.5);
        ctx.fillRect(0, 106, w, 4.5);
        ctx.strokeStyle = '#fff7ed';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(240, 96);
        ctx.lineTo(256, 82);
        ctx.lineTo(272, 96);
        ctx.stroke();
      } else {
        ctx.fillStyle = patCss;
        ctx.fillRect(0, 148, w, 36);
        ctx.fillStyle = '#fff7ed';
        ctx.fillRect(0, 144, w, 5);
        ctx.fillRect(0, 184, w, 5);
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
        ctx.fillStyle = patCss;
        ctx.beginPath();
        ctx.ellipse(202, 146, 28, 21, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(310, 146, 28, 21, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5f7';
        ctx.beginPath();
        ctx.arc(194, 140, 4.8, 0, Math.PI * 2);
        ctx.arc(302, 140, 4.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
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
        ctx.beginPath();
        ctx.ellipse(222, 126, 25, 21, -0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(290, 126, 25, 21, 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(48, 152, 54, 34, 0, 0, Math.PI * 2);
        ctx.ellipse(464, 152, 54, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(0, 0, w, 92);
        ctx.fillRect(0, 198, w, 58);
      }
      break;
    }

    case 'neon_circuit': {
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
      // Radioactive concentric hazard rings + bold dark-purple acid splatters
      const drawBioRing = (cx: number, cy: number, r: number) => {
        ctx.strokeStyle = patCss;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = patCss;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      };
      if (part === 'torso') {
        // Bold radioactive target emblem on front chest!
        drawBioRing(256, 134, 42);
        drawBioRing(92, 136, 26);
        drawBioRing(420, 136, 26);
      } else {
        drawBioRing(256, 62, 18);
      }
      ctx.fillStyle = patCss;
      const splats: Array<[number, number, number]> = part === 'head'
        ? [[174, 96, 22], [338, 96, 22], [132, 152, 18], [380, 150, 20], [72, 120, 26], [440, 122, 24]]
        : [[172, 174, 22], [344, 168, 22], [156, 76, 18], [356, 78, 18], [46, 170, 22], [466, 170, 22]];
      for (const [cx, cy, r] of splats) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - r * 0.22, cy, r * 0.44, r * 1.4);
        ctx.beginPath();
        ctx.arc(cx, cy + r * 1.4, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'volt_bolts': {
      // Sharp electric-cyan & deep-navy lightning bolts with bright white core edge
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
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      };
      if (part === 'head') {
        drawBolt(166, 112, 0.88);
        drawBolt(346, 112, 0.88);
        drawBolt(256, 64, 0.68);
        drawBolt(72, 128, 0.96);
        drawBolt(440, 128, 0.96);
      } else {
        drawBolt(256, 134, 1.25);
        drawBolt(140, 128, 0.98);
        drawBolt(372, 128, 0.98);
        drawBolt(48, 140, 0.92);
        drawBolt(464, 140, 0.92);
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

function buildClassicEyes(parent: THREE.Group, personality: StylePersonality): void {
  const s = personality.eyeScale;
  const glowColor = personality.eyeGlowColor;

  const scleraMat = glowColor
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: glowColor,
        emissiveIntensity: 0.75,
        roughness: 0.12,
      })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.02 });

  const pupilMat = glowColor
    ? new THREE.MeshStandardMaterial({
        color: 0x0b1020,
        emissive: glowColor,
        emissiveIntensity: 0.25,
        roughness: 0.12,
      })
    : new THREE.MeshStandardMaterial({ color: 0x111526, roughness: 0.12, metalness: 0.15 });

  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const scleraGeo = new THREE.SphereGeometry(0.068 * s, 18, 14);
  const pupilGeo = new THREE.SphereGeometry(0.044 * s, 14, 12);
  const shineGeo = new THREE.SphereGeometry(0.017 * s, 10, 8);

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.125, 0.345, 0.318);
    eyeGroup.rotation.y = side * 0.24;

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(0.92, 1.12, 0.56);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(0.92, 1.06, 0.52);
    pupil.position.set(0, -0.004, 0.024 * s);
    eyeGroup.add(pupil);

    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(-0.018 * s, 0.022 * s, 0.042 * s);
    eyeGroup.add(shine);

    const shine2 = new THREE.Mesh(new THREE.SphereGeometry(0.009 * s, 8, 8), shineMat);
    shine2.position.set(0.016 * s, -0.018 * s, 0.042 * s);
    eyeGroup.add(shine2);

    parent.add(eyeGroup);
  }
}

function buildEyebrows(parent: THREE.Group, browColor: number, browStyle: StylePersonality['browStyle']): void {
  const browMat = new THREE.MeshStandardMaterial({ color: browColor, roughness: 0.55 });
  const browGeo = new THREE.CapsuleGeometry(0.015, 0.062, 6, 10);
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(side * 0.128, 0.435, 0.312);
    if (browStyle === 'determined') {
      brow.rotation.z = Math.PI / 2 + side * 0.24;
      brow.position.y = 0.425;
    } else if (browStyle === 'mischievous') {
      brow.rotation.z = Math.PI / 2 + side * 0.32;
      brow.position.y = side === 1 ? 0.442 : 0.422;
    } else {
      brow.rotation.z = Math.PI / 2 - side * 0.2;
    }
    brow.rotation.y = side * 0.22;
    parent.add(brow);
  }
}

function buildMouth(parent: THREE.Group, mouthStyle: StylePersonality['mouthStyle']): void {
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x241926, roughness: 0.5 });

  if (mouthStyle === 'big_open') {
    // Cheerful open happy D-smile with cute coral tongue
    const cavity = new THREE.Mesh(
      new THREE.CircleGeometry(0.064, 20, Math.PI, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x2a1426, side: THREE.DoubleSide })
    );
    cavity.position.set(0, 0.232, 0.352);
    parent.add(cavity);

    const tongue = new THREE.Mesh(
      new THREE.CircleGeometry(0.036, 14, Math.PI, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xff5c8a, side: THREE.DoubleSide })
    );
    tongue.position.set(0, 0.214, 0.355);
    parent.add(tongue);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.012, 10, 20, Math.PI), mouthMat);
    lip.rotation.z = Math.PI;
    lip.position.set(0, 0.232, 0.35);
    parent.add(lip);
    return;
  }

  if (mouthStyle === 'smirk') {
    const smirk = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 10, 18, Math.PI * 0.55), mouthMat);
    smirk.rotation.z = Math.PI + Math.PI * 0.32;
    smirk.position.set(0.016, 0.236, 0.348);
    parent.add(smirk);
    return;
  }

  if (mouthStyle === 'mischievous') {
    // Wide mischievous grin with bright neon-white tooth gleam
    const grin = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 10, 22, Math.PI * 0.86), mouthMat);
    grin.rotation.z = Math.PI + Math.PI * 0.07;
    grin.position.set(0, 0.244, 0.344);
    parent.add(grin);

    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(0.014, 0.028, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    fang.rotation.x = Math.PI;
    fang.position.set(0.042, 0.212, 0.355);
    parent.add(fang);
    return;
  }

  if (mouthStyle === 'cheeky') {
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.015, 10, 20, Math.PI * 0.82), mouthMat);
    mouth.rotation.z = Math.PI + Math.PI * 0.14;
    mouth.position.set(0.006, 0.242, 0.346);
    parent.add(mouth);
    return;
  }

  if (mouthStyle === 'gentle') {
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.013, 10, 18, Math.PI * 0.72), mouthMat);
    mouth.rotation.z = Math.PI + Math.PI * 0.14;
    mouth.position.set(0, 0.236, 0.348);
    parent.add(mouth);
    return;
  }

  // Default warm smile
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 10, 20, Math.PI * 0.78), mouthMat);
  mouth.rotation.z = Math.PI + Math.PI * 0.11;
  mouth.position.set(0, 0.242, 0.346);
  parent.add(mouth);
}

function buildVisor(
  parent: THREE.Group,
  visor: VisorKind,
  browColor: number,
  personality: StylePersonality
): void {
  if (visor === 'classic') {
    buildClassicEyes(parent, personality);
    buildEyebrows(parent, browColor, personality.browStyle);
    return;
  }

  if (visor === 'cyclops') {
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
      new THREE.MeshStandardMaterial({
        color: personality.eyeGlowColor ?? 0x0ea5e9,
        emissive: personality.eyeGlowColor ?? 0x000000,
        emissiveIntensity: personality.eyeGlowColor ? 0.55 : 0,
        roughness: 0.15,
        metalness: 0.1,
      })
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

      const glint = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.042), shineMat);
      glint.position.set(-0.038, 0.0, 0.002);
      glint.rotation.z = -0.35;
      lensGroup.add(glint);

      parent.add(lensGroup);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.34), frameMat);
      arm.position.set(side * 0.315, 0.365, 0.16);
      arm.rotation.y = -side * 0.18;
      parent.add(arm);
    }

    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 10), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.37, 0.375);
    parent.add(bridge);

    buildEyebrows(parent, browColor, personality.browStyle);
    return;
  }

  if (visor === 'monocle') {
    buildClassicEyes(parent, personality);
    buildEyebrows(parent, browColor, personality.browStyle);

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

    const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), goldMat);
    clasp.position.set(0.095, -0.01, 0);
    monoGroup.add(clasp);

    const glint = new THREE.Mesh(
      new THREE.CircleGeometry(0.018, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    glint.position.set(-0.032, 0.034, 0.008);
    monoGroup.add(glint);

    parent.add(monoGroup);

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
    // Cyborg: sleek curved futuristic cyber-visor wrap with glowing neon strip + metallic side emitter pods (NO reticle/monocle!)
    const podMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.82 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.85 });
    const magentaGlow = new THREE.MeshBasicMaterial({ color: 0xff00aa });
    const cyanHoloMat = new THREE.MeshStandardMaterial({
      color: 0x00f5d4,
      emissive: 0x00f5d4,
      emissiveIntensity: 0.95,
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });

    // Sleek curved wrap-around cyber visor shield
    const shieldGeo = new THREE.CylinderGeometry(
      0.388,
      0.388,
      0.132,
      36,
      1,
      true,
      -Math.PI * 0.39,
      Math.PI * 0.78
    );
    const shield = new THREE.Mesh(shieldGeo, cyanHoloMat);
    shield.position.set(0, 0.352, 0.015);
    parent.add(shield);

    // Bright central neon scanning strip
    const beamGeo = new THREE.CylinderGeometry(
      0.398,
      0.398,
      0.032,
      36,
      1,
      true,
      -Math.PI * 0.36,
      Math.PI * 0.72
    );
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    beam.position.set(0, 0.352, 0.015);
    parent.add(beam);

    // Sleek chrome upper/lower cyber frame rails
    const railGeo = new THREE.CylinderGeometry(
      0.394,
      0.394,
      0.018,
      32,
      1,
      true,
      -Math.PI * 0.40,
      Math.PI * 0.80
    );
    const topRail = new THREE.Mesh(railGeo, chromeMat);
    topRail.position.set(0, 0.422, 0.015);
    const botRail = new THREE.Mesh(railGeo, magentaGlow);
    botRail.position.set(0, 0.284, 0.015);
    parent.add(topRail, botRail);

    // Sculpted metallic side emitter pods on temples
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.14, 0.17), podMat);
      pod.position.set(side * 0.356, 0.352, 0.07);
      pod.rotation.y = side * 0.22;
      parent.add(pod);

      const accentFin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.04, 0.15), chromeMat);
      accentFin.position.set(side * 0.392, 0.38, 0.06);
      accentFin.rotation.y = side * 0.22;
      parent.add(accentFin);

      const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), magentaGlow);
      led.position.set(side * 0.392, 0.335, 0.11);
      parent.add(led);
    }
  }
}

function buildHat(
  parent: THREE.Group,
  hat: HatKind,
  spinners: THREE.Object3D[]
): void {
  if (hat === 'none') return;

  if (hat === 'cap') {
    // Stylized Military / Tactical Helmet ("Casco") raised higher so eyes & eyebrows are completely clear!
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
    helmetGroup.position.set(0, 0.47, -0.02);
    helmetGroup.rotation.x = -0.14;

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.372, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.50),
      shellMat
    );
    dome.scale.set(1.06, 0.9, 1.07);
    helmetGroup.add(dome);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.382, 0.028, 12, 32), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, -0.008, -0.005);
    rim.scale.set(1.03, 1.05, 1);
    helmetGroup.add(rim);

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.415, 0.024, 24, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
      shellMat
    );
    brim.position.set(0, -0.002, 0.042);
    brim.rotation.x = 0.1;
    helmetGroup.add(brim);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.362, 0.02, 10, 32), strapMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.068, 0);
    band.scale.set(1.05, 1.06, 1);
    helmetGroup.add(band);

    for (const side of [-1, 1]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.06, 0.068), rimMat);
      clip.position.set(side * 0.382, 0.068, 0.015);
      helmetGroup.add(clip);
    }

    const emblemBack = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 16), rimMat);
    emblemBack.rotation.x = Math.PI / 2 - 0.28;
    emblemBack.position.set(0, 0.135, 0.355);
    helmetGroup.add(emblemBack);

    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), badgeMat);
    star.scale.set(1, 1, 0.42);
    star.position.set(0, 0.14, 0.37);
    star.rotation.x = -0.28;
    helmetGroup.add(star);

    parent.add(helmetGroup);
    return;
  }

  if (hat === 'antenna') {
    // Sleek, spectacular sci-fi antenna (NO satellite dish!): sculpted base, twin spark prongs, glowing energy coil rings, vibrant glowing beacon orb + angled orbital ring!
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.76 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.68 });
    const orbCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const orbGlowMat = new THREE.MeshStandardMaterial({
      color: 0x06d6a0,
      emissive: 0x06d6a0,
      emissiveIntensity: 1.15,
      roughness: 0.1,
      transparent: true,
      opacity: 0.86,
    });
    const ringGlowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

    const antGroup = new THREE.Group();
    antGroup.position.set(0, 0.64, 0);

    // Sculpted sci-fi stepped base mount
    const baseOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.135, 0.052, 24), darkMetalMat);
    baseOuter.position.y = 0.024;
    antGroup.add(baseOuter);

    const baseGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.011, 8, 24), ringGlowMat);
    baseGlowRing.rotation.x = Math.PI / 2;
    baseGlowRing.position.y = 0.05;
    antGroup.add(baseGlowRing);

    // Twin sleek swept-up spark prongs flanking the mast base
    for (const side of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 0.16, 10), metalMat);
      prong.position.set(side * 0.088, 0.11, 0);
      prong.rotation.z = -side * 0.36;
      antGroup.add(prong);

      const sparkTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), ringGlowMat);
      sparkTip.position.set(side * 0.118, 0.185, 0);
      antGroup.add(sparkTip);
    }

    // Sleek tapered central mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.036, 0.36, 16), metalMat);
    mast.position.y = 0.22;
    antGroup.add(mast);

    // 3 glowing energy coil rings ascending the mast
    const coilSpecs: Array<[number, number]> = [
      [0.14, 0.058],
      [0.22, 0.048],
      [0.30, 0.038],
    ];
    for (const [cy, cr] of coilSpecs) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(cr, 0.011, 8, 22), ringGlowMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = cy;
      antGroup.add(coil);
    }

    // Vibrant glowing beacon orb at tip + angled orbital energy ring
    const orbGroup = new THREE.Group();
    orbGroup.position.y = 0.425;

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), orbCoreMat);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 16), orbGlowMat);
    orbGroup.add(core, shell);

    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.013, 10, 28), ringGlowMat);
    orbitRing.rotation.x = Math.PI * 0.36;
    orbitRing.rotation.z = 0.28;
    orbGroup.add(orbitRing);
    spinners.push(orbitRing);

    antGroup.add(orbGroup);
    parent.add(antGroup);
    return;
  }

  if (hat === 'horns') {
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

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 10, 18), bandMat);
      collar.position.set(side * 0.20, 0.58, 0.02);
      collar.rotation.x = Math.PI / 2;
      collar.rotation.y = side * 0.45;
      parent.add(collar);
    }
    return;
  }

  if (hat === 'halo') {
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

  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x262b3d, roughness: 0.34, metalness: 0.68 });

  if (style === 'volcano') {
    // Sculpted miniature rocky volcano cone on the back with glowing molten crater rim, shooting a chunky lava flow!
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x44393b,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    });
    const darkRockMat = new THREE.MeshStandardMaterial({
      color: 0x2d2528,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    });
    const magmaMat = new THREE.MeshBasicMaterial({ color: 0xff5400 });
    const hotCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff07c });

    // Rugged rocky volcano body (wide craggy base at top, molten crater opening at bottom)
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.125, 0.36, 9), rockMat);
    cone.position.set(0, 0.04, -0.02);
    thrusterGroup.add(cone);

    // Sculpted rocky ridge boulders around the volcano flanks
    const rockSpecs: Array<[number, number, number, number]> = [
      [-0.14, 0.14, -0.04, 0.085],
      [0.14, 0.12, -0.05, 0.08],
      [0.0, 0.16, -0.11, 0.095],
      [-0.11, -0.02, -0.10, 0.068],
      [0.12, -0.03, -0.09, 0.065],
    ];
    for (const [rx, ry, rz, rr] of rockSpecs) {
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 0), darkRockMat);
      boulder.position.set(rx, ry, rz);
      thrusterGroup.add(boulder);
    }

    // Glowing molten magma veins running down the volcano sides
    for (const side of [-1, 0, 1]) {
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.2, 0.024), magmaMat);
      vein.position.set(side * 0.075, -0.01, -0.135 + Math.abs(side) * 0.03);
      vein.rotation.z = side * 0.22;
      vein.rotation.x = 0.28;
      thrusterGroup.add(vein);
    }

    // Glowing molten crater rim at bottom exit
    const craterRim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.032, 10, 18), magmaMat);
    craterRim.rotation.x = Math.PI / 2;
    craterRim.position.set(0, -0.145, -0.02);
    thrusterGroup.add(craterRim);

    const craterPool = new THREE.Mesh(new THREE.CircleGeometry(0.105, 16), hotCoreMat);
    craterPool.rotation.x = Math.PI / 2;
    craterPool.position.set(0, -0.15, -0.02);
    thrusterGroup.add(craterPool);

    // Chunky lava flow exhaust + incandescent core + molten lava blobs/droplets!
    const lavaStream = buildMultiLayerFlame(0xff4d00, 0xfff07c, 0.125, 0.56);
    lavaStream.position.set(0, -0.16, -0.02);
    flameGroup.add(lavaStream);

    const blobSpecs: Array<[number, number, number, number, boolean]> = [
      [-0.11, -0.32, -0.04, 0.044, false],
      [0.12, -0.38, -0.06, 0.038, true],
      [-0.06, -0.52, -0.09, 0.034, true],
      [0.08, -0.56, 0.02, 0.03, false],
      [0.0, -0.66, -0.04, 0.036, true],
    ];
    for (const [bx, by, bz, br, hot] of blobSpecs) {
      const blob = new THREE.Mesh(
        new THREE.SphereGeometry(br, 10, 8),
        hot ? hotCoreMat : magmaMat
      );
      blob.scale.set(0.95, 1.35, 0.95);
      blob.position.set(bx, by, bz);
      flameGroup.add(blob);
    }
  } else if (style === 'hose') {
    // Stylized pressurized water pump / hose tank (blue/yellow tank + curved hose & nozzle) shooting a pressurized water jet!
    const tankBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.32 });
    const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.25 });
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.15 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.72 });

    // Pressurized blue water tank
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.22, 12, 20), tankBlueMat);
    tank.position.set(-0.04, 0.06, -0.01);
    thrusterGroup.add(tank);

    // Bright yellow safety bands around tank
    const bandTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.055, 20), safetyYellowMat);
    bandTop.position.set(-0.04, 0.13, -0.01);
    const bandBot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.042, 20), safetyYellowMat);
    bandBot.position.set(-0.04, -0.04, -0.01);
    thrusterGroup.add(bandTop, bandBot);

    // Cute pressure gauge on back of tank
    const gaugeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.028, 16), brassMat);
    gaugeRim.rotation.x = Math.PI / 2;
    gaugeRim.position.set(-0.04, 0.05, -0.148);
    const gaugeFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.038, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    gaugeFace.rotation.y = Math.PI;
    gaugeFace.position.set(-0.04, 0.05, -0.164);
    thrusterGroup.add(gaugeRim, gaugeFace);

    // Curved pressurized hose looping from top of tank around to the spray nozzle
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.24, -0.01),
      new THREE.Vector3(0.14, 0.26, -0.04),
      new THREE.Vector3(0.19, 0.08, -0.07),
      new THREE.Vector3(0.08, -0.10, -0.04),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 22, 0.032, 10, false), hoseMat);
    thrusterGroup.add(hose);

    // Pressurized spray nozzle pointing downward
    const nozzleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.12, 16), safetyYellowMat);
    nozzleBody.position.set(0.06, -0.15, -0.04);
    const nozzleTip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.036, 0.05, 16), brassMat);
    nozzleTip.position.set(0.06, -0.22, -0.04);
    thrusterGroup.add(nozzleBody, nozzleTip);

    // Pressurized water jet: bright translucent cyan stream + white foam rings + splash droplets!
    const waterOuterMat = new THREE.MeshBasicMaterial({
      color: 0x00bbf9,
      transparent: true,
      opacity: 0.78,
    });
    const waterCoreMat = new THREE.MeshBasicMaterial({ color: 0xe0fbff });
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });

    const jetOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.135, 0.54, 16), waterOuterMat);
    jetOuter.position.set(0.06, -0.50, -0.04);
    const jetCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.065, 0.46, 12), waterCoreMat);
    jetCore.position.set(0.06, -0.46, -0.04);
    flameGroup.add(jetOuter, jetCore);

    // White foam spray rings
    const ringYs: Array<[number, number]> = [
      [-0.31, 0.068],
      [-0.46, 0.105],
      [-0.62, 0.145],
    ];
    for (const [ry, rr] of ringYs) {
      const foamRing = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.018, 8, 20), foamMat);
      foamRing.rotation.x = Math.PI / 2;
      foamRing.position.set(0.06, ry, -0.04);
      flameGroup.add(foamRing);
    }

    // Splash water droplets
    const drops: Array<[number, number, number, number]> = [
      [-0.06, -0.38, -0.08, 0.028],
      [0.18, -0.42, -0.06, 0.03],
      [-0.04, -0.58, 0.03, 0.032],
      [0.19, -0.60, -0.09, 0.026],
      [0.06, -0.74, -0.04, 0.034],
    ];
    for (const [dx, dy, dz, dr] of drops) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(dr, 10, 8), foamMat);
      drop.scale.set(0.85, 1.35, 0.85);
      drop.position.set(dx, dy, dz);
      flameGroup.add(drop);
    }
  } else if (style === 'cyber') {
    // Angular cyber twin-booster with glowing neon side vents & hexagonal nozzles
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1a1829, roughness: 0.28, metalness: 0.72 });
    const neonGlow = new THREE.MeshBasicMaterial({ color: 0xff4d6d });
    const neonTrim = new THREE.MeshBasicMaterial({ color: 0xffb3c1 });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.14), chassisMat);
    plate.position.set(0, 0.05, 0.01);
    thrusterGroup.add(plate);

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

      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.18, 0.055), neonGlow);
      vent.position.set(side * 0.215, 0.04, -0.02);
      thrusterGroup.add(vent);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.088, 0.095, 6), darkMetalMat);
      nozzle.position.set(bx, -0.17, -0.02);
      thrusterGroup.add(nozzle);

      const f = buildMultiLayerFlame(flameDef.outer, flameDef.inner, 0.092, 0.5);
      f.position.set(bx, -0.21, -0.02);
      flameGroup.add(f);
    }
  } else if (style === 'trumpet') {
    // Gleaming golden brass trumpet/horn on the back (flared bell pointing down + valve pistons/tubing) shooting golden sound-wave bursts!
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xffc933,
      roughness: 0.16,
      metalness: 0.84,
      emissive: 0x92400e,
      emissiveIntensity: 0.14,
    });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.25, metalness: 0.1 });

    // Flared brass trumpet bell pointing downward
    const bell = new THREE.Mesh(getTrumpetBellGeo(), brassMat);
    bell.position.set(0, 0.01, -0.05);
    thrusterGroup.add(bell);

    // Trumpet tubing loop behind the bell
    const loopTube = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 12, 24), brassMat);
    loopTube.scale.set(0.65, 1.35, 1);
    loopTube.position.set(0.055, 0.14, -0.02);
    thrusterGroup.add(loopTube);

    // Mouthpiece sticking slightly out top
    const mouthpiece = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.016, 0.075, 14), brassMat);
    mouthpiece.position.set(0.09, 0.30, -0.02);
    thrusterGroup.add(mouthpiece);

    // 3 cute brass piston valves with pearl/ivory caps
    for (let i = 0; i < 3; i++) {
      const vy = 0.08 + i * 0.062;
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 12), brassMat);
      valve.rotation.z = Math.PI / 2;
      valve.position.set(0.125, vy, -0.02);
      thrusterGroup.add(valve);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), ivoryMat);
      cap.position.set(0.175, vy, -0.02);
      thrusterGroup.add(cap);
    }

    // Golden sound-wave bursts: bright brass blast core + 3 expanding concentric golden sound rings!
    const blastCore = buildMultiLayerFlame(0xf59e0b, 0xffffff, 0.11, 0.36);
    blastCore.position.set(0, -0.19, -0.05);
    flameGroup.add(blastCore);

    const waveSpecs: Array<[number, number, number, number]> = [
      [-0.28, 0.15, 0.02, 0.95],
      [-0.43, 0.215, 0.022, 0.8],
      [-0.59, 0.285, 0.02, 0.62],
    ];
    for (const [wy, wr, tube, opacity] of waveSpecs) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(wr, tube, 10, 28),
        new THREE.MeshBasicMaterial({
          color: wy > -0.35 ? 0xfff3b0 : 0xffbe0b,
          transparent: true,
          opacity,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, wy, -0.05);
      flameGroup.add(ring);
    }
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

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.09), darkVioletMat);
    spine.position.set(0, 0.04, 0.05);
    thrusterGroup.add(spine);

    const ringGroup = new THREE.Group();
    ringGroup.position.set(0, 0.04, -0.08);

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.028, 14, 32), darkVioletMat);
    const energyRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.015, 10, 32), cyanCoreMat);
    ringGroup.add(outerRing, energyRing);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.082, 0.068), plasmaGlowMat);
      coil.position.set(Math.cos(a) * 0.205, Math.sin(a) * 0.205, 0);
      coil.rotation.z = a;
      ringGroup.add(coil);
    }

    const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 14), cyanCoreMat);
    const coreAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.102, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x9b5de5, transparent: true, opacity: 0.45 })
    );
    ringGroup.add(coreOrb, coreAura);
    spinners.push(ringGroup);

    thrusterGroup.add(ringGroup);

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
  const personality = STYLE_PERSONALITIES[pattern] ?? STYLE_PERSONALITIES.freckles;

  const headTex = createSkinTexture(custom.color, pattern, patternColor, 'head', isFluorescent);
  const torsoTex = createSkinTexture(custom.color, pattern, patternColor, 'torso', isFluorescent);

  const headMat = new THREE.MeshStandardMaterial({
    map: headTex,
    roughness: 0.42,
    metalness: 0.04,
    emissive: isFluorescent ? custom.color : 0x000000,
    emissiveMap: isFluorescent ? headTex : null,
    emissiveIntensity: isFluorescent ? 0.48 : 0,
  });

  const torsoMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    roughness: 0.44,
    metalness: 0.04,
    emissive: isFluorescent ? custom.color : 0x000000,
    emissiveMap: isFluorescent ? torsoTex : null,
    emissiveIntensity: isFluorescent ? 0.46 : 0,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: custom.accentColor,
    roughness: 0.36,
    metalness: 0.06,
    emissive: isFluorescent ? custom.accentColor : 0x000000,
    emissiveIntensity: isFluorescent ? 0.28 : 0,
  });

  const cuffColor = personality.cuffColorOverride ?? 0x262b3d;
  const cuffMat = new THREE.MeshStandardMaterial({
    color: cuffColor,
    roughness: 0.45,
    metalness: 0.18,
    emissive: isFluorescent && personality.cuffColorOverride ? cuffColor : 0x000000,
    emissiveIntensity: isFluorescent && personality.cuffColorOverride ? 0.45 : 0,
  });

  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x1e2230,
    roughness: 0.72,
    metalness: 0.08,
  });

  // 1. Sculpted PEAK-inspired chubby climber torso (CLEAN front — NO backpack harness!)
  const torso = new THREE.Mesh(getTorsoGeo(), torsoMat);
  torso.rotation.y = Math.PI;
  torso.castShadow = Boolean(options.castShadow);
  bodyGroup.add(torso);

  // 2. Soft climber collar / neck transition
  const collar = new THREE.Mesh(getCollarGeo(), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.06, 1.02, 0.85);
  collar.position.set(0, 0.065, 0.01);
  bodyGroup.add(collar);

  // 3. Distinct rounded expressive head
  const head = new THREE.Mesh(getHeadGeo(), headMat);
  head.scale.set(1.05, 0.96, 1.02);
  head.position.set(0, 0.34, 0);
  head.rotation.y = -Math.PI / 2;
  head.castShadow = Boolean(options.castShadow);
  bodyGroup.add(head);

  // Per-style sculpted ears
  const earColor = personality.earColorOverride ?? custom.color;
  const earMat = new THREE.MeshStandardMaterial({
    color: earColor,
    roughness: 0.44,
    metalness: 0.04,
    emissive: isFluorescent && !personality.earColorOverride ? custom.color : 0x000000,
    emissiveIntensity: isFluorescent && !personality.earColorOverride ? 0.38 : 0,
  });
  if (personality.earStyle === 'bear') {
    // Cute round Panda bear ears perched higher on top-sides
    const bearEarGeo = new THREE.SphereGeometry(0.105, 18, 14);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(bearEarGeo, earMat);
      ear.scale.set(1.0, 1.0, 0.65);
      ear.position.set(side * 0.26, 0.58, -0.02);
      bodyGroup.add(ear);
    }
  } else {
    const earRadius = personality.earStyle === 'large' ? 0.088 : personality.earStyle === 'compact' ? 0.058 : 0.072;
    const earGeo = new THREE.SphereGeometry(earRadius, 16, 12);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.scale.set(0.65, 1.0, 0.85);
      ear.position.set(side * 0.365, 0.335, -0.015);
      bodyGroup.add(ear);
    }
  }

  // Per-style sculpted nose
  const noseMat = new THREE.MeshStandardMaterial({
    color: noseColor,
    roughness: 0.32,
    metalness: 0.06,
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), noseMat);
  nose.scale.set(...personality.noseScale);
  nose.position.set(0, 0.282, 0.356);
  bodyGroup.add(nose);

  // Soft rosy cheeks
  const cheekMat = new THREE.MeshStandardMaterial({
    color: pattern === 'cheeks' ? patternColor : 0xff758f,
    roughness: 0.6,
    transparent: true,
    opacity: pattern === 'cheeks' ? 0.78 : isFluorescent ? 0.16 : 0.36,
  });
  const cheekGeo = new THREE.SphereGeometry(0.056, 14, 10);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.scale.set(1.15, 0.72, 0.35);
    cheek.position.set(side * 0.215, 0.242, 0.295);
    cheek.rotation.y = side * 0.56;
    bodyGroup.add(cheek);
  }

  // Per-style expressive mouth
  buildMouth(bodyGroup, personality.mouthStyle);

  // 4. Expressive Visor / Accessory
  const browColor = pattern === 'panda' ? patternColor : darkenHex(custom.color, 0.42);
  buildVisor(bodyGroup, custom.visor, browColor, personality);

  // 5. Upgraded Hat
  const accentSpinners: THREE.Object3D[] = [];
  buildHat(bodyGroup, custom.hat, accentSpinners);

  // 6. Per-style Rounded Mittens / Hands with Wrist Cuffs
  const makeLimbMat = (hex: number) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.36,
      metalness: 0.06,
      emissive: isFluorescent && hex === custom.accentColor ? hex : 0x000000,
      emissiveIntensity: isFluorescent && hex === custom.accentColor ? 0.28 : 0,
    });

  const handTopMat = personality.mittenColors ? makeLimbMat(personality.mittenColors[0]) : accentMat;
  const handBotMat = personality.mittenColors ? makeLimbMat(personality.mittenColors[1]) : accentMat;
  const bootMat = personality.bootColorOverride ? makeLimbMat(personality.bootColorOverride) : accentMat;

  const handTop = buildMitten(handTopMat, cuffMat, 1);
  const handBot = buildMitten(handBotMat, cuffMat, -1);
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

  // 7. Cute Climbing Boots / Feet with Soles
  const footL = buildBoot(bootMat, soleMat, cuffMat);
  const footR = buildBoot(bootMat, soleMat, cuffMat);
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

  // 8. Distinct 3D Propulsor & Matching Animated Exhaust Flow
  const { thrusterGroup, flameGroup } = buildThruster(custom.flame, accentSpinners);
  if (options.mode === 'preview') {
    thrusterGroup.position.set(0, -0.1, -0.37);
  } else {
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
