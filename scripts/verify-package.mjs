// Exercise the delivered tarball in a clean consumer, outside the workspace and its node_modules.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { runDemoTests } from './demo-tests.mjs';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const library = readJson('dist/data2ui/package.json');
const tarball = resolve('dist', `rhein-syncfusion-data2ui-${library.version}.tgz`);
const optional = Object.keys(library.peerDependenciesMeta).filter(
  (name) => library.peerDependenciesMeta[name].optional,
);
const targets = process.argv.slice(2);
if (!targets.length) targets.push('21', '22', 'minimal');

// Additional packages in the consuming application. None are new Data2UI dependencies.
function addHostDependencies(deps, target) {
  for (const name of ['animations', 'localize', 'platform-browser-dynamic']) {
    deps[`@angular/${name}`] = deps['@angular/core'];
  }
  for (const name of ['effects', 'entity', 'operators', 'router-store', 'store', 'store-devtools']) {
    deps[`@ngrx/${name}`] = target === '21' ? '21.0.1' : '22.0.1';
  }
  for (const name of ['calendars', 'dropdowns', 'navigations', 'popups', 'splitbuttons']) {
    deps[`@syncfusion/ej2-angular-${name}`] = '32.2.7';
  }
  deps['@syncfusion/ej2-angular-schedule'] = '32.2.3';
  deps['@ngx-grpc/well-known-types'] = '3.1.2';
  deps.rrule = '2.8.1';
  deps.tslib = '2.4.1';
  // ngx-toastr 20.0.5 only accepts Angular 21. Keep strict peer resolution on both versions.
  if (target === '21') deps['ngx-toastr'] = '20.0.5';
}

for (const target of targets) {
  assert.ok(['21', '22', 'minimal'].includes(target), 'Expected 21, 22 or minimal');
  const dir = mkdtempSync(join(tmpdir(), 'data2ui-consumer-'));
  const file = (path) => join(dir, path);
  const run = (...args) => execFileSync(process.execPath, args, { cwd: dir, stdio: 'inherit' });
  const minimal = target === 'minimal';
  try {
    const { dependencies, devDependencies } = readJson('package.json');
    if (target === '22') {
      // Only the upgrade fixture uses the newer toolchain. Build the tarball on Angular 21.
      for (const name of Object.keys(dependencies)) {
        if (name.startsWith('@angular/')) dependencies[name] = '22.3.3';
      }
      dependencies['zone.js'] = '0.16.0';
      delete devDependencies['ng-packagr'];
      Object.assign(devDependencies, {
        '@angular/build': '22.3.1',
        '@angular/cli': '22.3.1',
        '@angular/compiler-cli': '22.3.3',
        // The optional OXC WASM binding pins an incompatible @emnapi/core alpha.
        // Resolve the runtime separately so npm can install its peers with strict checks.
        '@napi-rs/wasm-runtime': '1.2.7',
        typescript: '6.0.2',
        vitest: '5.1.2',
      });
    }
    console.log(`Testing ${library.name} ${library.version} on Angular ${dependencies['@angular/core']} (${target})`);
    for (const path of [
      'angular.json',
      'tsconfig.json',
      'tsconfig.app.json',
      'tsconfig.package.json',
      'src',
      'demo/proto',
      'public',
      'proto',
      'projects/data2ui',
      'backend/src/data2ui_backend',
    ])
      cpSync(path, file(path), { recursive: true });

    if (target === '22') {
      // Use the app's build settings for tests without depending on an Angular 22 library builder.
      const workspace = readJson(file('angular.json'));
      const test = workspace.projects[library.name].architect.test.options;
      test.buildTarget = 'demo:build:development';
      test.polyfills = ['zone.js'];
      writeFileSync(file('angular.json'), JSON.stringify(workspace));
    }
    if (minimal) {
      for (const name of optional) delete dependencies[name];
      writeFileSync(
        file('src/app/samples/control-catalog.ts'),
        `import type { ControlRegistry } from '@rhein/syncfusion-data2ui';
import { basicControls, displayControls } from '@rhein/syncfusion-data2ui/controls';
export const catalog: Record<string, ControlRegistry> = { Inputs: basicControls, Display: displayControls };
export const demoControls: ControlRegistry = { ...basicControls, ...displayControls };
`,
      );
      const theme = file('src/control-theme.css');
      writeFileSync(
        theme,
        readFileSync(theme, 'utf8').replace(
          /^.*ej2-(calendars|dropdowns|navigations|splitbuttons|schedule)\/.*$/gm,
          '',
        ),
      );
      writeFileSync(
        file('src/app/shared/renderers.ts'),
        `import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { demoControls } from '../samples/control-catalog';
export const demoRenderers = provideData2ui({ controls: demoControls });
`,
      );
      const css = file('src/syncfusion.css');
      writeFileSync(css, readFileSync(css, 'utf8').replace(/^.*ej2-grids.*$/m, ''));
    } else {
      addHostDependencies(dependencies, target);
      cpSync('scripts/compat/ngrx.ts', file('src/ngrx.ts'));
    }
    cpSync('package-lock.json', file('package-lock.json'));
    dependencies[library.name] = 'file:./library.tgz';
    cpSync(tarball, file('library.tgz'));
    writeFileSync(file('package.json'), JSON.stringify({ private: true, dependencies, devDependencies }));
    run(process.env.npm_execpath, 'install', '--strict-peer-deps', '--no-fund', '--no-audit', '--prefer-offline');
    execFileSync(process.execPath, [process.env.npm_execpath, 'ls', '--all'], {
      cwd: dir,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    for (const name of optional) assert.equal(existsSync(file('node_modules/' + name)), !minimal, name);
    const expectedAngular = target === '22' ? '22.3.3' : '21.2.5';
    assert.equal(readJson(file('node_modules/@angular/core/package.json')).version, expectedAngular);
    const ng = 'node_modules/@angular/cli/bin/ng.js';
    if (!minimal) run(ng, 'test', library.name, '--watch=false');
    // Check the installed declarations too. Production has no TypeScript paths to the library source.
    const compiler = 'node_modules/@angular/compiler-cli';
    run(join(compiler, readJson(file(compiler + '/package.json')).bin.ngc), '--noEmit', '-p', 'tsconfig.package.json');
    if (!minimal) rmSync(file('src/ngrx.ts'));
    run(ng, 'build', 'demo', '--configuration=production');
    await runDemoTests(file('dist/demo/browser'), minimal);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
