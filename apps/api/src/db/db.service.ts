import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { BRANDS, SAMPLE_MENU, type BrandInfo, type BrandKey } from '../common/brands.js';
import { env } from '../common/env.js';
import { today } from '../common/util.js';
import { NEXT, type Banner, type BannerInfo, type Daily, type Item, type ItemField, type Order, type Stat, type Status, type User } from './types.js';

type NewItem = Pick<Item, 'brand' | 'cat' | 'name' | 'price'> & Partial<Pick<Item, 'descr' | 'art' | 'sample' | 'sort'>>;
type NewOrder = Pick<Order, 'kind' | 'brand' | 'name' | 'phone' | 'data'> & { total?: number; chatId?: number | null; userId?: number | null };
const FIELDS: ItemField[] = ['name', 'descr', 'price', 'photo', 'stop', 'about', 'weight', 'kcal', 'minutes'];

@Injectable()
export class DbService implements OnApplicationShutdown {
  private readonly db: DatabaseSync;

  constructor() {
    mkdirSync(path.join(env.dataDir, 'photos'), { recursive: true });
    this.db = new DatabaseSync(path.join(env.dataDir, 'kafe.sqlite'));
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS items(
        id TEXT PRIMARY KEY, brand TEXT NOT NULL, cat TEXT NOT NULL, name TEXT NOT NULL, descr TEXT NOT NULL DEFAULT '',
        price INTEGER NOT NULL, art TEXT NOT NULL DEFAULT '', photo TEXT, stop INTEGER NOT NULL DEFAULT 0,
        sample INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS orders(
        id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, brand TEXT NOT NULL,
        name TEXT NOT NULL, phone TEXT NOT NULL, data TEXT NOT NULL, total INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'new', chat_id INTEGER, created INTEGER NOT NULL, notified INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS banners(
        id INTEGER PRIMARY KEY AUTOINCREMENT, brand TEXT, kind TEXT NOT NULL, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
        photo TEXT, item_id TEXT, until TEXT, active INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS users(
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT UNIQUE, pass TEXT, tg_id INTEGER UNIQUE, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    `);
    // Eski bazaga yangi ustunlar qo'shiladi, ma'lumot o'zgarmaydi
    const columns = (table: string) => new Set(this.many<{ name: string }>(`PRAGMA table_info(${table})`).map((c) => c.name));
    if (!columns('orders').has('user_id')) this.db.exec('ALTER TABLE orders ADD COLUMN user_id INTEGER');
    this.db.exec('CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id)');
    this.run('DELETE FROM sessions WHERE expires<?', Date.now());
    const has = columns('items');
    for (const [c, type] of [['about', "TEXT NOT NULL DEFAULT ''"], ['weight', "TEXT NOT NULL DEFAULT ''"], ['kcal', 'INTEGER'], ['minutes', 'INTEGER']]) {
      if (!has.has(c)) this.db.exec(`ALTER TABLE items ADD COLUMN ${c} ${type}`);
    }
    this.seed();
    for (const b of Object.values(BRANDS)) Object.assign(b, JSON.parse(this.get('brand:' + b.key) ?? '{}'));
  }

  onApplicationShutdown() { this.db.close(); }

  private one<T>(sql: string, ...a: SQLInputValue[]) { return this.db.prepare(sql).get(...a) as T | undefined; }
  private many<T>(sql: string, ...a: SQLInputValue[]) { return this.db.prepare(sql).all(...a) as T[]; }
  private run(sql: string, ...a: SQLInputValue[]) { return this.db.prepare(sql).run(...a); }
  private parse = (r: Order): Order => ({ ...r, data: JSON.parse(r.data as unknown as string) }) as Order;

  /* Sozlamalar */
  get(k: string) { return this.one<{ v: string }>('SELECT v FROM settings WHERE k=?', k)?.v; }
  set(k: string, v: string | number) {
    this.run('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, String(v));
  }
  accepting(b: BrandKey) { return (this.get('open:' + b) ?? (BRANDS[b].acceptingByDefault ? '1' : '0')) === '1'; }
  setAccepting(b: BrandKey, on: boolean) { this.set('open:' + b, on ? '1' : '0'); }
  setBrand(b: BrandKey, info: BrandInfo) { this.set('brand:' + b, JSON.stringify(info)); Object.assign(BRANDS[b], info); }

  /* Menyu */
  items(b?: BrandKey) {
    return b ? this.many<Item>('SELECT * FROM items WHERE brand=? ORDER BY sort, rowid', b)
      : this.many<Item>('SELECT * FROM items ORDER BY sort, rowid');
  }
  item(id: string) { return this.one<Item>('SELECT * FROM items WHERE id=?', id); }
  cats(b: BrandKey) { return [...new Set(this.items(b).map((i) => i.cat))]; }
  // Narxini admin yozgan taom endi "namuna" hisoblanmaydi
  setItem(id: string, field: ItemField, value: string | number | null) {
    if (!FIELDS.includes(field)) throw new Error('Noto‘g‘ri maydon');
    this.run(`UPDATE items SET ${field}=?${field === 'price' ? ', sample=0' : ''} WHERE id=?`, value, id);
  }
  setCat(item: Item, cat: string) {
    const sort = this.items(item.brand).find((i) => i.cat === cat)?.sort ?? this.items(item.brand).at(-1)!.sort + 10;
    this.run('UPDATE items SET cat=?, sort=? WHERE id=?', cat, sort, item.id);
  }
  async setPhoto(item: Item, file: Uint8Array) {
    this.setItem(item.id, 'photo', await this.savePhoto(item.id, file));
    await this.dropPhoto(item.photo);
  }
  private photoPath = (name: string) => path.join(env.dataDir, 'photos', name);
  private async savePhoto(prefix: string, file: Uint8Array) {
    const name = `${prefix}-${Date.now()}.jpg`;
    await writeFile(this.photoPath(name), file);
    return name;
  }
  private async dropPhoto(name: string | null) { if (name) await unlink(this.photoPath(name)).catch(() => {}); }
  addItem({ brand, cat, name, price, descr = '', art = '', sample = 0, sort }: NewItem) {
    const id = brand[0] + randomBytes(4).toString('hex');
    const max = (sql: string, ...a: SQLInputValue[]) => this.one<{ m: number | null }>(sql, ...a)?.m;
    sort ??= max('SELECT MAX(sort) m FROM items WHERE brand=? AND cat=?', brand, cat)
      ?? (max('SELECT MAX(sort) m FROM items WHERE brand=?', brand) ?? 0) + 10;
    this.run('INSERT INTO items(id,brand,cat,name,descr,price,art,sample,sort) VALUES(?,?,?,?,?,?,?,?,?)',
      id, brand, cat, name, descr, price, art, sample, sort);
    return id;
  }
  // O'chirilgan taomning banneri ham saytdan olinadi
  delItem(id: string) {
    const photo = this.item(id)?.photo ?? null;
    this.run('DELETE FROM items WHERE id=?', id);
    this.run('UPDATE banners SET active=0, item_id=NULL WHERE item_id=?', id);
    void this.dropPhoto(photo);
  }

  /* Bannerlar: yangisi birinchi */
  banners() { return this.many<Banner>('SELECT * FROM banners ORDER BY id DESC'); }
  liveBanners() { return this.many<Banner>('SELECT * FROM banners WHERE active=1 AND (until IS NULL OR until>=?) ORDER BY id DESC', today()); }
  banner(id: number) { return this.one<Banner>('SELECT * FROM banners WHERE id=?', id); }
  addBanner(b: BannerInfo) {
    return Number(this.run('INSERT INTO banners(brand,kind,title,note,item_id,until) VALUES(?,?,?,?,?,?)', b.brand, b.kind, b.title, b.note, b.item_id, b.until).lastInsertRowid);
  }
  setBanner(id: number, b: BannerInfo) {
    this.run('UPDATE banners SET brand=?, kind=?, title=?, note=?, item_id=?, until=? WHERE id=?', b.brand, b.kind, b.title, b.note, b.item_id, b.until, id);
  }
  setBannerActive(id: number, on: boolean) { this.run('UPDATE banners SET active=? WHERE id=?', on ? 1 : 0, id); }
  async setBannerPhoto(b: Banner, file: Uint8Array) {
    this.run('UPDATE banners SET photo=? WHERE id=?', await this.savePhoto(`banner${b.id}`, file), b.id);
    await this.dropPhoto(b.photo);
  }
  async delBanner(b: Banner) { this.run('DELETE FROM banners WHERE id=?', b.id); await this.dropPhoto(b.photo); }

  /* Mijozlar */
  user(id: number) { return this.one<User>('SELECT * FROM users WHERE id=?', id); }
  userByPhone(phone: string) { return this.one<User>('SELECT * FROM users WHERE phone=?', phone); }
  userByTg(id: number) { return this.one<User>('SELECT * FROM users WHERE tg_id=?', id); }
  addUser({ name, phone = null, pass = null, tg = null }: { name: string; phone?: string | null; pass?: string | null; tg?: number | null }): User {
    return this.user(Number(this.run('INSERT INTO users(name,phone,pass,tg_id,created) VALUES(?,?,?,?,?)', name, phone, pass, tg, Date.now()).lastInsertRowid))!;
  }
  renameUser(id: number, name: string) { this.run('UPDATE users SET name=? WHERE id=?', name, id); }
  addSession(hash: string, user: number, expires: number) { this.run('INSERT INTO sessions VALUES(?,?,?)', hash, user, expires); }
  userBySession(hash: string) { return this.one<User>('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=? AND s.expires>?', hash, Date.now()); }
  delSession(hash: string) { this.run('DELETE FROM sessions WHERE hash=?', hash); }
  /** Raqam egasi tasdiqlandi: telefon va Telegram hisoblari bittaga birlashadi, parol almashadi, eski kirishlar yopiladi. */
  claimUser(phone: string, tg: number, name: string, pass: string): User {
    this.db.exec('BEGIN');
    try {
      const byPhone = this.userByPhone(phone), byTg = this.userByTg(tg);
      const u = byPhone ?? byTg ?? this.addUser({ name });
      if (byTg && byTg.id !== u.id) {
        this.run('UPDATE orders SET user_id=? WHERE user_id=?', u.id, byTg.id);
        this.run('DELETE FROM sessions WHERE user_id=?', byTg.id);
        // Boshqa raqamli hisob o'chirilmaydi, faqat Telegramdan uziladi
        if (byTg.phone) this.run('UPDATE users SET tg_id=NULL WHERE id=?', byTg.id); else this.run('DELETE FROM users WHERE id=?', byTg.id);
      }
      this.run('UPDATE users SET phone=?, tg_id=?, pass=? WHERE id=?', phone, tg, pass, u.id);
      this.run('DELETE FROM sessions WHERE user_id=?', u.id);
      this.db.exec('COMMIT');
      return this.user(u.id)!;
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  /* Buyurtmalar */
  addOrder({ kind, brand, name, phone, data, total = 0, chatId = null, userId = null }: NewOrder): Order {
    const r = this.run('INSERT INTO orders(token,kind,brand,name,phone,data,total,chat_id,user_id,created) VALUES(?,?,?,?,?,?,?,?,?,?)',
      randomBytes(12).toString('hex'), kind, brand, name, phone, JSON.stringify(data), total, chatId, userId, Date.now());
    return this.order(Number(r.lastInsertRowid))!;
  }
  order(id: number) { const r = this.one<Order>('SELECT * FROM orders WHERE id=?', id); return r && this.parse(r); }
  orderByToken(t: string) { const r = this.one<Order>('SELECT * FROM orders WHERE token=?', t); return r && this.parse(r); }
  ordersOf(chat: number, limit = 5) { return this.many<Order>('SELECT * FROM orders WHERE chat_id=? ORDER BY id DESC LIMIT ?', chat, limit).map(this.parse); }
  ordersOfUser(id: number, limit = 20) { return this.many<Order>('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT ?', id, limit).map(this.parse); }
  /** Admin panel uchun: tugallanmaganlarning hammasi va oxirgi 100 ta yopilgani. */
  adminOrders() {
    return this.many<Order>(`SELECT * FROM orders WHERE status NOT IN ('done','cancelled')
      OR id IN (SELECT id FROM orders WHERE status IN ('done','cancelled') ORDER BY id DESC LIMIT 100) ORDER BY id DESC`).map(this.parse);
  }
  bindChat(id: number, chat: number) { return Number(this.run('UPDATE orders SET chat_id=? WHERE id=? AND chat_id IS NULL', chat, id).changes) > 0; }
  next(o: Order): Status[] { return NEXT[o.kind][o.status] ?? []; }
  // Ikki xodim bir vaqtda bossa ham holat faqat bir marta o'zgaradi
  move(o: Order, to: Status) {
    return this.next(o).includes(to) && Number(this.run('UPDATE orders SET status=? WHERE id=? AND status=?', to, o.id, o.status).changes) > 0;
  }
  unsent() { return this.many<Order>('SELECT * FROM orders WHERE notified=0 AND created>? ORDER BY id', Date.now() - 864e5).map(this.parse); }
  markSent(id: number) { this.run('UPDATE orders SET notified=1 WHERE id=?', id); }
  stats(since: number) {
    return this.many<Stat>(`SELECT brand, kind, COUNT(*) n, SUM(total) sum FROM orders
      WHERE created>=? AND status<>'cancelled' GROUP BY brand, kind`, since);
  }
  daily(since: number) {
    return this.many<Daily>(`SELECT date((created+18000000)/1000,'unixepoch') day, brand, SUM(kind='order') orders, SUM(kind='booking') bookings, SUM(total) sum
      FROM orders WHERE created>=? AND status<>'cancelled' GROUP BY day, brand ORDER BY day DESC, brand`, since);
  }
  /** Eng ko'p sotilgan 10 ta taom. */
  top(since: number) {
    const all = new Map<string, { brand: BrandKey; name: string; n: number; sum: number }>();
    for (const o of this.many<Order>("SELECT * FROM orders WHERE created>=? AND kind='order' AND status<>'cancelled'", since).map(this.parse)) {
      if (o.kind !== 'order') continue;
      for (const l of o.data.lines) {
        const key = `${o.brand}:${l.name}`, x = all.get(key) ?? { brand: o.brand, name: l.name, n: 0, sum: 0 };
        all.set(key, { ...x, n: x.n + l.n, sum: x.sum + l.n * l.price });
      }
    }
    return [...all.values()].sort((a, b) => b.n - a.n).slice(0, 10);
  }

  private seed() {
    if (this.get('seeded')) return;
    for (const brand of Object.keys(SAMPLE_MENU) as BrandKey[]) {
      const list = SAMPLE_MENU[brand], cats = [...new Set(list.map((x) => x[0]))];
      for (const [cat, name, descr, price, art] of list) {
        this.addItem({ brand, cat, name, descr, price, art, sample: 1, sort: (cats.indexOf(cat) + 1) * 10 });
      }
    }
    this.set('seeded', 1);
  }
}
