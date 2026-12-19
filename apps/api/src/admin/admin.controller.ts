import { Body, ConflictException, Controller, Get, HttpCode, NotFoundException, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BotService } from '../bot/bot.service.js';
import { BRANDS, isBrand, type BrandInfo, type Tariff } from '../common/brands.js';
import { MAX_KM } from '../common/delivery.js';
import { bad, text, type Body as Json } from '../common/input.js';
import { dayStart, phone, today } from '../common/util.js';
import { DbService } from '../db/db.service.js';
import { geoOf } from '../orders/orders.service.js';
import { STATUS, type Banner, type BannerInfo, type Order, type Status } from '../db/types.js';
import { AdminAuth, LoginLimitGuard } from './admin.auth.js';

const MAX_PRICE = 1e8;

@Controller('api/admin')
export class AdminController {
  constructor(private readonly db: DbService, private readonly bot: BotService, private readonly auth: AdminAuth) {}

  @Post('login') @HttpCode(200) @UseGuards(LoginLimitGuard)
  login(@Body() b: Json = {}, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.auth.login(b.password, b.initData, req, res);
    return { ok: true };
  }

  @Post('logout') @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) { this.auth.logout(res); return { ok: true }; }

  /* ───── Buyurtmalar ───── */

  @Get('orders') @UseGuards(AdminAuth)
  orders() { return this.db.adminOrders().map((o) => this.view(o)); }

  @Post('orders/:id') @HttpCode(200) @UseGuards(AdminAuth)
  move(@Param('id') id: string, @Body() b: Json = {}) {
    const o = this.db.order(Number(id));
    if (!o) throw new NotFoundException('Buyurtma topilmadi');
    if (!this.db.move(o, b.to as Status)) throw new ConflictException('Holat allaqachon o‘zgargan');
    const fresh = this.db.order(o.id)!;
    void this.bot.changed(fresh);
    return this.view(fresh);
  }

  private view({ token, chat_id, notified, ...o }: Order) {
    return { ...o, label: STATUS[o.status], next: this.db.next(o as Order), telegram: chat_id !== null };
  }

  /* ───── Menyu ───── */

  @Get('menu') @UseGuards(AdminAuth)
  menu() {
    return {
      brands: Object.values(BRANDS).map((b) => ({ ...b, open: this.db.accepting(b.key) })),
      banners: this.db.banners().map((b) => this.bannerView(b)),
      items: this.db.items().map(({ sort, ...x }) => x),
    };
  }

  @Post('items') @HttpCode(200) @UseGuards(AdminAuth)
  add(@Body() b: Json = {}) {
    if (!isBrand(b.brand)) return bad('Kafe topilmadi');
    const f = this.fields(b), id = this.db.addItem({ brand: b.brand, ...f });
    for (const k of ['about', 'weight', 'kcal', 'minutes'] as const) this.db.setItem(id, k, f[k]);
    return this.db.item(id);
  }

  @Post('items/:id') @HttpCode(200) @UseGuards(AdminAuth)
  edit(@Param('id') id: string, @Body() b: Json = {}) {
    const it = this.item(id);
    // Ro'yxatdagi "Bor / Tugagan" tugmasi faqat stop yuboradi
    if (typeof b.stop === 'boolean') this.db.setItem(it.id, 'stop', b.stop ? 1 : 0);
    if (b.name !== undefined) {
      const f = this.fields(b);
      for (const k of ['name', 'descr', 'price', 'about', 'weight', 'kcal', 'minutes'] as const) this.db.setItem(it.id, k, f[k]);
      if (f.cat !== it.cat) this.db.setCat(it, f.cat);
    }
    return this.db.item(it.id);
  }

  @Post('items/:id/photo') @HttpCode(200) @UseGuards(AdminAuth)
  async photo(@Param('id') id: string, @Body() file: unknown) {
    const it = this.item(id);
    await this.db.setPhoto(it, this.jpeg(file));
    return this.db.item(it.id);
  }

  @Post('items/:id/delete') @HttpCode(200) @UseGuards(AdminAuth)
  remove(@Param('id') id: string) { this.db.delItem(this.item(id).id); return { ok: true }; }

  private jpeg(file: unknown): Buffer {
    return Buffer.isBuffer(file) && file.length >= 100 && file.readUIntBE(0, 3) === 0xffd8ff ? file : bad('Rasm JPEG bo‘lishi kerak');
  }

  private item(id: string) {
    const it = this.db.item(id);
    if (!it) throw new NotFoundException('Taom topilmadi');
    return it;
  }

  private fields(b: Json) {
    const name = text(b.name, 60), cat = text(b.cat, 40), price = Number(b.price);
    if (name.length < 2) return bad('Taom nomini yozing');
    if (cat.length < 2) return bad('Kategoriyani yozing');
    if (!Number.isInteger(price) || price < 1 || price > MAX_PRICE) return bad('Narxni so‘mda yozing, masalan 35000');
    return {
      name, cat, price, descr: text(b.descr, 150), about: text(b.about, 600), weight: text(b.weight, 30),
      kcal: this.whole(b.kcal, 'Kaloriya', 5000), minutes: this.whole(b.minutes, 'Tayyorlanish vaqti', 600),
    };
  }

  /** Bo'sh bo'lsa null, aks holda 0 dan max gacha butun son. */
  private whole(v: unknown, what: string, max: number): number | null {
    const s = String(v ?? '').replace(/\s/g, '');
    if (!s) return null;
    const n = Number(s);
    return Number.isInteger(n) && n >= 0 && n <= max ? n : bad(`${what}: 0 dan ${max} gacha butun son yozing`);
  }

  private tariff(b: Json): Tariff | null {
    const base = this.whole(b.base, 'Yetkazish narxi', 1e6);
    if (base === null) return null;
    return {
      base, km: this.whole(b.km, 'Shu narx necha km gacha', 100) ?? 0, per: this.whole(b.per, 'Har km narxi', 1e6) ?? 0,
      max: this.whole(b.max, 'Eng uzoq masofa', 200) || MAX_KM, free: this.whole(b.free, 'Bepul yetkazish', MAX_PRICE) || null,
    };
  }

  /* ───── Bannerlar ───── */

  @Post('banners') @HttpCode(200) @UseGuards(AdminAuth)
  addBanner(@Body() b: Json = {}) { return this.bannerView(this.db.banner(this.db.addBanner(this.bannerFields(b)))!); }

  @Post('banners/:id') @HttpCode(200) @UseGuards(AdminAuth)
  editBanner(@Param('id') id: string, @Body() b: Json = {}) {
    const x = this.banner(id);
    if (typeof b.active === 'boolean') this.db.setBannerActive(x.id, b.active);
    if (b.title !== undefined) this.db.setBanner(x.id, this.bannerFields(b));
    return this.bannerView(this.db.banner(x.id)!);
  }

  @Post('banners/:id/photo') @HttpCode(200) @UseGuards(AdminAuth)
  async bannerPhoto(@Param('id') id: string, @Body() file: unknown) {
    const x = this.banner(id);
    await this.db.setBannerPhoto(x, this.jpeg(file));
    return this.bannerView(this.db.banner(x.id)!);
  }

  @Post('banners/:id/delete') @HttpCode(200) @UseGuards(AdminAuth)
  async removeBanner(@Param('id') id: string) { await this.db.delBanner(this.banner(id)); return { ok: true }; }

  private bannerView = (b: Banner) => ({ ...b, expired: b.until !== null && b.until < today() });

  private banner(id: string) {
    const b = this.db.banner(Number(id));
    if (!b) throw new NotFoundException('Banner topilmadi');
    return b;
  }

  private bannerFields(b: Json): BannerInfo {
    const title = text(b.title, 50), until = text(b.until, 10), item = text(b.item, 20) ? this.item(text(b.item, 20)) : null;
    const kind = (['aksiya', 'yangi', 'elon'] as const).find((k) => k === b.kind) ?? bad('Banner turini tanlang');
    if (title.length < 2) return bad('Banner sarlavhasini yozing');
    if (until && (!/^\d{4}-\d\d-\d\d$/.test(until) || Number.isNaN(Date.parse(until)))) return bad('Sanani to‘g‘ri tanlang');
    if (!item && b.brand !== null && !isBrand(b.brand)) return bad('Kafe topilmadi');
    // Taomga bog'langan banner faqat o'sha taomning kafesida ko'rinadi
    return { brand: item ? item.brand : isBrand(b.brand) ? b.brand : null, kind, title, note: text(b.note, 90), item_id: item?.id ?? null, until: until || null };
  }

  /* ───── Kafelar ───── */

  @Post('brands/:key') @HttpCode(200) @UseGuards(AdminAuth)
  brand(@Param('key') key: string, @Body() b: Json = {}) {
    if (!isBrand(key)) throw new NotFoundException('Kafe topilmadi');
    if (typeof b.open === 'boolean') this.db.setAccepting(key, b.open);
    if (b.address !== undefined) {
      const tel = text(b.phone, 30), map = text(b.map, 300), address = text(b.address, 160), [from, to] = [Number(b.from), Number(b.to)];
      const noHours = text(b.from, 5) === '' && text(b.to, 5) === '';
      if (tel && !phone(tel)) return bad('Telefon raqamini to‘liq yozing, masalan 90 123 45 67');
      if (map && !/^https:\/\/[^\s"<>]+$/.test(map)) return bad('Xarita havolasi https:// bilan boshlanadi');
      if (!noHours && !(Number.isInteger(from) && Number.isInteger(to) && from >= 0 && from < to && to <= 24)) return bad('Ish vaqtini to‘g‘ri yozing, masalan 9 dan 23 gacha');
      const info: BrandInfo = {
        phone: phone(tel), hours: noHours ? null : [from, to], map: map || null, delivery: b.delivery === true, geo: geoOf(b.geo) ?? null, tariff: this.tariff(b),
        address: address || BRANDS[key].address, title: text(b.title, 80) || BRANDS[key].title, closedNote: text(b.closedNote, 80) || BRANDS[key].closedNote,
      };
      this.db.setBrand(key, info);
    }
    return { ...BRANDS[key], open: this.db.accepting(key) };
  }

  /* ───── Hisobot ───── */

  @Get('stats') @UseGuards(AdminAuth)
  stats(@Query('days') d: string) {
    const days = [1, 7, 30].includes(Number(d)) ? Number(d) : 7;
    const since = dayStart() - (days - 1) * 864e5;
    return { totals: this.db.stats(since), daily: this.db.daily(since), top: this.db.top(since) };
  }
}
