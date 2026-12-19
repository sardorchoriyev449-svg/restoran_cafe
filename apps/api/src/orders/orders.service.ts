import { Injectable } from '@nestjs/common';
import { BRANDS, isBrand, type Brand, type Geo } from '../common/brands.js';
import { quote } from '../common/delivery.js';
import { bad, text, type Body } from '../common/input.js';
import { phone as normPhone, slots, today } from '../common/util.js';
import { DbService } from '../db/db.service.js';
import type { Order } from '../db/types.js';

/** Xaritadan olingan nuqta: 5 xona kasr, taxminan 1 metr aniqlik. */
export function geoOf(v: unknown): Geo | undefined {
  const { lat, lng } = (v ?? {}) as Geo;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return;
  return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) };
}

@Injectable()
export class OrdersService {
  constructor(private readonly db: DbService) {}

  private brand(key: unknown): Brand {
    if (!isBrand(key)) return bad('Kafe topilmadi');
    if (!this.db.accepting(key)) return bad(`${BRANDS[key].name}: ${BRANDS[key].closedNote}`);
    return BRANDS[key];
  }

  private person(b: Body) {
    const name = text(b.name, 60), phone = normPhone(b.phone);
    if (name.length < 2) return bad('Ismingizni yozing');
    if (!phone) return bad('Telefon raqamini to‘liq yozing, masalan 90 123 45 67');
    return { name, phone };
  }

  createOrder(b: Body, chatId: number | null, userId: number | null = null): Order {
    const brand = this.brand(b.brand);
    const who = this.person(b);
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 60) return bad('Savat bo‘sh');
    const seen = new Set<string>();
    // Narx har doim bazadan olinadi, brauzerdan kelgan narxga ishonilmaydi
    const lines = (b.items as Body[]).map((x) => {
      const it = this.db.item(String(x?.id)), n = Number(x?.n);
      if (!it || it.brand !== brand.key || seen.has(it.id)) return bad('Menyu yangilangan. Sahifani qayta oching');
      if (it.stop) return bad(`${it.name} hozir tugagan. Uni savatdan olib tashlang`);
      if (!Number.isInteger(n) || n < 1 || n > 50) return bad('Taom soni noto‘g‘ri');
      seen.add(it.id);
      return { name: it.name, price: it.price, n };
    });
    const type = b.type === 'delivery' ? 'delivery' : 'pickup';
    if (type === 'delivery' && !brand.delivery) return bad('Bu kafeda yetkazib berish yo‘q');
    const address = type === 'delivery' ? text(b.address, 200) : '';
    const geo = type === 'delivery' ? geoOf(b.geo) : undefined;
    if (type === 'delivery' && !geo && address.length < 5) return bad('Yetkazish manzilini yozing yoki kartadan belgilang');
    const sum = lines.reduce((s, l) => s + l.price * l.n, 0), q = quote(brand, geo, sum);
    if (q?.far) return bad(`Bu joy ${q.km} km uzoqda. ${brand.name} ${q.max} km gacha yetkazadi`);
    // Sahifa ochiq turganda narx o'zgargan bo'lsa, mijoz ko'rmagan summaga buyurtma ochilmaydi
    const shown = (b.seen ?? {}) as Body;
    if (typeof shown.sum === 'number' && shown.sum !== sum) return bad('Narxlar yangilandi. Jami summani ko‘rib, qayta yuboring');
    if (typeof shown.fee === 'number' && shown.fee !== q?.fee) return bad('Yetkazish narxi yangilandi. Jami summani ko‘rib, qayta yuboring');
    return this.db.addOrder({
      kind: 'order', brand: brand.key, ...who, chatId, userId,
      total: sum + (q?.fee ?? 0),
      data: { lines, type, address, ...(geo && { geo }), ...(q?.fee !== undefined && { km: q.km, fee: q.fee }), pay: b.pay === 'card' ? 'card' : 'cash', comment: text(b.comment, 300) },
    });
  }

  createBooking(b: Body, chatId: number | null, userId: number | null = null): Order {
    const brand = this.brand(b.brand);
    const who = this.person(b);
    const date = String(b.date), time = String(b.time), guests = Number(b.guests);
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)) || date < today() || date > today(60)) return bad('Sanani tanlang');
    if (!slots(brand, date).includes(time)) return bad('Bu vaqtga band qilib bo‘lmaydi. Boshqa vaqt tanlang');
    if (!Number.isInteger(guests) || guests < 1 || guests > 200) return bad('Mehmonlar sonini yozing');
    return this.db.addOrder({ kind: 'booking', brand: brand.key, ...who, chatId, userId, data: { date, time, guests, comment: text(b.comment, 300) } });
  }
}
