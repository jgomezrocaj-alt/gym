// Sube la versión de la app en sw.js y js/app.js a la vez.
// Uso: node tools/bump-version.mjs          (sube el último número: 1.0.0 -> 1.0.1)
//      node tools/bump-version.mjs 1.2.0    (pone esa versión)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const swPath = join(root, 'sw.js');
const appPath = join(root, 'js', 'app.js');

const sw = readFileSync(swPath, 'utf8');
const cur = sw.match(/const VERSION = '([\d.]+)'/)[1];
let next = process.argv[2];
if (!next) {
  const p = cur.split('.').map(Number);
  p[2] += 1;
  next = p.join('.');
}
writeFileSync(swPath, sw.replace(/const VERSION = '[\d.]+'/, `const VERSION = '${next}'`));
const app = readFileSync(appPath, 'utf8');
writeFileSync(appPath, app.replace(/export const APP_VERSION = '[\d.]+'/, `export const APP_VERSION = '${next}'`));
console.log(`${cur} -> ${next}`);
