// Sayt API tayyor bo'lgandan keyin ishga tushadi. 40 soniyada javob bo'lmasa, kutmasdan davom etadi.
import { existsSync } from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../.env');
if (!process.env.NO_ENV_FILE && existsSync(file)) process.loadEnvFile(file);
const url = `${process.env.API_URL || 'http://127.0.0.1:4000'}/api/data`;
const end = Date.now() + 40_000;
while (Date.now() < end) {
  if (await fetch(url).then((r) => r.ok, () => false)) process.exit(0);
  await new Promise((r) => setTimeout(r, 300));
}
console.log(`API javob bermadi: ${url}. Yuqoridagi [api] xatosiga qarang.`);
