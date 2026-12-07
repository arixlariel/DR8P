import * as THREE from 'three';
import {
  ALL_CUSTOM_FLAMES,
  ALL_CUSTOM_VISORS,
  CUSTOM_HATS,
  type FlameKind,
  type HatKind,
  type PlayerCustomization,
  type VisorKind,
} from '../core/customization';
import {
  buildCharacter,
  createBlinkState,
  updateCharacterBlink,
  type BlinkState,
  type PupilTarget,
} from './CharacterBuilder';

export interface CustomizationThumbnails {
  hats: Record<HatKind, string>;
  visors: Record<VisorKind, string>;
  flames: Record<FlameKind, string>;
}

function getCustomizationKey(custom: PlayerCustomization): string {
  return [
    custom.color,
    custom.accentColor,
    custom.skinPattern ?? '',
    custom.patternColor ?? '',
    custom.noseColor ?? '',
    custom.fluorescent ? 1 : 0,
    custom.hat,
    custom.visor,
    custom.flame,
  ].join('_');
}

export class CharacterPreview {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly deformGroup = new THREE.Group();
  private readonly deformMatrix = new THREE.Matrix4();
  private charRoot: THREE.Group | null = null;
  private bodyGroup: THREE.Group | null = null;
  private faceRig: THREE.Group | null = null;
  private armL: THREE.Group | null = null;
  private armR: THREE.Group | null = null;
  private flameGroup: THREE.Group | null = null;
  private blinkTargets: THREE.Object3D[] = [];
  private pupilTargets: PupilTarget[] = [];
  private accentSpinners: THREE.Object3D[] = [];
  private readonly blinkState: BlinkState = createBlinkState(0.42);

  private customKey = '';
  private hasInitialized = false;
  private dragYaw = 0;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private rotateLeft = false;
  private rotateRight = false;

  // Elastic flesh-stretch damped spring state (applied uniformly to deformGroup)
  private targetPullX = 0;
  private targetPullY = 0;
  private pullX = 0;
  private pullY = 0;
  private velX = 0;
  private velY = 0;

  // Subtle mouse tracking state (head + pupil gaze)
  private pointerNormX = 0;
  private pointerNormY = 0;
  private lookYaw = 0;
  private lookPitch = 0;
  private gazeX = 0;
  private gazeY = 0;

  // Customization-change celebration hop state
  private hopTimer = 0;
  private readonly hopDuration = 0.44;

  constructor(container: HTMLElement, initialCustom: PlayerCustomization) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(196, 196);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    container.appendChild(this.renderer.domElement);

    this.camera.position.set(0, 0.3, 3.35);
    this.camera.lookAt(0, 0.12, 0);

    // Clean PEAK cel-shading studio lighting: strong warm key + soft ambient hemi
    const hemi = new THREE.HemisphereLight(0xffffff, 0xc7d2fe, 0.92);
    const key = new THREE.DirectionalLight(0xfff8eb, 1.55);
    key.position.set(2.4, 4.0, 3.8);
    const rim = new THREE.DirectionalLight(0xbae6fd, 0.55);
    rim.position.set(-2.6, 2.2, -2.6);
    this.scene.add(hemi, key, rim);
    this.deformGroup.matrixAutoUpdate = false;
    this.scene.add(this.deformGroup);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.dragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      // Subtle tactile squish impulse when grabbing the character
      this.velY -= 0.75;
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.dragYaw += dx * 0.014;
      this.targetPullX = Math.max(-0.65, Math.min(0.65, this.targetPullX + dx * 0.0065));
      this.targetPullY = Math.max(-0.52, Math.min(0.52, this.targetPullY - dy * 0.0065));
    });
    const endDrag = () => {
      if (this.dragging && Math.hypot(this.pullX, this.pullY) > 0.04) {
        // Subtle elastic snap-back impulse for a livelier playful bounce on release
        this.velX -= this.pullX * 2.2;
        this.velY -= this.pullY * 2.2;
      }
      this.dragging = false;
      this.targetPullX = 0;
      this.targetPullY = 0;
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);

    // Subtle cursor look-at tracking across the window
    window.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.45;
      const nx = (e.clientX - cx) / Math.max(240, window.innerWidth * 0.4);
      const ny = (e.clientY - cy) / Math.max(200, window.innerHeight * 0.4);
      this.pointerNormX = Math.max(-1, Math.min(1, nx));
      this.pointerNormY = Math.max(-1, Math.min(1, ny));
    });

    const isEditingText = () => {
      const active = document.activeElement;
      return active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
    };

    window.addEventListener('keydown', (e) => {
      if (isEditingText()) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        this.rotateLeft = true;
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        this.rotateRight = true;
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        this.rotateLeft = false;
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        this.rotateRight = false;
      }
    });
    window.addEventListener('blur', () => {
      this.rotateLeft = false;
      this.rotateRight = false;
      this.dragging = false;
      this.targetPullX = 0;
      this.targetPullY = 0;
      this.pointerNormX = 0;
      this.pointerNormY = 0;
    });

    this.setCustomization(initialCustom);
    this.hasInitialized = true;
  }

  public setCustomization(custom: PlayerCustomization): void {
    const key = getCustomizationKey(custom);
    if (key === this.customKey) return;
    this.customKey = key;

    if (this.charRoot) {
      this.deformGroup.remove(this.charRoot);
    }
    const built = buildCharacter(custom, { mode: 'preview', castShadow: false });
    this.charRoot = built.root;
    this.bodyGroup = built.bodyGroup;
    this.faceRig = built.faceRig;
    this.armL = built.armL;
    this.armR = built.armR;
    this.flameGroup = built.flameGroup;
    this.blinkTargets = built.blinkTargets;
    this.pupilTargets = built.pupilTargets;
    this.accentSpinners = built.accentSpinners;
    this.deformGroup.add(this.charRoot);

    if (this.hasInitialized) {
      this.hopTimer = this.hopDuration;
    }
  }

  public update(elapsed: number, dt = 1 / 60): void {
    if (!this.charRoot || !this.bodyGroup) return;
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));

    // Manual A/D/Arrow rotation (NO auto-spin!)
    const dir = (this.rotateRight ? 1 : 0) - (this.rotateLeft ? 1 : 0);
    if (dir !== 0) {
      this.dragYaw += dir * 2.6 * clampedDt;
    }
    this.charRoot.rotation.y = this.dragYaw;

    // Alive idle breathing + subtle bob
    const breath = Math.sin(elapsed * 2.8);
    let sy = 1 + breath * 0.028;
    let sxz = 1 - breath * 0.016;
    let hopY = 0;

    // Juicy customization-change celebration hop with launch/apex/landing squash & stretch
    if (this.hopTimer > 0) {
      this.hopTimer = Math.max(0, this.hopTimer - clampedDt);
      const t = 1 - this.hopTimer / this.hopDuration;
      hopY = Math.sin(t * Math.PI) * 0.22;

      let hopSy = 1;
      if (t < 0.16) {
        // Quick anticipation squash
        hopSy = 1 - Math.sin((t / 0.16) * Math.PI) * 0.16;
      } else if (t < 0.72) {
        // Joyful airborne stretch
        const u = (t - 0.16) / 0.56;
        hopSy = 1 + Math.sin(u * Math.PI) * 0.14;
      } else {
        // Soft landing squash & rebound
        const u = (t - 0.72) / 0.28;
        hopSy = 1 - Math.sin(u * Math.PI) * 0.13;
      }
      const hopSxz = 1 / Math.sqrt(Math.max(0.65, hopSy));
      sy *= hopSy;
      sxz *= hopSxz;
    }

    this.charRoot.position.y = Math.sin(elapsed * 2.4) * 0.035 + hopY;
    this.bodyGroup.scale.set(sxz, sy, sxz);

    // Subtle idle arm breathing sway
    if (this.armR && this.armL) {
      const hopLift = hopY * 1.4;
      this.armR.rotation.z = 0.42 + breath * 0.055 + hopLift;
      this.armL.rotation.z = -0.42 - breath * 0.055 - hopLift;
    }

    // Elastic flesh-stretch + underdamped spring rebound on unified deformGroup
    // Wraps entire charRoot so body, outline, face, ears, hats, accessories, and propulsores deform in 100% lockstep!
    if (this.dragging) {
      // Gentle relaxation if user holds pointer still mid-drag
      const holdDecay = Math.exp(-clampedDt * 2.4);
      this.targetPullX *= holdDecay;
      this.targetPullY *= holdDecay;
    }
    const stiffness = this.dragging ? 175 : 290;
    const damping = this.dragging ? 17.5 : 8.6;
    const ax = (this.targetPullX - this.pullX) * stiffness - this.velX * damping;
    const ay = (this.targetPullY - this.pullY) * stiffness - this.velY * damping;
    this.velX += ax * clampedDt;
    this.velY += ay * clampedDt;
    this.pullX += this.velX * clampedDt;
    this.pullY += this.velY * clampedDt;

    if (!this.dragging && Math.abs(this.pullX) < 0.0005 && Math.abs(this.velX) < 0.0005) {
      this.pullX = 0;
      this.velX = 0;
    }
    if (!this.dragging && Math.abs(this.pullY) < 0.0005 && Math.abs(this.velY) < 0.0005) {
      this.pullY = 0;
      this.velY = 0;
    }

    const px = this.pullX;
    const py = this.pullY;
    const dsx = Math.max(0.88, Math.min(1.14, 1 + Math.abs(px) * 0.095 - py * 0.052));
    const dsy = Math.max(0.88, Math.min(1.14, 1 + py * 0.105 - Math.abs(px) * 0.052));
    const dsz = 1 / Math.sqrt(dsx * dsy);
    const shearX = px * 0.13;
    const tx = px * 0.08;
    const ty = py * 0.06;

    // Column-major affine matrix: scale + X-by-Y shear + translation
    this.deformMatrix.set(
      dsx, shearX, 0, tx,
      0,   dsy,    0, ty,
      0,   0,    dsz, 0,
      0,   0,      0, 1
    );
    this.deformGroup.matrix.copy(this.deformMatrix);
    this.deformGroup.matrixWorldNeedsUpdate = true;

    // Subtle mouse tracking (head tilt + strictly-clamped pupil gaze inside the white sclera)
    const pulling = this.dragging || Math.hypot(px, py) > 0.06;
    const facingForward = !pulling && Math.cos(this.dragYaw) > 0.2;
    const targetYaw = facingForward ? this.pointerNormX * 0.2 : 0;
    const targetPitch = facingForward ? this.pointerNormY * 0.11 : 0;
    const lookBlend = 1 - Math.exp(-clampedDt * 8);
    this.lookYaw += (targetYaw - this.lookYaw) * lookBlend;
    this.lookPitch += (targetPitch - this.lookPitch) * lookBlend;

    if (this.faceRig) {
      this.faceRig.rotation.y = this.lookYaw;
      this.faceRig.rotation.x = this.lookPitch;
      this.faceRig.rotation.z = Math.sin(elapsed * 1.9) * 0.045 - this.lookYaw * 0.14;
    }

    // Smooth pupil gaze tracking strictly clamped inside the white sclera ellipse
    let targetGazeX = facingForward ? this.pointerNormX : 0;
    let targetGazeY = facingForward ? -this.pointerNormY : 0;
    const gazeLen = Math.hypot(targetGazeX, targetGazeY);
    if (gazeLen > 1) {
      targetGazeX /= gazeLen;
      targetGazeY /= gazeLen;
    }
    const gazeBlend = 1 - Math.exp(-clampedDt * 13);
    this.gazeX += (targetGazeX - this.gazeX) * gazeBlend;
    this.gazeY += (targetGazeY - this.gazeY) * gazeBlend;

    for (const pt of this.pupilTargets) {
      const dx = this.gazeX * pt.maxX;
      const dy = this.gazeY * pt.maxY;
      // Subtle Z hug along the gently curved sclera lens
      const dz = -(dx * dx + dy * dy) * 1.2;
      pt.mesh.position.set(pt.baseX + dx, pt.baseY + dy, pt.baseZ + dz);
    }

    // Automatic blinking
    updateCharacterBlink(this.blinkTargets, this.blinkState, clampedDt);

    if (this.flameGroup) {
      const flicker = 0.85 + Math.sin(elapsed * 32) * 0.22;
      this.flameGroup.scale.set(1, flicker, 1);
    }

    for (const spinner of this.accentSpinners) {
      spinner.rotation.z += clampedDt * 1.4;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

export function generateOptionThumbnails(baseColor = 0x6b7c9c): CustomizationThumbnails {
  const size = 112;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc7d2fe, 0.96);
  const key = new THREE.DirectionalLight(0xfff8eb, 1.6);
  key.position.set(2.4, 4.0, 3.8);
  const rim = new THREE.DirectionalLight(0xbae6fd, 0.55);
  rim.position.set(-2.5, 2.2, -2.5);
  scene.add(hemi, key, rim);

  const renderSnapshot = (
    custom: PlayerCustomization,
    camPos: [number, number, number],
    lookAt: [number, number, number],
    rotY = 0.35
  ): string => {
    const { root } = buildCharacter(custom, { mode: 'preview', castShadow: false });
    root.rotation.y = rotY;
    scene.add(root);
    camera.position.set(...camPos);
    camera.lookAt(...lookAt);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    scene.remove(root);
    return url;
  };

  const mannequinBase = {
    name: 'Tú',
    color: baseColor,
    accentColor: 0xffd166,
    cssColor: '#6b7c9c',
    skinPattern: 'freckles' as const,
    patternColor: baseColor,
    noseColor: 0x475569,
  };

  const hats = {} as Record<HatKind, string>;
  for (const h of CUSTOM_HATS) {
    hats[h.id] = renderSnapshot(
      {
        ...mannequinBase,
        hat: h.id,
        visor: 'classic',
        flame: 'fire',
      },
      [0.24, 0.78, 2.35],
      [0, 0.65, 0],
      0.36
    );
  }

  const visors = {} as Record<VisorKind, string>;
  for (const v of ALL_CUSTOM_VISORS) {
    visors[v.id] = renderSnapshot(
      {
        ...mannequinBase,
        hat: 'none',
        visor: v.id,
        flame: 'fire',
      },
      [0.06, 0.38, 1.65],
      [0, 0.36, 0.24],
      0.22
    );
  }

  const flames = {} as Record<FlameKind, string>;
  for (const f of ALL_CUSTOM_FLAMES) {
    flames[f.id] = renderSnapshot(
      {
        ...mannequinBase,
        hat: 'none',
        visor: 'classic',
        flame: f.id,
      },
      [0.68, -0.1, -2.25],
      [0, -0.24, -0.38],
      0.2
    );
  }

  renderer.dispose();
  return { hats, visors, flames };
}
