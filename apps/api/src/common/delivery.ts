import type { Brand, Geo } from './brands.js';

/** Ko'cha yo'li to'g'ri chiziqdan o'rtacha shuncha uzunroq. */
const ROAD = 1.3;
/** Kafe nuqtasi yoki tarifi belgilanmagan bo'lsa, uzoqlik shahar markazidan shu masofagacha tekshiriladi. */
const CENTER: Geo = { lat: 37.2242, lng: 67.2783 };
export const MAX_KM = 15;

export interface Quote { km: number; fee?: number; far: boolean; max: number; free: number | null }

const limits = (b: Brand) => ({ from: b.geo ?? CENTER, max: b.tariff?.max ?? MAX_KM });

/** Kartada chiziladigan yetkazish hududi, radius metrda. */
export function zone(b: Brand) {
  const { from, max } = limits(b);
  return { ...from, radius: Math.round((max / ROAD) * 1000) };
}

/** Masofa va yetkazish narxi. `fee` bo'lmasa (kafe nuqtasi yoki tarifi yo'q), narxni xodim aytadi. */
export function quote(b: Brand, to: Geo | undefined, sum: number): Quote | null {
  if (!to) return null;
  const { from, max } = limits(b), t = b.tariff;
  const dy = to.lat - from.lat, dx = (to.lng - from.lng) * Math.cos((to.lat * Math.PI) / 180);
  const km = Math.round(Math.hypot(dx, dy) * 111.2 * ROAD * 10) / 10, far = km > max;
  if (!b.geo || !t) return { km, far, max, free: null };
  const fee = t.free !== null && sum >= t.free ? 0 : t.base + Math.ceil(Math.max(0, km - t.km)) * t.per;
  return { km, fee, far, max, free: t.free };
}
