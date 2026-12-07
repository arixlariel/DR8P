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

export interface PupilTarget {
  mesh: THREE.Object3D;
  baseX: number;
  baseY: number;
  baseZ: number;
  maxX: number;
  maxY: number;
}

export interface BuiltCharacter {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  faceRig: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  flameGroup: THREE.Group;
  thrusterGroup: THREE.Group;
  blinkTargets: THREE.Object3D[];
  pupilTargets: PupilTarget[];
  accentSpinners: THREE.Object3D[];
}

export interface BuildCharacterOptions {
  mode: 'preview' | 'runner';
  castShadow?: boolean;
}

export interface BlinkState {
  timer: number;
  duration: number;
  blinking: boolean;
  progress: number;
}

export function createBlinkState(seed = 0): BlinkState {
  const frac = Math.abs(Math.sin(seed * 12.9898 + 1.37) * 43758.5453) % 1;
  return {
    timer: 1.8 + frac * 2.4,
    duration: 0.13,
    blinking: false,
    progress: 0,
  };
}

export function updateCharacterBlink(
  blinkTargets: THREE.Object3D[],
  state: BlinkState,
  dt: number
): void {
  if (blinkTargets.length === 0) return;

  if (!state.blinking) {
    state.timer -= dt;
    if (state.timer <= 0) {
      state.blinking = true;
      state.progress = 0;
    }
    return;
  }

  state.progress += dt / state.duration;
  if (state.progress >= 1) {
    state.blinking = false;
    state.progress = 0;
    state.timer = 2.8 + Math.random() * 2.0;
    for (const target of blinkTargets) {
      target.scale.y = 1;
    }
    return;
  }

  // Smooth fast close & open curve (down to 0.08 at midpoint)
  const close = Math.sin(state.progress * Math.PI);
  const sy = Math.max(0.08, 1 - close * 0.92);
  for (const target of blinkTargets) {
    target.scale.y = sy;
  }
}

type MouthStyle =
  | 'smile'
  | 'surprise_o'
  | 'tongue_out'
  | 'tooth_smirk'
  | 'mushroom_smile'
  | 'big_open'
  | 'smirk'
  | 'happy_wide'
  | 'bear_w'
  | 'confident_grin'
  | 'energetic_open'
  | 'mischievous_fang';

interface StylePersonality {
  earStyle: 'normal' | 'bear' | 'large' | 'compact';
  earColorOverride?: number;
  noseScale: [number, number, number];
  eyeScale: number;
  eyeGlowColor?: number;
  browStyle: 'friendly' | 'surprised' | 'playful' | 'determined' | 'mischievous';
  mouthStyle: MouthStyle;
  mittenColors?: [number, number];
  bootColorOverride?: number;
  bootTrimColor?: number;
  cuffColorOverride?: number;
}

const STYLE_PERSONALITIES: Record<SkinPattern, StylePersonality> = {
  freckles: {
    // Coral: warm friendly smile & freckles
    earStyle: 'normal',
    noseScale: [1.05, 0.82, 0.9],
    eyeScale: 1.04,
    browStyle: 'friendly',
    mouthStyle: 'smile',
  },
  vitiligo: {
    // Vitíligo: adorable surprised "o" face + two-tone mittens
    earStyle: 'normal',
    noseScale: [1.08, 0.84, 0.92],
    eyeScale: 1.1,
    browStyle: 'surprised',
    mouthStyle: 'surprise_o',
    mittenColors: [0xf8fafc, 0x90e0ef],
  },
  polka: {
    // Menta: playful tongue sticking out (:P)
    earStyle: 'normal',
    noseScale: [1.1, 0.84, 0.92],
    eyeScale: 1.06,
    browStyle: 'playful',
    mouthStyle: 'tongue_out',
    cuffColorOverride: 0x0b2545,
  },
  stripes: {
    // Abejita: cheeky smirk with cute little white tooth (dientecito)
    earStyle: 'compact',
    noseScale: [0.96, 0.82, 0.9],
    eyeScale: 1.05,
    browStyle: 'playful',
    mouthStyle: 'tooth_smirk',
    mittenColors: [0x1e293b, 0x1e293b],
    bootColorOverride: 0x1e293b,
    cuffColorOverride: 0xffd166,
  },
  spots: {
    // Mushroom: bigger cute round nose + unique joyful grin with corner dimples + white paws
    earStyle: 'large',
    noseScale: [1.48, 1.18, 1.34],
    eyeScale: 1.1,
    browStyle: 'friendly',
    mouthStyle: 'mushroom_smile',
    mittenColors: [0xf8fafc, 0xf8fafc],
    bootColorOverride: 0xf8fafc,
  },
  bandana: {
    // Bandana: cool determined brows + confident smirk
    earStyle: 'normal',
    noseScale: [1.1, 0.86, 0.94],
    eyeScale: 0.98,
    browStyle: 'determined',
    mouthStyle: 'smirk',
    mittenColors: [0x1f2937, 0x1f2937],
    cuffColorOverride: 0xff7b00,
  },
  cheeks: {
    // Lima: extra big bright eyes + big happy smile + rosy cheeks
    earStyle: 'normal',
    noseScale: [1.02, 0.82, 0.9],
    eyeScale: 1.16,
    browStyle: 'friendly',
    mouthStyle: 'happy_wide',
  },
  panda: {
    // Panda: iconic round black bear ears + cute :3 bear mouth + black paws + caramel boot trim matching eyebrows!
    earStyle: 'bear',
    earColorOverride: 0x18181b,
    noseScale: [1.36, 0.92, 0.96],
    eyeScale: 1.02,
    browStyle: 'friendly',
    mouthStyle: 'bear_w',
    mittenColors: [0x18181b, 0x18181b],
    bootColorOverride: 0x18181b,
    bootTrimColor: 0xc0843d,
    cuffColorOverride: 0x3f3f46,
  },
  neon_circuit: {
    // Flúor: pink circuit + glowing cyan eyes + confident grin
    earStyle: 'normal',
    noseScale: [1.06, 0.82, 0.92],
    eyeScale: 1.06,
    eyeGlowColor: 0x00f5ff,
    browStyle: 'determined',
    mouthStyle: 'confident_grin',
    cuffColorOverride: 0x00f5ff,
  },
  volt_bolts: {
    // Eléctrico: electric cyan lightning bolts + glowing cyan eyes + energetic open grin
    earStyle: 'compact',
    noseScale: [1.04, 0.8, 0.92],
    eyeScale: 1.1,
    eyeGlowColor: 0x00f0ff,
    browStyle: 'determined',
    mouthStyle: 'energetic_open',
    mittenColors: [0x0f172a, 0x0f172a],
    bootColorOverride: 0x0f172a,
    cuffColorOverride: 0x00f0ff,
  },
  toxic_splatter: {
    // Tóxico: radioactive lime-green + deep purple rings/ears/paws + glowing green eyes + fanged grin
    earStyle: 'large',
    earColorOverride: 0x2e1065,
    noseScale: [1.18, 0.88, 0.96],
    eyeScale: 1.12,
    eyeGlowColor: 0x39ff14,
    browStyle: 'mischievous',
    mouthStyle: 'mischievous_fang',
    mittenColors: [0x2e1065, 0x2e1065],
    bootColorOverride: 0x2e1065,
    cuffColorOverride: 0x39ff14,
  },
};

const skinTextureCache = new Map<string, THREE.CanvasTexture>();
const pupilTextureCache = new Map<string, THREE.CanvasTexture>();
let sharedSkiLensTex: THREE.CanvasTexture | null = null;

function getSkiLensTexture(): THREE.CanvasTexture {
  if (sharedSkiLensTex) return sharedSkiLensTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Iridescent mirrored sunset-gold -> fiery orange -> electric magenta ski goggle lens
  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0.0, '#ffe066');
  grad.addColorStop(0.35, '#ff7b00');
  grad.addColorStop(0.7, '#ff2e88');
  grad.addColorStop(1.0, '#7c3aed');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Crisp angled mirrored ski-goggle sheen reflections
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.lineTo(84, 0);
  ctx.lineTo(36, 128);
  ctx.lineTo(-2, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.beginPath();
  ctx.moveTo(96, 0);
  ctx.lineTo(114, 0);
  ctx.lineTo(66, 128);
  ctx.lineTo(48, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.beginPath();
  ctx.moveTo(192, 0);
  ctx.lineTo(222, 0);
  ctx.lineTo(174, 128);
  ctx.lineTo(144, 128);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedSkiLensTex = tex;
  return tex;
}

type PupilVariant = 'normal' | 'starry' | 'diamond' | 'spark' | 'toxic';

function createPupilTexture(
  pupilHex: number,
  glowHex?: number,
  variant: PupilVariant = 'normal'
): THREE.CanvasTexture {
  const key = `disc_v2_${pupilHex.toString(16)}_${glowHex ? glowHex.toString(16) : 'none'}_${variant}`;
  const cached = pupilTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Planar CircleGeometry UV maps full [0..256] disc cleanly with ZERO spherical distortion!
  ctx.fillStyle = hexToCss(pupilHex);
  ctx.fillRect(0, 0, size, size);

  const drawFourPointStar = (cx: number, cy: number, outerR: number, innerR: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };

  if (variant === 'starry') {
    // Lima: double-starry kawaii catchlights flush on flat pupil disc
    drawFourPointStar(92, 86, 36, 12, '#ffffff');
    drawFourPointStar(166, 166, 20, 7, '#fef08a');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(166, 86, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'diamond') {
    // Flúor: crisp neon-magenta outer iris ring + electric-cyan inner accent + cyber diamond core
    ctx.strokeStyle = '#ff00aa';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#00f5ff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ff00aa';
    ctx.beginPath();
    ctx.moveTo(128, 66);
    ctx.lineTo(156, 128);
    ctx.lineTo(128, 190);
    ctx.lineTo(100, 128);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(98, 92, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'spark') {
    // Eléctrico: sharp vivid electric-cyan neon iris ring + bright 4-point spark glint flush on pupil!
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(128, 128, 106, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 88, 0, Math.PI * 2);
    ctx.stroke();

    drawFourPointStar(108, 104, 34, 9, '#ffffff');
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.arc(160, 158, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'toxic') {
    // Tóxico: sharp vivid radioactive lime-green neon iris ring + crisp catchlight flush on pupil!
    ctx.strokeStyle = '#39ff14';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(128, 128, 106, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#c8ff9e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(96, 92, 22, 24, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(160, 158, 11, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Crisp flat PEAK white specular catchlights flush on dark pupil disc
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(92, 88, 28, 30, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(164, 162, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  pupilTextureCache.set(key, tex);
  return tex;
}

// Shared 3-band PEAK cel-shading gradient map
let sharedToonGradient: THREE.DataTexture | null = null;
let sharedOutlineMat: THREE.MeshBasicMaterial | null = null;

let sharedBodyGeo: THREE.LatheGeometry | null = null;
let sharedBodyOutlineGeo: THREE.LatheGeometry | null = null;
let sharedTrumpetBellGeo: THREE.LatheGeometry | null = null;

function getToonGradient(): THREE.DataTexture {
  if (sharedToonGradient) return sharedToonGradient;
  // 3 clean toon steps: soft cool shadow, crisp midtone, bright lit band
  const data = new Uint8Array([
    158, 158, 158, 255,
    220, 220, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGradient = tex;
  return tex;
}

function getOutlineMat(): THREE.MeshBasicMaterial {
  if (!sharedOutlineMat) {
    sharedOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x161829,
      side: THREE.BackSide,
    });
  }
  return sharedOutlineMat;
}

function makeToonMat(params: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    gradientMap: getToonGradient(),
    ...params,
  });
}

function addOutlineMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  scaleX = 1.07,
  scaleY = scaleX,
  scaleZ = scaleX,
  pos?: [number, number, number],
  rot?: [number, number, number]
): THREE.Mesh {
  const m = new THREE.Mesh(geo, getOutlineMat());
  m.scale.set(scaleX, scaleY, scaleZ);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

// Seamless PEAK-style single-piece pear/bean silhouette profile:
// Chubby lower torso smoothly flowing into a slightly larger, wider charming head (NO neck seam!)
const BODY_PROFILE_PTS: Array<[number, number]> = [
  [0.0, -0.47],
  [0.14, -0.465],
  [0.25, -0.425],
  [0.325, -0.345],
  [0.348, -0.24],
  [0.338, -0.13],
  [0.305, -0.02],
  [0.282, 0.06],   // gentle soft waist/neck transition
  [0.312, 0.14],   // smooth flare into wider charming head
  [0.362, 0.24],
  [0.386, 0.355],  // widest part of head (wider than torso!)
  [0.376, 0.47],
  [0.33, 0.575],
  [0.245, 0.655],
  [0.13, 0.705],
  [0.0, 0.72],
];

function getBodyGeo(): THREE.LatheGeometry {
  if (sharedBodyGeo) return sharedBodyGeo;
  const pts = BODY_PROFILE_PTS.map(([r, y]) => new THREE.Vector2(r, y));
  sharedBodyGeo = new THREE.LatheGeometry(pts, 40);
  sharedBodyGeo.computeVertexNormals();
  return sharedBodyGeo;
}

function getBodyOutlineGeo(): THREE.LatheGeometry {
  if (sharedBodyOutlineGeo) return sharedBodyOutlineGeo;
  // Mathematically uniform thin normal-extruded silhouette outline (0.022 world units)
  const thickness = 0.022;
  const n = BODY_PROFILE_PTS.length;
  const outPts: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const [r, y] = BODY_PROFILE_PTS[i];
    if (i === 0) {
      outPts.push(new THREE.Vector2(0, y - thickness));
      continue;
    }
    if (i === n - 1) {
      outPts.push(new THREE.Vector2(0, y + thickness));
      continue;
    }
    const [pr, py] = BODY_PROFILE_PTS[i - 1];
    const [nr, ny] = BODY_PROFILE_PTS[i + 1];
    const dr = nr - pr;
    const dy = ny - py;
    // Outward 2D normal for ascending Y profile is (+dy, -dr)
    const len = Math.hypot(dy, dr) || 1;
    const nx = dy / len;
    const nyOut = -dr / len;
    outPts.push(new THREE.Vector2(Math.max(0.001, r + nx * thickness), y + nyOut * thickness));
  }
  sharedBodyOutlineGeo = new THREE.LatheGeometry(outPts, 40);
  sharedBodyOutlineGeo.computeVertexNormals();
  return sharedBodyOutlineGeo;
}

function getTrumpetBellGeo(): THREE.LatheGeometry {
  if (sharedTrumpetBellGeo) return sharedTrumpetBellGeo;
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

function createBodySkinTexture(
  baseColor: number,
  pattern: SkinPattern,
  patternColor: number,
  fluorescent: boolean
): THREE.CanvasTexture {
  const key = `peak_v3_${baseColor.toString(16)}_${pattern}_${patternColor.toString(16)}_${fluorescent ? 1 : 0}`;
  const cached = skinTextureCache.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseCss = hexToCss(baseColor);
  const patCss = hexToCss(patternColor);
  const lightBaseCss = hexToCss(lightenHex(baseColor, 0.35));

  // Crisp, clean base fill (MeshToonMaterial handles cel-shading cleanly)
  ctx.fillStyle = baseCss;
  ctx.fillRect(0, 0, w, h);

  // Unified single-piece LatheGeometry UV layout (with mesh.rotation.y = Math.PI):
  // - Front (+Z) is x = 256 (u = 0.5). Left/Right sides are x ~ 128 / 384. Back (-Z) is x ~ 0 / 512.
  // - Top of head (y = 0.72) is canvas y = 0.
  // - CLEAN FACE ZONE (eyes y=0.37, mouth y=0.25): x in [186..326], y in [125..245].
  // - Lower torso / belly (y = 0.0..-0.47): canvas y in [295..512].
  const isInCleanFaceZone = (x: number, y: number, pad = 0) =>
    Math.abs(x - 256) < 74 + pad && y > 120 - pad && y < 252 + pad;

  ctx.save();
  switch (pattern) {
    case 'freckles': {
      // Soft cream tummy oval + cute subtle freckles ONLY on outer facial cheeks (clean arms/shoulders!)
      ctx.fillStyle = patCss;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.ellipse(256, 392, 62, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      const cheekDots: Array<[number, number, number]> = [
        [182, 198, 4.6], [194, 208, 3.8], [176, 214, 4.0],
        [330, 198, 4.6], [318, 208, 3.8], [336, 214, 4.0],
      ];
      for (const [x, y, r] of cheekDots) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'vitiligo': {
      // Bold organic snow-white vitiligo patches framing the forehead edge, temple, and torso (face center stays clean!)
      ctx.fillStyle = patCss;
      const blobs: Array<[number, number, number, number, number]> = [
        // Forehead / temple organic patch (above/beside left eye)
        [176, 118, 42, 32, -0.28],
        [152, 152, 28, 24, 0.2],
        [206, 92, 28, 20, 0.12],
        // Opposite lower cheek / side of head
        [356, 218, 34, 26, 0.3],
        [382, 186, 26, 22, -0.2],
        // Back of head
        [64, 156, 48, 38, 0.18],
        [446, 134, 40, 30, -0.24],
        // Torso organic patches
        [206, 348, 58, 48, -0.2],
        [172, 396, 40, 34, 0.25],
        [318, 418, 54, 44, 0.22],
        [350, 378, 32, 28, -0.18],
        [68, 372, 52, 42, 0.15],
        [448, 356, 46, 36, -0.22],
      ];
      for (const [x, y, rx, ry, rot] of blobs) {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'polka': {
      // Bold crisp navy polka dots across torso & sides/crown of head, cleanly skipping the face!
      const cols = 10;
      const rows = 10;
      const stepX = w / cols;
      const stepY = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const offset = (r % 2) * (stepX * 0.5);
          const x = (c * stepX + offset + stepX * 0.25) % w;
          const y = r * stepY + stepY * 0.5;
          if (isInCleanFaceZone(x, y, 12)) continue;
          const radius = y < 260 ? 12 : 14.5;
          ctx.fillStyle = patCss;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = lightBaseCss;
          ctx.globalAlpha = 0.24;
          ctx.beginPath();
          ctx.arc(x - radius * 0.26, y - radius * 0.26, radius * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      break;
    }

    case 'stripes': {
      // Abejita bold bee stripes on torso + crown/back of head (clean sunny face!)
      ctx.fillStyle = patCss;
      // Bold horizontal bee stripes on torso
      for (let y = 304; y < 496; y += 54) {
        ctx.fillRect(0, y, w, 26);
      }
      // Crown stripe & cute side cheek stripes
      ctx.fillRect(0, 44, w, 24);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.ellipse(256 + side * (108 + i * 24), 178 + i * 24, 24, 8, side * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'spots': {
      // Pitufo playful bright-yellow organic spots on torso & crown/sides (clean face!)
      ctx.fillStyle = patCss;
      const spots: Array<[number, number, number, number, number]> = [
        [256, 68, 42, 24, 0.08],
        [152, 118, 34, 26, -0.35],
        [360, 122, 34, 26, 0.35],
        [72, 178, 42, 34, 0.2],
        [440, 184, 42, 34, -0.2],
        [256, 358, 46, 36, -0.18],
        [158, 412, 42, 36, 0.32],
        [354, 404, 42, 34, -0.28],
        [232, 456, 36, 28, 0.15],
        [68, 368, 46, 38, -0.15],
        [444, 388, 46, 38, 0.24],
      ];
      for (const [x, y, rx, ry, rot] of spots) {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'bandana': {
      // Bold dark bandana high across forehead with crisp centered '0' + rich detailed explorer bandolier & belt!
      ctx.fillStyle = patCss;
      ctx.fillRect(0, 78, w, 38);
      ctx.fillStyle = '#fff7ed';
      ctx.fillRect(0, 74, w, 5);
      ctx.fillRect(0, 115, w, 5);
      // Crisp centered "0" on the forehead bandana
      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.ellipse(256, 97, 8.5, 11.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rich textured diagonal explorer sash/bandolier across the torso
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(182, 274);
      ctx.lineTo(234, 274);
      ctx.lineTo(324, 404);
      ctx.lineTo(272, 404);
      ctx.closePath();
      ctx.fillStyle = '#1b2030';
      ctx.fill();

      // Inner leather highlight stripe
      ctx.beginPath();
      ctx.moveTo(192, 274);
      ctx.lineTo(224, 274);
      ctx.lineTo(314, 404);
      ctx.lineTo(282, 404);
      ctx.closePath();
      ctx.fillStyle = '#2c344a';
      ctx.fill();

      // Warm golden stitched border trim along both edges of the sash
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(189, 276);
      ctx.lineTo(277, 402);
      ctx.moveTo(227, 276);
      ctx.lineTo(317, 402);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Metallic golden chest clasp/buckle on the bandolier
      ctx.save();
      ctx.translate(254, 340);
      ctx.rotate(-0.6);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-18, -22, 36, 44);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 5;
      ctx.strokeRect(-14, -18, 28, 36);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-14, -3, 28, 6);
      ctx.restore();

      // Detailed explorer belt with warm stitched trim, belt loops & golden center buckle
      ctx.fillStyle = '#1b2030';
      ctx.fillRect(0, 396, w, 40);
      ctx.fillStyle = '#fff7ed';
      ctx.fillRect(0, 392, w, 4);
      ctx.fillRect(0, 436, w, 4);
      ctx.strokeStyle = '#fcd34d';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 403);
      ctx.lineTo(w, 403);
      ctx.moveTo(0, 429);
      ctx.lineTo(w, 429);
      ctx.stroke();
      ctx.setLineDash([]);

      // Golden belt buckle at front center
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(238, 400, 36, 32);
      ctx.fillStyle = '#1b2030';
      ctx.fillRect(245, 406, 22, 20);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(253, 406, 6, 20);
      break;
    }

    case 'cheeks': {
      // Lima: oversized rosy pink blushes on outer cheeks + bright cream tummy patch framed in pink
      ctx.fillStyle = patCss;
      ctx.beginPath();
      ctx.ellipse(180, 212, 26, 20, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(332, 212, 26, 20, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5f7';
      ctx.beginPath();
      ctx.arc(172, 206, 5, 0, Math.PI * 2);
      ctx.arc(324, 206, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f7fee7';
      ctx.beginPath();
      ctx.ellipse(256, 392, 68, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = patCss;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(256, 392, 68, 66, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'panda': {
      // Panda: iconic black eye patches centered cleanly around the wider-set eyes + black torso saddle
      ctx.fillStyle = patCss;
      ctx.beginPath();
      ctx.ellipse(212, 174, 29, 25, -0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(300, 174, 29, 25, 0.28, 0, Math.PI * 2);
      ctx.fill();
      // Black upper shoulder/chest saddle & lower shorts band on torso
      ctx.fillRect(0, 288, w, 74);
      ctx.fillRect(0, 444, w, 68);
      break;
    }

    case 'neon_circuit': {
      // Fluor: rich cyber-neon chest core, collarbone/shoulder tech accents, belt cells & glowing cyan circuits (NO underarm patches!)
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(0, 438, w, 34);

      // Relocated sleek illuminated collarbone / upper-shoulder tech chevrons
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.roundRect(172, 286, 168, 28, 10);
      ctx.fill();
      ctx.strokeStyle = patCss;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(186, 300);
      ctx.lineTo(222, 300);
      ctx.moveTo(290, 300);
      ctx.lineTo(326, 300);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(222, 300, 4.5, 0, Math.PI * 2);
      ctx.arc(290, 300, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Glowing cyan hex chest core emblem at front center (256, 376)
      const drawHex = (cx: number, cy: number, r: number) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      };
      drawHex(256, 376, 42);
      ctx.fillStyle = '#3b0764';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = patCss;
      ctx.stroke();

      drawHex(256, 376, 24);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = patCss;
      ctx.beginPath();
      ctx.arc(256, 376, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(256, 376, 5, 0, Math.PI * 2);
      ctx.fill();

      // Glowing cyan energy cells along the cyber waist belt
      for (let x = 26; x < w; x += 48) {
        ctx.fillStyle = patCss;
        ctx.fillRect(x, 447, 24, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 4, 451, 16, 6);
      }

      // Crisp glowing cyan circuit traces on crown, temples, and chest conduits
      ctx.strokeStyle = patCss;
      ctx.fillStyle = patCss;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const paths: Array<Array<[number, number]>> = [
        [[18, 120], [92, 120], [124, 152], [164, 152]],
        [[494, 120], [420, 120], [388, 152], [348, 152]],
        [[198, 72], [230, 96], [282, 96], [314, 72]],
        [[30, 345], [118, 345], [152, 376], [214, 376]],
        [[482, 345], [394, 345], [360, 376], [298, 376]],
        [[256, 418], [256, 444]],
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

    case 'volt_bolts': {
      // Eléctrico: sharp deep-navy + white lightning bolts on torso & temples/crown (clean face!)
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
        ctx.lineWidth = 3.8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      };
      drawBolt(256, 74, 0.78);
      drawBolt(138, 168, 0.92);
      drawBolt(374, 168, 0.92);
      drawBolt(46, 174, 0.95);
      drawBolt(466, 174, 0.95);
      // Big iconic chest lightning bolt + side bolts
      drawBolt(256, 386, 1.38);
      drawBolt(136, 384, 1.0);
      drawBolt(376, 384, 1.0);
      drawBolt(44, 392, 0.95);
      drawBolt(468, 392, 0.95);
      break;
    }

    case 'toxic_splatter': {
      // Tóxico: bold deep-purple radioactive concentric target on chest + acid splatters on crown/sides (clean face!)
      const drawBioRing = (cx: number, cy: number, r: number) => {
        ctx.strokeStyle = patCss;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = patCss;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      };
      drawBioRing(256, 386, 46);
      drawBioRing(92, 390, 28);
      drawBioRing(420, 390, 28);
      drawBioRing(256, 68, 22);

      ctx.fillStyle = patCss;
      const splats: Array<[number, number, number]> = [
        [144, 126, 22], [368, 126, 22],
        [72, 184, 28], [440, 184, 28],
        [168, 444, 22], [344, 444, 22],
        [152, 326, 18], [360, 326, 18],
      ];
      for (const [cx, cy, r] of splats) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - r * 0.22, cy, r * 0.44, r * 1.45);
        ctx.beginPath();
        ctx.arc(cx, cy + r * 1.45, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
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

// Stubby volumetric arm born from shoulder pivot (0,0,0), hanging along -Y
function buildArm(
  skinMat: THREE.Material,
  mittenMat: THREE.Material,
  cuffMat: THREE.Material,
  side: 1 | -1
): THREE.Group {
  const pivot = new THREE.Group();

  // Stubby tapered arm sleeve
  const sleeveGeo = new THREE.CapsuleGeometry(0.068, 0.13, 10, 16);
  const sleeve = new THREE.Mesh(sleeveGeo, skinMat);
  sleeve.position.set(0, -0.09, 0);
  pivot.add(sleeve);
  addOutlineMesh(pivot, sleeveGeo, 1.13, 1.07, 1.13, [0, -0.09, 0]);

  // Wrist cuff
  const cuffGeo = new THREE.TorusGeometry(0.066, 0.022, 10, 18);
  const cuff = new THREE.Mesh(cuffGeo, cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, -0.175, 0);
  pivot.add(cuff);

  // Cute rounded mitten hand
  const palmGeo = new THREE.SphereGeometry(0.094, 16, 14);
  const palm = new THREE.Mesh(palmGeo, mittenMat);
  palm.scale.set(1.0, 1.06, 0.96);
  palm.position.set(0, -0.235, 0.01);
  pivot.add(palm);
  addOutlineMesh(pivot, palmGeo, 1.12, 1.18, 1.08, [0, -0.235, 0.01]);

  // Little thumb nub
  const thumbGeo = new THREE.SphereGeometry(0.04, 12, 10);
  const thumb = new THREE.Mesh(thumbGeo, mittenMat);
  thumb.position.set(-side * 0.062, -0.215, 0.048);
  pivot.add(thumb);
  addOutlineMesh(pivot, thumbGeo, 1.16, 1.16, 1.16, [-side * 0.062, -0.215, 0.048]);

  return pivot;
}

// Stubby volumetric leg born from hip pivot (0,0,0), extending down along -Y into a chunky climbing boot
function buildLeg(
  skinMat: THREE.Material,
  bootMat: THREE.Material,
  soleMat: THREE.Material,
  cuffMat: THREE.Material,
  bootTrimMat?: THREE.Material
): THREE.Group {
  const pivot = new THREE.Group();

  // Stubby upper leg
  const thighGeo = new THREE.CapsuleGeometry(0.076, 0.095, 10, 16);
  const thigh = new THREE.Mesh(thighGeo, skinMat);
  thigh.position.set(0, -0.075, 0);
  pivot.add(thigh);
  addOutlineMesh(pivot, thighGeo, 1.12, 1.07, 1.12, [0, -0.075, 0]);

  // Ankle cuff (uses bootTrimMat when present, e.g. Panda's caramel collar!)
  const ankle = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.024, 10, 18), bootTrimMat ?? cuffMat);
  ankle.rotation.x = Math.PI / 2;
  ankle.position.set(0, -0.145, 0);
  pivot.add(ankle);

  // Chunky climbing boot upper
  const bootGeo = new THREE.SphereGeometry(0.104, 18, 14);
  const boot = new THREE.Mesh(bootGeo, bootMat);
  boot.scale.set(0.96, 0.78, 1.36);
  boot.position.set(0, -0.205, 0.032);
  pivot.add(boot);
  addOutlineMesh(pivot, bootGeo, 1.07, 0.88, 1.48, [0, -0.205, 0.032]);

  // Optional caramel/accent welt stripe above the rubber sole (e.g. Panda matching eyebrow color!)
  if (bootTrimMat) {
    const welt = new THREE.Mesh(new THREE.CylinderGeometry(0.103, 0.105, 0.022, 18), bootTrimMat);
    welt.scale.set(0.98, 1, 1.39);
    welt.position.set(0, -0.236, 0.032);
    pivot.add(welt);
  }

  // Rugged rubber boot sole
  const soleGeo = new THREE.CylinderGeometry(0.1, 0.108, 0.048, 18);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.scale.set(0.98, 1, 1.38);
  sole.position.set(0, -0.264, 0.032);
  pivot.add(sole);

  return pivot;
}

function buildStyleEars(
  parent: THREE.Group,
  pattern: SkinPattern,
  baseColor: number,
  patternColor: number,
  accentColor: number,
  isFluorescent: boolean
): void {
  const mainMat = makeToonMat({
    color: baseColor,
    emissive: isFluorescent ? baseColor : 0x000000,
    emissiveIntensity: isFluorescent ? 0.42 : 0,
  });
  const patMat = makeToonMat({
    color: patternColor,
    emissive: isFluorescent && pattern === 'neon_circuit' ? patternColor : 0x000000,
    emissiveIntensity: isFluorescent && pattern === 'neon_circuit' ? 0.65 : 0,
  });
  const accentMat = makeToonMat({ color: accentColor });

  switch (pattern) {
    case 'freckles': {
      // Coral: cute scalloped coral-fin / seashell fan ears (3 radiating lobes)
      const lobeGeo = new THREE.SphereGeometry(0.056, 14, 12);
      const innerMat = makeToonMat({ color: 0xfff5e4 });
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.372, 0.015, -0.015);
        earG.rotation.y = -side * 0.22;

        const lobes: Array<[number, number, number, number]> = [
          [side * 0.042, 0.052, 0.0, 0.92],
          [side * 0.068, 0.004, 0.0, 1.05],
          [side * 0.044, -0.046, 0.0, 0.88],
        ];
        for (const [lx, ly, lz, sc] of lobes) {
          const lobe = new THREE.Mesh(lobeGeo, mainMat);
          lobe.scale.set(1.15 * sc, 0.72 * sc, 0.42 * sc);
          lobe.position.set(lx, ly, lz);
          earG.add(lobe);
          addOutlineMesh(earG, lobeGeo, 1.3 * sc, 0.88 * sc, 0.56 * sc, [lx, ly, lz]);
        }

        const innerShell = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), innerMat);
        innerShell.scale.set(0.95, 0.85, 0.35);
        innerShell.position.set(side * 0.032, 0.005, 0.018);
        earG.add(innerShell);

        parent.add(earG);
      }
      break;
    }

    case 'vitiligo': {
      // Vitíligo: soft rounded floppy puppy/fawn ears with subtle snow-white patch tip
      const earGeo = new THREE.CapsuleGeometry(0.056, 0.135, 10, 14);
      const tipGeo = new THREE.SphereGeometry(0.058, 12, 10);
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.382, 0.055, -0.01);
        earG.rotation.z = side * 0.32;
        earG.rotation.y = -side * 0.16;

        const ear = new THREE.Mesh(earGeo, mainMat);
        ear.scale.set(0.72, 1.0, 0.56);
        ear.position.set(0, -0.075, 0);
        earG.add(ear);
        addOutlineMesh(earG, earGeo, 0.86, 1.08, 0.7, [0, -0.075, 0]);

        // Snow-white vitiligo patch on ear tip (asymmetric larger on left ear)
        const tipScale = side === -1 ? 1.02 : 0.78;
        const tip = new THREE.Mesh(tipGeo, patMat);
        tip.scale.set(0.74 * tipScale, 0.92 * tipScale, 0.58 * tipScale);
        tip.position.set(0, -0.145, 0.004);
        earG.add(tip);

        parent.add(earG);
      }
      break;
    }

    case 'polka': {
      // Menta: crisp pointed cat/fox ears with contrasting dark navy inner triangles
      const outerGeo = new THREE.ConeGeometry(0.088, 0.195, 4);
      const innerGeo = new THREE.ConeGeometry(0.05, 0.13, 4);
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.305, 0.215, -0.01);
        earG.rotation.z = -side * 0.56;
        earG.rotation.y = side * 0.18;

        const outer = new THREE.Mesh(outerGeo, mainMat);
        outer.scale.set(1.0, 1.0, 0.56);
        outer.position.set(0, 0.085, 0);
        earG.add(outer);
        addOutlineMesh(earG, outerGeo, 1.14, 1.08, 0.72, [0, 0.085, 0]);

        const inner = new THREE.Mesh(innerGeo, patMat);
        inner.scale.set(0.95, 0.95, 0.35);
        inner.position.set(0, 0.072, 0.028);
        earG.add(inner);

        parent.add(earG);
      }
      break;
    }

    case 'stripes': {
      // Abejita: bouncy twin curved bee antennae-ears with round golden bobble tips
      const bobbleGeo = new THREE.SphereGeometry(0.058, 14, 12);
      for (const side of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.31, 0.16, 0.0),
          new THREE.Vector3(side * 0.41, 0.24, 0.02),
          new THREE.Vector3(side * 0.44, 0.33, 0.04),
        ]);
        const stemGeo = new THREE.TubeGeometry(curve, 12, 0.018, 8, false);
        const stem = new THREE.Mesh(stemGeo, patMat);
        parent.add(stem);

        const tip = new THREE.Mesh(bobbleGeo, mainMat);
        tip.position.set(side * 0.44, 0.34, 0.04);
        parent.add(tip);
        addOutlineMesh(parent, bobbleGeo, 1.18, 1.18, 1.18, [side * 0.44, 0.34, 0.04]);
      }
      break;
    }

    case 'spots': {
      // Pitufo: charming big cupped elf/smurf side ears
      const earGeo = new THREE.SphereGeometry(0.102, 18, 14);
      const dimpleMat = makeToonMat({ color: 0x6d28d9 });
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.388, 0.015, -0.01);
        earG.rotation.y = -side * 0.25;
        earG.rotation.z = -side * 0.12;

        const lobe = new THREE.Mesh(earGeo, mainMat);
        lobe.scale.set(0.88, 1.15, 0.56);
        earG.add(lobe);
        addOutlineMesh(earG, earGeo, 1.0, 1.26, 0.7);

        const inner = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), dimpleMat);
        inner.scale.set(0.68, 0.92, 0.32);
        inner.position.set(side * 0.012, -0.005, 0.036);
        earG.add(inner);

        parent.add(earG);
      }
      break;
    }

    case 'bandana': {
      // Bandana: chunky notched/folded adventurer side ears + gleaming golden hoop earring (clean head!)
      const earGeo = new THREE.SphereGeometry(0.082, 16, 12);
      const foldGeo = new THREE.SphereGeometry(0.044, 12, 10);
      const goldMat = makeToonMat({
        color: 0xffd166,
        emissive: 0x92400e,
        emissiveIntensity: 0.16,
      });

      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.382, 0.012, -0.012);
        earG.rotation.y = -side * 0.22;

        // Chunky rounded adventurer ear
        const ear = new THREE.Mesh(earGeo, mainMat);
        ear.scale.set(0.76, 1.05, 0.56);
        earG.add(ear);
        addOutlineMesh(earG, earGeo, 0.9, 1.18, 0.72);

        // Folded top ear-flap notch
        const fold = new THREE.Mesh(foldGeo, accentMat);
        fold.scale.set(0.95, 0.72, 0.58);
        fold.position.set(side * 0.02, 0.052, 0.018);
        fold.rotation.z = -side * 0.4;
        earG.add(fold);

        // Gleaming golden hoop earring on the right ear!
        if (side === 1) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 10, 20), goldMat);
          hoop.rotation.y = Math.PI / 2 - 0.2;
          hoop.position.set(0.025, -0.078, 0.015);
          earG.add(hoop);
        }

        parent.add(earG);
      }
      break;
    }

    case 'cheeks': {
      // Lima: playful bouncy twin leaf-sprout / frog-tuft ears
      const leafGeo = new THREE.SphereGeometry(0.074, 14, 12);
      const veinMat = makeToonMat({ color: 0xd9f99d });
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.355, 0.125, -0.01);
        earG.rotation.z = -side * 0.65;

        const leaf = new THREE.Mesh(leafGeo, mainMat);
        leaf.scale.set(0.68, 1.42, 0.34);
        leaf.position.set(0, 0.09, 0);
        earG.add(leaf);
        addOutlineMesh(earG, leafGeo, 0.84, 1.56, 0.5, [0, 0.09, 0]);

        const vein = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.11, 6, 8), veinMat);
        vein.position.set(0, 0.085, 0.02);
        earG.add(vein);

        const smallLeaf = new THREE.Mesh(leafGeo, accentMat);
        smallLeaf.scale.set(0.46, 0.88, 0.28);
        smallLeaf.position.set(side * 0.042, 0.04, 0.005);
        smallLeaf.rotation.z = -side * 0.48;
        earG.add(smallLeaf);

        parent.add(earG);
      }
      break;
    }

    case 'panda': {
      // Panda: iconic round black panda bear ears
      const bearEarGeo = new THREE.SphereGeometry(0.106, 18, 14);
      const innerPadMat = makeToonMat({ color: 0x3f3f46 });
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(bearEarGeo, patMat);
        ear.scale.set(1.0, 1.0, 0.65);
        ear.position.set(side * 0.295, 0.255, -0.02);
        parent.add(ear);
        addOutlineMesh(parent, bearEarGeo, 1.12, 1.12, 0.78, [side * 0.295, 0.255, -0.02]);

        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), innerPadMat);
        pad.scale.set(1.0, 1.0, 0.35);
        pad.position.set(side * 0.295, 0.25, 0.036);
        parent.add(pad);
      }
      break;
    }

    case 'neon_circuit': {
      // Flúor: futuristic cyber-cat geometric neon-rimmed ear pods
      const podGeo = new THREE.CylinderGeometry(0.032, 0.088, 0.175, 6);
      const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.32, 0.175, -0.01);
        earG.rotation.z = -side * 0.62;

        const pod = new THREE.Mesh(podGeo, mainMat);
        pod.scale.set(1.0, 1.0, 0.56);
        pod.position.set(0, 0.08, 0);
        earG.add(pod);
        addOutlineMesh(earG, podGeo, 1.14, 1.08, 0.72, [0, 0.08, 0]);

        const neonRim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 8, 6), cyanGlow);
        neonRim.scale.set(0.9, 1.35, 0.7);
        neonRim.position.set(0, 0.075, 0.028);
        earG.add(neonRim);

        const node = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), cyanGlow);
        node.position.set(0, 0.17, 0);
        earG.add(node);

        parent.add(earG);
      }
      break;
    }

    case 'volt_bolts': {
      // Eléctrico: jagged electric lightning-bolt spark ears with glowing cyan tips
      const segGeo = new THREE.BoxGeometry(0.048, 0.115, 0.034);
      const sparkMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
      const whiteSpark = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.365, 0.06, -0.01);
        earG.rotation.z = -side * 0.85;

        const seg1 = new THREE.Mesh(segGeo, patMat);
        seg1.position.set(0, 0.05, 0);
        seg1.rotation.z = side * 0.25;
        earG.add(seg1);
        addOutlineMesh(earG, segGeo, 1.24, 1.12, 1.3, [0, 0.05, 0], [0, 0, side * 0.25]);

        const seg2 = new THREE.Mesh(segGeo, sparkMat);
        seg2.scale.set(0.84, 1.05, 0.9);
        seg2.position.set(-side * 0.022, 0.145, 0);
        seg2.rotation.z = -side * 0.38;
        earG.add(seg2);

        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.075, 4), whiteSpark);
        tip.position.set(side * 0.015, 0.22, 0);
        tip.rotation.z = -side * 0.25;
        earG.add(tip);

        parent.add(earG);
      }
      break;
    }

    case 'toxic_splatter': {
      // Tóxico: spiky bat/goblin radioactive fin ears with glowing toxic lime rims
      const finGeo = new THREE.ConeGeometry(0.078, 0.23, 4);
      const subFinGeo = new THREE.ConeGeometry(0.052, 0.145, 4);
      const limeGlow = new THREE.MeshBasicMaterial({ color: 0x39ff14 });
      for (const side of [-1, 1]) {
        const earG = new THREE.Group();
        earG.position.set(side * 0.375, 0.045, -0.02);
        earG.rotation.z = -side * 1.12;
        earG.rotation.y = -side * 0.18;

        const mainFin = new THREE.Mesh(finGeo, patMat);
        mainFin.scale.set(1.0, 1.0, 0.45);
        mainFin.position.set(0, 0.105, 0);
        earG.add(mainFin);
        addOutlineMesh(earG, finGeo, 1.14, 1.08, 0.65, [0, 0.105, 0]);

        const subFin = new THREE.Mesh(subFinGeo, patMat);
        subFin.scale.set(0.95, 1.0, 0.42);
        subFin.position.set(side * 0.048, 0.045, 0);
        subFin.rotation.z = -side * 0.45;
        earG.add(subFin);

        const glowRidge = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.165, 4), limeGlow);
        glowRidge.scale.set(0.9, 1.0, 0.28);
        glowRidge.position.set(0, 0.095, 0.024);
        earG.add(glowRidge);

        parent.add(earG);
      }
      break;
    }
  }
}
function buildStyleNose(
  parent: THREE.Group,
  pattern: SkinPattern,
  noseColor: number,
  _patternColor: number,
  accentColor: number,
  isFluorescent: boolean
): void {
  const noseMat = makeToonMat({ color: noseColor });
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x161829 });

  // Coral & Pitufo: kept 100% untouched!
  if (pattern === 'freckles') {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), noseMat);
    nose.scale.set(1.05, 0.82, 0.9);
    nose.position.set(0, -0.036, 0.384);
    parent.add(nose);
    return;
  }

  if (pattern === 'spots') {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), noseMat);
    nose.scale.set(1.48, 1.18, 1.34);
    nose.position.set(0, -0.036, 0.384);
    parent.add(nose);
    return;
  }

  switch (pattern) {
    case 'vitiligo': {
      // Cowy: adorable stylized cow muzzle/snout (wide soft cream-pink pad with thin dark outline + two cute dark oval nostrils!)
      const g = new THREE.Group();
      g.position.set(0, -0.034, 0.386);

      const muzzleGeo = new THREE.SphereGeometry(0.056, 18, 14);
      const muzzleMat = makeToonMat({ color: 0xffd8e4 });
      const muzzle = new THREE.Mesh(muzzleGeo, muzzleMat);
      muzzle.scale.set(1.42, 0.84, 0.64);
      g.add(muzzle);
      addOutlineMesh(g, muzzleGeo, 1.54, 0.96, 0.76);

      const nostrilGeo = new THREE.SphereGeometry(0.011, 10, 8);
      for (const side of [-1, 1]) {
        const nostril = new THREE.Mesh(nostrilGeo, inkMat);
        nostril.scale.set(0.82, 1.25, 0.45);
        nostril.position.set(side * 0.03, 0.002, 0.034);
        nostril.rotation.z = -side * 0.25;
        g.add(nostril);
      }

      parent.add(g);
      break;
    }

    case 'polka': {
      // Menta: cute little triangular cat/kitten nose (soft inverted triangle with thin dark outline)
      const g = new THREE.Group();
      g.position.set(0, -0.032, 0.388);

      const triShape = new THREE.Shape();
      triShape.moveTo(-0.034, 0.018);
      triShape.quadraticCurveTo(0, 0.028, 0.034, 0.018);
      triShape.quadraticCurveTo(0.038, 0.002, 0.0, -0.024);
      triShape.quadraticCurveTo(-0.038, 0.002, -0.034, 0.018);

      const catNoseGeo = new THREE.ExtrudeGeometry(triShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.007,
        bevelSegments: 4,
      });
      catNoseGeo.center();

      const catNose = new THREE.Mesh(catNoseGeo, noseMat);
      g.add(catNose);
      addOutlineMesh(g, catNoseGeo, 1.18, 1.18, 1.25);

      parent.add(g);
      break;
    }

    case 'stripes': {
      // Beer: petite upturned honey-drop snub bee nose (compact, tilted upward, warm amber-honey tone)
      const g = new THREE.Group();
      g.position.set(0, -0.032, 0.386);
      g.rotation.x = -0.34;

      const honeyMat = makeToonMat({ color: 0xd97706 });
      const dropGeo = new THREE.SphereGeometry(0.038, 14, 12);
      const drop = new THREE.Mesh(dropGeo, honeyMat);
      drop.scale.set(0.95, 0.85, 1.18);
      g.add(drop);
      addOutlineMesh(g, dropGeo, 1.12, 1.02, 1.32);

      parent.add(g);
      break;
    }

    case 'bandana': {
      // Bandana: pointier, further-protruding chiseled adventurer ski-slope nose with crisp outline
      const g = new THREE.Group();
      g.position.set(0, -0.028, 0.402);

      const bridgeGeo = new THREE.ConeGeometry(0.038, 0.128, 4);
      const bridge = new THREE.Mesh(bridgeGeo, noseMat);
      bridge.rotation.x = Math.PI * 0.38;
      bridge.rotation.y = Math.PI * 0.25;
      bridge.scale.set(0.86, 1.0, 0.86);
      g.add(bridge);
      addOutlineMesh(g, bridgeGeo, 1.02, 1.06, 1.02, [0, 0, 0], [Math.PI * 0.38, Math.PI * 0.25, 0]);

      parent.add(g);
      break;
    }

    case 'cheeks': {
      // Lima: cute wide flat chibi/frog button nose with two subtle tiny dark dot nostrils
      const g = new THREE.Group();
      g.position.set(0, -0.034, 0.386);

      const padGeo = new THREE.SphereGeometry(0.044, 16, 12);
      const pad = new THREE.Mesh(padGeo, noseMat);
      pad.scale.set(1.26, 0.62, 0.56);
      g.add(pad);
      addOutlineMesh(g, padGeo, 1.4, 0.78, 0.7);

      const nostrilGeo = new THREE.SphereGeometry(0.0085, 8, 8);
      for (const side of [-1, 1]) {
        const nostril = new THREE.Mesh(nostrilGeo, inkMat);
        nostril.scale.set(0.85, 1.15, 0.5);
        nostril.position.set(side * 0.022, -0.002, 0.023);
        g.add(nostril);
      }

      parent.add(g);
      break;
    }

    case 'panda': {
      // Panda: classic wide flat-topped rounded-triangle/heart black panda bear nose pointing down toward :3 mouth
      const g = new THREE.Group();
      g.position.set(0, -0.034, 0.386);

      const pandaShape = new THREE.Shape();
      pandaShape.moveTo(-0.048, 0.018);
      pandaShape.quadraticCurveTo(0, 0.032, 0.048, 0.018);
      pandaShape.quadraticCurveTo(0.056, -0.002, 0.0, -0.032);
      pandaShape.quadraticCurveTo(-0.056, -0.002, -0.048, 0.018);

      const bearNoseGeo = new THREE.ExtrudeGeometry(pandaShape, {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.011,
        bevelSize: 0.008,
        bevelSegments: 4,
      });
      bearNoseGeo.center();

      const bearNose = new THREE.Mesh(bearNoseGeo, makeToonMat({ color: 0x18181b }));
      g.add(bearNose);

      parent.add(g);
      break;
    }

    case 'neon_circuit': {
      // Fluor: clean pointy faceted cyber-prism nose with glowing cyan base rim (NO hanging white dot!)
      const g = new THREE.Group();
      g.position.set(0, -0.03, 0.402);

      const gemGeo = new THREE.ConeGeometry(0.036, 0.122, 4);
      const gemMat = makeToonMat({
        color: noseColor,
        emissive: isFluorescent ? 0xff00aa : 0x000000,
        emissiveIntensity: 0.4,
      });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.rotation.x = Math.PI * 0.42;
      gem.rotation.y = Math.PI * 0.25;
      gem.scale.set(0.86, 1.0, 0.86);
      g.add(gem);
      addOutlineMesh(g, gemGeo, 1.02, 1.06, 1.02, [0, 0, 0], [Math.PI * 0.42, Math.PI * 0.25, 0]);

      const cyanRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.006, 6, 4),
        new THREE.MeshBasicMaterial({ color: 0x00f5ff })
      );
      cyanRim.position.set(0, 0.002, -0.012);
      g.add(cyanRim);

      parent.add(g);
      break;
    }

    case 'volt_bolts': {
      // Eléctrico: sharp pointed triangular electric-wedge nose (dark navy base with crisp glowing cyan ridge)
      const g = new THREE.Group();
      g.position.set(0, -0.03, 0.386);

      const wedgeGeo = new THREE.ConeGeometry(0.04, 0.088, 3);
      const wedge = new THREE.Mesh(wedgeGeo, makeToonMat({ color: 0x0f172a }));
      wedge.rotation.x = Math.PI * 0.28;
      wedge.scale.set(0.95, 1.0, 0.85);
      g.add(wedge);
      addOutlineMesh(g, wedgeGeo, 1.12, 1.08, 1.02, [0, 0, 0], [Math.PI * 0.28, 0, 0]);

      const ridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.068, 0.012),
        new THREE.MeshBasicMaterial({ color: 0x00f0ff })
      );
      ridge.position.set(0, 0.004, 0.024);
      ridge.rotation.x = -0.32;
      g.add(ridge);

      parent.add(g);
      break;
    }

    case 'toxic_splatter': {
      // Tóxico: pointy mischievous upturned goblin/bat snout with two tiny dark nostril slits
      const g = new THREE.Group();
      g.position.set(0, -0.03, 0.386);

      const snoutGeo = new THREE.ConeGeometry(0.042, 0.095, 6);
      const snoutMat = makeToonMat({ color: accentColor });
      const snout = new THREE.Mesh(snoutGeo, snoutMat);
      snout.rotation.x = Math.PI * 0.38;
      snout.scale.set(1.02, 1.0, 0.84);
      g.add(snout);
      addOutlineMesh(g, snoutGeo, 1.18, 1.08, 1.0, [0, 0, 0], [Math.PI * 0.38, 0, 0]);

      const slitGeo = new THREE.CapsuleGeometry(0.0055, 0.014, 4, 6);
      for (const side of [-1, 1]) {
        const slit = new THREE.Mesh(slitGeo, inkMat);
        slit.position.set(side * 0.02, -0.006, 0.026);
        slit.rotation.z = side * 0.45;
        g.add(slit);
      }

      parent.add(g);
      break;
    }
  }
}

function buildClassicEyes(
  parent: THREE.Group,
  pattern: SkinPattern,
  baseColor: number,
  personality: StylePersonality,
  blinkTargets: THREE.Object3D[],
  pupilTargets: PupilTarget[]
): void {
  const s = personality.eyeScale;
  const glowColor = personality.eyeGlowColor;

  // Clean white sclera (subtle tint on fluorescent styles while keeping crisp dark rim & neon iris ring legible!)
  const scleraMat = glowColor
    ? makeToonMat({
        color: 0xffffff,
        emissive: glowColor,
        emissiveIntensity: 0.16,
      })
    : makeToonMat({ color: 0xffffff });

  const pupilVariant: PupilVariant =
    pattern === 'cheeks'
      ? 'starry'
      : pattern === 'neon_circuit'
        ? 'diamond'
        : pattern === 'volt_bolts'
          ? 'spark'
          : pattern === 'toxic_splatter'
            ? 'toxic'
            : 'normal';

  const pupilBaseHex = glowColor ? 0x0b1020 : 0x141728;
  const pupilTex = createPupilTexture(pupilBaseHex, glowColor, pupilVariant);
  const pupilFaceMat = new THREE.MeshBasicMaterial({ map: pupilTex });
  const pupilEdgeMat = new THREE.MeshBasicMaterial({ color: pupilBaseHex });
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x161829 });
  const lidMat = makeToonMat({ color: baseColor });

  // Low-profile gently curved sclera lens hugging the face curvature + crisp dark ink border + ~28% smaller flat-front pupil disc!
  const scleraRadius = 0.078 * s;
  const pupilRadius = 0.037 * s; // ~29% smaller relative to sclera for expressive white margin!
  const scleraGeo = new THREE.SphereGeometry(scleraRadius, 22, 16);
  const pupilEdgeGeo = new THREE.CylinderGeometry(pupilRadius, pupilRadius * 1.03, 0.007, 22);
  const pupilFaceGeo = new THREE.CircleGeometry(pupilRadius, 24);

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    // Tangent to head curvature (r=0.386) so low-profile lens hugs the face cleanly
    eyeGroup.position.set(side * 0.145, 0.03, 0.354);
    eyeGroup.rotation.y = side * 0.37;

    let sx = 0.96;
    let sy = 1.12;
    let pupilScale = 1.0;
    let tiltZ = 0;

    if (pattern === 'freckles') {
      // Coral: warm big round eyes + cute outer eyelash flicks
      sx = 1.02;
      sy = 1.06;
      const lash1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.034, 4, 6), inkMat);
      lash1.position.set(side * 0.082, 0.044, 0.008);
      lash1.rotation.z = -side * 0.85;
      const lash2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.026, 4, 6), inkMat);
      lash2.position.set(side * 0.088, 0.012, 0.006);
      lash2.rotation.z = -side * 1.18;
      eyeGroup.add(lash1, lash2);
    } else if (pattern === 'vitiligo') {
      // Vitíligo: tall wide surprised oval eyes with smaller excited pupils
      sx = 0.96;
      sy = 1.24;
      pupilScale = 0.82;
    } else if (pattern === 'polka') {
      // Menta: cheerful cheeky eyes (right eye tilted joyful squint/wink charm!)
      if (side === 1) {
        sx = 1.04;
        sy = 0.74;
        tiltZ = 0.16;
        pupilScale = 0.92;
      } else {
        sx = 0.98;
        sy = 1.12;
      }
    } else if (pattern === 'stripes') {
      // Abejita: confident half-lidded almond eyes with sculpted upper eyelid hood
      sx = 1.08;
      sy = 0.96;
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(scleraRadius * 1.09, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
        lidMat
      );
      lid.scale.set(1.08, 0.96, 0.28);
      lid.position.set(0, 0.012, 0.008);
      lid.rotation.z = -side * 0.1;
      const lashLine = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.135, 4, 8), inkMat);
      lashLine.rotation.z = Math.PI / 2 - side * 0.1;
      lashLine.position.set(0, 0.034, 0.026);
      eyeGroup.add(lid, lashLine);
    } else if (pattern === 'spots') {
      // Pitufo: classic big wide cartoon oval eyes
      sx = 1.06;
      sy = 1.18;
    } else if (pattern === 'bandana') {
      // Bandana: sharp determined slanted eyes with bold dark upper brow-liner
      sx = 1.08;
      sy = 0.84;
      tiltZ = side * 0.16;
      const liner = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.132, 4, 8), inkMat);
      liner.rotation.z = Math.PI / 2;
      liner.position.set(0, 0.06, 0.018);
      eyeGroup.add(liner);
    } else if (pattern === 'cheeks') {
      // Lima: extra-large bright sparkly kawaii eyes
      sx = 1.04;
      sy = 1.14;
      pupilScale = 1.08;
    } else if (pattern === 'panda') {
      // Panda: cozy, relaxed rounded eyes with gentle chill upper eyelid curve nested cleanly inside the black patches!
      sx = 1.04;
      sy = 1.04;
      tiltZ = 0;
      pupilScale = 1.04;
      const pandaLidMat = makeToonMat({ color: 0x18181b });
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(scleraRadius * 1.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.36),
        pandaLidMat
      );
      lid.scale.set(1.06, 1.04, 0.26);
      lid.position.set(0, 0.018, 0.008);
      const lidLine = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.132, 4, 8), inkMat);
      lidLine.rotation.z = Math.PI / 2;
      lidLine.position.set(0, 0.044, 0.025);
      eyeGroup.add(lid, lidLine);
    } else if (pattern === 'neon_circuit') {
      // Flúor: sleek glowing neon-magenta cyber almond eyes
      sx = 1.08;
      sy = 0.94;
      tiltZ = side * 0.12;
      pupilScale = 1.08;
    } else if (pattern === 'volt_bolts') {
      // Eléctrico: energetic glowing cyan spark eyes
      sx = 1.04;
      sy = 1.08;
      pupilScale = 1.08;
    } else if (pattern === 'toxic_splatter') {
      // Tóxico: mischievous asymmetrical glowing lime-green eyes (left larger, right narrowed!)
      if (side === -1) {
        sx = 1.14;
        sy = 1.2;
        pupilScale = 0.92;
      } else {
        sx = 0.94;
        sy = 0.84;
        tiltZ = 0.14;
        pupilScale = 1.0;
      }
    }

    eyeGroup.rotation.z = tiltZ;

    // Crisp thin dark ink border (0x161829) framing the white sclera lens with zero z-fighting
    const inkRim = new THREE.Mesh(scleraGeo, inkMat);
    inkRim.scale.set(sx * 1.13, sy * 1.13, 0.13);
    inkRim.position.set(0, 0, -0.001);
    eyeGroup.add(inkRim);

    // Level 1: Low-profile gently curved white sclera lens
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(sx, sy, 0.18);
    sclera.position.set(0, 0, 0.004);
    eyeGroup.add(sclera);

    // Level 2: Clean low-profile flat-front pupil disc (with flush painted catchlights & neon iris ring!)
    const pupilGroup = new THREE.Group();
    const baseZ = 0.019;
    pupilGroup.position.set(0, -0.002, baseZ);
    pupilGroup.scale.set(pupilScale, pupilScale, 1);

    const pupilBevel = new THREE.Mesh(pupilEdgeGeo, pupilEdgeMat);
    pupilBevel.rotation.x = Math.PI / 2;
    pupilGroup.add(pupilBevel);

    const pupilFace = new THREE.Mesh(pupilFaceGeo, pupilFaceMat);
    pupilFace.position.z = 0.0038;
    pupilGroup.add(pupilFace);

    eyeGroup.add(pupilGroup);
    parent.add(eyeGroup);
    blinkTargets.push(eyeGroup);

    // Strictly clamped safe travel bounds inside the white sclera so pupil NEVER touches the dark ink rim!
    const safeMargin = 0.012 * s;
    const maxX = Math.max(0.006, scleraRadius * sx - pupilRadius * pupilScale - safeMargin);
    const maxY = Math.max(0.005, scleraRadius * sy - pupilRadius * pupilScale - safeMargin);
    pupilTargets.push({
      mesh: pupilGroup,
      baseX: 0,
      baseY: -0.002,
      baseZ,
      maxX,
      maxY,
    });
  }
}

function buildEyebrows(
  parent: THREE.Group,
  pattern: SkinPattern,
  browColor: number
): void {
  const browMat = new THREE.MeshBasicMaterial({ color: browColor });

  for (const side of [-1, 1]) {
    if (pattern === 'freckles') {
      // Coral: soft curved happy arched brows
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.013, 8, 16, Math.PI * 0.72), browMat);
      arc.position.set(side * 0.146, 0.105, 0.342);
      arc.rotation.y = side * 0.26;
      arc.rotation.z = Math.PI * 0.14 - side * 0.08;
      parent.add(arc);
    } else if (pattern === 'vitiligo') {
      // Vitíligo: high raised curved surprised brows
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.013, 8, 16, Math.PI * 0.78), browMat);
      arc.position.set(side * 0.148, 0.132, 0.335);
      arc.rotation.y = side * 0.26;
      arc.rotation.z = Math.PI * 0.11;
      parent.add(arc);
    } else if (pattern === 'polka') {
      // Mint: fluffy dark-only tufted cat eyebrows (all dark ink/navy — no light/white stripes!)
      const darkFur = new THREE.MeshBasicMaterial({ color: 0x161829 });
      const browG = new THREE.Group();
      browG.position.set(side * 0.146, side === -1 ? 0.156 : 0.126, 0.34);
      browG.rotation.y = side * 0.26;
      browG.rotation.z = -side * (side === -1 ? 0.22 : -0.1);

      const tufts: Array<[number, number, number]> = [
        [-0.026, -0.004, 0.22],
        [-0.008, 0.006, 0.06],
        [0.01, 0.004, -0.08],
        [0.028, -0.004, -0.24],
      ];
      for (const [tx, ty, rz] of tufts) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.042, 6), darkFur);
        tuft.position.set(tx, ty, 0.001);
        tuft.rotation.z = rz;
        browG.add(tuft);
      }
      parent.add(browG);
    } else if (pattern === 'stripes') {
      // Beer: bold dark angled cheeky brows
      const darkMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.072, 6, 10), darkMat);
      brow.position.set(side * 0.146, side === 1 ? 0.138 : 0.124, 0.342);
      brow.rotation.y = side * 0.26;
      brow.rotation.z = Math.PI / 2 + side * (side === 1 ? 0.08 : 0.22);
      parent.add(brow);
    } else if (pattern === 'spots') {
      // Pitufo: thick puffy friendly brows with a cool diagonal eyebrow slit/notch ("raya en la ceja") on one brow!
      if (side === 1) {
        const browG = new THREE.Group();
        browG.position.set(side * 0.148, 0.146, 0.338);
        browG.rotation.y = side * 0.26;
        browG.rotation.z = -side * 0.16;

        // Inner longer puffy segment + outer shorter segment separated by a crisp slit gap!
        const innerSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.036, 8, 12), browMat);
        innerSeg.rotation.z = Math.PI / 2;
        innerSeg.position.set(-0.02, 0, 0);
        const outerSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.016, 8, 12), browMat);
        outerSeg.rotation.z = Math.PI / 2;
        outerSeg.position.set(0.034, 0, 0);
        browG.add(innerSeg, outerSeg);
        parent.add(browG);
      } else {
        const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.023, 0.072, 8, 12), browMat);
        brow.position.set(side * 0.148, 0.146, 0.338);
        brow.rotation.y = side * 0.26;
        brow.rotation.z = Math.PI / 2 - side * 0.16;
        parent.add(brow);
      }
    } else if (pattern === 'bandana') {
      // Bandana: thick furrowed ninja brows
      const ninjaMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.078, 6, 10), ninjaMat);
      brow.position.set(side * 0.142, 0.114, 0.346);
      brow.rotation.y = side * 0.24;
      brow.rotation.z = Math.PI / 2 + side * 0.34;
      parent.add(brow);
    } else if (pattern === 'cheeks') {
      // Lima: tiny high joyful brows
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.036, 6, 10), browMat);
      brow.position.set(side * 0.15, 0.158, 0.332);
      brow.rotation.y = side * 0.26;
      brow.rotation.z = Math.PI / 2 - side * 0.24;
      parent.add(brow);
    } else if (pattern === 'panda') {
      // Panda: warm caramel/bamboo-amber rounded eyebrows with thin dark outline — crisp and readable on white forehead!
      const amberMat = makeToonMat({ color: 0xc0843d });
      const browGeo = new THREE.CapsuleGeometry(0.019, 0.06, 8, 12);
      const browG = new THREE.Group();
      browG.position.set(side * 0.148, 0.16, 0.336);
      browG.rotation.y = side * 0.26;
      browG.rotation.z = Math.PI / 2 - side * 0.16;

      const brow = new THREE.Mesh(browGeo, amberMat);
      browG.add(brow);
      addOutlineMesh(browG, browGeo, 1.24, 1.12, 1.24);
      parent.add(browG);
    } else if (pattern === 'neon_circuit') {
      // Flúor: thin glowing neon-cyan brows
      const neonMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.016, 0.018), neonMat);
      brow.position.set(side * 0.146, 0.128, 0.344);
      brow.rotation.y = side * 0.26;
      brow.rotation.z = side * 0.18;
      parent.add(brow);
    } else if (pattern === 'volt_bolts') {
      // Eléctrico: jagged lightning-shaped brows
      const boltMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      const browG = new THREE.Group();
      browG.position.set(side * 0.146, 0.132, 0.344);
      browG.rotation.y = side * 0.26;
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.018), boltMat);
      seg1.position.set(-side * 0.022, -0.008, 0);
      seg1.rotation.z = side * 0.42;
      const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.018), boltMat);
      seg2.position.set(side * 0.022, 0.008, 0);
      seg2.rotation.z = side * 0.42;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.018), boltMat);
      bridge.rotation.z = -side * 0.35;
      browG.add(seg1, seg2, bridge);
      parent.add(browG);
    } else {
      // Tóxico: spiky arched villain brows
      const toxMat = new THREE.MeshBasicMaterial({ color: 0x2e1065 });
      const browG = new THREE.Group();
      browG.position.set(side * 0.146, side === 1 ? 0.146 : 0.122, 0.344);
      browG.rotation.y = side * 0.26;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.088, 4), toxMat);
      inner.rotation.z = side * (Math.PI / 2 - 0.36);
      browG.add(inner);
      parent.add(browG);
    }
  }
}

function buildMouth(parent: THREE.Group, mouthStyle: MouthStyle): void {
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x1b1524 });
  const tongueMat = makeToonMat({ color: 0xff5c8a });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  if (mouthStyle === 'surprise_o') {
    // Cute surprised "o" mouth (cara de sorpresa)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.013, 10, 20), inkMat);
    rim.position.set(0, -0.095, 0.376);
    const hole = new THREE.Mesh(
      new THREE.CircleGeometry(0.032, 16),
      new THREE.MeshBasicMaterial({ color: 0x3b1830 })
    );
    hole.position.set(0, -0.095, 0.375);
    parent.add(rim, hole);
    return;
  }

  if (mouthStyle === 'tongue_out') {
    // Menta: single clean semicircle (D-shape) with ZERO corner step + matte curved pink tongue with center crease (NO glossy shine dot!)
    const r = 0.056;
    const mouthY = -0.074;
    const cavity = new THREE.Mesh(
      new THREE.CircleGeometry(r, 24, Math.PI, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x261224, side: THREE.DoubleSide })
    );
    cavity.position.set(0, mouthY, 0.376);
    parent.add(cavity);

    const bottomRim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 10, 24, Math.PI), inkMat);
    bottomRim.rotation.z = Math.PI;
    bottomRim.position.set(0, mouthY, 0.375);
    parent.add(bottomRim);

    const topBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, r * 2.0, 6, 10), inkMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, mouthY, 0.377);
    parent.add(topBar);

    // Sculpted thinner, flatter matte toon pink tongue sticking playfully out from the semicircle
    const tongueGroup = new THREE.Group();
    tongueGroup.position.set(0.02, -0.102, 0.376);
    tongueGroup.rotation.z = 0.2;
    tongueGroup.rotation.x = 0.16;

    const tongueGeo = new THREE.CapsuleGeometry(0.024, 0.032, 10, 14);
    const tongueMesh = new THREE.Mesh(tongueGeo, tongueMat);
    tongueMesh.scale.set(0.92, 0.96, 0.34);
    tongueMesh.position.set(0, -0.019, 0.004);
    tongueGroup.add(tongueMesh);
    addOutlineMesh(tongueGroup, tongueGeo, 1.12, 1.1, 0.54, [0, -0.019, 0.004]);

    // Subtle darker-pink center tongue crease/groove
    const creaseMat = new THREE.MeshBasicMaterial({ color: 0xc9184a });
    const crease = new THREE.Mesh(new THREE.CapsuleGeometry(0.0038, 0.026, 4, 6), creaseMat);
    crease.position.set(0, -0.015, 0.014);
    tongueGroup.add(crease);

    parent.add(tongueGroup);
    return;
  }

  if (mouthStyle === 'mushroom_smile') {
    // Mushroom: unique joyful wide curved cartoon grin with cute corner dimples (distinct from Fairy's open D-mouth!)
    const grin = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 10, 24, Math.PI * 0.84), inkMat);
    grin.rotation.z = Math.PI + Math.PI * 0.08;
    grin.position.set(0, -0.072, 0.373);
    parent.add(grin);

    for (const side of [-1, 1]) {
      const dimple = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.009, 8, 12, Math.PI * 0.72), inkMat);
      dimple.position.set(side * 0.072, -0.088, 0.368);
      dimple.rotation.z = side === 1 ? -0.4 : Math.PI - 0.6;
      parent.add(dimple);
    }
    return;
  }

  if (mouthStyle === 'tooth_smirk') {
    // Beer: cheeky smirk with crafted beveled ivory tooth matching the EXACT curve & tangent of the mouth arc!
    const R = 0.066;
    const cx = 0.008;
    const cy = -0.072;
    const smirk = new THREE.Mesh(new THREE.TorusGeometry(R, 0.014, 10, 24, Math.PI * 0.82), inkMat);
    smirk.rotation.z = Math.PI + Math.PI * 0.14;
    smirk.position.set(cx, cy, 0.372);
    parent.add(smirk);

    // Exact point & tangent along the mouth arc at angle a = 1.62 * PI
    const a = Math.PI * 1.62;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const tangentZ = a + Math.PI * 0.5; // exact tangent rotation along the lip curve!
    const px = cx + (R + 0.005) * nx;
    const py = cy + (R + 0.005) * ny;

    // Sculpted curved-top rounded-trapezoid tooth whose upper edge hugs radius R seamlessly
    const toothShape = new THREE.Shape();
    toothShape.moveTo(-0.018, 0.014);
    toothShape.quadraticCurveTo(0.0, 0.01, 0.018, 0.014); // concave upper curve matching lip arc
    toothShape.quadraticCurveTo(0.019, -0.002, 0.012, -0.016);
    toothShape.quadraticCurveTo(0.0, -0.022, -0.012, -0.016);
    toothShape.quadraticCurveTo(-0.019, -0.002, -0.018, 0.014);

    const toothGeo = new THREE.ExtrudeGeometry(toothShape, {
      depth: 0.009,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 3,
    });
    toothGeo.center();

    const toothMat = makeToonMat({ color: 0xfffbeb });
    const toothGroup = new THREE.Group();
    toothGroup.position.set(px, py, 0.377);
    toothGroup.rotation.z = tangentZ;

    const tooth = new THREE.Mesh(toothGeo, toothMat);
    toothGroup.add(tooth);
    addOutlineMesh(toothGroup, toothGeo, 1.22, 1.2, 1.32);

    parent.add(toothGroup);
    return;
  }

  if (mouthStyle === 'big_open' || mouthStyle === 'happy_wide' || mouthStyle === 'energetic_open') {
    const r = mouthStyle === 'happy_wide' ? 0.074 : 0.066;
    const mouthY = -0.082;
    const cavity = new THREE.Mesh(
      new THREE.CircleGeometry(r, 24, Math.PI, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x2a1426, side: THREE.DoubleSide })
    );
    cavity.position.set(0, mouthY, 0.378);
    parent.add(cavity);

    const tongue = new THREE.Mesh(
      new THREE.CircleGeometry(r * 0.56, 16, Math.PI, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xff5c8a, side: THREE.DoubleSide })
    );
    tongue.position.set(0, mouthY - r * 0.32, 0.382);
    parent.add(tongue);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 10, 24, Math.PI), inkMat);
    lip.rotation.z = Math.PI;
    lip.position.set(0, mouthY, 0.376);
    parent.add(lip);

    // Flush straight horizontal top bar matching exact 2*r span (ZERO corner step on Lima!)
    const barSpan = mouthStyle === 'big_open' ? r * 1.85 : r * 2.0;
    const topBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, barSpan, 6, 10), inkMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, mouthY, 0.378);
    parent.add(topBar);
    return;
  }

  if (mouthStyle === 'bear_w') {
    // Cute Panda :3 double-curve bear mouth
    for (const side of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.013, 10, 16, Math.PI * 0.85), inkMat);
      arc.rotation.z = Math.PI + Math.PI * 0.08;
      arc.position.set(side * 0.032, -0.086, 0.375);
      parent.add(arc);
    }
    return;
  }

  if (mouthStyle === 'smirk' || mouthStyle === 'confident_grin') {
    const smirk = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 10, 18, Math.PI * 0.62), inkMat);
    smirk.rotation.z = Math.PI + Math.PI * 0.28;
    smirk.position.set(0.018, -0.078, 0.374);
    parent.add(smirk);
    return;
  }

  if (mouthStyle === 'mischievous_fang') {
    const grin = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.015, 10, 22, Math.PI * 0.86), inkMat);
    grin.rotation.z = Math.PI + Math.PI * 0.07;
    grin.position.set(0, -0.072, 0.37);
    parent.add(grin);

    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.032, 6), whiteMat);
    fang.rotation.x = Math.PI;
    fang.position.set(0.044, -0.108, 0.382);
    parent.add(fang);
    return;
  }

  // Default warm smile
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 10, 20, Math.PI * 0.78), inkMat);
  mouth.rotation.z = Math.PI + Math.PI * 0.11;
  mouth.position.set(0, -0.074, 0.372);
  parent.add(mouth);
}

function buildVisor(
  parent: THREE.Group,
  visor: VisorKind,
  pattern: SkinPattern,
  baseColor: number,
  browColor: number,
  personality: StylePersonality,
  blinkTargets: THREE.Object3D[],
  pupilTargets: PupilTarget[]
): void {
  if (visor === 'classic') {
    buildClassicEyes(parent, pattern, baseColor, personality, blinkTargets, pupilTargets);
    buildEyebrows(parent, pattern, browColor);
    return;
  }

  if (visor === 'cyclops') {
    const strapMat = makeToonMat({ color: 0x262b3d });
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.388, 0.028, 10, 32), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.03, 0);
    parent.add(strap);

    const rimMat = makeToonMat({ color: 0xcbd5e1 });
    const housingGeo = new THREE.CylinderGeometry(0.15, 0.16, 0.095, 28);
    const housing = new THREE.Mesh(housingGeo, rimMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, 0.032, 0.355);
    parent.add(housing);
    addOutlineMesh(parent, housingGeo, 1.07, 1.04, 1.07, [0, 0.032, 0.355], [Math.PI / 2, 0, 0]);

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.024, 12, 28), rimMat);
    bezel.position.set(0, 0.032, 0.402);
    parent.add(bezel);

    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(0, 0.032, 0.38);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.13, 22, 16), makeToonMat({ color: 0xffffff }));
    sclera.scale.set(1, 1, 0.24);
    eyeGroup.add(sclera);

    const cycPupilGroup = new THREE.Group();
    cycPupilGroup.position.set(0, -0.002, 0.032);

    const iris = new THREE.Mesh(
      new THREE.CircleGeometry(0.064, 24),
      makeToonMat({
        color: personality.eyeGlowColor ?? 0x0ea5e9,
        emissive: personality.eyeGlowColor ?? 0x000000,
        emissiveIntensity: personality.eyeGlowColor ? 0.55 : 0,
      })
    );
    cycPupilGroup.add(iris);

    const pupilTex = createPupilTexture(0x0f172a, personality.eyeGlowColor);
    const pupil = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 24),
      new THREE.MeshBasicMaterial({ map: pupilTex })
    );
    pupil.position.set(0, 0, 0.004);
    cycPupilGroup.add(pupil);

    eyeGroup.add(cycPupilGroup);
    parent.add(eyeGroup);
    blinkTargets.push(eyeGroup);
    pupilTargets.push({
      mesh: cycPupilGroup,
      baseX: 0,
      baseY: -0.002,
      baseZ: 0.032,
      maxX: 0.038,
      maxY: 0.036,
    });
    return;
  }

  if (visor === 'shades') {
    // Trendy oversized wrap-around Ski Goggles ("Ski") with mirrored sunset-gold/orange lens & elastic head strap!
    const frameMat = makeToonMat({ color: 0x181b26 });
    const strapMat = makeToonMat({ color: 0x262b3d });
    const trimMat = makeToonMat({ color: 0xf8fafc });
    const skiLensMat = new THREE.MeshBasicMaterial({
      map: getSkiLensTexture(),
      side: THREE.DoubleSide,
    });

    // Elastic ski strap wrapping cleanly around the sides & back of the head
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.036, 10, 36), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0.032, 0);
    parent.add(strap);

    // Chunky matte wrap-around goggle outer frame shell
    const outerFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.412, 0.412, 0.205, 36, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      frameMat
    );
    outerFrame.position.set(0, 0.034, 0.01);
    parent.add(outerFrame);

    // Sculpted upper & lower thick matte frame moldings
    const moldingGeo = new THREE.CylinderGeometry(0.422, 0.422, 0.028, 32, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    const topMold = new THREE.Mesh(moldingGeo, frameMat);
    topMold.position.set(0, 0.132, 0.012);
    const botMold = new THREE.Mesh(moldingGeo, frameMat);
    botMold.position.set(0, -0.062, 0.012);
    parent.add(topMold, botMold);

    // Wide curved mirrored sunset-gold/orange ski lens
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.425, 0.425, 0.162, 36, 1, true, -Math.PI * 0.33, Math.PI * 0.66),
      skiLensMat
    );
    lens.position.set(0, 0.035, 0.014);
    parent.add(lens);

    // Side goggle strap buckle clips
    for (const side of [-1, 1]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.14, 0.075), frameMat);
      clip.position.set(side * 0.376, 0.034, 0.14);
      clip.rotation.y = side * 0.42;
      parent.add(clip);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.045, 0.024), trimMat);
      stripe.position.set(side * 0.382, 0.034, 0.14);
      stripe.rotation.y = side * 0.42;
      parent.add(stripe);
    }

    buildEyebrows(parent, pattern, browColor);
    return;
  }

  if (visor === 'monocle') {
    buildClassicEyes(parent, pattern, baseColor, personality, blinkTargets, pupilTargets);
    buildEyebrows(parent, pattern, browColor);

    const goldMat = makeToonMat({
      color: 0xffd166,
      emissive: 0x92400e,
      emissiveIntensity: 0.16,
    });
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.36,
    });

    const monoGroup = new THREE.Group();
    monoGroup.position.set(0.15, 0.03, 0.396);
    monoGroup.rotation.y = 0.25;

    const rimGeo = new THREE.TorusGeometry(0.098, 0.015, 12, 28);
    const rim = new THREE.Mesh(rimGeo, goldMat);
    monoGroup.add(rim);

    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.092, 24), glassMat);
    monoGroup.add(glass);

    const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), goldMat);
    clasp.position.set(0.1, -0.01, 0);
    monoGroup.add(clasp);

    const glint = new THREE.Mesh(
      new THREE.CircleGeometry(0.02, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    glint.position.set(-0.034, 0.036, 0.008);
    monoGroup.add(glint);

    parent.add(monoGroup);

    const chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.244, 0.02, 0.362),
      new THREE.Vector3(0.312, -0.06, 0.322),
      new THREE.Vector3(0.328, -0.155, 0.255),
      new THREE.Vector3(0.255, -0.225, 0.195),
    ]);
    const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 18, 0.009, 8, false), goldMat);
    parent.add(chain);
    return;
  }

  if (visor === 'laser') {
    // Cyborg: sleek curved futuristic cyber-visor wrap with glowing neon strip + metallic side emitter pods (NO reticle/monocle!)
    const podMat = makeToonMat({ color: 0x1e293b });
    const chromeMat = makeToonMat({ color: 0xcbd5e1 });
    const magentaGlow = new THREE.MeshBasicMaterial({ color: 0xff00aa });
    const cyanHoloMat = new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });

    const shieldGeo = new THREE.CylinderGeometry(
      0.415,
      0.415,
      0.136,
      36,
      1,
      true,
      -Math.PI * 0.39,
      Math.PI * 0.78
    );
    const shield = new THREE.Mesh(shieldGeo, cyanHoloMat);
    shield.position.set(0, 0.032, 0.01);
    parent.add(shield);

    const beamGeo = new THREE.CylinderGeometry(
      0.425,
      0.425,
      0.034,
      36,
      1,
      true,
      -Math.PI * 0.36,
      Math.PI * 0.72
    );
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    beam.position.set(0, 0.032, 0.01);
    parent.add(beam);

    const railGeo = new THREE.CylinderGeometry(
      0.422,
      0.422,
      0.018,
      32,
      1,
      true,
      -Math.PI * 0.40,
      Math.PI * 0.80
    );
    const topRail = new THREE.Mesh(railGeo, chromeMat);
    topRail.position.set(0, 0.104, 0.01);
    const botRail = new THREE.Mesh(railGeo, magentaGlow);
    botRail.position.set(0, -0.038, 0.01);
    parent.add(topRail, botRail);

    for (const side of [-1, 1]) {
      const podGeo = new THREE.BoxGeometry(0.074, 0.145, 0.175);
      const pod = new THREE.Mesh(podGeo, podMat);
      pod.position.set(side * 0.382, 0.032, 0.07);
      pod.rotation.y = side * 0.22;
      parent.add(pod);
      addOutlineMesh(parent, podGeo, 1.12, 1.08, 1.08, [side * 0.382, 0.032, 0.07], [0, side * 0.22, 0]);

      // Clean single glowing dot centered vertically and shifted forward closer to the visor front (NO white stripes!)
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), magentaGlow);
      led.position.set(side * 0.41, 0.032, 0.142);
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
    // Military / Tactical Helmet ("Casco") sitting cleanly ABOVE eyes & eyebrows!
    const shellMat = makeToonMat({ color: 0x4f6846 });
    const rimMat = makeToonMat({ color: 0x263122 });
    const strapMat = makeToonMat({ color: 0x2f382b });
    const badgeMat = makeToonMat({ color: 0xffd166 });

    const helmetGroup = new THREE.Group();
    helmetGroup.position.set(0, 0.19, -0.02);
    helmetGroup.rotation.x = -0.14;

    const domeGeo = new THREE.SphereGeometry(0.39, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const dome = new THREE.Mesh(domeGeo, shellMat);
    dome.scale.set(1.04, 0.86, 1.05);
    helmetGroup.add(dome);
    addOutlineMesh(helmetGroup, domeGeo, 1.09, 0.91, 1.1);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.395, 0.028, 12, 32), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.008, -0.005);
    rim.scale.set(1.02, 1.04, 1);
    helmetGroup.add(rim);

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.402, 0.43, 0.025, 24, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
      shellMat
    );
    brim.position.set(0, 0.012, 0.044);
    brim.rotation.x = 0.1;
    helmetGroup.add(brim);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.376, 0.02, 10, 32), strapMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.08, 0);
    band.scale.set(1.03, 1.04, 1);
    helmetGroup.add(band);

    for (const side of [-1, 1]) {
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.06, 0.068), rimMat);
      clip.position.set(side * 0.395, 0.08, 0.015);
      helmetGroup.add(clip);
    }

    // Crisp "8" emblem in the center of the military helmet (for DR8P!)
    const emblemGroup = new THREE.Group();
    emblemGroup.position.set(0, 0.148, 0.365);
    emblemGroup.rotation.x = -0.28;

    const emblemBack = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.02, 20), rimMat);
    emblemBack.rotation.x = Math.PI / 2;
    emblemGroup.add(emblemBack);

    const topLoop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0085, 10, 22), badgeMat);
    topLoop.position.set(0, 0.022, 0.014);
    const botLoop = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0088, 10, 22), badgeMat);
    botLoop.position.set(0, -0.022, 0.014);
    emblemGroup.add(topLoop, botLoop);

    helmetGroup.add(emblemGroup);

    parent.add(helmetGroup);
    return;
  }

  if (hat === 'antenna') {
    // Dishless spectacular sci-fi antenna
    const metalMat = makeToonMat({ color: 0xe2e8f0 });
    const darkMetalMat = makeToonMat({ color: 0x334155 });
    const orbCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const orbGlowMat = new THREE.MeshBasicMaterial({
      color: 0x06d6a0,
      transparent: true,
      opacity: 0.88,
    });
    const ringGlowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

    const antGroup = new THREE.Group();
    antGroup.position.set(0, 0.355, 0);

    const baseGeo = new THREE.CylinderGeometry(0.095, 0.135, 0.052, 24);
    const baseOuter = new THREE.Mesh(baseGeo, darkMetalMat);
    baseOuter.position.y = 0.024;
    antGroup.add(baseOuter);
    addOutlineMesh(antGroup, baseGeo, 1.1, 1.15, 1.1, [0, 0.024, 0]);

    const baseGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.011, 8, 24), ringGlowMat);
    baseGlowRing.rotation.x = Math.PI / 2;
    baseGlowRing.position.y = 0.05;
    antGroup.add(baseGlowRing);

    for (const side of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.017, 0.16, 10), metalMat);
      prong.position.set(side * 0.088, 0.11, 0);
      prong.rotation.z = -side * 0.36;
      antGroup.add(prong);

      const sparkTip = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), ringGlowMat);
      sparkTip.position.set(side * 0.118, 0.185, 0);
      antGroup.add(sparkTip);
    }

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.036, 0.36, 16), metalMat);
    mast.position.y = 0.22;
    antGroup.add(mast);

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
    const hornMat = makeToonMat({ color: 0xffd166 });
    const bandMat = makeToonMat({ color: 0xb45309 });

    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.20, 0.27, 0.02),
        new THREE.Vector3(side * 0.32, 0.39, 0.03),
        new THREE.Vector3(side * 0.35, 0.54, 0.06),
        new THREE.Vector3(side * 0.28, 0.64, 0.09),
      ]);

      const segments = 14;
      for (let i = 0; i < segments; i++) {
        const t0 = i / segments;
        const t1 = (i + 1) / segments;
        const p0 = curve.getPoint(t0);
        const p1 = curve.getPoint(t1);
        const r0 = 0.074 * (1 - t0 * 0.84);
        const r1 = 0.074 * (1 - t1 * 0.84);
        const dir = new THREE.Vector3().subVectors(p1, p0);
        const len = dir.length();
        const segGeo = new THREE.CylinderGeometry(r1, r0, len + 0.008, 14);
        const seg = new THREE.Mesh(segGeo, i === 2 || i === 5 || i === 8 ? bandMat : hornMat);
        seg.position.copy(p0).addScaledVector(dir, 0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        parent.add(seg);

        const outline = new THREE.Mesh(segGeo, getOutlineMat());
        outline.position.copy(seg.position);
        outline.quaternion.copy(seg.quaternion);
        outline.scale.set(1.16, 1.02, 1.16);
        parent.add(outline);
      }

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 10, 18), bandMat);
      collar.position.set(side * 0.21, 0.28, 0.02);
      collar.rotation.x = Math.PI / 2;
      collar.rotation.y = side * 0.45;
      parent.add(collar);
    }
    return;
  }

  if (hat === 'halo') {
    const haloCore = new THREE.Mesh(
      new THREE.TorusGeometry(0.295, 0.034, 14, 36),
      makeToonMat({
        color: 0xffe066,
        emissive: 0xffc300,
        emissiveIntensity: 0.85,
      })
    );
    haloCore.rotation.x = Math.PI / 2;
    haloCore.position.set(0, 0.435, 0);

    const haloAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.295, 0.056, 12, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfff3b0,
        transparent: true,
        opacity: 0.3,
      })
    );
    haloAura.rotation.x = Math.PI / 2;
    haloAura.position.set(0, 0.435, 0);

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

  // Strictly y <= 0 so scaling flameGroup around y = 0 NEVER clips upward into thruster walls!
  const outer = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 14), outerMat);
  outer.rotation.x = Math.PI;
  outer.position.y = -length * 0.5;

  const mid = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.72, length * 0.78, 12), midMat);
  mid.rotation.x = Math.PI;
  mid.position.y = -length * 0.39;

  const inner = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.44, length * 0.54, 10), innerMat);
  inner.rotation.x = Math.PI;
  inner.position.y = -length * 0.27;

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

  const darkMetalMat = makeToonMat({ color: 0x262b3d });

  if (style === 'volcano') {
    // Clean rocky volcano cone + boulders + glowing crater rim (NO 3 vertical lava stripes!)
    const rockMat = makeToonMat({ color: 0x4b3f42 });
    const darkRockMat = makeToonMat({ color: 0x2f272a });
    const magmaMat = new THREE.MeshBasicMaterial({ color: 0xff5400 });
    const hotCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff07c });

    const coneGeo = new THREE.CylinderGeometry(0.24, 0.125, 0.36, 9);
    const cone = new THREE.Mesh(coneGeo, rockMat);
    cone.position.set(0, 0.04, -0.02);
    thrusterGroup.add(cone);
    addOutlineMesh(thrusterGroup, coneGeo, 1.07, 1.04, 1.07, [0, 0.04, -0.02]);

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

    const craterRim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.032, 10, 18), magmaMat);
    craterRim.rotation.x = Math.PI / 2;
    craterRim.position.set(0, -0.145, -0.02);
    thrusterGroup.add(craterRim);

    const craterPool = new THREE.Mesh(new THREE.CircleGeometry(0.105, 16), hotCoreMat);
    craterPool.rotation.x = Math.PI / 2;
    craterPool.position.set(0, -0.15, -0.02);
    thrusterGroup.add(craterPool);

    // Exhaust origin strictly at bottom exit lip of crater (all children at local y <= 0!)
    flameGroup.position.set(0, -0.168, -0.02);

    const lavaStream = buildMultiLayerFlame(0xff4d00, 0xfff07c, 0.118, 0.54);
    flameGroup.add(lavaStream);

    const blobSpecs: Array<[number, number, number, number, boolean]> = [
      [-0.11, -0.16, -0.02, 0.042, false],
      [0.12, -0.22, -0.04, 0.038, true],
      [-0.06, -0.36, -0.07, 0.034, true],
      [0.08, -0.40, 0.04, 0.03, false],
      [0.0, -0.50, -0.02, 0.036, true],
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
    const tankBlueMat = makeToonMat({ color: 0x0ea5e9 });
    const safetyYellowMat = makeToonMat({ color: 0xfacc15 });
    const hoseMat = makeToonMat({ color: 0x1e293b });
    const brassMat = makeToonMat({ color: 0xf59e0b });

    const tankGeo = new THREE.CapsuleGeometry(0.135, 0.22, 12, 20);
    const tank = new THREE.Mesh(tankGeo, tankBlueMat);
    tank.position.set(-0.04, 0.06, -0.01);
    thrusterGroup.add(tank);
    addOutlineMesh(thrusterGroup, tankGeo, 1.08, 1.05, 1.08, [-0.04, 0.06, -0.01]);

    const bandTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.055, 20), safetyYellowMat);
    bandTop.position.set(-0.04, 0.13, -0.01);
    const bandBot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.042, 20), safetyYellowMat);
    bandBot.position.set(-0.04, -0.04, -0.01);
    thrusterGroup.add(bandTop, bandBot);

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

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, 0.24, -0.01),
      new THREE.Vector3(0.14, 0.26, -0.04),
      new THREE.Vector3(0.19, 0.08, -0.07),
      new THREE.Vector3(0.08, -0.10, -0.04),
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 22, 0.032, 10, false), hoseMat);
    thrusterGroup.add(hose);

    const nozzleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.12, 16), safetyYellowMat);
    nozzleBody.position.set(0.06, -0.15, -0.04);
    const nozzleTip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.036, 0.05, 16), brassMat);
    nozzleTip.position.set(0.06, -0.22, -0.04);
    thrusterGroup.add(nozzleBody, nozzleTip);

    // Exhaust origin strictly at bottom exit lip of brass nozzle (all children at local y <= 0!)
    flameGroup.position.set(0.06, -0.246, -0.04);

    const waterOuterMat = new THREE.MeshBasicMaterial({
      color: 0x00bbf9,
      transparent: true,
      opacity: 0.78,
    });
    const waterCoreMat = new THREE.MeshBasicMaterial({ color: 0xe0fbff });
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });

    const jetOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.132, 0.52, 16), waterOuterMat);
    jetOuter.position.set(0, -0.26, 0);
    const jetCore = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.062, 0.44, 12), waterCoreMat);
    jetCore.position.set(0, -0.22, 0);
    flameGroup.add(jetOuter, jetCore);

    const ringYs: Array<[number, number]> = [
      [-0.08, 0.066],
      [-0.22, 0.102],
      [-0.38, 0.142],
    ];
    for (const [ry, rr] of ringYs) {
      const foamRing = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.018, 8, 20), foamMat);
      foamRing.rotation.x = Math.PI / 2;
      foamRing.position.set(0, ry, 0);
      flameGroup.add(foamRing);
    }

    const drops: Array<[number, number, number, number]> = [
      [-0.12, -0.14, -0.04, 0.028],
      [0.12, -0.18, -0.02, 0.03],
      [-0.10, -0.34, 0.07, 0.032],
      [0.13, -0.36, -0.05, 0.026],
      [0.0, -0.50, 0.0, 0.034],
    ];
    for (const [dx, dy, dz, dr] of drops) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(dr, 10, 8), foamMat);
      drop.scale.set(0.85, 1.35, 0.85);
      drop.position.set(dx, dy, dz);
      flameGroup.add(drop);
    }
  } else if (style === 'cyber') {
    // Laser (cyber) twin-booster
    const chassisMat = makeToonMat({ color: 0x1e1b33 });
    const neonGlow = new THREE.MeshBasicMaterial({ color: 0xff4d6d });
    const neonTrim = new THREE.MeshBasicMaterial({ color: 0xffb3c1 });

    const plateGeo = new THREE.BoxGeometry(0.32, 0.32, 0.14);
    const plate = new THREE.Mesh(plateGeo, chassisMat);
    plate.position.set(0, 0.05, 0.01);
    thrusterGroup.add(plate);
    addOutlineMesh(thrusterGroup, plateGeo, 1.06, 1.06, 1.1, [0, 0.05, 0.01]);

    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.02), neonGlow);
    bar1.position.set(0, 0.11, -0.068);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.02), neonTrim);
    bar2.position.set(0, 0.04, -0.068);
    thrusterGroup.add(bar1, bar2);

    // Exhaust origin strictly at bottom exit lip of hexagonal nozzles (y = -0.218)
    flameGroup.position.set(0, -0.218, -0.02);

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

      const f = buildMultiLayerFlame(flameDef.outer, flameDef.inner, 0.088, 0.5);
      f.position.set(bx, 0, 0);
      flameGroup.add(f);
    }
  } else if (style === 'trumpet') {
    // Trompeta: bell, tubing loop, mouthpiece & 3 piston valves ALL aligned on the EXACT SAME Z-plane (z = -0.05)!
    const brassMat = makeToonMat({
      color: 0xffc933,
      emissive: 0x92400e,
      emissiveIntensity: 0.16,
    });
    const ivoryMat = makeToonMat({ color: 0xfffbeb });
    const planeZ = -0.05;

    const bellGeo = getTrumpetBellGeo();
    const bell = new THREE.Mesh(bellGeo, brassMat);
    bell.position.set(0, 0.01, planeZ);
    thrusterGroup.add(bell);
    addOutlineMesh(thrusterGroup, bellGeo, 1.07, 1.03, 1.07, [0, 0.01, planeZ]);

    const loopTube = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 12, 24), brassMat);
    loopTube.scale.set(0.65, 1.35, 1);
    loopTube.position.set(0.055, 0.14, planeZ);
    thrusterGroup.add(loopTube);

    const mouthpiece = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.016, 0.075, 14), brassMat);
    mouthpiece.position.set(0.09, 0.30, planeZ);
    thrusterGroup.add(mouthpiece);

    for (let i = 0; i < 3; i++) {
      const vy = 0.08 + i * 0.062;
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 12), brassMat);
      valve.rotation.z = Math.PI / 2;
      valve.position.set(0.125, vy, planeZ);
      thrusterGroup.add(valve);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), ivoryMat);
      cap.position.set(0.175, vy, planeZ);
      thrusterGroup.add(cap);
    }

    // Exhaust origin strictly at bottom lip of flared trumpet bell (y = -0.195, all children y <= 0!)
    flameGroup.position.set(0, -0.195, planeZ);

    const blastCore = buildMultiLayerFlame(0xf59e0b, 0xffffff, 0.11, 0.36);
    flameGroup.add(blastCore);

    const waveSpecs: Array<[number, number, number, number]> = [
      [-0.09, 0.15, 0.02, 0.95],
      [-0.24, 0.215, 0.022, 0.8],
      [-0.40, 0.285, 0.02, 0.62],
    ];
    for (const [wy, wr, tube, opacity] of waveSpecs) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(wr, tube, 10, 28),
        new THREE.MeshBasicMaterial({
          color: wy > -0.16 ? 0xfff3b0 : 0xffbe0b,
          transparent: true,
          opacity,
        })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, wy, 0);
      flameGroup.add(ring);
    }
  } else {
    // 'black_hole' ("Agujero Negro", 5th Round 0 unlock): Pitch-black event horizon + glowing accretion disk + gravitational vortex!
    const cradleMat = makeToonMat({ color: 0x161426 });
    const horizonMat = new THREE.MeshBasicMaterial({ color: 0x040409 });
    const photonRingMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    const accretionInnerMat = new THREE.MeshBasicMaterial({
      color: 0xff8c00,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const accretionOuterMat = new THREE.MeshBasicMaterial({
      color: 0x9b5de5,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    // Sleek dark obsidian containment spine mount on the back
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.085), cradleMat);
    spine.position.set(0, 0.04, 0.05);
    thrusterGroup.add(spine);

    const bhZ = -0.11;
    const bhGroup = new THREE.Group();
    bhGroup.position.set(0, 0.04, bhZ);

    // Deep pitch-black event horizon sphere
    const horizon = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 18), horizonMat);
    bhGroup.add(horizon);

    // Thin incandescent photon ring hugging the event horizon
    const photonRing = new THREE.Mesh(new THREE.TorusGeometry(0.144, 0.011, 10, 32), photonRingMat);
    bhGroup.add(photonRing);

    // Tilted glowing orange-gold & violet accretion disk spinning smoothly
    const diskGroup = new THREE.Group();
    diskGroup.rotation.x = Math.PI * 0.34;
    diskGroup.rotation.y = 0.24;

    const innerDisk = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.024, 10, 36), accretionInnerMat);
    innerDisk.scale.set(1, 1, 0.32);
    const outerDisk = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.022, 10, 36), accretionOuterMat);
    outerDisk.scale.set(1, 1, 0.24);
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.222, 0.008, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    diskGroup.add(innerDisk, outerDisk, haloRing);
    spinners.push(diskGroup);

    bhGroup.add(diskGroup);
    thrusterGroup.add(bhGroup);

    // Exhaust origin strictly BELOW the event horizon (y = -0.15, all children strictly at local y <= 0!)
    flameGroup.position.set(0, -0.15, bhZ);

    const vortexPlume = buildMultiLayerFlame(0x6d28d9, 0xff9f1c, 0.13, 0.58);
    flameGroup.add(vortexPlume);

    // Swirling amber & violet gravitational vortex rings strictly below y = 0
    const vortexRings: Array<[number, number, number]> = [
      [-0.08, 0.115, 0xff9f1c],
      [-0.22, 0.085, 0x9b5de5],
      [-0.36, 0.055, 0xfff3b0],
    ];
    for (const [vy, vr, col] of vortexRings) {
      const vRing = new THREE.Mesh(
        new THREE.TorusGeometry(vr, 0.014, 8, 24),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 })
      );
      vRing.rotation.x = Math.PI / 2;
      vRing.position.set(0, vy, 0);
      flameGroup.add(vRing);
    }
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

  const bodyTex = createBodySkinTexture(custom.color, pattern, patternColor, isFluorescent);

  const bodyMat = makeToonMat({
    map: bodyTex,
    emissive: isFluorescent ? custom.color : 0x000000,
    emissiveMap: isFluorescent ? bodyTex : null,
    emissiveIntensity: isFluorescent ? 0.5 : 0,
  });

  const limbSkinMat = makeToonMat({
    color: custom.color,
    emissive: isFluorescent ? custom.color : 0x000000,
    emissiveIntensity: isFluorescent ? 0.42 : 0,
  });

  const accentMat = makeToonMat({
    color: custom.accentColor,
    emissive: isFluorescent ? custom.accentColor : 0x000000,
    emissiveIntensity: isFluorescent ? 0.3 : 0,
  });

  const cuffColor = personality.cuffColorOverride ?? 0x262b3d;
  const cuffMat = makeToonMat({
    color: cuffColor,
    emissive: isFluorescent && personality.cuffColorOverride ? cuffColor : 0x000000,
    emissiveIntensity: isFluorescent && personality.cuffColorOverride ? 0.45 : 0,
  });

  const soleMat = makeToonMat({ color: 0x1e2230 });

  // 1. Cohesive single-piece PEAK pear/bean silhouette + uniform thin inverted-hull toon outline
  const bodyMesh = new THREE.Mesh(getBodyGeo(), bodyMat);
  bodyMesh.rotation.y = Math.PI; // places u = 0.5 cleanly on front (+Z)
  bodyMesh.castShadow = Boolean(options.castShadow);
  bodyGroup.add(bodyMesh);

  const bodyOutline = new THREE.Mesh(getBodyOutlineGeo(), getOutlineMat());
  bodyOutline.rotation.y = Math.PI;
  bodyGroup.add(bodyOutline);

  // 2. Seamless head/face rig pivoted at the center of the head dome (y = 0.34)
  // Allows subtle mouse tracking & head tilt sway without breaking the single-piece silhouette!
  const faceRig = new THREE.Group();
  faceRig.position.set(0, 0.34, 0);
  bodyGroup.add(faceRig);

  const blinkTargets: THREE.Object3D[] = [];
  const pupilTargets: PupilTarget[] = [];
  const accentSpinners: THREE.Object3D[] = [];

  // Unique, original sculpted 3D ears for all 11 styles (in faceRig local space)
  buildStyleEars(faceRig, pattern, custom.color, patternColor, custom.accentColor, isFluorescent);

  // Unique sculpted toon noses per style (Coral & Pitufo kept 100% untouched!)
  buildStyleNose(faceRig, pattern, noseColor, patternColor, custom.accentColor, isFluorescent);

  // Soft rosy cheeks (subtle on normal skins, vivid on Lima)
  const cheekMat = new THREE.MeshBasicMaterial({
    color: pattern === 'cheeks' ? patternColor : 0xff758f,
    transparent: true,
    opacity: pattern === 'cheeks' ? 0.76 : isFluorescent ? 0.14 : 0.34,
  });
  const cheekGeo = new THREE.SphereGeometry(0.058, 14, 10);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.scale.set(1.18, 0.72, 0.32);
    cheek.position.set(side * 0.232, -0.072, 0.312);
    cheek.rotation.y = side * 0.58;
    faceRig.add(cheek);
  }

  // Expressive mouth
  buildMouth(faceRig, personality.mouthStyle);

  // Expressive eyes + Visor / Accessory
  const browColor = pattern === 'panda' ? patternColor : darkenHex(custom.color, 0.38);
  buildVisor(faceRig, custom.visor, pattern, custom.color, browColor, personality, blinkTargets, pupilTargets);

  // Upgraded Hat
  buildHat(faceRig, custom.hat, accentSpinners);

  // 3. Real stubby volumetric arms born from shoulder pivots
  const makeLimbMat = (hex: number) =>
    makeToonMat({
      color: hex,
      emissive: isFluorescent && hex === custom.accentColor ? hex : 0x000000,
      emissiveIntensity: isFluorescent && hex === custom.accentColor ? 0.3 : 0,
    });

  const handRMat = personality.mittenColors ? makeLimbMat(personality.mittenColors[0]) : accentMat;
  const handLMat = personality.mittenColors ? makeLimbMat(personality.mittenColors[1]) : accentMat;
  const bootMat = personality.bootColorOverride ? makeLimbMat(personality.bootColorOverride) : accentMat;

  const armR = buildArm(limbSkinMat, handRMat, cuffMat, 1);
  const armL = buildArm(limbSkinMat, handLMat, cuffMat, -1);

  if (options.mode === 'preview') {
    armR.position.set(0.295, -0.045, 0.03);
    armR.rotation.set(-0.18, -0.1, 0.42);
    armL.position.set(-0.295, -0.045, 0.03);
    armL.rotation.set(-0.18, 0.1, -0.42);
  } else {
    // Runner clings to wall on +X; shoulders on right/left sides reaching toward wall
    armR.position.set(0.27, -0.02, 0.13);
    armR.rotation.set(-0.45, 0, 1.15);
    armL.position.set(0.27, -0.12, -0.11);
    armL.rotation.set(0.35, 0, 1.05);
  }
  bodyGroup.add(armR, armL);

  // 4. Real stubby volumetric legs born from hip pivots
  const bootTrimMat = personality.bootTrimColor ? makeToonMat({ color: personality.bootTrimColor }) : undefined;
  const legL = buildLeg(limbSkinMat, bootMat, soleMat, cuffMat, bootTrimMat);
  const legR = buildLeg(limbSkinMat, bootMat, soleMat, cuffMat, bootTrimMat);

  if (options.mode === 'preview') {
    legL.position.set(-0.155, -0.37, 0.02);
    legL.rotation.y = -0.12;
    legR.position.set(0.155, -0.37, 0.02);
    legR.rotation.y = 0.12;
  } else {
    legL.position.set(0.06, -0.37, 0.13);
    legR.position.set(0.06, -0.37, -0.13);
  }
  bodyGroup.add(legL, legR);

  // 5. Distinct 3D Propulsor & Matching Animated Exhaust Flow
  const { thrusterGroup, flameGroup } = buildThruster(custom.flame, accentSpinners);
  if (options.mode === 'preview') {
    thrusterGroup.position.set(0, -0.13, -0.35);
  } else {
    thrusterGroup.position.set(-0.31, -0.11, -0.2);
    thrusterGroup.rotation.y = Math.PI * 0.28;
  }
  bodyGroup.add(thrusterGroup);

  return {
    root,
    bodyGroup,
    faceRig,
    armL,
    armR,
    legL,
    legR,
    flameGroup,
    thrusterGroup,
    blinkTargets,
    pupilTargets,
    accentSpinners,
  };
}
