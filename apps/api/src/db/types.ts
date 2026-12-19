import type { BrandKey, Geo } from '../common/brands.js';

export interface Item {
  id: string; brand: BrandKey; cat: string; name: string; descr: string; price: number;
  art: string; photo: string | null; stop: number; sample: number; sort: number;
  about: string; weight: string; kcal: number | null; minutes: number | null;
}
/** Menyu tepasidagi aksiya yoki yangilik. `brand` bo'lmasa uchala kafeda, `until` (YYYY-MM-DD) bo'lmasa muddatsiz ko'rinadi. */
export interface Banner {
  id: number; brand: BrandKey | null; kind: 'aksiya' | 'yangi' | 'elon'; title: string; note: string;
  photo: string | null; item_id: string | null; until: string | null; active: number;
}
export type BannerInfo = Pick<Banner, 'brand' | 'kind' | 'title' | 'note' | 'item_id' | 'until'>;
export type ItemField = 'name' | 'descr' | 'price' | 'photo' | 'stop' | 'about' | 'weight' | 'kcal' | 'minutes';
/** Telefon bilan ro'yxatdan o'tgan yoki Telegram ichidan kirgan mijoz. */
export interface User { id: number; name: string; phone: string | null; pass: string | null; tg_id: number | null; created: number }
export type Status = 'new' | 'accepted' | 'ready' | 'done' | 'cancelled';

export interface OrderData {
  lines: { name: string; price: number; n: number }[];
  type: 'delivery' | 'pickup'; address: string; geo?: Geo; km?: number; fee?: number; pay: 'card' | 'cash'; comment: string;
}
export interface BookingData { date: string; time: string; guests: number; comment: string }

interface Base {
  id: number; token: string; brand: BrandKey; name: string; phone: string; total: number;
  status: Status; chat_id: number | null; user_id: number | null; created: number; notified: number;
}
export type OrderRow = Base & { kind: 'order'; data: OrderData };
export type BookingRow = Base & { kind: 'booking'; data: BookingData };
export type Order = OrderRow | BookingRow;
export interface Stat { brand: BrandKey; kind: Order['kind']; n: number; sum: number }
export interface Daily { day: string; brand: BrandKey; orders: number; bookings: number; sum: number }

export const STATUS: Record<Status, string> = {
  new: 'Yangi', accepted: 'Qabul qilindi', ready: 'Tayyor', done: 'Yakunlandi', cancelled: 'Bekor qilindi',
};
// Qaysi holatdan qaysi holatga o'tish mumkin
export const NEXT: Record<Order['kind'], Partial<Record<Status, Status[]>>> = {
  order: { new: ['accepted', 'cancelled'], accepted: ['ready', 'cancelled'], ready: ['done'] },
  booking: { new: ['accepted', 'cancelled'], accepted: ['done', 'cancelled'] },
};
