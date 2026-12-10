// Makes the built package available under its name, as it is after `npm install` in the web app.
// For delivery, the demo is built against this package, not against the source code.
import { existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const built = resolve('dist/data2ui');
if (!existsSync(resolve(built, 'package.json'))) {
  console.error('dist/data2ui is missing. Build the package first: npm run build');
  process.exit(1);
}
const link = resolve('node_modules/@rhein/syncfusion-data2ui');
mkdirSync(resolve(link, '..'), { recursive: true });
rmSync(link, { recursive: true, force: true });
symlinkSync(built, link, 'junction');
console.log(`${link} -> ${built}`);
