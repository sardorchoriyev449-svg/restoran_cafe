import { Body, Controller, Get, HttpCode, NotFoundException, Param, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { BotService } from '../bot/bot.service.js';
import { BRANDS, isBrand } from '../common/brands.js';
import { quote } from '../common/delivery.js';
import { OrderLimitGuard } from '../common/rate-limit.guard.js';
import { DbService } from '../db/db.service.js';
import { STATUS, type Order } from '../db/types.js';
import { geoOf, OrdersService } from './orders.service.js';

type Json = Record<string, unknown>;
const REPEAT = 10 * 60_000;

@Controller('api')
export class OrdersController {
  private readonly recent = new Map<string, { id: number; at: number }>(); // yuborilgan urinishlar

  constructor(private readonly orders: OrdersService, private readonly db: DbService, private readonly bot: BotService, private readonly auth: AuthService) {}

  @Post('order') @HttpCode(200) @UseGuards(OrderLimitGuard)
  order(@Req() req: Request, @Body() b: Json = {}) { return this.save(req, b, (chat, user) => this.orders.createOrder(b, chat, user)); }

  @Post('booking') @HttpCode(200) @UseGuards(OrderLimitGuard)
  booking(@Req() req: Request, @Body() b: Json = {}) { return this.save(req, b, (chat, user) => this.orders.createBooking(b, chat, user)); }

  /** Savatdagi yetkazish narxi. `far` bo'lsa, u yerga yetkazilmaydi. */
  @Post('delivery') @HttpCode(200)
  delivery(@Body() b: Json = {}) {
    return (isBrand(b.brand) && BRANDS[b.brand].delivery && quote(BRANDS[b.brand], geoOf(b.geo), Number(b.sum) || 0)) || {};
  }

  @Get('status/:token')
  status(@Param('token') token: string) {
    const o = this.db.orderByToken(token);
    if (!o) throw new NotFoundException('Topilmadi');
    return { id: o.id, status: o.status, label: STATUS[o.status] };
  }

  /** Mijozning buyurtmalari: kirgan hisobi, Telegrami va shu qurilmada saqlangan kalitlar bo'yicha. Telefon va manzil qaytarilmaydi. */
  @Post('orders') @HttpCode(200)
  list(@Req() req: Request, @Body() b: Json = {}) {
    const tokens = (Array.isArray(b.tokens) ? b.tokens : []).filter((t): t is string => typeof t === 'string').slice(0, 20);
    const w = this.auth.who(req, b.initData);
    const all = [...tokens.map((t) => this.db.orderByToken(t)), ...(w ? this.db.ordersOfUser(w.user.id) : []), ...(w?.chat ? this.db.ordersOf(w.chat, 20) : [])];
    const byId = new Map(all.filter((o) => o !== undefined).map((o) => [o.id, o]));
    return [...byId.values()].sort((x, y) => y.id - x.id).slice(0, 20).map((o) => ({
      id: o.id, token: o.token, kind: o.kind, brand: o.brand, status: o.status, label: STATUS[o.status], total: o.total, created: o.created,
      linked: o.chat_id !== null,
      ...(o.kind === 'order' ? { lines: o.data.lines, type: o.data.type, fee: o.data.fee } : { date: o.data.date, time: o.data.time, guests: o.data.guests }),
    }));
  }

  private save(req: Request, b: Json, create: (chat: number | null, user: number) => Order) {
    const w = this.auth.who(req, b.initData);
    if (!w) throw new UnauthorizedException('Buyurtma berish uchun hisobingizga kiring');
    const reply = (o: Order) => ({ id: o.id, token: o.token, total: o.total, linked: w.chat !== null });
    // Internet uzilib javob yetib bormasa, mijoz tugmani yana bosadi: o'sha buyurtma qaytadi, ikkinchisi ochilmaydi
    const key = typeof b.attempt === 'string' && b.attempt ? `${w.user.id}:${JSON.stringify(b)}` : null, now = Date.now();
    for (const [k, v] of this.recent) { if (now - v.at < REPEAT) break; this.recent.delete(k); }
    const same = key && this.recent.get(key), before = same && this.db.order(same.id);
    if (before) return reply(before);
    const o = create(w.chat, w.user.id);
    if (key) this.recent.set(key, { id: o.id, at: now });
    void this.bot.created(o);
    return reply(o);
  }
}
