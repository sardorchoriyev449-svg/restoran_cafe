// Saytni serverga joylaydi:  npm run deploy -- root@SERVER_IP domen.uz [--birinchi]
// --birinchi: sozlama (.env) va baza (data) ham ko'chadi. Keyingi safar faqat kod yangilanadi.
import { spawnSync } from 'node:child_process';
import { openSync, rmSync, mkdtempSync } from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2), first = args.includes('--birinchi'), dry = args.includes('--sinov');
const [server, domain] = args.filter((a) => !a.startsWith('--'));
const stop = (m) => { console.error(m); process.exit(1); };
if (!/^[\w.-]+@[\w.-]+$/.test(server ?? '') || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain ?? '')) stop('Yozilishi: npm run deploy -- root@SERVER_IP domen.uz [--birinchi]');

const busy = await new Promise((done) => { const s = net.connect(4000, '127.0.0.1', () => { s.destroy(); done(true); }).on('error', () => done(false)); });
if (first && busy && !dry) stop('Avval kompyuterdagi dasturni to‘xtating (Ctrl + C): baza butun ko‘chishi va bot faqat serverda ishlashi kerak.');

const root = path.resolve(import.meta.dirname, '..'), dir = mkdtempSync(path.join(os.tmpdir(), 'kafe-'));
const skip = ['node_modules', '.next', 'dist', '*.tsbuildinfo', 'data/backup', 'data/zaxira.sqlite'].map((x) => `--exclude=${x}`);
const files = ['package.json', 'package-lock.json', 'apps', 'scripts', 'deploy', ...(first ? ['.env', 'data'] : [])];
console.log('Arxivlanmoqda:', files.join(', '));
// Arxiv nomi tar ga berilmaydi: Windowsdagi yo'lni ("C:", kirill harflari) har xil tar har xil o'qiydi
if (spawnSync('tar', ['-czf', '-', ...skip, ...files], { cwd: root, stdio: ['ignore', openSync(path.join(dir, 'kafe.tgz'), 'w'), 'inherit'] }).status !== 0) stop('Arxivlab bo‘lmadi');
if (dry) { console.log(path.join(dir, 'kafe.tgz')); process.exit(0); }

console.log(`${server} ga yuborilmoqda. Parol so‘ralsa, server parolini yozing (yozganingiz ko‘rinmaydi).`);
const cmd = `set -e; rm -rf /opt/kafe/in; mkdir -p /opt/kafe/in; chmod 700 /opt/kafe/in; tar xzf - --no-same-owner -C /opt/kafe/in; bash /opt/kafe/in/deploy/server.sh ${domain}`;
const r = spawnSync('ssh', ['-o', 'ServerAliveInterval=30', server, cmd], { stdio: [openSync(path.join(dir, 'kafe.tgz'), 'r'), 'inherit', 'inherit'] });
rmSync(dir, { recursive: true, force: true });
if (r.status !== 0) stop('Joylanmadi. Yuqoridagi xatoni ko‘ring, serverdagi eski nusxa o‘zgarmagan.');
