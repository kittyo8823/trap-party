// 10ステージそれぞれで、パーツを全種類ちらばらせてレースを動かし、エラーが出ないか・絵を確かめる
import { createRequire } from 'node:module';
import { start } from './server.mjs';
const require = createRequire('/home/user/human-exe/');
const { chromium, devices } = require('playwright');
const SHOT = '/tmp/claude-0/-home-user/f5b14529-fb02-55ca-92e4-f50a2b654f56/scratchpad/party';
const srv = await start(18932);
const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(`${srv.url}?broker=${encodeURIComponent(srv.broker)}`);
await p.fill('#nm', 'テスト');
await p.click('#mk');
await p.waitForFunction(() => window.__game && window.__game.state.phase === 'lobby');
const stages = await p.evaluate(() => window.__game.stage.doors.map((d) => d.stage.id));
let i = 0;
for (const id of stages) {
  // ホストの部屋を直接いじって、そのステージのレースにする（パーツを5種ずつ置く）
  const placed = await p.evaluate(
    ([id, i]) => {
      const host = window.__game.room;
      const r = host.room;
      return window.__testSetup(r, id, i);
    },
    [id, i],
  );
  await p.evaluate(() => window.__game.room.publish());
  await p.waitForTimeout(3300);
  // 右へ走って跳ぶ
  await p.keyboard.down('ArrowRight');
  for (let k = 0; k < 6; k++) {
    await p.keyboard.down('Space');
    await p.waitForTimeout(260);
    await p.keyboard.up('Space');
    await p.waitForTimeout(160);
  }
  await p.keyboard.up('ArrowRight');
  await p.screenshot({ path: `${SHOT}/s-${String(i).padStart(2, '0')}-${id}.png` });
  const st = await p.evaluate(() => ({ phase: window.__game.state.phase, dead: window.__game.p.dead }));
  console.log(id, 'parts', placed, st);
  i++;
}
console.log('errors', errors);
await browser.close();
srv.close();
