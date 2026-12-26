const fs = require('node:fs');
const path = require('node:path');

const target = process.argv[2];
const supportedTargets = new Set(['x86_64-pc-windows-msvc', 'x86_64-pc-windows-gnu']);
if (!supportedTargets.has(target)) {
  throw new Error(`Unsupported Windows target: ${target || '(missing)'}`);
}

const version = require('../src-tauri/tauri.conf.json').version;
const bundleDirectory = path.join(__dirname, '..', 'src-tauri', 'target', target, 'release', 'bundle', 'nsis');
const outputPath = path.join(bundleDirectory, `TrackShuffle_${version}_x64-setup.exe`);

if (!fs.existsSync(outputPath)) {
  throw new Error(`Windows setup file not found: ${outputPath}`);
}

console.log(`Windows setup filename: ${path.basename(outputPath)}`);
