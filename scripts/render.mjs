// Bitta xizmatda API, bot va sayt (Render kabi joylar uchun). Tashqariga faqat sayt ochiladi, API ichkarida qoladi.
import { spawn } from 'node:child_process';
import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), port = process.env.PORT || '3000';
const data = process.env.DATA_DIR || path.join(root, 'data');
// Bepul tarifda disk har uyg'onishda tozalanadi: namuna menyu va sozlamalar qaytadan qo'yiladi
if (!existsSync(path.join(data, 'kafe.sqlite')) && existsSync(path.join(root, 'demo'))) cpSync(path.join(root, 'demo'), data, { recursive: true });

const env = { ...process.env, DATA_DIR: data, PUBLIC_URL: process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '' };
const run = (dir, ...args) => spawn(process.execPath, args, { cwd: path.join(root, dir), env, stdio: 'inherit' });
const all = [run('apps/api', 'dist/main.js'), run('apps/web', path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-p', port, '-H', '0.0.0.0')];
const stop = (code) => { for (const c of all) c.kill('SIGTERM'); process.exitCode = code; };
for (const c of all) c.once('exit', (code) => stop(code ?? 1)); // bittasi to'xtasa, xizmat butunlay qayta ishga tushadi
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => stop(0));
