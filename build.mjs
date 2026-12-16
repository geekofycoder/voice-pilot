/* Build: node build.mjs -> index.html with the bookmarklet inlined. */
import { readFileSync, writeFileSync } from 'node:fs';

const src = readFileSync(new URL('./pilot.js', import.meta.url), 'utf8');
if (/(^|[^:])\/\/(?!\S*\.)/m.test(src.replace(/'[^'\n]*'|"[^"\n]*"/g, ''))) {
  console.warn('warning: pilot.js may contain // comments; use block comments');
}
const packed = src.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
const href = 'javascript:' + encodeURIComponent(packed);
const attr = href.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8')
  .replaceAll('%%BOOKMARKLET%%', attr)
  .replaceAll('%%SIZE%%', (href.length / 1024).toFixed(1));
writeFileSync(new URL('./index.html', import.meta.url), page);
console.log(`index.html written, bookmarklet ${(href.length / 1024).toFixed(1)} KB`);
