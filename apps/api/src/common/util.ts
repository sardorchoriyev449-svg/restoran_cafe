import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Brand } from './brands.js';

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"]/g, (c) => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]));
export const money = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + ' so‘m';

export function phone(s: unknown): string | null {
  let d = String(s ?? '').replace(/\D/g, '');
  if (d.length === 9) d = '998' + d;
  return /^998\d{9}$/.test(d) ? '+' + d : null;
}
export const prettyPhone = (p: string): string => p.replace(/^\+998(\d\d)(\d{3})(\d\d)(\d\d)$/, '+998 $1 $2 $3 $4');

// Toshkent vaqti (UTC+5, yozgi vaqt yo'q)
const TZ = 5 * 36e5;
export const today = (add = 0): string => new Date(Date.now() + TZ + add * 864e5).toISOString().slice(0, 10);
export const nowHM = () => new Date(Date.now() + TZ).toISOString().slice(11, 16);
export const dayStart = () => Date.parse(today() + 'T00:00:00Z') - TZ;
export const prettyDate = (iso: string): string => {
  const m = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const [, mm, dd] = iso.split('-');
  return `${+dd}-${m[Number(mm) - 1]}`;
};

// Stol band qilish uchun soatlar; ish vaqti noma'lum bo'lsa 10:00 dan 22:00 gacha
export function slots(brand: Brand, date: string): string[] {
  const [from, to] = brand.hours ?? [10, 23];
  const out: string[] = [];
  for (let h = from; h < to; h++) out.push(`${String(h).padStart(2, '0')}:00`);
  return date === today() ? out.filter((t) => t > nowHM()) : out;
}

// Telegram Mini App ma'lumoti haqiqiyligini tekshirish
export function telegramUser(initData: unknown, token?: string): { id: number; first_name?: string } | null {
  if (!initData || !token) return null;
  try {
    const p = new URLSearchParams(String(initData));
    const hash = Buffer.from(p.get('hash') ?? '', 'hex');
    p.delete('hash');
    const str = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
    const key = createHmac('sha256', 'WebAppData').update(token).digest();
    const mine = createHmac('sha256', key).update(str).digest();
    if (hash.length !== mine.length || !timingSafeEqual(hash, mine)) return null;
    if (!(Date.now() / 1000 - Number(p.get('auth_date')) < 86400)) return null;
    return JSON.parse(p.get('user') ?? 'null');
  } catch { return null; }
}
