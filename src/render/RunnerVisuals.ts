import * as THREE from 'three';
import { RUNNER_RADIUS } from '../core/constants';
import { ALL_CUSTOM_FLAMES, type PlayerCustomization } from '../core/customization';
import { sampleTrack } from '../core/track';
import type { RunnerState } from '../core/types';

interface RunnerMeshEntry {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  handTop: THREE.Mesh;
  handBot: THREE.Mesh;
  footL: THREE.Mesh;
  footR: THREE.Mesh;
  flameGroup: THREE.Group;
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

  private readonly bodyGeo = new THREE.CapsuleGeometry(0.42, 0.44, 14, 24);
  private readonly visorGeo = new THREE.SphereGeometry(0.31, 18, 12);
  private readonly eyeGeo = new THREE.SphereGeometry(0.068, 12, 10);
  private readonly handGeo = new THREE.SphereGeometry(0.14, 12, 10);
  private readonly footGeo = new THREE.SphereGeometry(0.135, 12, 10);
  private readonly packGeo = new THREE.CapsuleGeometry(0.15, 0.24, 8, 14);
  private readonly nozzleGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.12, 12);
  private readonly flameGeo = new THREE.ConeGeometry(0.16, 0.58, 12);
  private readonly flameCoreGeo = new THREE.ConeGeometry(0.085, 0.36, 10);
  private readonly crownBandGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.14, 12);
  private readonly crownPointGeo = new THREE.ConeGeometry(0.072, 0.16, 6);

  private readonly visorMat = new THREE.MeshStandardMaterial({
    color: 0x16192b,
    roughness: 0.12,
    metalness: 0.45,
  });
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private readonly packMat = new THREE.MeshStandardMaterial({
    color: 0xf1f4fa,
    roughness: 0.28,
    metalness: 0.18,
  });
  private readonly nozzleMat = new THREE.MeshStandardMaterial({
    color: 0x2b2d42,
    roughness: 0.35,
    metalness: 0.6,
  });
  private readonly flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c00 });
  private readonly flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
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
        ? `${r.name}_${custom.color}_${custom.fluorescent ? 1 : 0}_${custom.hat}_${custom.visor}_${custom.flame}`
        : `${r.color}`;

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
        entry.handTop.position.y += (0.1 + stride * 0.06 - entry.handTop.position.y) * limbBlend;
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
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const bodyColor = custom ? custom.color : r.color;
    const accentColor = custom ? custom.accentColor : r.accentColor;

    const isFluorescent = Boolean(custom?.fluorescent);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.28,
      metalness: 0.08,
      emissive: isFluorescent ? bodyColor : 0x000000,
      emissiveIntensity: isFluorescent ? 0.42 : 0,
    });
    const body = new THREE.Mesh(this.bodyGeo, bodyMat);
    body.castShadow = true;
    bodyGroup.add(body);

    // Visor + eyes facing forward (+Z)
    const visorKind = custom?.visor ?? 'classic';
    const visor = new THREE.Mesh(this.visorGeo, this.visorMat);
    visor.scale.set(1.02, 0.52, 0.62);
    visor.position.set(0, 0.24, 0.23);
    bodyGroup.add(visor);

    if (visorKind === 'cyclops') {
      const bigEye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), this.eyeMat);
      bigEye.position.set(0, 0.25, 0.4);
      bodyGroup.add(bigEye);
    } else if (visorKind === 'shades') {
      const lensMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.15, metalness: 0.5 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.13, 0.08), lensMat);
      bar.position.set(0, 0.25, 0.42);
      bodyGroup.add(bar);
    } else if (visorKind === 'star') {
      const starMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), starMat);
      eyeL.position.set(-0.13, 0.25, 0.41);
      const eyeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), starMat);
      eyeR.position.set(0.13, 0.25, 0.41);
      bodyGroup.add(eyeL, eyeR);
    } else if (visorKind === 'laser') {
      const laserMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.09), laserMat);
      bar.position.set(0, 0.25, 0.42);
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.035, 0.11),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      core.position.set(0, 0.25, 0.43);
      bodyGroup.add(bar, core);
    } else {
      const eyeL = new THREE.Mesh(this.eyeGeo, this.eyeMat);
      eyeL.position.set(-0.125, 0.25, 0.4);
      const eyeR = new THREE.Mesh(this.eyeGeo, this.eyeMat);
      eyeR.position.set(0.125, 0.25, 0.4);
      bodyGroup.add(eyeL, eyeR);
    }

    // Optional hat / accessory
    const hatKind = custom?.hat ?? 'none';
    if (hatKind === 'cap') {
      const helmetMat = new THREE.MeshStandardMaterial({
        color: accentColor,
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
      bodyGroup.add(dome, rim);
    } else if (hatKind === 'antenna') {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.38, 8), this.packMat);
      stem.position.set(0, 0.78, 0);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x06d6a0 }));
      tip.position.set(0, 0.98, 0);
      bodyGroup.add(stem, tip);
    } else if (hatKind === 'horns') {
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.3 });
      const hornGeo = new THREE.ConeGeometry(0.1, 0.34, 8);
      const hL = new THREE.Mesh(hornGeo, hornMat);
      hL.position.set(-0.24, 0.72, 0);
      hL.rotation.z = 0.42;
      const hR = new THREE.Mesh(hornGeo, hornMat);
      hR.position.set(0.24, 0.72, 0);
      hR.rotation.z = -0.42;
      bodyGroup.add(hL, hR);
    } else if (hatKind === 'halo') {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.055, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xffe066 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 0.74, 0);
      bodyGroup.add(halo);
    }

    // Gripping hands reaching inward toward the wall (+X) and little running feet
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.32,
      emissive: isFluorescent ? accentColor : 0x000000,
      emissiveIntensity: isFluorescent ? 0.24 : 0,
    });
    const handTop = new THREE.Mesh(this.handGeo, accentMat);
    handTop.position.set(0.36, 0.1, 0.16);
    const handBot = new THREE.Mesh(this.handGeo, accentMat);
    handBot.position.set(0.36, -0.14, -0.1);
    bodyGroup.add(handTop, handBot);

    const footL = new THREE.Mesh(this.footGeo, accentMat);
    footL.scale.set(0.95, 0.68, 1.35);
    footL.position.set(0.12, -0.57, 0.13);
    const footR = new THREE.Mesh(this.footGeo, accentMat);
    footR.scale.set(0.95, 0.68, 1.35);
    footR.position.set(0.12, -0.57, -0.13);
    bodyGroup.add(footL, footR);

    // Sleek rounded jetpack on outward side (-X)
    const pack = new THREE.Mesh(this.packGeo, this.packMat);
    pack.position.set(-0.34, 0.04, -0.16);
    bodyGroup.add(pack);

    const nozzle = new THREE.Mesh(this.nozzleGeo, this.nozzleMat);
    nozzle.position.set(-0.34, -0.22, -0.16);
    bodyGroup.add(nozzle);

    const flameGroup = new THREE.Group();
    flameGroup.position.set(-0.34, -0.26, -0.16);
    flameGroup.visible = false;

    const flameDef = ALL_CUSTOM_FLAMES.find((f) => f.id === custom?.flame) ?? ALL_CUSTOM_FLAMES[0];
    const flameOuterMat = custom
      ? new THREE.MeshBasicMaterial({ color: flameDef.outer })
      : this.flameMat;
    const flameCoreMat = custom
      ? new THREE.MeshBasicMaterial({ color: flameDef.inner })
      : this.flameCoreMat;

    const flameOuter = new THREE.Mesh(this.flameGeo, flameOuterMat);
    flameOuter.rotation.x = Math.PI;
    flameOuter.position.y = -0.26;
    const flameCore = new THREE.Mesh(this.flameCoreGeo, flameCoreMat);
    flameCore.rotation.x = Math.PI;
    flameCore.position.y = -0.17;
    flameGroup.add(flameOuter, flameCore);
    bodyGroup.add(flameGroup);

    // 5-point golden leader crown
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.8, 0);
    crownGroup.visible = false;
    const band = new THREE.Mesh(this.crownBandGeo, this.crownMat);
    crownGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(this.crownPointGeo, this.crownMat);
      pt.position.set(Math.cos(angle) * 0.18, 0.12, Math.sin(angle) * 0.18);
      crownGroup.add(pt);
    }
    bodyGroup.add(crownGroup);

    let badgeSprite: THREE.Sprite | null = null;
    if (!r.isBot) {
      badgeSprite = this.createBadgeSprite(r.name, bodyColor);
      badgeSprite.position.set(0, 1.52, 0);
      root.add(badgeSprite);
    }

    const emoteMat = new THREE.SpriteMaterial({
      transparent: true,
      depthTest: false,
      toneMapped: false,
    });
    const emoteSprite = new THREE.Sprite(emoteMat);
    emoteSprite.visible = false;
    emoteSprite.renderOrder = 25;
    root.add(emoteSprite);

    return {
      root,
      bodyGroup,
      handTop,
      handBot,
      footL,
      footR,
      flameGroup,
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
