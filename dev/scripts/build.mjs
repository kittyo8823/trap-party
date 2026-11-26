// dist/index.html（1ファイル）を作る
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = await build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', minify: true, target: 'es2019', write: false, legalComments: 'none' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await readFile(path.join(root, 'src/style.css'), 'utf8');
let mqtt = '';
try {
  mqtt = (await readFile(path.join(root, 'node_modules/mqtt/dist/mqtt.min.js'), 'utf8')).replace(/<\/script/gi, '<\\/script');
} catch {
  /* まだ通信は使っていない */
}
const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="#14161f">
<meta name="apple-mobile-web-app-capable" content="yes">
<title>トラップパーティー</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Yusei+Magic&display=swap" rel="stylesheet">
<style>
${css}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute"><filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter></svg>
<div id="stage"><canvas id="game"></canvas></div>
<div id="touch">
  <div class="stick"><div class="stick-base"><div class="knob"></div></div></div>
  <div class="jumpzone"></div>
  <button class="btn btn-dash" data-btn="dash">ダッシュ</button>
  <button class="btn btn-punch" data-btn="punch">パンチ</button>
  <button class="btn btn-emote" data-btn="emote">アピール</button>
</div>
<div id="ui"><div id="top"></div><div id="panel"></div><div id="hands"></div></div>
<div id="title"></div>
<div id="toast"></div>
<div class="rotate"><div><b>↻</b>スマホを横向きに</div></div>
${mqtt ? `<script>\n${mqtt}\n</script>` : ''}
<script>
${js}
</script>
</body>
</html>
`;
await mkdir(path.join(root, 'dist'), { recursive: true });
await writeFile(path.join(root, 'dist/index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + 'KB');
