import assert from 'node:assert/strict';
import { test } from 'node:test';
import { search } from '../lib/search.ts';

const items = [['To‘y oshi', 'Milliy taomlar', 'Mol go‘shti, sabzi'], ['Lag‘mon', 'Milliy taomlar', 'Xamir, sabzavot'], ['Sho‘rva', 'Milliy taomlar', 'Kartoshka'], ['Go‘shtli somsa', 'Somsa va non', 'Tandirda'],
  ['Lavash', 'Fast food', 'Mol go‘shti, sous'], ['Ko‘k choy', 'Ichimliklar', ''], ['Limonad', 'Ichimliklar', 'Limon va yalpiz'], ['Mol go‘shti shashlik', 'Olovda', 'Piyoz bilan'], ['Filadelfiya', 'Sushi', 'Losos'], ['Achchiq-chuchuk', 'Salatlar', 'Pomidor']]
  .map(([name, cat, descr], n) => ({ id: String(n), name, cat, descr, about: '' }));
const names = (q) => search(items, q).map((i) => i.name);

test('tutuq belgisi, kirill va katta-kichik harf farq qilmaydi', () => {
  for (const q of ['lagmon', 'LAG‘MON', "lag'mon", 'Лағмон', 'лагмон']) assert.deepEqual(names(q), ['Lag‘mon'], q);
  assert.deepEqual(names('лаваш'), ['Lavash']);
  assert.deepEqual(names('achchik'), ['Achchiq-chuchuk']);
});
test('yozib bo‘lmasdan ham topadi, ruscha nomi ham tushuniladi', () => {
  assert.equal(names('la')[0], 'Lag‘mon');
  assert.deepEqual(names('плов'), ['To‘y oshi']);
  assert.deepEqual(names('osh'), ['To‘y oshi'], 'go‘sht chiqmasin');
  assert.deepEqual(names('шурпа'), ['Sho‘rva']);
  assert.deepEqual(names('чай'), ['Ko‘k choy']);
});
test('imlo xatosi bilan topadi, aniq mos kelsa taxmin qo‘shmaydi', () => {
  for (const q of ['lavsh', 'lavosh', 'llavash', 'lavahs']) assert.deepEqual(names(q), ['Lavash'], q);
  assert.deepEqual(names('shashlk'), ['Mol go‘shti shashlik']);
  assert.deepEqual(names('lavash'), ['Lavash']);
});
test('nomi bo‘yicha topilgani birinchi, keyin bo‘lim va tarkib', () => {
  assert.deepEqual(names('go‘sht'), ['Go‘shtli somsa', 'Mol go‘shti shashlik', 'To‘y oshi', 'Lavash']);
  assert.deepEqual(names('ichimlik'), ['Ko‘k choy', 'Limonad']);
  assert.deepEqual(names('mol shashlik'), ['Mol go‘shti shashlik']);
});
test('bo‘sh, ma’nosiz va belgili so‘rov xato bermaydi', () => { for (const q of ['', '   ', '((', '.*', 'zzzzqq', '🍕']) assert.deepEqual(names(q), [], q); });
