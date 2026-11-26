import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire('/home/user/human-exe/');
const { chromium, devices } = require('playwright');
const OUT = '/tmp/claude-0/-home-user/f5b14529-fb02-55ca-92e4-f50a2b654f56/scratchpad/party';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(pathToFileURL('/home/user/party-dev/dist/index.html').href);
await p.waitForTimeout(500);
await p.screenshot({ path: `${OUT}/01-start.png` });
// 右へ走ってジャンプ
await p.keyboard.down('ArrowRight');
await p.waitForTimeout(380);
await p.keyboard.down('Space');
await p.waitForTimeout(250);
await p.screenshot({ path: `${OUT}/02-jump.png` });
await p.keyboard.up('Space');
await p.waitForTimeout(1500);
await p.keyboard.up('ArrowRight');
await p.screenshot({ path: `${OUT}/03-later.png` });
// 全キャラのポーズ一覧
const sheet = await p.evaluate(() => {
  const poses = ['idle0', 'run0', 'run1', 'run2', 'jump', 'fall', 'wall', 'crouch', 'dance0', 'dance1', 'dead'];
  return poses;
});
console.log('errors', errs);
await b.close();
