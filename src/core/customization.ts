export type HatKind = 'none' | 'cap' | 'antenna' | 'horns' | 'halo';
export type VisorKind = 'classic' | 'cyclops' | 'shades' | 'monocle' | 'laser';
export type FlameKind = 'fire' | 'cyan' | 'neon' | 'gold' | 'plasma';
export type ThrusterStyle = 'volcano' | 'hose' | 'cyber' | 'trumpet' | 'black_hole';

export type SkinPattern =
  | 'freckles'
  | 'vitiligo'
  | 'polka'
  | 'stripes'
  | 'spots'
  | 'bandana'
  | 'cheeks'
  | 'panda'
  | 'neon_circuit'
  | 'toxic_splatter'
  | 'volt_bolts';

export interface ColorOption {
  label: string;
  color: number;
  accentColor: number;
  cssColor: string;
  pattern: SkinPattern;
  patternColor: number;
  patternCssColor: string;
  noseColor?: number;
  swatchCss: string;
  fluorescent?: boolean;
}

export interface FlameOption {
  id: FlameKind;
  label: string;
  outer: number;
  inner: number;
  thrusterStyle: ThrusterStyle;
}

export interface PlayerCustomization {
  name: string;
  color: number;
  accentColor: number;
  cssColor: string;
  fluorescent?: boolean;
  skinPattern?: SkinPattern;
  patternColor?: number;
  noseColor?: number;
  hat: HatKind;
  visor: VisorKind;
  flame: FlameKind;
}

export const CUSTOM_COLORS: ColorOption[] = [
  {
    label: 'Coral',
    color: 0xff4d6d,
    accentColor: 0xffb3c1,
    cssColor: '#ff4d6d',
    pattern: 'freckles',
    patternColor: 0xfff5e4,
    patternCssColor: '#fff5e4',
    noseColor: 0xb5173e,
    swatchCss:
      'radial-gradient(circle 1.7px at 26% 36%, #ffe6d5 95%, transparent 100%), radial-gradient(circle 1.5px at 34% 43%, #ffe6d5 95%, transparent 100%), radial-gradient(circle 1.7px at 74% 36%, #ffe6d5 95%, transparent 100%), radial-gradient(circle 1.5px at 66% 43%, #ffe6d5 95%, transparent 100%), radial-gradient(ellipse 68% 52% at 50% 94%, #fff1e6 94%, transparent 100%), #ff4d6d',
  },
  {
    label: 'Cowy',
    color: 0x00bbf9,
    accentColor: 0x90e0ef,
    cssColor: '#00bbf9',
    pattern: 'vitiligo',
    patternColor: 0xf8fafc,
    patternCssColor: '#f8fafc',
    noseColor: 0x0353a4,
    swatchCss:
      'radial-gradient(ellipse 52% 40% at 24% 30%, #f8fafc 94%, transparent 100%), radial-gradient(ellipse 46% 36% at 78% 74%, #f8fafc 94%, transparent 100%), #00bbf9',
  },
  {
    label: 'Mint',
    color: 0x06d6a0,
    accentColor: 0xb5fff4,
    cssColor: '#06d6a0',
    pattern: 'polka',
    patternColor: 0x0b2545,
    patternCssColor: '#0b2545',
    noseColor: 0x065f46,
    swatchCss:
      'radial-gradient(circle 3.6px at 25% 24%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.6px at 75% 24%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.6px at 50% 50%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.6px at 25% 76%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.6px at 75% 76%, #0b2545 94%, transparent 100%), #06d6a0',
  },
  {
    label: 'Beer',
    color: 0xffd166,
    accentColor: 0xfff3b0,
    cssColor: '#f5b700',
    pattern: 'stripes',
    patternColor: 0x1e293b,
    patternCssColor: '#1e293b',
    noseColor: 0xb45309,
    swatchCss:
      'repeating-linear-gradient(180deg, #ffd166 0px, #ffd166 5.5px, #1e293b 5.5px, #1e293b 10px)',
  },
  {
    label: 'Mushroom',
    color: 0x9b5de5,
    accentColor: 0xd9b8ff,
    cssColor: '#9b5de5',
    pattern: 'spots',
    patternColor: 0xfef08a,
    patternCssColor: '#fef08a',
    noseColor: 0x4c1d95,
    swatchCss:
      'radial-gradient(ellipse 36% 26% at 28% 32%, #fef08a 92%, transparent 100%), radial-gradient(ellipse 28% 38% at 72% 40%, #fef08a 92%, transparent 100%), radial-gradient(ellipse 34% 24% at 48% 78%, #fef08a 92%, transparent 100%), #9b5de5',
  },
  {
    label: 'Raphael',
    color: 0xff7b00,
    accentColor: 0xffc38a,
    cssColor: '#ff7b00',
    pattern: 'bandana',
    patternColor: 0x111827,
    patternCssColor: '#111827',
    noseColor: 0x9a3412,
    swatchCss:
      'linear-gradient(180deg, #ff7b00 0%, #ff7b00 30%, #111827 30%, #111827 56%, #fff7ed 56%, #fff7ed 64%, #ff7b00 64%, #ff7b00 100%)',
  },
  {
    label: 'Fairy',
    color: 0x8ac926,
    accentColor: 0xd9f99d,
    cssColor: '#8ac926',
    pattern: 'cheeks',
    patternColor: 0xff3b6b,
    patternCssColor: '#ff3b6b',
    noseColor: 0x3f6212,
    swatchCss:
      'radial-gradient(circle 4.4px at 26% 54%, #ff3b6b 92%, transparent 100%), radial-gradient(circle 4.4px at 74% 54%, #ff3b6b 92%, transparent 100%), radial-gradient(ellipse 42% 24% at 50% 78%, #f7fee7 92%, transparent 100%), #8ac926',
  },
  {
    label: 'Panda',
    color: 0xf8f9fa,
    accentColor: 0xcbd5e1,
    cssColor: '#e2e8f0',
    pattern: 'panda',
    patternColor: 0x18181b,
    patternCssColor: '#18181b',
    noseColor: 0x18181b,
    swatchCss:
      'radial-gradient(circle 4.8px at 18% 18%, #18181b 94%, transparent 100%), radial-gradient(circle 4.8px at 82% 18%, #18181b 94%, transparent 100%), radial-gradient(ellipse 4.2px 3.4px at 33% 44%, #18181b 94%, transparent 100%), radial-gradient(ellipse 4.2px 3.4px at 67% 44%, #18181b 94%, transparent 100%), linear-gradient(180deg, transparent 0%, transparent 66%, #18181b 66%, #18181b 86%, transparent 86%, transparent 100%), #f8f9fa',
  },
];

export const SECRET_FLUORESCENT_COLORS: ColorOption[] = [
  {
    label: 'Fluor',
    color: 0xff00aa,
    accentColor: 0xff99e6,
    cssColor: '#ff00aa',
    pattern: 'neon_circuit',
    patternColor: 0x00f5ff,
    patternCssColor: '#00f5ff',
    noseColor: 0x70004d,
    swatchCss:
      'repeating-linear-gradient(90deg, transparent 0px, transparent 6px, rgba(0, 245, 255, 0.92) 6px, rgba(0, 245, 255, 0.92) 8px), repeating-linear-gradient(0deg, transparent 0px, transparent 6px, rgba(0, 245, 255, 0.72) 6px, rgba(0, 245, 255, 0.72) 8px), #ff00aa',
    fluorescent: true,
  },
  {
    label: 'Eléctrico',
    color: 0x00f0ff,
    accentColor: 0xb8fbff,
    cssColor: '#00f0ff',
    pattern: 'volt_bolts',
    patternColor: 0x0f172a,
    patternCssColor: '#0f172a',
    noseColor: 0x0c4a6e,
    swatchCss:
      'linear-gradient(125deg, #00f0ff 0%, #00f0ff 33%, #0f172a 33%, #0f172a 45%, #ffffff 45%, #ffffff 54%, #1e1b4b 54%, #1e1b4b 66%, #00f0ff 66%, #00f0ff 100%)',
    fluorescent: true,
  },
  {
    label: 'Tóxico',
    color: 0x39ff14,
    accentColor: 0xc8ff9e,
    cssColor: '#39ff14',
    pattern: 'toxic_splatter',
    patternColor: 0x2e1065,
    patternCssColor: '#2e1065',
    noseColor: 0x14532d,
    swatchCss:
      'radial-gradient(circle 6px at 50% 50%, #2e1065 0%, #2e1065 44%, #39ff14 46%, #39ff14 66%, #2e1065 68%, #2e1065 88%, transparent 90%), radial-gradient(circle 3.6px at 22% 24%, #2e1065 92%, transparent 100%), radial-gradient(circle 3.2px at 80% 78%, #2e1065 92%, transparent 100%), #39ff14',
    fluorescent: true,
  },
];

export const ALL_CUSTOM_COLORS: ColorOption[] = [...CUSTOM_COLORS, ...SECRET_FLUORESCENT_COLORS];

export const CUSTOM_HATS: Array<{ id: HatKind; label: string }> = [
  { id: 'none', label: 'Ninguno' },
  { id: 'cap', label: 'Casco' },
  { id: 'antenna', label: 'Antena' },
  { id: 'horns', label: 'Cuernos' },
  { id: 'halo', label: 'Halo' },
];

export const CUSTOM_VISORS: Array<{ id: VisorKind; label: string }> = [
  { id: 'classic', label: 'Ninguno' },
  { id: 'cyclops', label: 'Cíclope' },
  { id: 'shades', label: 'Ski' },
  { id: 'monocle', label: 'Monóculo' },
];

export const SECRET_VISORS: Array<{ id: VisorKind; label: string }> = [
  { id: 'laser', label: 'Cyborg' },
];

export const ALL_CUSTOM_VISORS = [...CUSTOM_VISORS, ...SECRET_VISORS];

export const CUSTOM_FLAMES: FlameOption[] = [
  { id: 'fire', label: 'Volcán', outer: 0xff6b00, inner: 0xfff07c, thrusterStyle: 'volcano' },
  { id: 'cyan', label: 'Manguera', outer: 0x00bbf9, inner: 0xe0fbff, thrusterStyle: 'hose' },
  { id: 'neon', label: 'Laser', outer: 0xff4d6d, inner: 0xffd6e0, thrusterStyle: 'cyber' },
  { id: 'gold', label: 'Trompeta', outer: 0xf59e0b, inner: 0xffffff, thrusterStyle: 'trumpet' },
];

export const SECRET_FLAMES: FlameOption[] = [
  { id: 'plasma', label: 'Agujero Negro', outer: 0x9b5de5, inner: 0x00f5d4, thrusterStyle: 'black_hole' },
];

export const ALL_CUSTOM_FLAMES: FlameOption[] = [...CUSTOM_FLAMES, ...SECRET_FLAMES];

const CUSTOM_STORAGE_KEY = 'dr8p_custom_p1_v1';
const SECRET_COLORS_STORAGE_KEY = 'dr8p_secret_colors_v1';
export const MAX_ROUND0_UNLOCKS = 5;

export function sanitizePlayerName(raw: string): string {
  const trimmed = raw.trim().slice(0, 14);
  return trimmed.length > 0 ? trimmed : 'Tú';
}

export function getColorOptionByColor(color: number): ColorOption {
  return ALL_CUSTOM_COLORS.find((c) => c.color === color) ?? CUSTOM_COLORS[0];
}

export function getFlameOption(flame: FlameKind): FlameOption {
  return ALL_CUSTOM_FLAMES.find((f) => f.id === flame) ?? CUSTOM_FLAMES[0];
}

export function loadSecretColorUnlockCount(): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(SECRET_COLORS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return 0;
    return Math.max(0, Math.min(MAX_ROUND0_UNLOCKS, parsed));
  } catch {
    return 0;
  }
}

export function unlockNextRound0Reward(): { count: number; newlyUnlockedLabel: string | null } {
  const current = loadSecretColorUnlockCount();
  if (current >= MAX_ROUND0_UNLOCKS) {
    return { count: current, newlyUnlockedLabel: null };
  }
  const next = current + 1;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SECRET_COLORS_STORAGE_KEY, String(next));
    }
  } catch {
    // Ignore storage errors
  }
  if (next <= SECRET_FLUORESCENT_COLORS.length) {
    return { count: next, newlyUnlockedLabel: `Skin ${SECRET_FLUORESCENT_COLORS[next - 1].label}` };
  }
  if (next === 4) {
    return { count: next, newlyUnlockedLabel: `Gafas ${SECRET_VISORS[0].label}` };
  }
  return { count: next, newlyUnlockedLabel: `Propulsor ${SECRET_FLAMES[0].label}` };
}

export function getUnlockedColors(unlockCount = loadSecretColorUnlockCount()): ColorOption[] {
  const clamped = Math.max(0, Math.min(SECRET_FLUORESCENT_COLORS.length, unlockCount));
  return [...CUSTOM_COLORS, ...SECRET_FLUORESCENT_COLORS.slice(0, clamped)];
}

export function getUnlockedVisors(unlockCount = loadSecretColorUnlockCount()): Array<{ id: VisorKind; label: string }> {
  return unlockCount >= 4 ? ALL_CUSTOM_VISORS : CUSTOM_VISORS;
}

export function getUnlockedFlames(unlockCount = loadSecretColorUnlockCount()): FlameOption[] {
  return unlockCount >= 5 ? ALL_CUSTOM_FLAMES : CUSTOM_FLAMES;
}

export function getDefaultCustomization(): PlayerCustomization {
  const defColor = CUSTOM_COLORS[0];
  return {
    name: 'Tú',
    color: defColor.color,
    accentColor: defColor.accentColor,
    cssColor: defColor.cssColor,
    fluorescent: false,
    skinPattern: defColor.pattern,
    patternColor: defColor.patternColor,
    noseColor: defColor.noseColor,
    hat: 'none',
    visor: 'classic',
    flame: 'fire',
  };
}

export function loadCustomization(): PlayerCustomization {
  const def = getDefaultCustomization();
  try {
    if (typeof localStorage === 'undefined') return def;
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<PlayerCustomization>;
    const unlockCount = loadSecretColorUnlockCount();
    const unlockedColors = getUnlockedColors(unlockCount);
    const unlockedVisors = getUnlockedVisors(unlockCount);
    const unlockedFlames = getUnlockedFlames(unlockCount);
    const col = unlockedColors.find((c) => c.color === parsed.color) ?? CUSTOM_COLORS[0];
    const name = typeof parsed.name === 'string' ? sanitizePlayerName(parsed.name) : def.name;
    const hat = CUSTOM_HATS.some((h) => h.id === parsed.hat) ? (parsed.hat as HatKind) : 'none';
    const visor = unlockedVisors.some((v) => v.id === parsed.visor) ? (parsed.visor as VisorKind) : 'classic';
    const flame = unlockedFlames.some((f) => f.id === parsed.flame) ? (parsed.flame as FlameKind) : 'fire';
    return {
      name,
      color: col.color,
      accentColor: col.accentColor,
      cssColor: col.cssColor,
      fluorescent: Boolean(col.fluorescent),
      skinPattern: col.pattern,
      patternColor: col.patternColor,
      noseColor: col.noseColor,
      hat,
      visor,
      flame,
    };
  } catch {
    return def;
  }
}

export function saveCustomization(c: PlayerCustomization): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const col = getColorOptionByColor(c.color);
      const normalized: PlayerCustomization = {
        name: sanitizePlayerName(c.name),
        color: col.color,
        accentColor: col.accentColor,
        cssColor: col.cssColor,
        fluorescent: Boolean(col.fluorescent),
        skinPattern: col.pattern,
        patternColor: col.patternColor,
        noseColor: col.noseColor,
        hat: c.hat,
        visor: c.visor,
        flame: c.flame,
      };
      localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage errors
  }
}
