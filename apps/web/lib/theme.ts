import type { BrandKey, Item } from './types';

export const BRAND_KEYS: BrandKey[] = ['vohas', 'naqsh', 'gosht'];
/** Bosh manzil (/) ochilganda birinchi ko'rinadigan kafe. */
export const DEFAULT_BRAND: BrandKey = 'naqsh';

export const FIELD: Record<BrandKey, string> = { vohas: '#14594a', naqsh: '#b2452a', gosht: '#5e120e' };
export const LOGO_ACCENT: Record<BrandKey, string> = { vohas: 'currentColor', naqsh: '#f2c56b', gosht: '#e98a4b' };

export const HERO_PHOTO: Record<BrandKey, { src: string; alt: string; at: string }> = {
  vohas: { src: '/img/hero-vohas.jpg', alt: 'Sushi va rollar laganda', at: '62% 60%' },
  naqsh: { src: '/img/hero-naqsh.jpg', alt: 'Qozondagi osh', at: '50% 50%' },
  gosht: { src: '/img/hero-gosht.jpg', alt: 'Cho‘g‘ ustida pishayotgan go‘sht', at: '50% 50%' },
};
/** Admin o'z rasmini yuklamaguncha ko'rinadigan namuna fotolar: public/dishes. Bir xil turdagi taomlarga navbat bilan beriladi. */
const STOCK: Record<string, string[]> = { shashlik: ['shashlik', 'shashlik-2'], sushi: ['sushi', 'sushi-2'], burger: ['burger', 'burger-2'] };
const SINGLE = new Set(['osh', 'manti', 'lagmon', 'shorva', 'tomyam', 'somsa', 'non', 'steak', 'salat', 'achchiq', 'lavash', 'tort', 'kofe', 'choy', 'limonad']);

export function photoOf(item: Item, all: Item[]): string | null {
  if (item.photo) return `/photos/${item.photo}`;
  const files = STOCK[item.art] ?? (SINGLE.has(item.art) ? [item.art] : []);
  if (!files.length) return null;
  const n = all.filter((i) => i.art === item.art).findIndex((i) => i.id === item.id);
  // Bitta burger bo'lsa ham ikki kafeda har xil ko'rinsin
  return `/dishes/${files[(n + (item.brand === 'gosht' && item.art === 'burger' ? 1 : 0)) % files.length]}.jpg`;
}

export const isBrandKey = (k: string): k is BrandKey => Object.hasOwn(FIELD, k);
export const brandOf = (pathname: string): BrandKey => { const k = pathname.slice(1); return isBrandKey(k) ? k : DEFAULT_BRAND; };
