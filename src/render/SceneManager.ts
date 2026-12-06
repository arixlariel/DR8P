import * as THREE from 'three';
import { PALETTES } from '../core/palettes';

export class SceneManager {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly clouds: THREE.Group[] = [];
  private readonly abyssRings: THREE.Mesh[] = [];

  private currentTop = new THREE.Color(PALETTES[0].skyTop);
  private currentHorizon = new THREE.Color(PALETTES[0].skyHorizon);
  private currentBottom = new THREE.Color(PALETTES[0].skyBottom);
  private targetTop = new THREE.Color(PALETTES[0].skyTop);
  private targetHorizon = new THREE.Color(PALETTES[0].skyHorizon);
  private targetBottom = new THREE.Color(PALETTES[0].skyBottom);

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.5, 600);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Sky gradient dome
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: this.currentTop },
        uHorizon: { value: this.currentHorizon },
        uBottom: { value: this.currentBottom },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.68))
            : mix(uHorizon, uBottom, pow(clamp(-h, 0.0, 1.0), 0.55));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 16), this.skyMaterial);
    this.scene.add(skyDome);

    // Toy-3D vibrant lighting
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0xffd166, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6d6, 1.65);
    this.sunLight.position.set(55, 85, 45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 80;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x8be9fd, 0.65);
    this.rimLight.position.set(-60, 25, -50);
    this.scene.add(this.rimLight);

    this.createDecorations();
  }

  private createDecorations(): void {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
    });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);

    for (let i = 0; i < 22; i++) {
      const group = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(puffGeo, cloudMat);
        const s = 3.5 + ((i + p) % 4) * 1.4;
        mesh.scale.set(s * 1.3, s * 0.72, s);
        mesh.position.set((p - (puffs - 1) * 0.5) * 4.2, (p % 2) * 1.1, ((p * 7) % 3) - 1);
        group.add(mesh);
      }

      const angle = (i / 22) * Math.PI * 2;
      const radius = 85 + (i % 5) * 18;
      group.position.set(
        Math.cos(angle) * radius,
        -24 - (i % 6) * 8,
        Math.sin(angle) * radius * 0.72
      );
      group.userData = { baseAngle: angle, radius, speed: 0.012 + (i % 4) * 0.004 };
      this.clouds.push(group);
      this.scene.add(group);
    }

    // Floating colorful toy-rings deep in the abyss below the 8
    const ringGeo = new THREE.TorusGeometry(9, 1.4, 10, 24);
    const ringColors = [0xff5e7e, 0xffd166, 0x06d6a0, 0x00bbf9, 0x9b5de5];
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: ringColors[i % ringColors.length],
        roughness: 0.45,
        metalness: 0.1,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      const a = (i / 10) * Math.PI * 2;
      ring.position.set(Math.cos(a) * 58, -42 - (i % 3) * 12, Math.sin(a) * 34);
      ring.rotation.set(Math.PI * 0.5 + (i % 3) * 0.25, a, 0);
      ring.userData = { baseY: ring.position.y, phase: i * 0.8 };
      this.abyssRings.push(ring);
      this.scene.add(ring);
    }
  }

  public setPalette(paletteIndex: number): void {
    const pal = PALETTES[paletteIndex % PALETTES.length];
    this.targetTop.setHex(pal.skyTop);
    this.targetHorizon.setHex(pal.skyHorizon);
    this.targetBottom.setHex(pal.skyBottom);
    this.sunLight.color.setHex(pal.sunColor);
  }

  public update(dt: number, elapsed: number): void {
    const blend = Math.min(1, dt * 2.5);
    this.currentTop.lerp(this.targetTop, blend);
    this.currentHorizon.lerp(this.targetHorizon, blend);
    this.currentBottom.lerp(this.targetBottom, blend);

    for (const c of this.clouds) {
      const { baseAngle, radius, speed } = c.userData as {
        baseAngle: number;
        radius: number;
        speed: number;
      };
      const a = baseAngle + elapsed * speed;
      c.position.x = Math.cos(a) * radius;
      c.position.z = Math.sin(a) * radius * 0.72;
    }

    for (const r of this.abyssRings) {
      const { baseY, phase } = r.userData as { baseY: number; phase: number };
      r.position.y = baseY + Math.sin(elapsed * 0.9 + phase) * 2.2;
      r.rotation.z += dt * 0.25;
    }
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    this.renderer.setSize(width, height);
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
