export type BrandKey = 'vohas' | 'naqsh' | 'gosht';
export interface Geo { lat: number; lng: number }
export interface Tariff { base: number; km: number; per: number; max: number; free: number | null }
/** Yetkazish hududi: markaz va radius (metr). */
export interface Zone extends Geo { radius: number }
/** Yetkazish masofasi va narxi. `fee` bo'lmasa, narxni xodim aytadi. */
export interface Quote { km: number; fee?: number; far: boolean; max: number; free: number | null }
export interface Brand {
  key: BrandKey; name: string; title: string; about: string; phone: string | null; hours: [number, number] | null;
  address: string; map: string | null; instagram: string; telegram: string | null; delivery: boolean; geo: Geo | null; tariff: Tariff | null; zone: Zone; closedNote: string; open: boolean;
}
export interface Item {
  id: string; brand: BrandKey; cat: string; name: string; descr: string; price: number;
  art: string; photo: string | null; stop: number; sample: number;
  about: string; weight: string; kcal: number | null; minutes: number | null;
}
export interface Banner {
  id: number; brand: BrandKey | null; kind: 'aksiya' | 'yangi' | 'elon'; title: string; note: string;
  photo: string | null; item_id: string | null; until: string | null; active: number; expired?: boolean;
}
export interface SiteData { bot: string | null; today: string; brands: Brand[]; banners: Banner[]; items: Item[] }
export interface Account { name: string; phone: string | null; telegram: boolean }
export interface Placed { id: number; token: string; total: number; linked: boolean }
export type Cart = Record<string, number>;
export interface MyOrder {
  id: number; token: string; brand: BrandKey; status: 'new' | 'accepted' | 'ready' | 'done' | 'cancelled'; label: string;
  total: number; created: number; linked: boolean; kind: 'order' | 'booking';
  lines?: { name: string; price: number; n: number }[]; type?: 'delivery' | 'pickup'; fee?: number;
  date?: string; time?: string; guests?: number;
}

/* Admin panel */
export type Status = MyOrder['status'];
export interface AdminOrder {
  id: number; brand: BrandKey; kind: MyOrder['kind']; name: string; phone: string; total: number; created: number;
  status: Status; label: string; next: Status[]; telegram: boolean;
  data: {
    comment: string; lines?: { name: string; price: number; n: number }[]; type?: 'delivery' | 'pickup'; address?: string; geo?: Geo; km?: number; fee?: number; pay?: 'card' | 'cash';
    date?: string; time?: string; guests?: number;
  };
}
export interface AdminMenu { brands: Brand[]; banners: Banner[]; items: Item[] }
export interface Stats {
  totals: { brand: BrandKey; kind: MyOrder['kind']; n: number; sum: number }[];
  daily: { day: string; brand: BrandKey; orders: number; bookings: number; sum: number }[];
  top: { brand: BrandKey; name: string; n: number; sum: number }[];
}
