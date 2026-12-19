// Haqiqiy serverni vaqtinchalik baza va soxta Telegram bilan ishga tushirib, asosiy yo'llarni tekshiradi.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const TOKEN = '1:TEST', STAFF = -100, MOVED = -100500, ADMIN = 7, GUEST = 42, API = 4791;
const base = `http://127.0.0.1:${API}`;
let child, tg, dir, log = '', updateId = 1, failStaff = false, movedStaff = false, cut = null;
const sent = [], updates = [];

const until = async (fn, what, tries = 100) => {
  for (let i = 0; i < tries; i++) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 50)); }
  throw new Error(`Kutilgan narsa bo‘lmadi: ${what}\n${log}`);
};
let ipn = 1, cookie = '';
const jar = (r) => r.headers.get('set-cookie')?.split(';')[0] ?? '';
const post = (url, body, ip = `8.8.8.${ipn++}`) => fetch(base + url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, cookie }, body: JSON.stringify(body) })
  .then(async (r) => ({ code: r.status, ...(await r.json()) }));
const data = () => fetch(base + '/api/data').then((r) => r.json());
const message = (from, text, more = {}) => updates.push({ update_id: updateId++, message: { message_id: 1, chat: { id: from, type: 'private' }, from: { id: from, first_name: 'Ali' }, text, ...more } });
const click = (from, d, chat = from) => updates.push({ update_id: updateId++, callback_query: { id: 'x', from: { id: from, first_name: 'Ali' }, data: d, message: { message_id: 5, text: 'eski', chat: { id: chat, type: 'private' } } } });
const next = (chat, re) => until(() => {
  const i = sent.findIndex((m) => String(m.chat_id) === String(chat) && re.test((m.text ?? '') + (m.caption ?? '')));
  return i >= 0 && sent.splice(i, 1)[0];
}, `${chat} ga ${re}`);
const signed = (id) => {
  const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Ali' }) });
  const str = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  p.set('hash', createHmac('sha256', createHmac('sha256', 'WebAppData').update(TOKEN).digest()).update(str).digest('hex'));
  return p;
};
const who = { name: 'Ali Valiyev', phone: '90 123 45 67' };

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'kafe-'));
  tg = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks), method = req.url.split('/').pop();
    if (cut?.(method, raw.toString())) return req.socket.destroy();
    const ok = (result) => res.end(JSON.stringify({ ok: true, result }));
    if (req.url.startsWith('/file/')) return res.end('JPEGDATA');
    if (method === 'getMe') return ok({ username: 'test_bot' });
    if (method === 'getFile') return ok({ file_path: 'a.jpg' });
    if (method === 'getUpdates') { await new Promise((r) => setTimeout(r, 20)); return ok(updates.splice(0)); }
    if (/multipart/.test(req.headers['content-type'])) {
      const field = (k) => raw.toString('utf8').match(new RegExp(`name="${k}"\\r\\n\\r\\n([\\s\\S]*?)\\r\\n--`))?.[1];
      sent.push({ method, chat_id: field('chat_id'), caption: field('caption'), reply_markup: JSON.parse(field('reply_markup')) });
      return ok({ message_id: 9, photo: [{ file_id: 'F' }] });
    }
    const b = JSON.parse(raw);
    if (failStaff && b.chat_id == STAFF) { failStaff = false; return res.end(JSON.stringify({ ok: false, error_code: 500, description: 'vaqtincha' })); }
    if (movedStaff && b.chat_id == STAFF) return res.end(JSON.stringify({ ok: false, error_code: 400, description: 'group chat was upgraded', parameters: { migrate_to_chat_id: MOVED } }));
    if (b.text?.length > 4096) return res.end(JSON.stringify({ ok: false, error_code: 400, description: 'message is too long' }));
    if (b.chat_id) sent.push({ method, ...b });
    ok({ message_id: 9 });
  });
  await new Promise((r) => tg.listen(0, '127.0.0.1', r));
  child = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.resolve(import.meta.dirname, '..'),
    env: { ...process.env, NO_ENV_FILE: '1', API_PORT: String(API), DATA_DIR: dir, BOT_TOKEN: TOKEN, TELEGRAM_API: `http://127.0.0.1:${tg.address().port}`, ADMIN_IDS: String(ADMIN), ORDERS_CHAT: String(STAFF), PUBLIC_URL: 'https://kafe.example', ADMIN_PASSWORD: 'sinov-parol' },
  });
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { log += d; });
  await until(() => data().then((d) => d.bot, () => null), "server ishga tushishi", 600);
  const r = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, password: 'sinov123' }) });
  assert.equal(r.status, 200, await r.text());
  cookie = jar(r);
});
after(async () => {
  child.kill();
  await new Promise((r) => (child.exitCode !== null || child.signalCode ? r() : child.once('exit', r)));
  tg.closeAllConnections(); tg.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 5 });
});

test('buyurtma: narx bazadan olinadi, xodim holatni o‘zgartiradi, mijoz xabar oladi', async () => {
  const [x, y] = (await data()).items.filter((i) => i.brand === 'naqsh');
  const r = await post('/api/order', { brand: 'naqsh', ...who, type: 'delivery', address: 'Termiz <b>1-uy</b>', items: [{ id: x.id, n: 2, price: 1 }, { id: y.id, n: 1 }] });
  assert.equal(r.code, 200, r.message);
  assert.equal(r.total, x.price * 2 + y.price);
  const m = await next(STAFF, new RegExp(`buyurtma №${r.id}`));
  assert.match(m.text, /&lt;b&gt;1-uy/);
  assert.match(m.text, /\+998901234567/);
  message(GUEST, `/start o_${r.token}`);
  await next(GUEST, /Holati: <b>Yangi/);
  click(99, `o:${r.id}:accepted`, STAFF);
  await next(GUEST, /oshxona tayyorlayapti/);
  click(99, `o:${r.id}:accepted`, STAFF); // ikkinchi marta bosilsa hech narsa o'zgarmaydi
  click(55, `o:${r.id}:ready`); // begona odam o'zgartira olmaydi
  click(99, `o:${r.id}:ready`, STAFF);
  await next(GUEST, /kuryer/);
  assert.equal(sent.filter((s) => s.chat_id === GUEST && /oshxona/.test(s.text)).length, 0);
  assert.equal((await (await fetch(`${base}/api/status/${r.token}`)).json()).status, 'ready');
});

test('noto‘g‘ri buyurtmalar rad etiladi', async () => {
  const items = (await data()).items, n = items.find((i) => i.brand === 'naqsh'), v = items.find((i) => i.brand === 'vohas'), g = items.find((i) => i.brand === 'gosht');
  const ok = { brand: 'naqsh', ...who, items: [{ id: n.id, n: 1 }] };
  const cases = [
    [{ ...ok, items: [] }, /Savat/], [{ ...ok, phone: '123' }, /Telefon/], [{ ...ok, name: '' }, /Ism/], [{ ...ok, brand: 'toString' }, /topilmadi/],
    [{ ...ok, items: [{ id: n.id, n: -5 }] }, /soni/], [{ ...ok, items: [{ id: g.id, n: 1 }] }, /yangilangan/], [{ ...ok, type: 'delivery' }, /manzil/],
    [{ ...ok, brand: 'vohas', items: [{ id: v.id, n: 1 }] }, /Tez orada/], [{ ...ok, brand: 'gosht', items: [{ id: g.id, n: 1 }], type: 'delivery', address: 'Termiz' }, /yetkazib/],
    [{ ...ok, items: [null] }, /yangilangan/],
  ];
  for (const [body, re] of cases) { const r = await post('/api/order', body); assert.equal(r.code, 400); assert.match(r.message, re); }
  const bk = { brand: 'naqsh', ...who, date: '2020-01-01', time: '19:00', guests: 2 };
  assert.equal((await post('/api/booking', bk)).code, 400);
});

test('ko‘p urinish cheklanadi, boshqa mijozga ta’sir qilmaydi', async () => {
  const codes = [];
  for (let i = 0; i < 32; i++) codes.push((await post('/api/order', {}, '9.9.9.9')).code);
  assert.deepEqual(codes.slice(29), [400, 429, 429]);
  assert.equal((await post('/api/order', {}, '9.9.9.8')).code, 400);
});

test('Telegram ichidan buyurtma: faqat to‘g‘ri imzo qabul qilinadi', async () => {
  const n = (await data()).items.find((i) => i.brand === 'naqsh');
  const p = signed(GUEST);
  const body = { brand: 'naqsh', ...who, items: [{ id: n.id, n: 1 }] };
  assert.equal((await post('/api/order', { ...body, initData: p.toString() })).linked, true);
  await next(GUEST, /Yubordik/);
  p.set('user', JSON.stringify({ id: 1 }));
  assert.equal((await post('/api/order', { ...body, initData: p.toString() })).linked, false);
});

test('botda stol band qilish', async () => {
  message(GUEST, '/start ig-gosht');
  const card = await next(GUEST, /Olovda/);
  assert.equal(card.reply_markup.inline_keyboard[0][0].web_app.url, 'https://kafe.example/gosht');
  click(GUEST, 'bk:gosht');
  const days = (await next(GUEST, /Qaysi kunga/)).reply_markup.inline_keyboard.flat();
  click(GUEST, days[1].callback_data);
  await next(GUEST, /Soat nechada/);
  click(GUEST, 'bt:19:00');
  await next(GUEST, /Necha kishi/);
  click(GUEST, 'bg:4');
  await next(GUEST, /Telefon raqamingizni/);
  message(GUEST, undefined, { contact: { phone_number: '998901112233' } });
  const m = await next(STAFF, /stol band qilish/);
  assert.match(m.text, /soat 19:00[\s\S]*4 kishi[\s\S]*\+998901112233/);
});

test('mijoz buyurtmalari: faqat o‘z kalitlari bo‘yicha, telefonsiz', async () => {
  const n = (await data()).items.find((i) => i.brand === 'naqsh');
  const a = await post('/api/order', { brand: 'naqsh', ...who, items: [{ id: n.id, n: 3 }] });
  const list = async (body) => (await fetch(base + '/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
  const mine = await list({ tokens: [a.token, a.token, 'yo‘q', 5] });
  assert.equal(mine.length, 1);
  assert.deepEqual([mine[0].id, mine[0].total, mine[0].lines[0].n], [a.id, n.price * 3, 3]);
  assert.doesNotMatch(JSON.stringify(mine), /901234567|Valiyev/);
  assert.deepEqual(await list({}), []);
});

test('admin: narx, rasm, stop, yangi taom, kafeni yoqish; begonaga yopiq', async () => {
  const it = (await data()).items.find((i) => i.brand === 'naqsh');
  click(GUEST, `i!stop:${it.id}`);
  message(GUEST, '/admin');
  await next(GUEST, /faqat adminlar/);
  assert.equal((await data()).items.find((i) => i.id === it.id).stop, 0);
  click(ADMIN, `i!price:${it.id}`); await next(ADMIN, /Yangi narxni/);
  message(ADMIN, '41 000'); await next(ADMIN, /41 000/);
  click(ADMIN, `i!photo:${it.id}`); await next(ADMIN, /rasmini/);
  message(ADMIN, undefined, { photo: [{ file_id: 'p' }] }); await next(ADMIN, /rasm: bor/);
  click(ADMIN, `i!stop:${it.id}`); await next(ADMIN, /Tugagan/);
  const now = (await data()).items.find((i) => i.id === it.id);
  assert.deepEqual([now.price, now.stop, now.sample], [41000, 1, 0]);
  assert.equal(await (await fetch(`${base}/photos/${now.photo}`)).text(), 'JPEGDATA');
  assert.match((await post('/api/order', { brand: 'naqsh', ...who, items: [{ id: it.id, n: 1 }] })).message, /tugagan/);
  click(ADMIN, 'a!add:gosht'); await next(ADMIN, /4 qatorda/);
  message(ADMIN, 'Salatlar\nGrek salati\n25000\nBrinza'); await next(ADMIN, /Grek salati/);
  assert.ok((await data()).items.some((i) => i.name === 'Grek salati' && i.brand === 'gosht'));
  click(ADMIN, 'a!open:vohas'); await next(ADMIN, /yoqilgan/);
  assert.equal((await data()).brands.find((b) => b.key === 'vohas').open, true);
  click(ADMIN, 'a!stat'); await next(ADMIN, /Bugun/);
});

test('joylashuv: kartadagi nuqta xodimga havola bo‘lib boradi, mijozlar ro‘yxatida ko‘rinmaydi', async () => {
  const n = (await data()).items.find((i) => i.brand === 'naqsh' && !i.stop);
  const body = { brand: 'naqsh', ...who, type: 'delivery', items: [{ id: n.id, n: 1 }] };
  const a = await post('/api/order', { ...body, geo: { lat: 37.2242123, lng: 67.2783 } });
  assert.equal(a.code, 200, a.message);
  assert.match((await next(STAFF, new RegExp(`№${a.id}<`))).text, /maps\?q=37\.22421,67\.2783/);
  const mine = await (await fetch(base + '/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tokens: [a.token] }) })).text();
  assert.doesNotMatch(mine, /37\.22/);
  // Kafe nuqtasi belgilanmagan: narx yo'q, lekin uzoq joy baribir rad etiladi
  const far = await post('/api/delivery', { brand: 'naqsh', geo: { lat: 37.6, lng: 67.2783 } });
  assert.deepEqual([far.far, far.fee, far.max], [true, undefined, 15]);
  assert.equal((await post('/api/delivery', { brand: 'naqsh', geo: { lat: 37.23, lng: 67.2783 } })).far, false);
  assert.match((await post('/api/order', { ...body, address: 'Boshqa shahar', geo: { lat: 37.6, lng: 67.2783 } })).message, /15 km gacha/);
  for (const geo of [{ lat: 'x', lng: 1 }, { lat: 100, lng: 1 }, null]) assert.match((await post('/api/order', { ...body, geo })).message, /manzil/);
});

test('admin panel: parolsiz yopiq; menyu, rasm, kafe, buyurtma va hisobot', async () => {
  const send = (url, body, cookie = '', type = 'application/json') => fetch(`${base}/api/admin/${url}`, {
    ...(body && { method: 'POST', body: Buffer.isBuffer(body) ? body : JSON.stringify(body) }), headers: { 'content-type': type, cookie, 'x-forwarded-for': '7.7.7.7' } });
  const it = (await data()).items.find((i) => i.brand === 'gosht');
  for (const [u, b] of [['orders'], ['menu'], ['stats'], ['items', { name: 'x' }], [`items/${it.id}`, { stop: true }], [`items/${it.id}/delete`, {}], ['brands/gosht', { open: false }], ['orders/1', { to: 'done' }], ['banners', { title: 'x' }]]) {
    assert.equal((await send(u, b)).status, 401, u);
    assert.equal((await send(u, b, `kafe_admin=${Date.now() + 1e6}.parol.${'a'.repeat(64)}`)).status, 401, u);
  }
  assert.equal((await send('login', { password: 'xato' })).status, 401);
  const res = await send('login', { password: 'sinov-parol' }), set = res.headers.get('set-cookie');
  assert.match(set, /HttpOnly; SameSite=Strict/);
  const c = set.split(';')[0], ok = async (u, b, t) => { const r = await send(u, b, c, t), j = await r.json(); assert.equal(r.status, 200, j.message); return j; };

  const made = await ok('items', { brand: 'gosht', cat: 'Yangi bo‘lim', name: 'Jigar kabob', price: 18000 });
  const edited = await ok(`items/${made.id}`, { cat: 'Olovda', name: 'Jigar', price: 19000, descr: 'Bir six' });
  assert.deepEqual([edited.cat, edited.name, edited.price, edited.sort], ['Olovda', 'Jigar', 19000, 10]);
  assert.equal((await send(`items/${made.id}`, { cat: 'Olovda', name: 'Jigar', price: -5 }, c)).status, 400);
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(50_000)]);
  const { photo } = await ok(`items/${made.id}/photo`, jpg, 'image/jpeg');
  assert.equal((await (await fetch(`${base}/photos/${photo}`)).arrayBuffer()).byteLength, jpg.length);
  assert.equal((await send(`items/${made.id}/photo`, Buffer.alloc(500), c, 'image/jpeg')).status, 400);
  await ok(`items/${made.id}/delete`, {});
  assert.ok(!(await data()).items.some((i) => i.id === made.id));

  // Bannerlar: muddati tugagani va o'chirilgani saytda ko'rinmaydi, taomniki o'z kafesiga bog'lanadi
  const shown = async () => (await data()).banners.map((x) => x.title);
  const promo = await ok('banners', { kind: 'aksiya', title: '2 ta shashlikka choy', brand: null, item: it.id, until: '2099-01-01' });
  assert.deepEqual([promo.brand, promo.item_id, promo.expired], ['gosht', it.id, false]);
  const old = await ok('banners', { kind: 'elon', title: 'Eski', brand: null, until: '2020-01-01' });
  assert.deepEqual([old.brand, old.expired, await shown()], [null, true, ['2 ta shashlikka choy']]);
  const pic = (await ok(`banners/${promo.id}/photo`, jpg, 'image/jpeg')).photo;
  assert.equal((await fetch(`${base}/photos/${pic}`)).status, 200);
  await ok(`banners/${old.id}`, { kind: 'elon', title: 'Yangilandi', brand: 'naqsh', until: '' });
  await ok(`banners/${promo.id}`, { active: false });
  assert.deepEqual(await shown(), ['Yangilandi']);
  await ok(`banners/${promo.id}/delete`, {}); await ok(`banners/${old.id}/delete`, {});
  assert.equal((await fetch(`${base}/photos/${pic}`)).status, 404);
  for (const x of [{ kind: 'x', title: 'Ab', brand: null }, { kind: 'elon', title: '', brand: null }, { kind: 'elon', title: 'Ab', brand: 'yo‘q' }, { kind: 'elon', title: 'Ab', brand: null, until: '2026-99-99' }]) assert.equal((await send('banners', x, c)).status, 400);

  const info = { address: 'Termiz markazi', phone: '90 111 22 33', from: '10', to: '24', map: '', delivery: true };
  await ok('brands/gosht', info);
  const g = (await data()).brands.find((b) => b.key === 'gosht');
  assert.deepEqual([g.phone, g.hours, g.delivery, g.title], ['+998901112233', [10, 24], true, 'Olovda tug‘ilgan lazzat']);
  assert.equal((await send('brands/gosht', { ...info, map: 'javascript:alert(1)' }, c)).status, 400);

  // Yetkazish narxi masofadan: 0,02 gradus kenglik ≈ 2,2 km, yo'l bilan 2,9 km
  const place = { ...info, geo: { lat: 37.22, lng: 67.27 }, base: '10 000', km: '1', per: '2000', max: '10', free: '500000' };
  await ok('brands/gosht', place);
  const fee = (lat, sum = 1000) => post('/api/delivery', { brand: 'gosht', geo: { lat, lng: 67.27 }, sum });
  const near = await fee(37.24);
  assert.deepEqual([near.km, near.fee, near.far], [2.9, 14000, false]);
  assert.equal((await fee(37.221)).fee, 10000);
  assert.equal((await fee(37.24, 500000)).fee, 0);
  assert.equal((await fee(37.5)).far, true);
  const far = { brand: 'gosht', ...who, type: 'delivery', items: [{ id: it.id, n: 2 }], geo: { lat: 37.5, lng: 67.27 } };
  assert.match((await post('/api/order', far)).message, /10 km gacha/);
  const sent1 = await post('/api/order', { ...far, geo: { lat: 37.24, lng: 67.27 }, fee: 1 });
  assert.equal(sent1.total, it.price * 2 + 14000);
  assert.match((await next(STAFF, new RegExp(`№${sent1.id}<`))).text, /Yetkazish \(2\.9 km\): 14 000 so‘m/);
  assert.equal((await send('brands/gosht', { ...place, per: '-5' }, c)).status, 400);
  await ok('brands/gosht', { ...place, base: '' });
  assert.equal((await fee(37.24)).fee, undefined);

  const full = await ok(`items/${it.id}`, { name: it.name, cat: it.cat, price: it.price, descr: it.descr, about: 'Mol go‘shti, piyoz, ziravor', weight: '250 g', kcal: '480', minutes: '' });
  assert.deepEqual([full.about, full.weight, full.kcal, full.minutes], ['Mol go‘shti, piyoz, ziravor', '250 g', 480, null]);

  const a = await post('/api/order', { brand: 'gosht', ...who, items: [{ id: it.id, n: 2 }] });
  message(GUEST, `/start o_${a.token}`); await next(GUEST, new RegExp(`№${a.id}<`));
  const row = (await ok('orders')).find((o) => o.id === a.id);
  assert.deepEqual([row.phone, row.next, row.token], ['+998901234567', ['accepted', 'cancelled'], undefined]);
  await ok(`orders/${a.id}`, { to: 'accepted' });
  await next(GUEST, /oshxona tayyorlayapti/);
  assert.equal((await send(`orders/${a.id}`, { to: 'done' }, c)).status, 409);
  const st = await ok('stats?days=7');
  assert.ok(st.top.some((x) => x.name === it.name && x.n >= 2) && st.daily[0].sum > 0);
});

test('ro‘yxatdan o‘tish va kirish: hisobsiz buyurtma yo‘q, parol bot orqali tiklanadi', async () => {
  const call = async (url, body = {}, c = '') => {
    const r = await fetch(`${base}/api/${url}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c, 'x-forwarded-for': '6.6.6.6' }, body: JSON.stringify(body) });
    return { code: r.status, cookie: jar(r), raw: r.headers.get('set-cookie'), ...(await r.json().then((j) => (Array.isArray(j) ? { list: j } : j))) };
  };
  const it = (await data()).items.find((i) => i.brand === 'naqsh' && !i.stop), order = { brand: 'naqsh', ...who, items: [{ id: it.id, n: 1 }] };
  assert.equal((await call('order', order)).code, 401);
  assert.equal((await call('order', order, 'kafe_kirish=soxta')).code, 401);
  assert.equal((await call('booking', { brand: 'naqsh', ...who, date: '2030-01-01', time: '19:00', guests: 2 })).code, 401);

  const me = { name: 'Lola', phone: '90 555 44 33', password: 'lola-123' };
  assert.equal((await call('auth/register', { ...me, password: '123' })).code, 400);
  const reg = await call('auth/register', me);
  assert.deepEqual([reg.code, reg.phone, reg.pass], [200, '+998905554433', undefined]);
  assert.match(reg.raw, /HttpOnly; SameSite=Lax/);
  assert.equal((await call('auth/register', { ...me, phone: '+998 90 555-44-33' })).code, 409);
  const a = await call('order', order, reg.cookie);
  assert.equal(a.code, 200);
  assert.deepEqual((await call('orders', {}, reg.cookie)).list.map((o) => o.id), [a.id]);
  assert.equal((await call('auth/name', { name: 'Lola Karimova' }, reg.cookie)).name, 'Lola Karimova');

  assert.equal((await call('auth/login', { ...me, password: 'xato-parol' })).code, 401);
  const log2 = await call('auth/login', me);
  assert.equal((await call('auth/me', {}, log2.cookie)).user.name, 'Lola Karimova');
  await call('auth/logout', {}, log2.cookie);
  assert.equal((await call('auth/me', {}, log2.cookie)).user, null);

  // Parolni tiklash: birovning kontakti o'tmaydi, kod bir marta ishlaydi, eski kirish yopiladi, Telegramdagi buyurtmalar qo'shiladi
  const tgOrder = await call('order', { ...order, initData: signed(GUEST).toString() });
  assert.equal(tgOrder.linked, true);
  message(GUEST, '/start kod'); await next(GUEST, /kirish kodi/);
  message(GUEST, undefined, { contact: { phone_number: '998905554433', user_id: 777 } }); await next(GUEST, /o‘z raqamingiz/);
  message(GUEST, undefined, { contact: { phone_number: '998905554433', user_id: GUEST } });
  const code = (await next(GUEST, /Kod:/)).text.match(/<code>(\d{6})/)[1];
  const fix = { phone: me.phone, password: 'yangi-parol', code };
  assert.equal((await call('auth/reset', { ...fix, code: code === '111111' ? '222222' : '111111' })).code, 400);
  const done = await call('auth/reset', fix);
  assert.deepEqual([done.code, done.telegram, done.name], [200, true, 'Lola Karimova']);
  assert.equal((await call('auth/reset', fix)).code, 400);
  assert.equal((await call('auth/me', {}, reg.cookie)).user, null);
  assert.equal((await call('auth/login', me)).code, 401);
  const ids = (await call('orders', {}, done.cookie)).list.map((o) => o.id);
  assert.ok(ids.includes(a.id) && ids.includes(tgOrder.id));
  assert.equal((await call('order', order, done.cookie)).linked, true);

  for (let i = 0; i < 8; i++) await call('auth/login', { ...me, password: 'xato-parol' });
  assert.equal((await call('auth/login', { ...me, password: 'yangi-parol' })).code, 429);
});

test('guruhga yuborilmagan buyurtma keyingi safar yetib boradi', async () => {
  const g = (await data()).items.find((i) => i.brand === 'gosht');
  const body = { brand: 'gosht', ...who, items: [{ id: g.id, n: 1 }] };
  failStaff = true;
  const a = await post('/api/order', body), b = await post('/api/order', body);
  await next(STAFF, new RegExp(`№${a.id}<`));
  await next(STAFF, new RegExp(`№${b.id}<`));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(sent.filter((m) => m.chat_id == STAFF && new RegExp(`№(${a.id}|${b.id})<`).test(m.text)).length, 0, 'takror yuborilmasin');
});

test('aloqa uzilib qayta yuborilgan buyurtma ikkilanmaydi, eski narxga buyurtma ochilmaydi', async () => {
  const it = (await data()).items.find((i) => i.brand === 'naqsh' && !i.stop);
  const body = { brand: 'naqsh', ...who, items: [{ id: it.id, n: 2 }], attempt: 'a1', seen: { sum: it.price * 2 } };
  const a = await post('/api/order', body), again = await post('/api/order', body);
  assert.deepEqual([a.code, again.id, again.token], [200, a.id, a.token]);
  assert.notEqual((await post('/api/order', { ...body, attempt: 'a2' })).id, a.id);
  assert.match((await post('/api/order', { ...body, attempt: 'a3', seen: { sum: 1 } })).message, /Narxlar yangilandi/);
  const geo = { lat: 37.2242, lng: 67.2783 };
  assert.match((await post('/api/order', { ...body, attempt: 'a4', type: 'delivery', geo, seen: { sum: it.price * 2, fee: 5 } })).message, /Yetkazish narxi yangilandi/);
});

test('bot: uzun menyu va uzun buyurtma ham yetib boradi, o‘tib ketgan kun qaytadan so‘raladi', async () => {
  const login = await fetch(`${base}/api/admin/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '7.7.7.8' }, body: JSON.stringify({ password: 'sinov-parol' }) });
  const c = jar(login), items = [];
  for (let i = 0; i < 60; i++) {
    const r = await fetch(`${base}/api/admin/items`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c }, body: JSON.stringify({ brand: 'vohas', cat: 'Uzun', name: `Taom ${i} ${'x'.repeat(48)}`, descr: 'y'.repeat(140), price: 1000 + i }) });
    items.push({ id: (await r.json()).id, n: 1 });
  }
  const at = new Set((await data()).items.filter((i) => i.brand === 'vohas').map((i) => i.cat)).size - 1;
  click(GUEST, `m:vohas:${at}`);
  assert.match((await next(GUEST, /Taom 0 /)).text, /… yana \d+ ta/);
  await fetch(`${base}/api/admin/brands/vohas`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c }, body: JSON.stringify({ open: true }) });
  const o = await post('/api/order', { brand: 'vohas', ...who, items });
  assert.equal(o.code, 200, o.message);
  assert.match((await next(STAFF, new RegExp(`№${o.id}<`))).text, /… yana \d+ ta[\s\S]*Jami/);

  click(GUEST, 'bk:gosht'); await next(GUEST, /Qaysi kunga/);
  click(GUEST, 'bd:2020-01-01'); await next(GUEST, /Soat nechada/);
  click(GUEST, 'bt:19:00'); await next(GUEST, /Necha kishi/);
  click(GUEST, 'bg:2'); await next(GUEST, /Telefon raqamingizni/);
  message(GUEST, '90 111 22 33'); await next(GUEST, /Sanani tanlang/); await next(GUEST, /Qaysi kunga/);
});

test('guruh superguruhga aylansa, buyurtmalar yangi ID ga boradi', async () => {
  const g = (await data()).items.find((i) => i.brand === 'gosht' && !i.stop), body = { brand: 'gosht', ...who, items: [{ id: g.id, n: 1 }] };
  message(99, '/start@test_bot', { chat: { id: STAFF, type: 'group' } }); await next(STAFF, /Buyurtmalar shu guruhga keladi/);
  message(99, '/start@test_bot', { chat: { id: -777, type: 'group' } }); await next(-777, /ORDERS_CHAT/);
  movedStaff = true;
  const a = await post('/api/order', body); await next(MOVED, new RegExp(`№${a.id}<`));
  const b = await post('/api/order', body); await next(MOVED, new RegExp(`№${b.id}<`));
  click(99, `o:${b.id}:accepted`, MOVED);
  await next(MOVED, /Qabul qilindi/);
});

test('guruh sozlanmagan bo‘lsa, buyurtma tugmalari bilan adminga boradi', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'kafe-')), url = `http://127.0.0.1:${API + 1}`;
  const solo = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.resolve(import.meta.dirname, '..'), stdio: 'ignore',
    env: { ...process.env, NO_ENV_FILE: '1', API_PORT: String(API + 1), DATA_DIR: home, BOT_TOKEN: TOKEN, TELEGRAM_API: `http://127.0.0.1:${tg.address().port}`, ADMIN_IDS: String(ADMIN), ORDERS_CHAT: '', ADMIN_PASSWORD: 'sinov-parol' },
  });
  try {
    const d = await until(() => fetch(url + '/api/data').then((r) => r.json()).then((x) => x.bot && x, () => null), 'ikkinchi server', 600);
    const send = (u, b, c = '') => fetch(url + u, { method: 'POST', headers: { 'content-type': 'application/json', cookie: c }, body: JSON.stringify(b) });
    const c = jar(await send('/api/auth/register', { ...who, password: 'sinov123' })), it = d.items.find((i) => i.brand === 'naqsh');
    const o = await (await send('/api/order', { brand: 'naqsh', ...who, items: [{ id: it.id, n: 1 }] }, c)).json();
    const m = await next(ADMIN, new RegExp(`buyurtma №${o.id}<`));
    assert.equal(m.reply_markup.inline_keyboard[0][0].callback_data, `o:${o.id}:accepted`);
  } finally {
    solo.kill();
    await new Promise((r) => (solo.exitCode !== null || solo.signalCode ? r() : solo.once('exit', r)));
    await rm(home, { recursive: true, force: true, maxRetries: 5 });
  }
});

test('Telegram bilan aloqa uzilsa, xabar yo‘qolmaydi va bot ishlayveradi', async () => {
  let n = 0, polls = 0;
  cut = (method, raw) => (method === 'sendMessage' && /ID: /.test(raw) && n++ === 0) || (method === 'getUpdates' && polls++ === 0);
  await until(() => polls >= 2, 'bot qayta ulanishi');
  message(GUEST, '/id');
  await next(GUEST, /ID: <code>42/);
  cut = null;
  assert.equal(n, 2, 'bir marta uzildi, bir marta qayta yuborildi');
  assert.equal(sent.filter((m) => m.chat_id === GUEST && /ID: /.test(m.text)).length, 0, 'takror yuborilmasin');
  assert.doesNotMatch(log, /fetch failed/);
});
