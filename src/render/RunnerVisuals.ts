import * as THREE from 'three';
import { RUNNER_RADIUS } from '../core/constants';
import {
  getColorOptionByColor,
  type PlayerCustomization,
} from '../core/customization';
import { sampleTrack } from '../core/track';
import type { RunnerState } from '../core/types';
import { buildCharacter } from './CharacterBuilder';

interface RunnerMeshEntry {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  handTop: THREE.Group;
  handBot: THREE.Group;
  footL: THREE.Group;
  footR: THREE.Group;
  flameGroup: THREE.Group;
  accentSpinners: THREE.Object3D[];
  crownGroup: THREE.Group;
  badgeSprite: THREE.Sprite | null;
  emoteSprite: THREE.Sprite;
  lastEmote: string | null;
  customKey: string;
}

export class RunnerVisuals {
  public readonly group = new THREE.Group();
  private entries = new Map<string, RunnerMeshEntry>();
  private emoteTextures = new Map<string, THREE.CanvasTexture>();
  private lastElapsed = 0;

  private readonly crownBandGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.14, 14);
  private readonly crownPointGeo = new THREE.ConeGeometry(0.072, 0.16, 6);
  private readonly crownMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9f1c,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.65,
  });

  public sync(
    runners: RunnerState[],
    elapsed: number,
    mapNumber = 8,
    p1Customization?: PlayerCustomization
  ): void {
    const dt = Math.max(0.001, Math.min(0.05, elapsed - this.lastElapsed));
    this.lastElapsed = elapsed;
    const rotBlend = 1 - Math.exp(-dt * 11);
    const limbBlend = 1 - Math.exp(-dt * 16);

    const activeIds = new Set<string>();
    let leadId = '';
    let maxProgress = -Infinity;

    for (const r of runners) {
      activeIds.add(r.id);
      if (r.status !== 'eliminated' && r.lapProgress > maxProgress) {
        maxProgress = r.lapProgress;
        leadId = r.id;
      }
    }

    // Remove stale entries
    for (const [id, entry] of this.entries.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(entry.root);
        this.entries.delete(id);
      }
    }

    for (const r of runners) {
      const isP1 = !r.isBot && r.playerIndex === 0 && p1Customization !== undefined;
      const custom = isP1 ? p1Customization : undefined;
      const customKey = custom
        ? [
            r.name,
            custom.color,
            custom.accentColor,
            custom.skinPattern ?? '',
            custom.patternColor ?? '',
            custom.noseColor ?? '',
            custom.fluorescent ? 1 : 0,
            custom.hat,
            custom.visor,
            custom.flame,
          ].join('_')
        : `${r.color}_${r.accentColor}`;

      let entry = this.entries.get(r.id);
      if (!entry || entry.customKey !== customKey) {
        if (entry) {
          this.group.remove(entry.root);
        }
        entry = this.createEntry(r, custom, customKey);
        this.entries.set(r.id, entry);
        this.group.add(entry.root);
      }

      // Hide fallen ragdolls after 3.2s
      if (r.status === 'eliminated' && r.elimTime > 3.2) {
        entry.root.visible = false;
        continue;
      }
      entry.root.visible = true;

      const sample = sampleTrack(r.s, mapNumber);
      const radialDist = RUNNER_RADIUS + r.outOffset + r.lateralJitter * 0.22;
      entry.root.position.set(
        sample.x + sample.nx * radialDist,
        r.y,
        sample.z + sample.nz * radialDist
      );

      // Face along track tangent (tx, tz) with local +Z facing forward
      const yaw = Math.atan2(sample.tx, sample.tz);
      entry.root.rotation.set(0, yaw, 0);

      // Apply squash-and-stretch and playful lean/tumble
      const sy = r.squashY;
      const sxz = 1 / Math.sqrt(Math.max(0.45, sy));
      entry.bodyGroup.scale.set(sxz, sy, sxz);

      if (r.status === 'eliminated') {
        entry.bodyGroup.rotation.set(r.tumbleRotX, 0, r.tumbleRotZ);
        entry.footL.position.set(0.08, -0.56, 0.13);
        entry.footR.position.set(0.08, -0.56, -0.13);
      } else if (r.status === 'airborne' || r.status === 'dropping') {
        const targetPitch =
          r.status === 'airborne' ? Math.max(-0.38, Math.min(0.38, -r.vy * 0.025)) : 0.12;
        const targetRoll = r.status === 'airborne' ? -0.14 : 0;
        entry.bodyGroup.rotation.x += (targetPitch - entry.bodyGroup.rotation.x) * rotBlend;
        entry.bodyGroup.rotation.z += (targetRoll - entry.bodyGroup.rotation.z) * rotBlend;

        entry.footL.position.x += (0.04 - entry.footL.position.x) * limbBlend;
        entry.footL.position.y += (-0.52 - entry.footL.position.y) * limbBlend;
        entry.footL.position.z += (0.14 - entry.footL.position.z) * limbBlend;

        entry.footR.position.x += (0.04 - entry.footR.position.x) * limbBlend;
        entry.footR.position.y += (-0.52 - entry.footR.position.y) * limbBlend;
        entry.footR.position.z += (-0.14 - entry.footR.position.z) * limbBlend;

        entry.handTop.position.x += (0.34 - entry.handTop.position.x) * limbBlend;
        entry.handTop.position.y += (0.12 - entry.handTop.position.y) * limbBlend;
        entry.handTop.position.z += (0.16 - entry.handTop.position.z) * limbBlend;

        entry.handBot.position.x += (0.34 - entry.handBot.position.x) * limbBlend;
        entry.handBot.position.y += (-0.1 - entry.handBot.position.y) * limbBlend;
        entry.handBot.position.z += (-0.1 - entry.handBot.position.z) * limbBlend;
      } else {
        const climbTilt = r.holdingInput ? -0.15 : 0.11;
        const wiggle = Math.sin(elapsed * 16 + r.s * 0.3) * 0.045;
        entry.bodyGroup.rotation.x += (climbTilt - entry.bodyGroup.rotation.x) * rotBlend;
        entry.bodyGroup.rotation.z += (wiggle - entry.bodyGroup.rotation.z) * rotBlend;

        const stride = Math.sin(elapsed * 22 + r.s * 0.45);
        entry.footL.position.x += (0.12 - entry.footL.position.x) * limbBlend;
        entry.footL.position.y += (-0.57 + Math.max(0, stride) * 0.09 - entry.footL.position.y) * limbBlend;
        entry.footL.position.z += (0.13 + stride * 0.08 - entry.footL.position.z) * limbBlend;

        entry.footR.position.x += (0.12 - entry.footR.position.x) * limbBlend;
        entry.footR.position.y += (-0.57 + Math.max(0, -stride) * 0.09 - entry.footR.position.y) * limbBlend;
        entry.footR.position.z += (-0.13 - stride * 0.08 - entry.footR.position.z) * limbBlend;

        entry.handTop.position.x += (0.36 - entry.handTop.position.x) * limbBlend;
        entry.handTop.position.y += (0.08 + stride * 0.06 - entry.handTop.position.y) * limbBlend;
        entry.handTop.position.z += (0.16 - entry.handTop.position.z) * limbBlend;

        entry.handBot.position.x += (0.36 - entry.handBot.position.x) * limbBlend;
        entry.handBot.position.y += (-0.14 - stride * 0.06 - entry.handBot.position.y) * limbBlend;
        entry.handBot.position.z += (-0.1 - entry.handBot.position.z) * limbBlend;
      }

      // Jetpack flame visibility
      const thrusting = r.holdingInput && r.status === 'clinging';
      entry.flameGroup.visible = thrusting;
      if (thrusting) {
        const flicker = 0.85 + Math.sin(elapsed * 45 + r.playerIndex * 2) * 0.25;
        entry.flameGroup.scale.set(1, flicker, 1);
      }

      for (const spinner of entry.accentSpinners) {
        spinner.rotation.z += dt * 1.8;
      }

      // Leader crown
      entry.crownGroup.visible = r.id === leadId && r.status !== 'eliminated';
      if (entry.crownGroup.visible) {
        entry.crownGroup.rotation.y = elapsed * 2.2;
      }

      if (entry.badgeSprite) {
        entry.badgeSprite.visible = r.status !== 'eliminated';
      }

      if (r.activeEmote && r.activeEmoteTimer > 0) {
        if (entry.lastEmote !== r.activeEmote) {
          entry.lastEmote = r.activeEmote;
          (entry.emoteSprite.material as THREE.SpriteMaterial).map = this.getEmoteTexture(r.activeEmote);
          (entry.emoteSprite.material as THREE.SpriteMaterial).needsUpdate = true;
        }
        entry.emoteSprite.visible = true;
        const life = 1.55 - r.activeEmoteTimer;
        const pop = life < 0.16 ? 0.5 + (life / 0.16) * 0.72 : 1.0 + Math.sin(life * 8) * 0.06;
        const fadeOut = r.activeEmoteTimer < 0.25 ? r.activeEmoteTimer / 0.25 : 1;
        entry.emoteSprite.scale.set(2.2 * pop, 2.2 * pop, 1);
        (entry.emoteSprite.material as THREE.SpriteMaterial).opacity = fadeOut;
        entry.emoteSprite.position.y = (r.isBot ? 1.85 : 2.85) + Math.min(0.45, life * 0.45);
      } else {
        entry.emoteSprite.visible = false;
      }
    }
  }

  private createEntry(
    r: RunnerState,
    custom?: PlayerCustomization,
    customKey = ''
  ): RunnerMeshEntry {
    const botSkin = getColorOptionByColor(r.color);
    const resolvedCustom: PlayerCustomization = custom ?? {
      name: r.name,
      color: r.color,
      accentColor: r.accentColor,
      cssColor: `#${(r.color & 0xffffff).toString(16).padStart(6, '0')}`,
      fluorescent: false,
      skinPattern: botSkin.color === r.color ? botSkin.pattern : 'cheeks',
      patternColor: botSkin.color === r.color ? botSkin.patternColor : r.accentColor,
      noseColor: botSkin.color === r.color ? botSkin.noseColor : undefined,
      hat: 'none',
      visor: 'classic',
      flame: 'fire',
    };

    const built = buildCharacter(resolvedCustom, { mode: 'runner', castShadow: true });
    built.flameGroup.visible = false;

    // 5-point golden leader crown
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.84, 0);
    crownGroup.visible = false;
    const band = new THREE.Mesh(this.crownBandGeo, this.crownMat);
    crownGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(this.crownPointGeo, this.crownMat);
      pt.position.set(Math.cos(angle) * 0.18, 0.12, Math.sin(angle) * 0.18);
      crownGroup.add(pt);
    }
    built.bodyGroup.add(crownGroup);

    let badgeSprite: THREE.Sprite | null = null;
    if (!r.isBot) {
      badgeSprite = this.createBadgeSprite(r.name, resolvedCustom.color);
      badgeSprite.position.set(0, 1.54, 0);
      built.root.add(badgeSprite);
    }

    const emoteMat = new THREE.SpriteMaterial({
      transparent: true,
      depthTest: false,
      toneMapped: false,
    });
    const emoteSprite = new THREE.Sprite(emoteMat);
    emoteSprite.visible = false;
    emoteSprite.renderOrder = 25;
    built.root.add(emoteSprite);

    return {
      root: built.root,
      bodyGroup: built.bodyGroup,
      handTop: built.handTop,
      handBot: built.handBot,
      footL: built.footL,
      footR: built.footR,
      flameGroup: built.flameGroup,
      accentSpinners: built.accentSpinners,
      crownGroup,
      badgeSprite,
      emoteSprite,
      lastEmote: null,
      customKey,
    };
  }

  private getEmoteTexture(emoji: string): THREE.CanvasTexture {
    const existing = this.emoteTextures.get(emoji);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.arc(128, 128, 106, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(18, 22, 42, 0.26)';
    ctx.stroke();

    ctx.font = '144px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 128, 136);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    this.emoteTextures.set(emoji, tex);
    return tex;
  }

  private createBadgeSprite(label: string, colorHex: number): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 144;
    const ctx = canvas.getContext('2d')!;

    const colorStr = `#${colorHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = 'rgba(16, 18, 34, 0.88)';
    ctx.beginPath();
    ctx.roundRect(28, 16, 264, 92, 44);
    ctx.fill();

    ctx.lineWidth = 12;
    ctx.strokeStyle = colorStr;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 160, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.2, 1.0, 1);
    sprite.renderOrder = 20;
    return sprite;
  }
}
