import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { isIP } from 'node:net';

const WINDOW = 10 * 60_000;
const PRIVATE = /^(::1$|::ffff:(127|10)\.|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|f[cd]|fe80)/i;

/** Bitta IP dan 10 daqiqada `limit` tadan ortiq urinish olinmaydi. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  protected readonly limit: number = 10;
  private readonly hits = new Map<string, number[]>();

  canActivate(ctx: ExecutionContext): boolean {
    const now = Date.now();
    const ip = this.clientIp(ctx.switchToHttp().getRequest<Request>());
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (now - v[v.length - 1] > WINDOW) this.hits.delete(k);
    const list = (this.hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
    if (list.length >= this.limit) throw new HttpException('Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring', 429);
    list.push(now);
    this.hits.set(ip, list);
    return true;
  }

  // So'rov Next.js (va tunnel/hosting) orqali keladi: o'ngdan birinchi tashqi manzil mijozniki
  private clientIp(req: Request): string {
    const peer = req.socket.remoteAddress ?? '';
    if (!PRIVATE.test(peer)) return peer;
    const chain = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter((s) => isIP(s));
    return chain.findLast((s) => !PRIVATE.test(s)) ?? chain.at(-1) ?? peer;
  }
}

/** Mobil internetda ko'p mijoz bitta IP dan chiqadi, shuning uchun buyurtma chegarasi kengroq. */
@Injectable()
export class OrderLimitGuard extends RateLimitGuard { protected override readonly limit = 30; }
