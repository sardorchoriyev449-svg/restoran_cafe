// Baza va rasmlarning zaxira nusxasi. Sayt ishlab turganda ham xavfsiz. Oxirgi 14 tasi saqlanadi.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(import.meta.dirname, '..');
const data = process.env.DATA_DIR || path.join(root, 'data'), out = process.env.BACKUP_DIR || path.join(root, 'data', 'backup');
mkdirSync(out, { recursive: true });
const name = `kafe-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.tgz`, copy = path.join(data, 'zaxira.sqlite');
rmSync(copy, { force: true });
const db = new DatabaseSync(path.join(data, 'kafe.sqlite'));
db.prepare('VACUUM INTO ?').run(copy);
db.close();
const r = spawnSync('tar', ['-czf', '-', 'zaxira.sqlite', ...(existsSync(path.join(data, 'photos')) ? ['photos'] : [])], { cwd: data, stdio: ['ignore', openSync(path.join(out, 'yangi.tmp'), 'w'), 'inherit'] });
rmSync(copy);
if (r.status !== 0) { console.error('Zaxira nusxa olinmadi'); process.exit(1); }
renameSync(path.join(out, 'yangi.tmp'), path.join(out, name));
for (const f of readdirSync(out).filter((x) => /^kafe-.*\.tgz$/.test(x)).sort().slice(0, -14)) rmSync(path.join(out, f));
console.log(`Zaxira: ${path.join(out, name)}`);
