// Copies the static site into public/ for hosting (Vercel serves that folder).
// Only the files a visitor needs go in: pages, styles, scripts and images.
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';

const out = 'public';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of readdirSync('.')) if (f.endsWith('.html')) cpSync(f, `${out}/${f}`);
for (const dir of ['css', 'js', 'assets']) cpSync(dir, `${out}/${dir}`, { recursive: true });
console.log('Site copied to public/');
