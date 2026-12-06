export type HatKind = 'none' | 'cap' | 'antenna' | 'horns' | 'halo';
export type VisorKind = 'classic' | 'cyclops' | 'shades' | 'monocle' | 'laser';
export type FlameKind = 'fire' | 'cyan' | 'neon' | 'gold' | 'plasma';
export type ThrusterStyle = 'rocket' | 'turbine' | 'cyber' | 'royal' | 'plasma_ring';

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
    label: 'Coral Pecas',
    color: 0xff4d6d,
    accentColor: 0xffb3c1,
    cssColor: '#ff4d6d',
    pattern: 'freckles',
    patternColor: 0xfff5e4,
    patternCssColor: '#fff5e4',
    noseColor: 0xb5173e,
    swatchCss:
      'radial-gradient(circle 2.3px at 30% 46%, #fff5e4 95%, transparent 100%), radial-gradient(circle 2px at 43% 58%, #fff5e4 95%, transparent 100%), radial-gradient(circle 2.3px at 57% 58%, #fff5e4 95%, transparent 100%), radial-gradient(circle 2px at 70% 46%, #fff5e4 95%, transparent 100%), radial-gradient(circle 1.8px at 50% 40%, #fff5e4 95%, transparent 100%), #ff4d6d',
  },
  {
    label: 'Cian Vitíligo',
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
    label: 'Menta Lunares',
    color: 0x06d6a0,
    accentColor: 0xb5fff4,
    cssColor: '#06d6a0',
    pattern: 'polka',
    patternColor: 0x0b2545,
    patternCssColor: '#0b2545',
    noseColor: 0x065f46,
    swatchCss:
      'radial-gradient(circle 3.4px at 26% 28%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.4px at 74% 28%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.4px at 50% 54%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.4px at 28% 80%, #0b2545 94%, transparent 100%), radial-gradient(circle 3.4px at 72% 80%, #0b2545 94%, transparent 100%), #06d6a0',
  },
  {
    label: 'Oro Rayas',
    color: 0xffd166,
    accentColor: 0xfff3b0,
    cssColor: '#f5b700',
    pattern: 'stripes',
    patternColor: 0x1e293b,
    patternCssColor: '#1e293b',
    noseColor: 0xb45309,
    swatchCss:
      'repeating-linear-gradient(-35deg, #f5b700 0px, #f5b700 4.5px, #1e293b 4.5px, #1e293b 8.5px)',
  },
  {
    label: 'Morado Manchas',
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
    label: 'Naranja Bandana',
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
    label: 'Lima Mejillas',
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
    label: 'Nieve Panda',
    color: 0xf8f9fa,
    accentColor: 0xcbd5e1,
    cssColor: '#e2e8f0',
    pattern: 'panda',
    patternColor: 0x18181b,
    patternCssColor: '#18181b',
    noseColor: 0x18181b,
    swatchCss:
      'radial-gradient(circle 4.4px at 31% 42%, #18181b 94%, transparent 100%), radial-gradient(circle 4.4px at 69% 42%, #18181b 94%, transparent 100%), linear-gradient(180deg, transparent 0%, transparent 72%, #18181b 72%, #18181b 100%), #f8f9fa',
  },
];

export const SECRET_FLUORESCENT_COLORS: ColorOption[] = [
  {
    label: 'Flúor Rosa',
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
    label: 'Flúor Verde',
    color: 0x39ff14,
    accentColor: 0xc2ffb3,
    cssColor: '#39ff14',
    pattern: 'toxic_splatter',
    patternColor: 0x1b0b2e,
    patternCssColor: '#1b0b2e',
    noseColor: 0x14532d,
    swatchCss:
      'radial-gradient(circle 5.2px at 34% 34%, #1b0b2e 92%, transparent 100%), radial-gradient(circle 3.4px at 68% 28%, #1b0b2e 92%, transparent 100%), radial-gradient(circle 4.4px at 64% 68%, #1b0b2e 92%, transparent 100%), radial-gradient(circle 2.4px at 28% 72%, #1b0b2e 92%, transparent 100%), #39ff14',
    fluorescent: true,
  },
  {
    label: 'Flúor Volt',
    color: 0xeaff00,
    accentColor: 0xfcffb2,
    cssColor: '#eaff00',
    pattern: 'volt_bolts',
    patternColor: 0x0f172a,
    patternCssColor: '#0f172a',
    noseColor: 0x422006,
    swatchCss:
      'linear-gradient(125deg, #eaff00 0%, #eaff00 36%, #0f172a 36%, #0f172a 48%, #ffffff 48%, #ffffff 55%, #0f172a 55%, #0f172a 66%, #eaff00 66%, #eaff00 100%)',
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
  { id: 'classic', label: 'Clásico' },
  { id: 'cyclops', label: 'Cíclope' },
  { id: 'shades', label: 'Gafas' },
  { id: 'monocle', label: 'Monóculo' },
];

export const SECRET_VISORS: Array<{ id: VisorKind; label: string }> = [
  { id: 'laser', label: 'Láser' },
];

export const ALL_CUSTOM_VISORS = [...CUSTOM_VISORS, ...SECRET_VISORS];

export const CUSTOM_FLAMES: FlameOption[] = [
  { id: 'fire', label: 'Fuego', outer: 0xff6b00, inner: 0xfff07c, thrusterStyle: 'rocket' },
  { id: 'cyan', label: 'Cian', outer: 0x00bbf9, inner: 0xe0fbff, thrusterStyle: 'turbine' },
  { id: 'neon', label: 'Neón', outer: 0xff4d6d, inner: 0xffd6e0, thrusterStyle: 'cyber' },
  { id: 'gold', label: 'Dorada', outer: 0xf59e0b, inner: 0xffffff, thrusterStyle: 'royal' },
];

export const SECRET_FLAMES: FlameOption[] = [
  { id: 'plasma', label: 'Plasma', outer: 0x9b5de5, inner: 0x00f5d4, thrusterStyle: 'plasma_ring' },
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
    return { count: next, newlyUnlockedLabel: `Color ${SECRET_FLUORESCENT_COLORS[next - 1].label}` };
  }
  if (next === 4) {
    return { count: next, newlyUnlockedLabel: `Gafas ${SECRET_VISORS[0].label}` };
  }
  return { count: next, newlyUnlockedLabel: `Llama ${SECRET_FLAMES[0].label}` };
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
      localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(c));
    }
  } catch {
    // Ignore storage errors
  }
}
