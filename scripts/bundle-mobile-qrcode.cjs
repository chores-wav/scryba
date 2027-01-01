const fs = require('node:fs');
const path = require('node:path');

const qrcodeRoot = path.dirname(require.resolve('qrcode/package.json'));
const entry = require.resolve('qrcode/lib/browser');
const modules = new Map();

function resolveModule(from, specifier) {
  if (specifier.startsWith('.')) return require.resolve(path.resolve(path.dirname(from), specifier));
  return require.resolve(specifier, { paths: [path.dirname(from)] });
}

function collect(file) {
  if (modules.has(file)) return;
  const source = fs.readFileSync(file, 'utf8');
  const dependencies = {};
  for (const match of source.matchAll(/require\(['"]([^'"]+)['"]\)/g)) {
    dependencies[match[1]] = resolveModule(file, match[1]);
    collect(dependencies[match[1]]);
  }
  modules.set(file, { source, dependencies });
}

collect(entry);
const moduleTable = [...modules].map(([file, value]) => {
  const id = path.relative(qrcodeRoot, file).replaceAll(path.sep, '/');
  const deps = Object.fromEntries(Object.entries(value.dependencies).map(([specifier, target]) => [specifier, path.relative(qrcodeRoot, target).replaceAll(path.sep, '/') ]));
  return `${JSON.stringify(id)}:{deps:${JSON.stringify(deps)},factory:function(module,exports,require){\n${value.source}\n}}`;
}).join(',\n');

const bundle = `(function(root){\n'use strict';\nconst modules={${moduleTable}};\nconst cache={};\nfunction load(id){if(cache[id])return cache[id].exports;const item=modules[id];if(!item)throw new Error('QR module not found: '+id);const module=cache[id]={exports:{}};item.factory(module,module.exports,(name)=>load(item.deps[name]));return module.exports;}\nconst qrcode=load(${JSON.stringify(path.relative(qrcodeRoot, entry).replaceAll(path.sep, '/'))});\nroot.ScrybaQRCode={toSvg:(text,options={})=>qrcode.toString(text,{errorCorrectionLevel:'M',margin:2,...options})};\n})(globalThis);\n`;

const mobileRoot = path.resolve(__dirname, '../../SCRYBA MOBILE 2/www');
const outputPath = path.join(mobileRoot, 'js/vendor/qrcode.js');
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, bundle);
fs.copyFileSync(path.join(qrcodeRoot, 'license'), path.join(mobileRoot, 'assets/qrcode-license.txt'));
console.log(`Wrote ${outputPath}`);
