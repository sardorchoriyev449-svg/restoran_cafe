import type { WebApp } from '@/components/telegram';
import type { Geo, Quote, Zone } from './types';

export const TERMIZ: Geo = { lat: 37.2242, lng: 67.2783 };

/** Yetkazib bo'lmaydigan joy uchun yozuv. */
export const farText = (name: string, q: Pick<Quote, 'km' | 'max'>) => `Bu joy juda uzoq: ${q.km} km. ${name} ${q.max} km gacha yetkazadi.`;

/** Qurilma topgan nuqta. `acc` xatosi metrda; Telegram aytmasa, 0. */
export interface Fix { at: Geo; acc: number }

/** Shundan yomoni kuryerga yaramaydi: GPS yo'q kompyuter Wi-Fi yoki internet bo'yicha taxmin qiladi. */
export const isExact = (f: Fix) => f.acc <= 80;
export const accText = (m: number) => (m < 1000 ? `${Math.max(5, Math.ceil(m / 5) * 5)} m` : `${Math.ceil(m / 1000)} km`);
export const roughText = (f: Fix) => `Qurilmangiz joyingizni aniq topa olmadi, xatosi ${accText(f.acc)} gacha. Nishon uyingizga kelguncha kartani suring.`;
export const failText = (e: unknown) => ((e as GeolocationPositionError)?.code === 1
  ? 'Joylashuvga ruxsat berilmagan. Brauzer sozlamasidan ruxsat bering yoki joyni kartadan tanlang.'
  : 'Joylashuvni aniqlab bo‘lmadi. Joyni kartadan tanlang.');

export const inZone = (a: Geo, z: Zone) => Math.hypot((a.lat - z.lat) * 111_320, (a.lng - z.lng) * 111_320 * Math.cos((z.lat * Math.PI) / 180)) <= z.radius;

const viaTelegram = (tg: WebApp | null) => new Promise<Fix | null>((done) => {
  const m = tg?.isVersionAtLeast?.('8.0') ? tg.LocationManager : undefined;
  if (!m) return done(null);
  const ask = () => (m.isLocationAvailable ? m.getLocation((l) => done(l && { at: { lat: l.latitude, lng: l.longitude }, acc: l.horizontal_accuracy ?? 0 })) : done(null));
  if (m.isInited) ask(); else m.init(ask);
});

/** Birinchi kelgan nuqta ko'pincha taxminiy bo'ladi, shuning uchun GPS aniqlashguncha kutib, eng anig'i olinadi. */
const viaBrowser = () => new Promise<Fix>((done, fail) => {
  if (!navigator.geolocation) return fail(new Error('geolocation yo‘q'));
  let best: Fix | undefined, timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => { navigator.geolocation.clearWatch(id); clearTimeout(timer); };
  const finish = () => { stop(); done(best!); };
  const id = navigator.geolocation.watchPosition((p) => {
    const f = { at: { lat: p.coords.latitude, lng: p.coords.longitude }, acc: p.coords.accuracy };
    if (!best || f.acc <= best.acc) best = f;
    if (best.acc <= 20) return finish();
    timer ??= setTimeout(finish, matchMedia('(pointer: coarse)').matches ? 8000 : 3000);
  }, (e) => { if (!best) { stop(); fail(e); } }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
});

/** Telegram ichida uning o'z ruxsati so'raladi, bo'lmasa brauzernikiga o'tiladi. */
export const locate = async (tg: WebApp | null): Promise<Fix> => (await viaTelegram(tg)) ?? viaBrowser();
