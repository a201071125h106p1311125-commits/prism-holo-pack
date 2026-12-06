import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const www = path.join(root, 'www');

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });

fs.cpSync(path.join(root, 'prototype'), path.join(www, 'prototype'), { recursive: true });

// The local Firebase web config contains project identifiers and must never be packaged.
const localFirebaseConfig = path.join(www, 'prototype', 'firebase-config.js');
if (fs.existsSync(localFirebaseConfig)) fs.rmSync(localFirebaseConfig);

// Netlify/Android packaging should ship only assets referenced by the prototype.
// The repository keeps local reference art and unused test sheets; those are not copied to www.
const prototypeDir = path.join(root, 'prototype');
const prototypeSourceFiles = ['index.html', 'home.css', 'home.js', 'cloud-save.js', 'manifest.webmanifest', 'sw.js'];
const referencedAssetText = prototypeSourceFiles
  .map(file => fs.readFileSync(path.join(prototypeDir, file), 'utf8'))
  .join('\n');
const referencedAssetRefs = new Set(
  [...referencedAssetText.matchAll(/(?:\.\.\/)?assets\/[\w./-]+/g)].map(match => match[0])
);

for (const rawRef of referencedAssetRefs) {
  const assetsRef = rawRef.startsWith('../') ? rawRef.slice('../'.length) : rawRef;
  const sourceAsset = path.join(root, assetsRef);
  const destAsset = path.join(www, assetsRef);
  if (!fs.existsSync(sourceAsset)) {
    throw new Error(`Referenced prototype asset is missing: ${assetsRef}`);
  }
  fs.mkdirSync(path.dirname(destAsset), { recursive: true });
  fs.copyFileSync(sourceAsset, destAsset);
}


// Packaged Android APK opens the home-defense prototype; the original gacha demo source is not copied to www.
const launcher = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0;url=prototype/index.html">
  <title>星界傳說</title>
</head>
<body>
  <script>location.replace('prototype/index.html');</script>
  <p>載入遊戲中...</p>
</body>
</html>`;
fs.writeFileSync(path.join(www, 'index.html'), launcher, 'utf8');

console.log('Web assets copied to www/');
