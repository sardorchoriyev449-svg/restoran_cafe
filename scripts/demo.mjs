// Ko'rsatish uchun namuna baza: menyu, bannerlar va kafe sozlamalari qoladi, mijozlar va buyurtmalar kirmaydi.  node scripts/demo.mjs
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(import.meta.dirname, '..'), data = path.join(root, 'data'), out = path.join(root, 'demo');
const tmp = path.join(data, 'zaxira.sqlite'), file = path.join(out, 'kafe.sqlite');
mkdirSync(path.join(out, 'photos'), { recursive: true });
for (const f of [tmp, file]) rmSync(f, { force: true });
const live = new DatabaseSync(path.join(data, 'kafe.sqlite'));
live.prepare('VACUUM INTO ?').run(tmp);
live.close();
const db = new DatabaseSync(tmp);
db.exec(`DELETE FROM users; DELETE FROM sessions; DELETE FROM orders; DELETE FROM sqlite_sequence WHERE name IN ('users','orders');
  DELETE FROM settings WHERE k NOT LIKE 'brand:%' AND k NOT LIKE 'open:%' AND k<>'seeded';`);
const photos = db.prepare('SELECT photo FROM items WHERE photo IS NOT NULL UNION SELECT photo FROM banners WHERE photo IS NOT NULL').all();
db.prepare('VACUUM INTO ?').run(file); // o'chirilgan yozuvlarning izi ham qolmaydi
db.close();
rmSync(tmp);
for (const { photo } of photos) copyFileSync(path.join(data, 'photos', photo), path.join(out, 'photos', photo));
console.log(`demo/: ${photos.length} ta rasm, mijozlarsiz baza`);
