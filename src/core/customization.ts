export type HatKind = 'none' | 'cap' | 'antenna' | 'horns' | 'halo';
export type VisorKind = 'classic' | 'cyclops' | 'shades' | 'star';
export type FlameKind = 'fire' | 'cyan' | 'neon' | 'gold';

export interface PlayerCustomization {
  color: number;
  accentColor: number;
  cssColor: string;
  hat: HatKind;
  visor: VisorKind;
  flame: FlameKind;
}

export const CUSTOM_COLORS: Array<{ label: string; color: number; accentColor: number; cssColor: string }> = [
  { label: 'Coral', color: 0xff4d6d, accentColor: 0xffb3c1, cssColor: '#ff4d6d' },
  { label: 'Cian', color: 0x00bbf9, accentColor: 0x90e0ef, cssColor: '#00bbf9' },
  { label: 'Menta', color: 0x06d6a0, accentColor: 0xb5fff4, cssColor: '#06d6a0' },
  { label: 'Oro', color: 0xffd166, accentColor: 0xfff3b0, cssColor: '#f5b700' },
  { label: 'Morado', color: 0x9b5de5, accentColor: 0xd9b8ff, cssColor: '#9b5de5' },
  { label: 'Naranja', color: 0xff7b00, accentColor: 0xffc38a, cssColor: '#ff7b00' },
  { label: 'Lima', color: 0x8ac926, accentColor: 0xd9f99d, cssColor: '#8ac926' },
  { label: 'Nieve', color: 0xf8f9fa, accentColor: 0xcbd5e1, cssColor: '#e2e8f0' },
];

export const CUSTOM_HATS: Array<{ id: HatKind; label: string }> = [
  { id: 'none', label: 'Ninguno' },
  { id: 'cap', label: 'Gorra' },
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

export const CUSTOM_FLAMES: Array<{ id: FlameKind; label: string; outer: number; inner: number }> = [
  { id: 'fire', label: 'Fuego', outer: 0xff6b00, inner: 0xfff07c },
  { id: 'cyan', label: 'Cian', outer: 0x00bbf9, inner: 0xe0fbff },
  { id: 'neon', label: 'Neón', outer: 0xff4d6d, inner: 0xffd6e0 },
  { id: 'gold', label: 'Dorada', outer: 0xf59e0b, inner: 0xffffff },
];

const CUSTOM_STORAGE_KEY = 'dr8p_custom_p1_v1';

export function getDefaultCustomization(): PlayerCustomization {
  return {
    color: CUSTOM_COLORS[0].color,
    accentColor: CUSTOM_COLORS[0].accentColor,
    cssColor: CUSTOM_COLORS[0].cssColor,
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
    const col = CUSTOM_COLORS.find((c) => c.color === parsed.color) ?? CUSTOM_COLORS[0];
    const hat = CUSTOM_HATS.some((h) => h.id === parsed.hat) ? (parsed.hat as HatKind) : 'none';
    const visor = CUSTOM_VISORS.some((v) => v.id === parsed.visor) ? (parsed.visor as VisorKind) : 'classic';
    const flame = CUSTOM_FLAMES.some((f) => f.id === parsed.flame) ? (parsed.flame as FlameKind) : 'fire';
    return {
      color: col.color,
      accentColor: col.accentColor,
      cssColor: col.cssColor,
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
