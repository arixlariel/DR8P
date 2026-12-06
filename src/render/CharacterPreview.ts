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

export interface CustomizationThumbnails {
  hats: Record<HatKind, string>;
  visors: Record<VisorKind, string>;
  flames: Record<FlameKind, string>;
}

function buildCharacterMeshes(custom: PlayerCustomization): {
  root: THREE.Group;
  flameGroup: THREE.Group;
} {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: custom.color,
    roughness: 0.28,
    metalness: 0.08,
    emissive: custom.fluorescent ? custom.color : 0x000000,
    emissiveIntensity: custom.fluorescent ? 0.42 : 0,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: custom.accentColor,
    roughness: 0.32,
    emissive: custom.fluorescent ? custom.accentColor : 0x000000,
    emissiveIntensity: custom.fluorescent ? 0.24 : 0,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x16192b,
    roughness: 0.12,
    metalness: 0.45,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.35, metalness: 0.3 });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x8d99ae, roughness: 0.3, metalness: 0.65 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.44, 14, 24), bodyMat);
  root.add(body);

  // Visor
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 12), visorMat);
  visor.scale.set(1.02, 0.52, 0.62);
  visor.position.set(0, 0.24, 0.23);
  root.add(visor);

  if (custom.visor === 'cyclops') {
    const bigEye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), eyeMat);
    bigEye.position.set(0, 0.25, 0.4);
    root.add(bigEye);
  } else if (custom.visor === 'shades') {
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.15, metalness: 0.5 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.13, 0.08), lensMat);
    bar.position.set(0, 0.25, 0.42);
    root.add(bar);
  } else if (custom.visor === 'star') {
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), starMat);
    eyeL.position.set(-0.13, 0.25, 0.41);
    const eyeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), starMat);
    eyeR.position.set(0.13, 0.25, 0.41);
    root.add(eyeL, eyeR);
  } else if (custom.visor === 'laser') {
    const laserMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.09), laserMat);
    bar.position.set(0, 0.25, 0.42);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.035, 0.11),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    core.position.set(0, 0.25, 0.43);
    root.add(bar, core);
  } else {
    const eyeGeo = new THREE.SphereGeometry(0.068, 12, 10);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.125, 0.25, 0.4);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.125, 0.25, 0.4);
    root.add(eyeL, eyeR);
  }

  // Hat
  if (custom.hat === 'cap') {
    const helmetMat = new THREE.MeshStandardMaterial({
      color: custom.accentColor,
      roughness: 0.26,
      metalness: 0.25,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.435, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      helmetMat
    );
    dome.position.set(0, 0.38, 0);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.042, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.3, metalness: 0.4 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.39, 0);
    root.add(dome, rim);
  } else if (custom.hat === 'antenna') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 8), packMat);
    stem.position.set(0, 0.78, 0);
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x06d6a0 })
    );
    tip.position.set(0, 0.98, 0);
    root.add(stem, tip);
  } else if (custom.hat === 'horns') {
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3 });
    const hornGeo = new THREE.ConeGeometry(0.1, 0.34, 8);
    const hL = new THREE.Mesh(hornGeo, hornMat);
    hL.position.set(-0.24, 0.72, 0);
    hL.rotation.z = 0.42;
    const hR = new THREE.Mesh(hornGeo, hornMat);
    hR.position.set(0.24, 0.72, 0);
    hR.rotation.z = -0.42;
    root.add(hL, hR);
  } else if (custom.hat === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.055, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe066 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.74, 0);
    root.add(halo);
  }

  // Hands & feet
  const handGeo = new THREE.SphereGeometry(0.14, 12, 10);
  const handTop = new THREE.Mesh(handGeo, accentMat);
  handTop.position.set(0.42, 0.04, 0.14);
  const handBot = new THREE.Mesh(handGeo, accentMat);
  handBot.position.set(-0.42, -0.04, 0.14);
  root.add(handTop, handBot);

  const footGeo = new THREE.SphereGeometry(0.135, 12, 10);
  const footL = new THREE.Mesh(footGeo, accentMat);
  footL.scale.set(0.95, 0.68, 1.35);
  footL.position.set(-0.14, -0.57, 0.08);
  const footR = new THREE.Mesh(footGeo, accentMat);
  footR.scale.set(0.95, 0.68, 1.35);
  footR.position.set(0.14, -0.57, 0.08);
  root.add(footL, footR);

  // Jetpack & flame on back (-Z)
  const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.24, 8, 14), packMat);
  pack.position.set(0, 0.04, -0.36);
  root.add(pack);

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 12), nozzleMat);
  nozzle.position.set(0, -0.22, -0.36);
  root.add(nozzle);

  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, -0.26, -0.36);

  const flameDef = ALL_CUSTOM_FLAMES.find((f) => f.id === custom.flame) ?? ALL_CUSTOM_FLAMES[0];
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.58, 12),
    new THREE.MeshBasicMaterial({ color: flameDef.outer })
  );
  flameOuter.rotation.x = Math.PI;
  flameOuter.position.y = -0.26;

  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.085, 0.36, 10),
    new THREE.MeshBasicMaterial({ color: flameDef.inner })
  );
  flameCore.rotation.x = Math.PI;
  flameCore.position.y = -0.17;
  flameGroup.add(flameOuter, flameCore);
  root.add(flameGroup);

  return { root, flameGroup };
}

export class CharacterPreview {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  private readonly renderer: THREE.WebGLRenderer;
  private charRoot: THREE.Group | null = null;
  private flameGroup: THREE.Group | null = null;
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

    this.camera.position.set(0, 0.32, 3.05);
    this.camera.lookAt(0, 0.12, 0);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xffd166, 1.05);
    const key = new THREE.DirectionalLight(0xfff6d6, 1.55);
    key.position.set(2.5, 4, 3.5);
    const rim = new THREE.DirectionalLight(0x8be9fd, 0.75);
    rim.position.set(-3, 2, -2);
    this.scene.add(hemi, key, rim);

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
    const key = `${custom.color}_${custom.fluorescent ? 1 : 0}_${custom.hat}_${custom.visor}_${custom.flame}`;
    if (key === this.customKey) return;
    this.customKey = key;

    if (this.charRoot) {
      this.scene.remove(this.charRoot);
    }
    const built = buildCharacterMeshes(custom);
    this.charRoot = built.root;
    this.flameGroup = built.flameGroup;
    this.scene.add(this.charRoot);
  }

  public update(elapsed: number, dt = 1 / 60): void {
    if (!this.charRoot) return;
    const dir = (this.rotateRight ? 1 : 0) - (this.rotateLeft ? 1 : 0);
    if (dir !== 0) {
      this.dragYaw += dir * 2.6 * dt;
    }
    this.charRoot.rotation.y = this.dragYaw;
    this.charRoot.position.y = Math.sin(elapsed * 2.4) * 0.06;

    if (this.flameGroup) {
      const flicker = 0.85 + Math.sin(elapsed * 32) * 0.22;
      this.flameGroup.scale.set(1, flicker, 1);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

export function generateOptionThumbnails(baseColor = 0x5c6b8a): CustomizationThumbnails {
  const size = 88;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffd166, 1.15);
  const key = new THREE.DirectionalLight(0xfff6d6, 1.6);
  key.position.set(2.5, 4, 3.5);
  scene.add(hemi, key);

  const renderSnapshot = (
    custom: PlayerCustomization,
    camPos: [number, number, number],
    lookAt: [number, number, number],
    rotY = 0.35
  ): string => {
    const { root } = buildCharacterMeshes(custom);
    root.rotation.y = rotY;
    scene.add(root);
    camera.position.set(...camPos);
    camera.lookAt(...lookAt);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    scene.remove(root);
    return url;
  };

  const hats = {} as Record<HatKind, string>;
  for (const h of CUSTOM_HATS) {
    hats[h.id] = renderSnapshot(
      {
        name: 'Tú',
        color: baseColor,
        accentColor: 0xffd166,
        cssColor: '#5c6b8a',
        hat: h.id,
        visor: 'classic',
        flame: 'fire',
      },
      [0.2, 0.72, 2.15],
      [0, 0.56, 0],
      0.38
    );
  }

  const visors = {} as Record<VisorKind, string>;
  for (const v of ALL_CUSTOM_VISORS) {
    visors[v.id] = renderSnapshot(
      {
        name: 'Tú',
        color: baseColor,
        accentColor: 0xffd166,
        cssColor: '#5c6b8a',
        hat: 'none',
        visor: v.id,
        flame: 'fire',
      },
      [0, 0.3, 1.75],
      [0, 0.24, 0.2],
      0.18
    );
  }

  const flames = {} as Record<FlameKind, string>;
  for (const f of ALL_CUSTOM_FLAMES) {
    flames[f.id] = renderSnapshot(
      {
        name: 'Tú',
        color: baseColor,
        accentColor: 0xffd166,
        cssColor: '#5c6b8a',
        hat: 'none',
        visor: 'classic',
        flame: f.id,
      },
      [0.55, -0.15, -2.1],
      [0, -0.22, -0.35],
      0.15
    );
  }

  renderer.dispose();
  return { hats, visors, flames };
}
