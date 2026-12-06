export type HatKind = 'none' | 'cap' | 'antenna' | 'horns' | 'halo';
export type VisorKind = 'classic' | 'cyclops' | 'shades' | 'star' | 'laser';
export type FlameKind = 'fire' | 'cyan' | 'neon' | 'gold' | 'plasma';

export interface ColorOption {
  label: string;
  color: number;
  accentColor: number;
  cssColor: string;
  fluorescent?: boolean;
}

export interface PlayerCustomization {
  name: string;
  color: number;
  accentColor: number;
  cssColor: string;
  fluorescent?: boolean;
  hat: HatKind;
  visor: VisorKind;
  flame: FlameKind;
}

export const CUSTOM_COLORS: ColorOption[] = [
  { label: 'Coral', color: 0xff4d6d, accentColor: 0xffb3c1, cssColor: '#ff4d6d' },
  { label: 'Cian', color: 0x00bbf9, accentColor: 0x90e0ef, cssColor: '#00bbf9' },
  { label: 'Menta', color: 0x06d6a0, accentColor: 0xb5fff4, cssColor: '#06d6a0' },
  { label: 'Oro', color: 0xffd166, accentColor: 0xfff3b0, cssColor: '#f5b700' },
  { label: 'Morado', color: 0x9b5de5, accentColor: 0xd9b8ff, cssColor: '#9b5de5' },
  { label: 'Naranja', color: 0xff7b00, accentColor: 0xffc38a, cssColor: '#ff7b00' },
  { label: 'Lima', color: 0x8ac926, accentColor: 0xd9f99d, cssColor: '#8ac926' },
  { label: 'Nieve', color: 0xf8f9fa, accentColor: 0xcbd5e1, cssColor: '#e2e8f0' },
];

export const SECRET_FLUORESCENT_COLORS: ColorOption[] = [
  { label: 'Flúor Rosa', color: 0xff00aa, accentColor: 0xff99e6, cssColor: '#ff00aa', fluorescent: true },
  { label: 'Flúor Verde', color: 0x39ff14, accentColor: 0xc2ffb3, cssColor: '#39ff14', fluorescent: true },
  { label: 'Flúor Volt', color: 0xeaff00, accentColor: 0xfcffb2, cssColor: '#eaff00', fluorescent: true },
];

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
  { id: 'star', label: 'Estrella' },
];

export const SECRET_VISORS: Array<{ id: VisorKind; label: string }> = [
  { id: 'laser', label: 'Láser' },
];

export const ALL_CUSTOM_VISORS = [...CUSTOM_VISORS, ...SECRET_VISORS];

export const CUSTOM_FLAMES: Array<{ id: FlameKind; label: string; outer: number; inner: number }> = [
  { id: 'fire', label: 'Fuego', outer: 0xff6b00, inner: 0xfff07c },
  { id: 'cyan', label: 'Cian', outer: 0x00bbf9, inner: 0xe0fbff },
  { id: 'neon', label: 'Neón', outer: 0xff4d6d, inner: 0xffd6e0 },
  { id: 'gold', label: 'Dorada', outer: 0xf59e0b, inner: 0xffffff },
];

export const SECRET_FLAMES: Array<{ id: FlameKind; label: string; outer: number; inner: number }> = [
  { id: 'plasma', label: 'Plasma', outer: 0x9b5de5, inner: 0x00f5d4 },
];

export const ALL_CUSTOM_FLAMES = [...CUSTOM_FLAMES, ...SECRET_FLAMES];

const CUSTOM_STORAGE_KEY = 'dr8p_custom_p1_v1';
const SECRET_COLORS_STORAGE_KEY = 'dr8p_secret_colors_v1';
export const MAX_ROUND0_UNLOCKS = 5;

export function sanitizePlayerName(raw: string): string {
  const trimmed = raw.trim().slice(0, 14);
  return trimmed.length > 0 ? trimmed : 'Tú';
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

export function getUnlockedFlames(
  unlockCount = loadSecretColorUnlockCount()
): Array<{ id: FlameKind; label: string; outer: number; inner: number }> {
  return unlockCount >= 5 ? ALL_CUSTOM_FLAMES : CUSTOM_FLAMES;
}

export function getDefaultCustomization(): PlayerCustomization {
  return {
    name: 'Tú',
    color: CUSTOM_COLORS[0].color,
    accentColor: CUSTOM_COLORS[0].accentColor,
    cssColor: CUSTOM_COLORS[0].cssColor,
    fluorescent: false,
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
