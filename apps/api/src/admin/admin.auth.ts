import { CanActivate, ExecutionContext, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { env } from '../common/env.js';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import { telegramUser } from '../common/util.js';
import { DbService } from '../db/db.service.js';

const COOKIE = 'kafe_admin', DAYS = 30;
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Parolni tanlab topishga qarshi: buyurtmalar hisobidan alohida sanaladi. */
@Injectable()
export class LoginLimitGuard extends RateLimitGuard {}

/** Panelga parol bilan yoki ADMIN_IDS dagi Telegram hisobi bilan kiriladi. Parol almashsa, eski kirishlar bekor bo'ladi. */
@Injectable()
export class AdminAuth implements CanActivate {
  private readonly password = this.loadPassword();
  private readonly key: Buffer;

  constructor(db: DbService) {
    let secret = db.get('admin_secret');
    if (!secret) db.set('admin_secret', (secret = randomBytes(32).toString('hex')));
    this.key = createHmac('sha256', secret).update(this.password).digest();
  }

  private loadPassword() {
    if (env.adminPassword) return env.adminPassword;
    const file = path.join(env.dataDir, 'admin-parol.txt');
    if (!existsSync(file)) writeFileSync(file, randomBytes(8).toString('base64url') + '\n', { mode: 0o600 });
    new Logger('Admin').log(`Admin panel: /admin, parol shu faylda: ${file}`);
    return readFileSync(file, 'utf8').trim();
  }

  private sign = (s: string) => createHmac('sha256', this.key).update(s).digest('hex');

  canActivate(ctx: ExecutionContext): boolean {
    const raw = ctx.switchToHttp().getRequest<Request>().headers.cookie?.match(/(?:^|;\s*)kafe_admin=(\d+)\.(\w+)\.(\w+)/);
    const ok = raw && same(raw[3], this.sign(`${raw[1]}.${raw[2]}`)) && Number(raw[1]) > Date.now()
      && (raw[2] === 'parol' || env.admins.includes(Number(raw[2])));
    if (!ok) throw new UnauthorizedException('Panelga qaytadan kiring');
    return true;
  }

  login(password: unknown, initData: unknown, req: Request, res: Response) {
    const tg = telegramUser(initData, env.botToken);
    const who = tg && env.admins.includes(tg.id) ? String(tg.id)
      : typeof password === 'string' && same(this.sign(password), this.sign(this.password)) ? 'parol' : null;
    if (!who) throw new UnauthorizedException(password ? 'Parol noto‘g‘ri' : 'Parolni yozing');
    const body = `${Date.now() + DAYS * 864e5}.${who}`;
    res.cookie(COOKIE, `${body}.${this.sign(body)}`, { httpOnly: true, sameSite: 'strict', secure: req.headers['x-forwarded-proto'] === 'https', maxAge: DAYS * 864e5, path: '/api/admin' });
  }

  logout(res: Response) { res.clearCookie(COOKIE, { path: '/api/admin' }); }
}
