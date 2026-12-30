// Bildschirmtest: node tests/e2e.mjs  (braucht Playwright)
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module'; import { extname } from 'node:path'; import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const root = new URL('..', import.meta.url);
const server = createServer(async (q, r) => {
  const path = q.url.split('?')[0].slice(1) || 'index.html';
  try { const body = await readFile(new URL(path, root)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/plain' }); r.end(body); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const shots = process.env.SHOTS;
try {
  for (const [name, width, height, touch] of [['handy', 390, 844, true], ['tablet', 820, 1180, true], ['laptop', 1366, 860, false]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    await ctx.route(/accounts\.google\.com/, r => r.abort());
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => d.accept());
    const noScroll = async where => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: Querscrollen bei ${where}`);
    const nav = v => p.click(`nav [data-view="${v}"]`);
    await p.goto(url);

    await nav('settings');
    await p.fill('[name=first]', 'Max'); await p.fill('[name=last]', 'Muster'); await p.fill('[name=birth]', '1980-01-01');
    await p.click('[data-act=save-person]');

    for (const [tpl, title] of [['diabetes', 'Diabetes'], ['custom', '<b>x</b>']]) {
      await nav('conditions'); await p.click('[data-act=new-condition]');
      await p.selectOption('[name=template]', tpl); await p.fill('[name=name]', title);
      await p.click('[data-act=create-condition]');
    }
    // eigene Abfrage an der eigenen Erkrankung
    await p.fill('[name=flabel]', 'Ort'); await p.selectOption('[name=ftype]', 'multi'); await p.fill('[name=foptions]', 'zuhause, "unterwegs"');
    await p.click('[data-act=add-field]');
    await noScroll('Erkrankung');

    await nav('today');
    assert.ok((await p.textContent('#main')).includes('<b>x</b>'), 'Name wörtlich');
    await p.click('.tile:has-text("Diabetes") [data-act=entry]');
    await p.fill('[data-key=glucose] input', '65,0');
    await noScroll('Eintrag');
    if (shots) await p.screenshot({ path: `${shots}/${name}-eintrag.png` });
    await p.click('[data-act=save-entry]');
    assert.match(await p.textContent('#notice'), /Unterzucker/);
    await p.click('[data-act=close-notice]');
    assert.match(await p.textContent('#main'), /65/);
    await p.click('.tile:has-text("<b>x</b>") [data-act=symptomfree]');

    await p.reload();
    await p.waitForSelector('.tile');
    assert.match(await p.textContent('#main'), /beschwerdefrei/);
    assert.match(await p.textContent('#main'), /65/);

    const order = () => p.$$eval('.tile', t => t.map(e => e.dataset.id));
    const before = await order();
    await p.click('[data-act=arrange]');
    const a = await p.locator('.tile').last().boundingBox(), b = await p.locator('.tile').first().boundingBox();
    await p.locator('.tile').last().scrollIntoViewIfNeeded();
    const last = await p.locator('.tile').last().boundingBox(), first = await p.locator('.tile').first().boundingBox();
    await p.mouse.move(last.x + last.width / 2, last.y + 20); await p.mouse.down();
    await p.mouse.move(first.x + first.width / 2, first.y + 20, { steps: 8 }); await p.mouse.up();
    assert.equal((await order())[0], before.at(-1), `${name}: ziehen ordnet um`);
    await p.locator('.tile').first().locator('[data-act=hide]').click();
    await p.click('[data-act=arrange]');
    await p.reload(); await p.waitForSelector('.tile');
    assert.equal((await order()).length, before.length - 1);
    await noScroll('Heute');
    if (shots) await p.screenshot({ path: `${shots}/${name}-heute.png` });
    assert.equal(await p.textContent('#chip'), 'Nur auf diesem Gerät');
    assert.deepEqual(errors, [], name);

    if (name === 'handy') { // offline neu laden
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload(); await ctx.setOffline(true); await p.reload();
      await p.waitForSelector('.tile');
    }
    await ctx.close();
    console.log('ok', name);
  }

  // Abgleich mit nachgestelltem Google: ein "Drive" für zwei Geräte
  const files = new Map(); let account = 'konto-a', next = 0;
  async function device() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route(/accounts\.google\.com/, r => r.fulfill({ contentType: 'text/javascript', body:
      `window.google={accounts:{oauth2:{initTokenClient:c=>({requestAccessToken:()=>c.callback({access_token:'t',expires_in:3600})})}}}` }));
    await ctx.route(/googleapis\.com/, async route => {
      const req = route.request(), u = new URL(req.url()), id = u.pathname.split('/files/')[1];
      const send = body => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
      if (req.method() === 'OPTIONS') return send('');
      if (u.pathname.endsWith('/about')) return send({ user: { permissionId: account } });
      if (u.pathname.startsWith('/upload/')) {
        if (req.method() === 'PATCH') files.set(id, req.postData());
        else files.set('f' + ++next, req.postData().split('\r\n\r\n')[2].split('\r\n--')[0]);
        return send({ id: 'f' });
      }
      if (req.method() === 'POST') return send({ id: 'folder' });
      if (id) return send(files.get(id));
      send({ files: u.searchParams.get('q').includes('folder') ? [] : [...files.keys()].map(id => ({ id })) });
    });
    const p = await ctx.newPage(); p.on('dialog', d => d.accept());
    await p.goto(url);
    await p.click('nav [data-view="settings"]');
    await p.fill('[name=cid]', 'test.apps.googleusercontent.com');
    await p.click('[data-act=connect]');
    return p;
  }
  const chipIs = (p, text) => p.waitForFunction(t => document.querySelector('#chip').textContent === t, text, { timeout: 8000 });
  const one = await device();
  await chipIs(one, 'In Drive gesichert');
  await one.fill('[name=first]', 'Erika'); await one.click('[data-act=save-person]');
  await chipIs(one, 'In Drive gesichert');
  assert.match([...files.values()][0], /Erika/);
  const two = await device();
  await chipIs(two, 'In Drive gesichert');
  await two.waitForFunction(() => document.querySelector('[name=first]')?.value === 'Erika');
  await two.reload(); await chipIs(two, 'In Drive gesichert');
  await one.context().setOffline(true);
  await one.fill('[name=first]', 'Offline'); await one.click('[data-act=save-person]');
  await chipIs(one, 'Offline, noch nicht gesichert');
  await one.context().setOffline(false);
  await chipIs(one, 'In Drive gesichert');
  assert.match([...files.values()][0], /Offline/);
  account = 'konto-b'; const before = [...files.values()][0];
  await two.click('#chip');
  await chipIs(two, 'Anderes Google-Konto');
  assert.equal([...files.values()][0], before);
  assert.equal(files.size, 1);
  console.log('ok abgleich');
} finally { await browser.close(); server.close(); }
