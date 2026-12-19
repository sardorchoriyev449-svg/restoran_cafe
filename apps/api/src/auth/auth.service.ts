import { BadRequestException, ConflictException, HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { env } from '../common/env.js';
import { bad, text, type Body } from '../common/input.js';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import { phone, telegramUser } from '../common/util.js';
import { DbService } from '../db/db.service.js';
import type { User } from '../db/types.js';

const COOKIE = 'kafe_kirish', DAYS = 90, CODE_MIN = 10;
const MAX_FAILS = 8, LOCK = 15 * 60_000;
const derive = promisify(scrypt) as (p: string, salt: Buffer, len: number) => Promise<Buffer>;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

async function hash(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 32)).toString('hex')}`;
}
async function matches(password: string, saved: string) {
  const [salt, key] = saved.split(':').map((x) => Buffer.from(x, 'hex'));
  return timingSafeEqual(await derive(password, salt, 32), key);
}

/** Mobil internetda ko'p mijoz bitta IP dan chiqadi, shuning uchun chegara buyurtmanikidan kengroq. */
@Injectable()
export class AuthLimitGuard extends RateLimitGuard { protected override readonly limit = 40; }

@Injectable()
export class AuthService {
  private readonly fails = new Map<string, { n: number; until: number }>();
  private readonly codes = new Map<string, { code: string; tg: number; name: string; until: number; tries: number }>();
  private readonly dummy = hash(randomBytes(16).toString('hex'));

  constructor(private readonly db: DbService) {}

  /* ───── Kim kirgan ───── */

  /** Telegram ichida imzolangan initData, saytda esa cookie bo'yicha. */
  who(req: Request, initData: unknown): { user: User; chat: number | null } | null {
    const tg = telegramUser(initData, env.botToken);
    if (tg) return { user: this.db.userByTg(tg.id) ?? this.db.addUser({ name: text(tg.first_name, 60) || 'Mehmon', tg: tg.id }), chat: tg.id };
    const token = this.token(req), user = token && this.db.userBySession(sha(token));
    return user ? { user, chat: user.tg_id } : null;
  }

  view = (u: User) => ({ name: u.name, phone: u.phone, telegram: u.tg_id !== null });

  private token = (req: Request) => req.headers.cookie?.match(/(?:^|;\s*)kafe_kirish=([\w-]+)/)?.[1];

  private open(u: User, req: Request, res: Response) {
    const token = randomBytes(32).toString('base64url'), maxAge = DAYS * 864e5;
    this.db.addSession(sha(token), u.id, Date.now() + maxAge);
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.headers['x-forwarded-proto'] === 'https', maxAge, path: '/api' });
    return this.view(u);
  }

  logout(req: Request, res: Response) {
    const token = this.token(req);
    if (token) this.db.delSession(sha(token));
    res.clearCookie(COOKIE, { path: '/api' });
  }

  /* ───── Ro'yxatdan o'tish, kirish, parolni tiklash ───── */

  private phone = (v: unknown) => phone(v) ?? bad('Telefon raqamini to‘liq yozing, masalan 90 123 45 67');
  private newPassword(v: unknown) {
    if (typeof v !== 'string' || v.length < 6) return bad('Parol kamida 6 ta belgidan iborat bo‘lsin');
    return v.length > 100 ? bad('Parol juda uzun') : v;
  }

  async register(b: Body, req: Request, res: Response) {
    const name = text(b.name, 60), tel = this.phone(b.phone);
    if (name.length < 2) return bad('Ismingizni yozing');
    const pass = await hash(this.newPassword(b.password));
    if (this.db.userByPhone(tel)) throw new ConflictException('Bu raqam ro‘yxatdan o‘tgan. Parolingiz bilan kiring yoki parolni tiklang');
    return this.open(this.db.addUser({ name, phone: tel, pass }), req, res);
  }

  async login(b: Body, req: Request, res: Response) {
    const tel = this.phone(b.phone), now = Date.now(), f = this.fails.get(tel);
    if (f && f.n >= MAX_FAILS && f.until > now) throw new HttpException('Juda ko‘p xato parol. 15 daqiqadan keyin urinib ko‘ring yoki parolni tiklang', 429);
    const user = this.db.userByPhone(tel);
    // Raqam yo'q bo'lsa ham shuncha vaqt ketadi: javob tezligidan raqam borligi bilinmaydi
    const ok = await matches(typeof b.password === 'string' ? b.password.slice(0, 100) : '', user?.pass ?? (await this.dummy));
    if (!user?.pass || !ok) {
      if (this.fails.size > 5000) for (const [k, v] of this.fails) if (v.until < now) this.fails.delete(k);
      this.fails.set(tel, { n: (f && f.until > now ? f.n : 0) + 1, until: now + LOCK });
      throw new UnauthorizedException('Telefon yoki parol noto‘g‘ri');
    }
    this.fails.delete(tel);
    return this.open(user, req, res);
  }

  /** Bot chaqiradi: raqam Telegram hisobiniki ekani tasdiqlangandan keyin. */
  issueCode(tel: string, tg: number, name: string) {
    const now = Date.now();
    for (const [k, v] of this.codes) if (v.until < now) this.codes.delete(k);
    const code = String(randomInt(100_000, 1_000_000));
    this.codes.set(tel, { code, tg, name: text(name, 60) || 'Mehmon', until: now + CODE_MIN * 60_000, tries: 0 });
    return { code, minutes: CODE_MIN };
  }

  /** Kod raqam egasini tasdiqlaydi: parol yangilanadi, eski kirishlar yopiladi. Hisob bo'lmasa, yangisi ochiladi. */
  async reset(b: Body, req: Request, res: Response) {
    const tel = this.phone(b.phone), pass = this.newPassword(b.password), c = this.codes.get(tel);
    if (!c || c.until < Date.now() || ++c.tries > 5) {
      this.codes.delete(tel);
      throw new BadRequestException('Kod eskirgan. Botdan yangi kod oling');
    }
    if (text(b.code, 10).replace(/\D/g, '') !== c.code) return bad('Kod noto‘g‘ri');
    this.codes.delete(tel);
    const user = this.db.claimUser(tel, c.tg, c.name, await hash(pass));
    this.fails.delete(tel);
    return this.open(user, req, res);
  }
}
