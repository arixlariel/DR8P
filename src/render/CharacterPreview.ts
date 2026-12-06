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
import { buildCharacter } from './CharacterBuilder';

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
  private charRoot: THREE.Group | null = null;
  private flameGroup: THREE.Group | null = null;
  private accentSpinners: THREE.Object3D[] = [];
  private customKey = '';
  private dragYaw = 0;
  private dragging = false;
  private lastPointerX = 0;
  private rotateLeft = false;
  private rotateRight = false;

  constructor(container: HTMLElement, initialCustom: PlayerCustomization) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(196, 196);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.camera.position.set(0, 0.32, 3.25);
    this.camera.lookAt(0, 0.14, 0);

    // Warm/cool studio 3-point lighting for soft sculpted PEAK look
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0x94a3b8, 1.12);
    const key = new THREE.DirectionalLight(0xfff5e0, 1.5);
    key.position.set(2.6, 4.2, 3.6);
    const fill = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fill.position.set(-2.8, 1.4, 2.2);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    rim.position.set(-2.5, 2.6, -3.0);
    this.scene.add(hemi, key, fill, rim);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.dragging = true;
      this.lastPointerX = e.clientX;
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.dragYaw += dx * 0.014;
    });
    const endDrag = () => {
      this.dragging = false;
    };
    dom.addEventListener('pointerup', endDrag);
    dom.addEventListener('pointercancel', endDrag);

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
    });

    this.setCustomization(initialCustom);
  }

  public setCustomization(custom: PlayerCustomization): void {
    const key = getCustomizationKey(custom);
    if (key === this.customKey) return;
    this.customKey = key;

    if (this.charRoot) {
      this.scene.remove(this.charRoot);
    }
    const built = buildCharacter(custom, { mode: 'preview', castShadow: false });
    this.charRoot = built.root;
    this.flameGroup = built.flameGroup;
    this.accentSpinners = built.accentSpinners;
    this.scene.add(this.charRoot);
  }

  public update(elapsed: number, dt = 1 / 60): void {
    if (!this.charRoot) return;
    const dir = (this.rotateRight ? 1 : 0) - (this.rotateLeft ? 1 : 0);
    if (dir !== 0) {
      this.dragYaw += dir * 2.6 * dt;
    }
    this.charRoot.rotation.y = this.dragYaw;
    this.charRoot.position.y = Math.sin(elapsed * 2.4) * 0.05;

    if (this.flameGroup) {
      const flicker = 0.85 + Math.sin(elapsed * 32) * 0.22;
      this.flameGroup.scale.set(1, flicker, 1);
    }

    for (const spinner of this.accentSpinners) {
      spinner.rotation.z += dt * 1.4;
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
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0x94a3b8, 1.2);
  const key = new THREE.DirectionalLight(0xfff6e0, 1.65);
  key.position.set(2.5, 4.0, 3.5);
  const rim = new THREE.DirectionalLight(0x7dd3fc, 0.8);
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

  // Neutral studio mannequin base so each hat, visor, and thruster pops cleanly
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
      [0.24, 0.72, 2.25],
      [0, 0.62, 0],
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
      [0.06, 0.36, 1.56],
      [0, 0.33, 0.22],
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
      [0.74, -0.06, -1.96],
      [0, -0.18, -0.36],
      0.16
    );
  }

  renderer.dispose();
  return { hats, visors, flames };
}
