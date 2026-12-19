import { HttpException, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { AuthService } from '../auth/auth.service.js';
import { BRANDS, isBrand, type BrandKey } from '../common/brands.js';
import { env } from '../common/env.js';
import { dayStart, esc, money, phone, prettyDate, prettyPhone, slots, today } from '../common/util.js';
import { DbService } from '../db/db.service.js';
import { STATUS, type ItemField, type Order, type Status } from '../db/types.js';
import { OrdersService } from '../orders/orders.service.js';
import { offline, TelegramClient, TelegramError, type Button, type Callback, type Markup, type Message, type Update } from './telegram.client.js';

type AskField = Extract<ItemField, 'name' | 'descr' | 'price' | 'photo'>;
interface Booking { kind: 'booking'; brand: BrandKey; date?: string; time?: string; guests?: number }
type State = Booking
  | { kind: 'code' }
  | { kind: 'add'; brand: BrandKey }
  | { kind: 'edit'; field: AskField; id: string };

const btn = (text: string, callback_data: string): Button => ({ text, callback_data });
const kb = (rows: Button[][]): Markup => ({ inline_keyboard: rows });
const chunk = <T>(a: T[], n: number): T[][] => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
/** Telegram 4096 belgidan uzun xabarni olmaydi: sig'magani o'rniga nechta qolgani yoziladi. */
const clip = (parts: string[], sep: string, max = 3400) => {
  let out = parts[0] ?? '';
  for (let i = 1; i < parts.length; i++) {
    if (out.length + sep.length + parts[i].length > max) return `${out}${sep}… yana ${parts.length - i} ta`;
    out += sep + parts[i];
  }
  return out;
};
const msgOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

const ASK: Record<AskField, string> = {
  price: 'Yangi narxni so‘mda yozing, masalan 35000',
  name: 'Yangi nomini yozing',
  descr: 'Yangi tavsifini yozing',
  photo: 'Taom rasmini yuboring (rasm sifatida, fayl emas)',
};
const ADD = 'yangi taomni 4 qatorda yozing (kategoriya, nomi, narxi, tavsifi):\n\nSalatlar\nGrek salati\n25000\nBrinza, zaytun, pomidor';
const ACTION: Partial<Record<Status, string>> = { accepted: '✅ Qabul qilish', cancelled: '❌ Bekor qilish', ready: '🍽 Tayyor', done: '🏁 Yakunlash' };
const MAX_PRICE = 1e8;

@Injectable()
export class BotService implements OnApplicationBootstrap, OnApplicationShutdown {
  username: string | null = null;
  private readonly log = new Logger('Bot');
  private readonly state = new Map<number, State>(); // suhbat bosqichlari
  private readonly webApps = !!env.publicUrl?.startsWith('https://');
  private readonly warned = new Set<number>(); // yuborilmagan buyurtma haqida bir marta yoziladi
  private running = false;
  private queue: Promise<void> = Promise.resolve();
  private timer?: NodeJS.Timeout;

  constructor(private readonly db: DbService, private readonly orders: OrdersService, private readonly tg: TelegramClient, private readonly auth: AuthService) {}

  onApplicationBootstrap() {
    if (!env.botToken) return this.log.warn('BOT_TOKEN yo‘q: faqat sayt ishlaydi (.env faylini to‘ldiring)');
    if (!this.webApps) this.log.warn('PUBLIC_URL https emas: botda "Menyu va buyurtma" tugmasi chiqmaydi');
    for (const b of Object.values(BRANDS)) if (!this.staffChat(b.key)) this.log.warn(`${b.name}: ORDERS_CHAT yo‘q, ${env.admins.length ? 'buyurtmalar adminga yuboriladi' : 'buyurtmalar faqat admin panelda ko‘rinadi'}`);
    this.running = true;
    void this.poll();
  }

  onApplicationShutdown() {
    this.running = false;
    clearInterval(this.timer);
  }

  private isAdmin = (id?: number) => id !== undefined && env.admins.includes(id);
  /** Guruh "superguruh"ga aylansa, ID si o'zgaradi: yangisi eslab qolinadi. */
  private staffChat = (b: BrandKey) => { const id = env.staffChats[b] ?? env.staffChats.all; return id && (this.db.get('moved:' + id) ?? id); };

  private async poll() {
    while (this.running && !this.username) {
      try {
        this.username = (await this.tg.call<{ username: string }>('getMe')).username;
      } catch (e) {
        if (e instanceof TelegramError && (e.code === 401 || e.code === 404)) return this.log.error('BOT_TOKEN noto‘g‘ri. Bot ishga tushmadi.');
        this.log.error(`Telegramga ulanib bo‘lmadi, 5 soniyadan keyin qayta urinamiz: ${msgOf(e)}`);
        await wait(5);
      }
    }
    if (!this.running) return;
    this.log.log(`Bot ishlayapti: https://t.me/${this.username}`);
    this.tg.call('setMyCommands', { commands: [{ command: 'start', description: 'Kafelar' }, { command: 'parol', description: 'Sayt uchun kirish kodi' }, { command: 'cancel', description: 'Bekor qilish' }] }).catch(() => {});
    this.timer = setInterval(() => this.flush(), 30_000);
    void this.flush();
    let offset = Number(this.db.get('offset') ?? 0);
    let lost = 0; // ketma-ket uzilishlar
    while (this.running) {
      try {
        const updates = await this.tg.call<Update[]>('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] });
        if (!this.running) return;
        if (lost >= 3) this.log.log('Telegram bilan aloqa tiklandi');
        lost = 0;
        for (const u of updates) {
          offset = u.update_id + 1;
          this.db.set('offset', offset);
          await this.handle(u);
        }
      } catch (e) {
        if (!this.running) return;
        // Bir-ikki uzilish odatiy hol: bot o'zi qayta ulanadi, faqat cho'zilsa yoziladi
        const why = offline(e);
        if (!why) this.log.error(msgOf(e));
        else if (++lost === 3) this.log.warn(`Telegram bilan aloqa yo‘q (${why}). Internetni tekshiring, bot o‘zi qayta ulanadi`);
        await wait((e instanceof TelegramError && e.retryAfter) || 3);
      }
    }
  }

  private async handle(u: Update) {
    try {
      if (u.message) await this.onMessage(u.message);
      else if (u.callback_query) await this.onCallback(u.callback_query);
    } catch (e) { this.log.error(msgOf(e)); }
  }

  /* ───── Buyurtmalarni yuborish ───── */

  async created(o: Order) {
    if (!env.botToken) return this.log.warn(`№${o.id} (${o.brand}) saqlandi, lekin bot ulanmagan: xabar yuborilmadi`);
    await this.changed(o);
    await this.flush();
  }

  /** Holat o'zgarganda mijozga xabar beradi. */
  async changed(o: Order) {
    if (env.botToken && o.chat_id) await this.tg.send(o.chat_id, this.clientText(o)).catch((e) => this.log.error(msgOf(e)));
  }

  // Navbat bilan ishlaydi, shunda bitta buyurtma ikki marta yuborilmaydi. Yuborilmaganiga 30 soniyada qayta urinadi
  private flush() {
    return (this.queue = this.queue.then(async () => {
      for (const o of this.db.unsent()) {
        const chat = this.staffChat(o.brand);
        if (!chat) { await this.toAdmins(o); continue; }
        const send = (to: string) => this.tg.send(to, this.staffText(o), this.staffKb(o));
        try {
          await send(chat).catch((e) => {
            if (!(e instanceof TelegramError && e.movedTo)) throw e;
            const to = String(e.movedTo);
            for (const id of new Set([env.staffChats[o.brand] ?? env.staffChats.all, chat])) this.db.set('moved:' + id, to);
            return send(to);
          });
          this.db.markSent(o.id);
        } catch (e) { this.log.error(`№${o.id} guruhga yuborilmadi, qayta urinamiz: ${msgOf(e)}`); }
      }
    }).catch((e) => this.log.error(msgOf(e))));
  }

  /** Guruh sozlanmagan: buyurtma adminlarning o'ziga boradi. Bittasiga yetsa ham yuborilgan hisoblanadi. */
  private async toAdmins(o: Order) {
    let sent = false, why = 'ORDERS_CHAT ham, ADMIN_IDS ham yozilmagan';
    for (const id of env.admins) {
      try { await this.tg.send(id, this.staffText(o), this.staffKb(o)); sent = true; } catch (e) { why = `admin botga /start yozmagan bo‘lishi mumkin (${msgOf(e)})`; }
    }
    if (sent) return this.db.markSent(o.id);
    if (!this.warned.has(o.id)) this.log.error(`№${o.id} Telegramga yuborilmadi: ${why}. Buyurtma admin panelda turibdi.`);
    this.warned.add(o.id);
  }

  private details(o: Order) {
    if (o.kind === 'booking') return `📅 ${prettyDate(o.data.date)}, soat ${o.data.time}\n👥 ${o.data.guests} kishi`;
    const { fee, km } = o.data;
    return clip(o.data.lines.map((l) => `${l.n} × ${esc(l.name)}: ${money(l.price * l.n)}`), '\n', 2400)
      + (fee === undefined ? '' : `\nYetkazish (${km} km): ${fee ? money(fee) : 'bepul'}`) + `\n<b>Jami: ${money(o.total)}</b>`;
  }

  private staffText(o: Order, by?: string) {
    const b = BRANDS[o.brand];
    const lines = [
      `${b.dot} <b>${b.name}: ${o.kind === 'booking' ? 'stol band qilish' : 'buyurtma'} №${o.id}</b>`,
      `Holati: <b>${STATUS[o.status]}</b>${by ? ` (${esc(by)})` : ''}`,
      '', this.details(o), '',
      `👤 ${esc(o.name)}`, `📞 ${o.phone}`,
    ];
    if (o.kind === 'order') {
      lines.push(o.data.type === 'delivery' ? `🛵 Yetkazish: ${esc(o.data.address) || 'xaritadagi nuqta'}` : '🏃 O‘zi olib ketadi');
      const g = o.data.geo;
      if (g) lines.push(`📍 <a href="https://www.google.com/maps?q=${g.lat},${g.lng}">Google xarita</a> | <a href="https://yandex.uz/maps/?pt=${g.lng},${g.lat}&amp;z=17">Yandex xarita</a>`);
      lines.push(`💳 ${o.data.pay === 'card' ? 'Karta' : 'Naqd'}`);
    }
    if (o.data.comment) lines.push(`💬 ${esc(o.data.comment)}`);
    return lines.join('\n');
  }

  private staffKb = (o: Order) => kb(chunk(this.db.next(o).map((s) => btn(ACTION[s]!, `o:${o.id}:${s}`)), 2));

  private clientText(o: Order) {
    const b = BRANDS[o.brand];
    const say: Record<Status, string> = {
      new: 'Yubordik. Kafe tasdiqlashini kuting.',
      accepted: o.kind === 'booking' ? 'Stolingiz band qilindi. Kutib qolamiz!' : 'Qabul qilindi, oshxona tayyorlayapti.',
      ready: o.kind === 'order' && o.data.type === 'delivery' ? 'Tayyor, kuryer yo‘lga chiqadi.' : 'Tayyor, olib ketishingiz mumkin.',
      done: 'Yakunlandi. Rahmat, yana kutamiz!',
      cancelled: 'Afsuski, bekor qilindi.' + (b.phone ? ` Savol bo‘lsa: ${prettyPhone(b.phone)}` : ''),
    };
    return `${b.dot} <b>${b.name}: ${o.kind === 'booking' ? 'Stol band qilish' : 'Buyurtma'} №${o.id}</b>\n${say[o.status]}\n\n${this.details(o)}`;
  }

  /* ───── Mijoz menyulari ───── */

  private home(chat: number) {
    return this.tg.send(chat, '<b>Assalomu alaykum!</b>\nUchta kafe, bitta bot. Qaysi birini tanlaysiz?', kb([
      ...Object.values(BRANDS).map((b) => [btn(`${b.dot} ${b.name}${this.db.accepting(b.key) ? '' : ' (hozircha yopiq)'}`, 'b:' + b.key)]),
      [btn('📋 Buyurtmalarim', 'my')],
    ]));
  }

  private async brandCard(chat: number, key: BrandKey) {
    const b = BRANDS[key], open = this.db.accepting(key);
    const info = [
      `📍 ${esc(b.address)}`,
      b.hours && `🕘 ${b.hours[0]}:00 dan ${b.hours[1]}:00 gacha`,
      b.phone && `📞 ${prettyPhone(b.phone)}`,
    ].filter(Boolean).join('\n');
    const caption = `<b>${esc(b.title)}</b>\n${esc(b.about)}\n\n${info}${open ? '' : `\n\n<b>${esc(b.closedNote)}</b>`}`;
    const rows: Button[][] = [];
    if (this.webApps) rows.push([{ text: open ? '🍽 Menyu va buyurtma' : '🍽 Menyuni ko‘rish', web_app: { url: `${env.publicUrl}/${key}` } }]);
    rows.push([btn('📖 Narxlar', 'm:' + key), ...(open ? [btn('🪑 Stol band qilish', 'bk:' + key)] : [])]);
    rows.push([
      ...(b.map ? [{ text: '🗺 Xarita', url: b.map }] : []),
      { text: 'Instagram', url: 'https://instagram.com/' + b.instagram },
      ...(b.telegram ? [{ text: 'Telegram', url: 'https://t.me/' + b.telegram }] : []),
    ]);
    rows.push([btn('⬅️ Kafelar', 'home')]);

    const cached = this.db.get('banner2:' + key);
    if (cached) {
      try {
        await this.tg.call('sendPhoto', { chat_id: chat, photo: cached, caption, parse_mode: 'HTML', reply_markup: kb(rows) });
        return;
      } catch { /* file_id eskirgan bo'lsa qaytadan yuklaymiz */ }
    }
    try {
      const f = new FormData();
      f.set('chat_id', String(chat));
      f.set('caption', caption);
      f.set('parse_mode', 'HTML');
      f.set('reply_markup', JSON.stringify(kb(rows)));
      f.set('photo', new Blob([await readFile(path.join(env.bannersDir, key + '.jpg'))]), key + '.jpg');
      const m = await this.tg.call<Message>('sendPhoto', f);
      const id = m.photo?.at(-1)?.file_id;
      if (id) this.db.set('banner2:' + key, id);
    } catch (e) {
      this.log.error(`Banner yuborilmadi: ${msgOf(e)}`);
      await this.tg.send(chat, caption, kb(rows));
    }
  }

  private menu(chat: number, msg: Message, key: BrandKey, i: number) {
    const cats = this.db.cats(key), cat = cats[i] ?? cats[0];
    const items = this.db.items(key).filter((x) => x.cat === cat);
    const text = `<b>${BRANDS[key].name}: ${esc(cat ?? 'menyu bo‘sh')}</b>\n\n`
      + clip(items.map((x) => `${x.stop ? `<s>${esc(x.name)}</s> (tugagan)` : `<b>${esc(x.name)}</b>: ${money(x.price)}`}${x.descr ? `\n<i>${esc(x.descr)}</i>` : ''}`), '\n\n')
      + (items.some((x) => x.sample) ? '\n\nNamuna menyu: narxlar hali tasdiqlanmagan.' : '');
    const rows = chunk(cats.map((c, n) => btn(c === cat ? `• ${c}` : c, `m:${key}:${n}`)), 2);
    if (this.webApps && this.db.accepting(key)) rows.push([{ text: '🛒 Buyurtma berish', web_app: { url: `${env.publicUrl}/${key}` } }]);
    rows.push([btn('⬅️ Orqaga', 'b:' + key)]);
    return this.tg.show(chat, msg, text, kb(rows));
  }

  private async bookStep(chat: number, msg: Message | undefined, s: Booking) {
    const b = BRANDS[s.brand], t = `🪑 <b>${b.name}: stol band qilish</b>\n`;
    if (!s.date) {
      const days = [0, 1, 2, 3, 4, 5, 6].filter((n) => slots(b, today(n)).length).slice(0, 6);
      return this.tg.show(chat, msg, t + 'Qaysi kunga?', kb([
        ...chunk(days.map((n) => btn(n === 0 ? 'Bugun' : n === 1 ? 'Ertaga' : prettyDate(today(n)), 'bd:' + today(n))), 3),
        [btn('⬅️ Orqaga', 'b:' + s.brand)],
      ]));
    }
    if (!s.time) return this.tg.show(chat, msg, `${t}${prettyDate(s.date)}. Soat nechada?`, kb(chunk(slots(b, s.date).map((x) => btn(x, 'bt:' + x)), 4)));
    if (!s.guests) return this.tg.show(chat, msg, `${t}${prettyDate(s.date)}, ${s.time}. Necha kishi?`, kb(chunk([1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map((n) => btn(String(n), 'bg:' + n)), 5)));
    await this.tg.send(chat, `${t}${prettyDate(s.date)}, ${s.time}, ${s.guests} kishi.\n\nTelefon raqamingizni yuboring:`, {
      keyboard: [[{ text: '📞 Raqamimni yuborish', request_contact: true }], [{ text: 'Bekor qilish' }]],
      resize_keyboard: true, one_time_keyboard: true,
    });
  }

  /* ───── Admin ───── */

  private adminHome(chat: number, msg?: Message) {
    return this.tg.show(chat, msg, '<b>Boshqaruv</b>\nKafeni tanlang:', kb([
      ...Object.values(BRANDS).map((b) => [btn(`${b.dot} ${b.name}`, 'a:' + b.key)]), [btn('📊 Bugungi hisobot', 'a!stat')],
      ...(this.webApps ? [[{ text: '🖥 Admin panelni ochish', web_app: { url: `${env.publicUrl}/admin` } }]] : []),
    ]));
  }

  private adminBrand(chat: number, msg: Message, key: BrandKey) {
    const open = this.db.accepting(key);
    return this.tg.show(chat, msg, `<b>${BRANDS[key].name}</b>\nBuyurtma qabul qilish: <b>${open ? 'yoqilgan' : 'o‘chirilgan'}</b>`, kb([
      [btn(open ? '⏸ Buyurtmani to‘xtatish' : '▶️ Buyurtmani yoqish', 'a!open:' + key)],
      ...chunk(this.db.cats(key).map((c, n) => btn(c, `ac:${key}:${n}`)), 2),
      [btn('➕ Taom qo‘shish', 'a!add:' + key)], [btn('⬅️ Orqaga', 'a!home')],
    ]));
  }

  private adminItem(chat: number, msg: Message | undefined, id: string) {
    const x = this.db.item(id);
    if (!x) return this.adminHome(chat, msg);
    return this.tg.show(chat, msg, `<b>${esc(x.name)}</b>\n${esc(x.descr)}\n\n${money(x.price)}${x.sample ? ' (namuna)' : ''}\n${x.stop ? '⛔️ Tugagan' : '✅ Bor'}, rasm: ${x.photo ? 'bor' : 'chizilgan'}`, kb([
      [btn(x.stop ? '✅ Bor deb belgilash' : '⛔️ Tugadi', 'i!stop:' + id)],
      [btn('💵 Narx', 'i!price:' + id), btn('📷 Rasm', 'i!photo:' + id)],
      [btn('✏️ Nomi', 'i!name:' + id), btn('📝 Tavsifi', 'i!descr:' + id)],
      [btn('🗑 O‘chirish', 'i!del:' + id)], [btn('⬅️ Orqaga', 'a:' + x.brand)],
    ]));
  }

  private async adminInput(m: Message, s: Exclude<State, Booking | { kind: 'code' }>) {
    const chat = m.chat.id, text = (m.text ?? '').trim();
    if (s.kind === 'add') {
      const p = text.split('\n').map((x) => x.trim()).filter(Boolean);
      const price = Number((p[2] ?? '').replace(/\D/g, ''));
      if (p.length < 3 || !price || price > MAX_PRICE) return this.tg.send(chat, 'Format to‘g‘ri kelmadi: ' + ADD);
      this.state.delete(chat);
      return this.adminItem(chat, undefined, this.db.addItem({
        brand: s.brand, cat: p[0].slice(0, 40), name: p[1].slice(0, 60), price, descr: (p[3] ?? '').slice(0, 150),
      }));
    }
    const item = this.db.item(s.id);
    if (!item) { this.state.delete(chat); return this.adminHome(chat); }
    if (s.field === 'photo') {
      const id = m.photo?.at(-1)?.file_id;
      if (!id) return this.tg.send(chat, ASK.photo);
      await this.db.setPhoto(item, await this.tg.download(id));
    } else if (s.field === 'price') {
      const n = Number(text.replace(/\D/g, ''));
      if (!n || n > MAX_PRICE) return this.tg.send(chat, ASK.price);
      this.db.setItem(item.id, 'price', n);
    } else {
      if (!text) return this.tg.send(chat, ASK[s.field]);
      this.db.setItem(item.id, s.field, text.slice(0, s.field === 'name' ? 60 : 150));
    }
    this.state.delete(chat);
    return this.adminItem(chat, undefined, item.id);
  }

  private async adminCallback(msg: Message, cmd: string, a: string, n: string) {
    const chat = msg.chat.id;
    if (cmd === 'a!home') return this.adminHome(chat, msg);
    if (cmd === 'a!stat') {
      const rows = this.db.stats(dayStart());
      const text = Object.values(BRANDS).map((b) => {
        const of = (kind: Order['kind']) => rows.find((r) => r.brand === b.key && r.kind === kind);
        return `${b.dot} <b>${b.name}</b>\nBuyurtma: ${of('order')?.n ?? 0} ta, ${money(of('order')?.sum ?? 0)}\nStol: ${of('booking')?.n ?? 0} ta`;
      }).join('\n\n');
      return this.tg.show(chat, msg, `<b>Bugun</b>\n\n${text}`, kb([[btn('⬅️ Orqaga', 'a!home')]]));
    }
    if (isBrand(a)) {
      if (cmd === 'a') { this.state.delete(chat); return this.adminBrand(chat, msg, a); }
      if (cmd === 'a!open') { this.db.setAccepting(a, !this.db.accepting(a)); return this.adminBrand(chat, msg, a); }
      if (cmd === 'a!add') {
        this.state.set(chat, { kind: 'add', brand: a });
        return this.tg.send(chat, `<b>${BRANDS[a].name}</b>: ${ADD}`);
      }
      if (cmd === 'ac') {
        const cat = this.db.cats(a)[Number(n)];
        return this.tg.show(chat, msg, `<b>${BRANDS[a].name}: ${esc(cat)}</b>`, kb([
          ...this.db.items(a).filter((x) => x.cat === cat).map((x) => [btn(`${x.stop ? '⛔️ ' : ''}${x.name}: ${money(x.price)}`, 'i:' + x.id)]),
          [btn('⬅️ Orqaga', 'a:' + a)],
        ]));
      }
      return;
    }
    const item = this.db.item(a);
    if (cmd === 'i') return this.adminItem(chat, msg, a);
    if (!item) return;
    if (cmd === 'i!stop') { this.db.setItem(a, 'stop', item.stop ? 0 : 1); return this.adminItem(chat, msg, a); }
    if (cmd === 'i!del') return this.tg.show(chat, msg, `<b>${esc(item.name)}</b> o‘chirilsinmi?`, kb([[btn('Ha, o‘chirish', 'i!yes:' + a), btn('Yo‘q', 'i:' + a)]]));
    if (cmd === 'i!yes') { this.db.delItem(a); return this.adminBrand(chat, msg, item.brand); }
    const field = cmd.slice(2) as AskField;
    if (Object.hasOwn(ASK, field)) {
      this.state.set(chat, { kind: 'edit', field, id: a });
      return this.tg.send(chat, `<b>${esc(item.name)}</b>\n${ASK[field]}`);
    }
  }

  /* ───── Kelgan xabarlar ───── */

  private async onMessage(m: Message): Promise<unknown> {
    const chat = m.chat.id, text = m.text ?? '';
    if (/^\/id\b/.test(text)) return this.tg.send(chat, `ID: <code>${chat}</code>`);
    if (m.chat.type !== 'private') {
      if (!/^\/start\b/.test(text)) return;
      const mine = Object.values(BRANDS).filter((b) => this.staffChat(b.key) === String(chat)).map((b) => b.name);
      return this.tg.send(chat, mine.length ? `✅ Buyurtmalar shu guruhga keladi: ${mine.join(', ')}` : `Bu guruh hali ulanmagan. .env faylidagi ORDERS_CHAT ga shu raqamni yozing: <code>${chat}</code>`);
    }
    if (text === '/parol' || text === '/start kod') {
      this.state.set(chat, { kind: 'code' });
      return this.tg.send(chat, '<b>Saytga kirish kodi</b>\nRaqam sizniki ekanini tasdiqlash uchun pastdagi tugmani bosing.', {
        keyboard: [[{ text: '📞 Raqamimni yuborish', request_contact: true }], [{ text: 'Bekor qilish' }]], resize_keyboard: true, one_time_keyboard: true,
      });
    }
    if (text.startsWith('/start')) {
      this.state.delete(chat);
      const arg = text.split(' ')[1] ?? '';
      if (arg.startsWith('o_')) {
        const o = this.db.orderByToken(arg.slice(2));
        if (o && (this.db.bindChat(o.id, chat) || o.chat_id === chat)) {
          return this.tg.send(chat, `${this.clientText(o)}\n\nHolati: <b>${STATUS[o.status]}</b>. O‘zgarsa, shu yerga yozamiz.`);
        }
      }
      const key = (Object.keys(BRANDS) as BrandKey[]).find((k) => arg.includes(k));
      return key ? this.brandCard(chat, key) : this.home(chat);
    }
    if (text === '/admin') {
      this.state.delete(chat);
      return this.isAdmin(m.from?.id) ? this.adminHome(chat) : this.tg.send(chat, `Bu bo‘lim faqat adminlar uchun. Sizning ID: <code>${m.from?.id}</code>`);
    }
    if (text === 'Bekor qilish' || text === '/cancel') {
      this.state.delete(chat);
      await this.tg.send(chat, 'Bekor qilindi.', { remove_keyboard: true });
      return this.home(chat);
    }
    const s = this.state.get(chat);
    if (s?.kind === 'code') return this.sendCode(m);
    if (s && s.kind !== 'booking') return this.isAdmin(m.from?.id) ? this.adminInput(m, s) : this.home(chat);
    if (s?.guests) {
      const name = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ');
      let o: Order;
      try {
        o = this.orders.createBooking({ ...s, name: name.length > 1 ? name : 'Mehmon', phone: m.contact?.phone_number ?? text }, chat, this.db.userByTg(chat)?.id ?? null);
      } catch (e) {
        if (!(e instanceof HttpException)) throw e;
        await this.tg.send(chat, e.message);
        if (!phone(m.contact?.phone_number ?? text)) return; // faqat raqam xato: qayta yozadi
        // Vaqt o'tib ketgan yoki kafe yopilgan: raqam emas, kun va soat qaytadan so'raladi
        if (!this.db.accepting(s.brand)) { this.state.delete(chat); return this.home(chat); }
        const again: Booking = { kind: 'booking', brand: s.brand };
        this.state.set(chat, again);
        return this.bookStep(chat, undefined, again);
      }
      this.state.delete(chat);
      await this.tg.send(chat, 'Rahmat!', { remove_keyboard: true });
      return this.created(o);
    }
    return this.home(chat);
  }

  /** Kod faqat o'z raqamini yuborgan odamga beriladi: birovning kontaktini uzatish o'tmaydi. */
  private async sendCode(m: Message) {
    const chat = m.chat.id, from = m.from!;
    if (!m.contact || m.contact.user_id !== from.id) return this.tg.send(chat, 'Pastdagi «Raqamimni yuborish» tugmasini bosing. Faqat o‘z raqamingiz qabul qilinadi.');
    this.state.delete(chat);
    const tel = phone(m.contact.phone_number);
    if (!tel) return this.tg.send(chat, 'Faqat O‘zbekiston raqami (+998) bilan kirish mumkin.', { remove_keyboard: true });
    const { code, minutes } = this.auth.issueCode(tel, from.id, [from.first_name, from.last_name].filter(Boolean).join(' '));
    return this.tg.send(chat, `Raqam: ${prettyPhone(tel)}\nKod: <code>${code}</code>\n\nUni saytga yozing va yangi parol qo‘ying. Kod ${minutes} daqiqa ishlaydi.\n<b>Kodni hech kimga aytmang</b>, kafe xodimlari uni so‘ramaydi.`, { remove_keyboard: true });
  }

  private async onCallback(c: Callback) {
    let toast: string | undefined;
    try { toast = await this.route(c); }
    finally { await this.tg.call('answerCallbackQuery', { callback_query_id: c.id, text: toast }).catch(() => {}); }
  }

  /** Qaytgan matn tugma ustida kichik bildirishnoma bo'lib chiqadi. */
  private async route(c: Callback): Promise<string | undefined> {
    const msg = c.message;
    if (!msg) return;
    const chat = msg.chat.id, data = c.data ?? '', [cmd, a = '', n = ''] = data.split(':');

    if (cmd === 'o') {
      const o = this.db.order(Number(a));
      if (!o || !(String(chat) === this.staffChat(o.brand) || this.isAdmin(c.from.id))) return;
      const moved = this.db.move(o, n as Status), fresh = this.db.order(o.id)!;
      await this.tg.show(chat, msg, this.staffText(fresh, moved ? c.from.first_name : undefined), this.staffKb(fresh));
      if (!moved) return 'Holat allaqachon o‘zgargan';
      return void (await this.changed(fresh));
    }
    if (cmd === 'home') return void (await this.home(chat));
    if (cmd === 'my') {
      const list = this.db.ordersOf(chat).map((o) => `${this.clientText(o)}\nHolati: <b>${STATUS[o.status]}</b>`);
      return void (await this.tg.send(chat, clip(list, '\n\n') || 'Hali buyurtma yo‘q.', kb([[btn('⬅️ Kafelar', 'home')]])));
    }
    if (isBrand(a)) {
      if (cmd === 'b') { this.state.delete(chat); return void (await this.brandCard(chat, a)); }
      if (cmd === 'm') return void (await this.menu(chat, msg, a, Number(n)));
      if (cmd === 'bk') {
        if (!this.db.accepting(a)) return BRANDS[a].closedNote;
        const s: Booking = { kind: 'booking', brand: a };
        this.state.set(chat, s);
        return void (await this.bookStep(chat, msg, s));
      }
    }
    if (cmd === 'bd' || cmd === 'bt' || cmd === 'bg') {
      const s = this.state.get(chat);
      if (s?.kind !== 'booking') { await this.home(chat); return 'Qaytadan boshlang'; }
      const v = data.slice(3);
      if (cmd === 'bd') Object.assign(s, { date: v, time: undefined, guests: undefined });
      else if (cmd === 'bt') s.time = v;
      else s.guests = Number(v);
      return void (await this.bookStep(chat, msg, s));
    }
    if (this.isAdmin(c.from.id)) await this.adminCallback(msg, cmd, a, n);
  }
}
