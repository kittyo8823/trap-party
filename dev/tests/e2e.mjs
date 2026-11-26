// スマホ横持ち2台（＋あとから1台）で、ロビー→パーツ選び→設置→レース→得点まで
import { createRequire } from 'node:module';
import { start } from './server.mjs';
const require = createRequire('/home/user/human-exe/');
const { chromium, devices } = require('playwright');
const SHOT = '/tmp/claude-0/-home-user/f5b14529-fb02-55ca-92e4-f50a2b654f56/scratchpad/party';
const srv = await start(18930);
const browser = await chromium.launch();
const errors = [];
const base = `${srv.url}?broker=${encodeURIComponent(srv.broker)}`;
async function phone(name, url = base) {
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await p.goto(url);
  return p;
}
const shot = (p, n) => p.screenshot({ path: `${SHOT}/${n}.png` });
const phase = (p) => p.evaluate(() => window.__game && window.__game.state.phase);
const waitPhase = (p, ph, ms = 15000) => p.waitForFunction((ph) => window.__game && window.__game.state.phase === ph, ph, { timeout: ms });
// 自分のキャラを指定のマスへ瞬間移動（テスト用）
const tp = (p, tx, ty) => p.evaluate(([tx, ty]) => { const g = window.__game; Object.assign(g.p, { x: tx * 16 + 3, y: ty * 16 + 3, vx: 0, vy: 0 }); }, [tx, ty]);
try {
  const host = await phone('host');
  await host.waitForTimeout(600);
  await shot(host, 'e01-title');
  await host.fill('#nm', 'ホスト');
  await host.click('.sp:nth-child(6)');
  await host.click('#mk');
  await waitPhase(host, 'lobby');
  const code = await host.evaluate(() => window.__game.state.code);
  console.log('code', code);
  const g1 = await phone('g1', `${base}&room=${code}`);
  await g1.fill('#nm', 'たろう');
  await g1.click('.sp:nth-child(10)');
  await g1.click('#jn');
  await waitPhase(g1, 'lobby');
  await host.waitForTimeout(800);
  // 少し動かす
  await host.keyboard.down('ArrowRight');
  await host.waitForTimeout(500);
  await host.keyboard.up('ArrowRight');
  await host.waitForTimeout(500);
  await shot(host, 'e02-lobby');
  // 入口1へ
  const doors = await host.evaluate(() => window.__game.stage.doors.map((d) => [d.x, d.y, d.stage.id]));
  console.log('doors', JSON.stringify(doors));
  await tp(host, doors[0][0], doors[0][1] - 1);
  await host.waitForTimeout(600);
  await shot(g1, 'e03-lobby-vote');
  await tp(g1, doors[0][0], doors[0][1] - 1);
  await waitPhase(host, 'pick');
  await waitPhase(g1, 'pick');
  await host.waitForTimeout(400);
  // たろうが手を2枚目のカードの上へ動かす → ホストの画面にたろうの手が見える
  const c2 = await g1.$eval('.pcard:nth-child(2)', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await g1.mouse.move(c2[0] - 120, c2[1] + 60);
  await g1.mouse.move(c2[0], c2[1], { steps: 8 });
  await host.waitForTimeout(500);
  console.log('hands on host', await host.$$eval('.hand', (h) => h.map((x) => x.textContent)));
  await shot(host, 'e04-pick');
  await host.click('.pcard:not([disabled])');
  await host.waitForTimeout(400);
  await g1.click('.pcard:not([disabled])');
  await waitPhase(host, 'place');
  await waitPhase(g1, 'place');
  await host.waitForTimeout(300);
  // 置く場所をなぞる
  const box = await host.evaluate(() => { const v = window.__game.view; return { s: v.s, ox: v.ox, oy: v.oy }; });
  const at = (tx, ty) => ({ x: box.ox + (tx * 16 + 8) * box.s, y: box.oy + (ty * 16 + 8) * box.s });
  let q = at(14, 9);
  await host.mouse.move(q.x, q.y);
  await host.mouse.down();
  q = at(15, 8);
  await host.mouse.move(q.x, q.y);
  await host.mouse.up();
  await host.waitForTimeout(300);
  await shot(host, 'e05-place');
  // 置ける所をさがして置く
  const placed = await host.evaluate(() => {
    const g = window.__game;
    for (let y = 2; y < 15; y++) for (let x = 4; x < 26; x++) { g.place.x = x; g.place.y = y; if (g.canPlaceNow()) { g.confirmPlace(); return [x, y]; } }
    return null;
  });
  console.log('host placed', placed);
  await g1.click('.pbtn.sub');
  await waitPhase(host, 'race');
  await waitPhase(g1, 'race');
  await host.waitForTimeout(1500);
  await shot(host, 'e06-countdown');
  await host.waitForTimeout(2000);
  // 走る
  await host.keyboard.press('Space');
  await host.waitForTimeout(300);
  await shot(host, 'e07-race');
  // ホストはゴールへ、たろうは落ちる
  const goal = await host.evaluate(() => [window.__game.stage.goal.x, window.__game.stage.goal.y]);
  await tp(host, goal[0], goal[1] - 1);
  await host.waitForTimeout(800);
  await shot(g1, 'e08-race-guest');
  await g1.evaluate(() => { window.__game.p.y = 4000; });
  console.log('results', JSON.stringify(await host.evaluate(() => window.__game.state.results)));
  await waitPhase(host, 'score');
  await host.waitForTimeout(1800);
  await shot(host, 'e09-score');
  const scores = await host.evaluate(() => window.__game.state.players.map((p) => `${p.name}:${p.score}`).join(' '));
  console.log('scores', scores);
  // 3人目が途中参加
  const g2 = await phone('g2', `${base}&room=${code}`);
  await g2.fill('#nm', 'はなこ');
  await g2.click('#jn');
  await g2.waitForFunction(() => window.__game, null, { timeout: 15000 });
  await waitPhase(host, 'pick', 12000);
  await g2.waitForTimeout(800);
  await shot(g2, 'e10-pick3');
  console.log('box size', await host.evaluate(() => window.__game.state.box.length));
  // たろうが抜ける
  await g1.click('body'); // noop
  await g1.close();
  console.log('phase host', await phase(host));
} catch (e) {
  console.log('FAIL', e.message);
} finally {
  console.log('errors', errors);
  await browser.close();
  srv.close();
}
