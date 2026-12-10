// Macht das gebaute Paket unter seinem Namen verfügbar, so wie nach `npm install` in der Web-App.
// Die Demo wird für die Auslieferung gegen dieses Paket gebaut, nicht gegen den Quellcode.
import { existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const built = resolve('dist/data2ui');
if (!existsSync(resolve(built, 'package.json'))) {
  console.error('dist/data2ui fehlt. Zuerst das Paket bauen: npm run build');
  process.exit(1);
}
const link = resolve('node_modules/@rhein/syncfusion-data2ui');
mkdirSync(resolve(link, '..'), { recursive: true });
rmSync(link, { recursive: true, force: true });
symlinkSync(built, link, 'junction');
console.log(`${link} -> ${built}`);
