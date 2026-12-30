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
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, acceptDownloads: true });
    await ctx.route(/accounts\.google\.com/, r => r.abort());
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => d.accept());
    const noScroll = async where => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: Querscrollen bei ${where}`);
    const nav = async v => {
      if (await p.isVisible(`nav [data-view="${v}"]`)) return p.click(`nav [data-view="${v}"]`);
      await p.click('nav [data-view=more]'); await p.click(`#main [data-view="${v}"]`);
    };
    await p.goto(url);

    await nav('akte'); await p.click('[data-view=person]');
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
    // Akte: Allergie, Vorerkrankung, Medikationsplan, Arztbrief, Notfall
    await nav('akte'); await p.click('[data-view=allergies]'); await p.click('[data-act=new-allergy]');
    await p.fill('[name=name]', 'Penicillin'); await p.selectOption('[name=severity]', 'schwer'); await p.click('[data-act=save-allergy]');
    await nav('akte'); await p.click('[data-view=illnesses]'); await p.click('[data-act=new-illness]');
    await p.fill('[name=name]', 'Blinddarm-OP'); await p.click('[data-act=save-illness]');

    await nav('akte'); await p.click('[data-view=meds]');
    for (const [kind, med, extra] of [['permanent', 'Metformin', { morning: '1', evening: '1' }], ['prn', 'Sumatriptan', { maxDaily: '2' }], ['temp', 'Ibuprofen', { end: '2030-01-05' }]]) {
      await p.click('[data-act=new-med]'); await p.selectOption('[name=kind]', kind); await p.fill('[name=name]', med);
      for (const [k, v] of Object.entries(extra)) await p.fill(`[name=${k}]`, v);
      await p.fill('[name=date]', '2026-01-10'); await noScroll('Medikament'); await p.click('[data-act=save-med]');
    }
    assert.match(await p.textContent('#main'), /Metformin[\s\S]*1–0–1–0[\s\S]*Sumatriptan[\s\S]*Ibuprofen/);
    await p.click('.row:has-text("Metformin") [data-act=edit-med]'); await p.fill('[name=morning]', '2'); await p.click('[data-act=save-med]');
    await p.click('[data-view=medhistory]'); assert.match(await p.textContent('#main'), /Geändert[\s\S]*1–0–1–0[\s\S]*2–0–1–0/);
    await nav('akte'); await p.click('[data-view=meds]');
    const download = async click => { const [d] = await Promise.all([p.waitForEvent('download'), (async () => { await click(); await p.click('#notice a[download]'); })()]); await p.click('[data-act=close-notice]'); return readFile(await d.path()); };
    assert.equal((await download(() => p.click('[data-act=med-pdf]'))).subarray(0, 5).toString(), '%PDF-');

    await nav('akte'); await p.click('[data-view=letters]'); await p.click('[data-view="letter-new"]');
    const photo = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 1200); x.fillStyle = '#000'; x.font = '60px sans-serif'; x.fillText('Arztbrief', 60, 100); return c.toDataURL('image/jpeg').split(',')[1]; }), 'base64');
    await p.setInputFiles('#pick', [1, 2].map(n => ({ name: `s${n}.jpg`, mimeType: 'image/jpeg', buffer: photo })));
    await p.waitForFunction(() => document.querySelectorAll('.page').length === 2);
    await p.locator('.page [data-act=rotate]').first().click();
    await p.selectOption('[name=specialty]', 'Rheumatologie'); await p.fill('[name=title]', 'Kontrolle <i>1</i>'); await p.fill('[name=date]', '2026-11-12');
    await noScroll('Neuer Brief');
    if (shots) await p.screenshot({ path: `${shots}/${name}-brief.png`, fullPage: true });
    await p.click('[data-act=save-letter]');
    await p.waitForSelector('.row:has-text("Kontrolle <i>1</i>")');
    await p.reload(); await nav('akte'); await p.click('[data-view=letters]'); await p.click('[data-act=open-letter]');
    const pdf = await download(() => p.click('[data-act=show-letter]'));
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');

    await nav('today'); await p.click('[data-view=emergency]');
    const sos = await p.textContent('#main');
    for (const word of ['Muster', 'Penicillin', 'Metformin', 'Sumatriptan', 'Blinddarm-OP', 'Diabetes', 'Rheumatologie']) assert.ok(sos.includes(word), 'Notfall: ' + word);
    await noScroll('Notfall');
    if (shots) await p.screenshot({ path: `${shots}/${name}-notfall.png`, fullPage: true });
    assert.equal((await download(() => p.click('[data-act=sos-pdf]'))).subarray(0, 5).toString(), '%PDF-');
    assert.equal((await download(() => p.click('[data-act=sos-card]'))).subarray(0, 5).toString(), '%PDF-');

    // Termine, Verlauf, Arztbericht
    await nav('appointments'); await p.click('[data-act=new-appointment]');
    await p.fill('[name=date]', '2031-03-04'); await p.fill('[name=time]', '09:30'); await p.selectOption('[name=specialty]', 'Diabetologie'); await p.fill('[name=doctor]', 'Dr. Test');
    await p.locator('[data-cond]').first().check(); await p.click('[data-act=save-appointment]');
    assert.match(await p.textContent('#main'), /Diabetologie/);
    await p.click('[data-act=group-specialty]'); assert.match(await p.textContent('#main'), /Diabetologie[\s\S]*Dr\. Test/);
    const saved = async click => { const [d] = await Promise.all([p.waitForEvent('download'), (async () => { await click(); await p.click('#notice a[download]'); })()]); await p.click('[data-act=close-notice]'); return readFile(await d.path()); };
    await p.click('[data-act=open-appointment]');
    assert.match((await saved(() => p.click('[data-act=calendar]'))).toString(), /SUMMARY:Arzttermin/);
    await p.click('[data-act=report-for]');
    assert.equal(await p.locator('[data-cond]:checked').count(), 1);
    assert.equal((await saved(() => p.click('[data-act=report-pdf]'))).subarray(0, 5).toString(), '%PDF-');
    for (const box of await p.locator('[data-cond]').all()) await box.check();
    await noScroll('Arztbericht');
    assert.equal((await saved(() => p.click('[data-act=report-xlsx]'))).subarray(0, 2).toString(), 'PK');
    await nav('history'); await p.waitForSelector('.chart'); await noScroll('Verlauf');
    assert.match(await p.textContent('#main'), /Messungen im Zielbereich/);
    if (shots) await p.screenshot({ path: `${shots}/${name}-verlauf.png`, fullPage: true });
    await nav('today'); assert.match(await p.textContent('#main'), /Nächste Termine[\s\S]*Diabetologie/);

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
  const files = new Map(), letters = new Map(); let account = 'konto-a', next = 0;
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
        if (req.method() === 'PATCH') { files.set(id, req.postData()); return send({ id }); }
        const parts = req.postDataBuffer().toString('latin1').split('\r\n\r\n'), meta = JSON.parse(parts[1].split('\r\n--')[0]);
        const body = Buffer.from(parts[2].slice(0, parts[2].lastIndexOf('\r\n--')), 'latin1');
        const fid = 'f' + ++next;
        if (meta.appProperties) letters.set(fid, { ...meta, body, trashed: false }); else files.set(fid, body.toString('utf8'));
        return send({ id: fid });
      }
      if (req.method() === 'POST') return send({ id: 'folder' });
      if (req.method() === 'PATCH') { letters.get(id).trashed = true; return send({ id }); }
      if (id && letters.has(id)) return route.fulfill({ contentType: 'application/pdf', headers: { 'access-control-allow-origin': '*' }, body: letters.get(id).body });
      if (id) return send(files.get(id));
      const q = u.searchParams.get('q');
      if (q.includes('appProperties')) return send({ files: [...letters].filter(([, f]) => !f.trashed).map(([id, f]) => ({ id, appProperties: f.appProperties })) });
      send({ files: q.includes('folder') ? [] : [...files.keys()].map(id => ({ id })) });
    });
    const p = await ctx.newPage(); p.on('dialog', d => d.accept());
    await p.goto(url);
    if (await p.isVisible('nav [data-view=settings]')) await p.click('nav [data-view=settings]');
    else { await p.click('nav [data-view=more]'); await p.click('#main [data-view=settings]'); }
    await p.fill('[name=cid]', 'test.apps.googleusercontent.com');
    await p.click('[data-act=connect]');
    return p;
  }
  const chipIs = (p, text) => p.waitForFunction(t => document.querySelector('#chip').textContent === t, text, { timeout: 8000 });
  const until = async (check, what) => { for (let i = 0; i < 100; i++) { if (check()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail('Zeitüberschreitung: ' + what); };
  const one = await device();
  await chipIs(one, 'In Drive gesichert');
  const person = async (p, first) => {
    await p.click('nav [data-view=akte]'); await p.click('[data-view=person]');
    await p.fill('[name=first]', first); await p.fill('[name=last]', 'M'); await p.fill('[name=birth]', '1980-01-01'); await p.click('[data-act=save-person]');
  };
  await person(one, 'Erika');
  await chipIs(one, 'In Drive gesichert');
  assert.match([...files.values()][0], /Erika/);
  const two = await device();
  await chipIs(two, 'In Drive gesichert');
  await two.click('nav [data-view=akte]');
  await two.waitForFunction(() => document.querySelector('#main').textContent.includes('Erika'));
  // Brief auf Gerät 1: genau eine Datei in Drive, Gerät 2 lädt ihn, Löschen → Papierkorb
  await one.click('nav [data-view=akte]'); await one.click('[data-view=letters]'); await one.click('[data-view="letter-new"]');
  const jpg = Buffer.from(await one.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 50; c.getContext('2d').fillRect(0, 0, 9, 9); return c.toDataURL('image/jpeg').split(',')[1]; }), 'base64');
  await one.setInputFiles('#pick', { name: 's.jpg', mimeType: 'image/jpeg', buffer: jpg });
  await one.waitForSelector('.page');
  await one.selectOption('[name=specialty]', 'andere'); await one.fill('[name=specialtyOwn]', "Kinder's Praxis"); await one.fill('[name=title]', 'Befund');
  await one.click('[data-act=save-letter]');
  await until(() => letters.size === 1 && [...files.values()][0].includes('"driveId"'), 'Brief in Drive');
  await chipIs(one, 'In Drive gesichert');
  await two.click('#chip'); await chipIs(two, 'In Drive gesichert');
  await two.click('nav [data-view=akte]'); await two.click('[data-view=letters]');
  await two.waitForSelector('.row:has-text("Befund")');
  assert.equal(letters.size, 1);
  await one.click('[data-act=open-letter]'); await one.click('[data-act=delete-letter]');
  await until(() => [...letters.values()][0].trashed && [...files.values()][0].includes('"deleted":true'), 'Papierkorb');
  await chipIs(one, 'In Drive gesichert');
  await two.click('#chip');
  await two.waitForSelector('.row:has-text("Befund")', { state: 'detached' });
  await two.reload(); await chipIs(two, 'In Drive gesichert');
  await one.context().setOffline(true);
  await person(one, 'Offline');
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

  // PIN, Verschlüsselung, Notfall ohne Passwort
  {
    files.clear(); letters.clear(); account = 'konto-s';
    const PASS = 'sehr geheim 42';
    const goTo = async (p, v) => { if (await p.isVisible(`nav [data-view=${v}]`)) return p.click(`nav [data-view=${v}]`); await p.click('nav [data-view=more]'); await p.click(`#main [data-view=${v}]`); };
    const stored = p => p.evaluate(() => localStorage.getItem('ga.db'));
    const rawFiles = p => p.evaluate(() => new Promise(done => { const r = indexedDB.open('ga-files'); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').getAll(); q.onsuccess = async () => done(await Promise.all(q.result.map(async b => new TextDecoder('latin1').decode(await b.slice(0, 6).arrayBuffer())))); }; }));
    const live = () => [...letters.values()].filter(f => !f.trashed).map(f => f.body.subarray(0, 6).toString('latin1'));
    const a = await device(), errors = [];
    a.on('pageerror', e => errors.push(e.message));
    await chipIs(a, 'In Drive gesichert');
    await person(a, 'Sabine');
    await goTo(a, 'akte'); await a.click('[data-view=letters]'); await a.click('[data-view="letter-new"]');
    await a.setInputFiles('#pick', { name: 's.jpg', mimeType: 'image/jpeg', buffer: jpg }); await a.waitForSelector('.page');
    await a.fill('[name=title]', 'Geheimbefund'); await a.click('[data-act=save-letter]');
    await until(() => live().join() === '%PDF-1' && [...files.values()][0].includes('"driveId"'), 'Brief unverschlüsselt in Drive');
    const b = await device(); await chipIs(b, 'In Drive gesichert');

    // PIN
    await goTo(a, 'settings'); await a.fill('[name=pin1]', '4711'); await a.fill('[name=pin2]', '4711'); await a.click('[data-act=pin-set]');
    await a.waitForSelector('[data-act=pin-off]'); await a.reload();
    await a.waitForSelector('#lock [name=secret]');
    assert.ok(!(await a.textContent('#main')).includes('Heute'));
    await a.fill('#lock [name=secret]', '0000'); await a.click('#lock button.btn');
    await a.waitForFunction(() => document.querySelector('#lockerror')?.textContent === 'Falsche PIN.');
    await a.fill('#lock [name=secret]', '4711'); await a.click('#lock button.btn');
    await a.waitForSelector('#lock', { state: 'hidden' });

    // Verschlüsselung einschalten
    await goTo(a, 'settings'); await a.fill('[name=pw1]', PASS); await a.fill('[name=pw2]', PASS); await a.click('[data-act=crypt-on]');
    const recovery = (await a.textContent('.recovery')).trim();
    await a.check('#noted'); await a.click('[data-act=crypt-apply]');
    await a.waitForSelector('[data-act=crypt-off]');
    await until(() => [...files.values()][0].startsWith('{"ga":"enc"') && live().join() === 'GAENC1', 'alles verschlüsselt in Drive');
    await chipIs(a, 'In Drive gesichert');
    assert.ok(!(await stored(a)).includes('Sabine'));
    assert.deepEqual(await rawFiles(a), ['GAENC1']);
    await a.check('[name=sosOn]');
    await a.waitForFunction(() => localStorage.getItem('ga.sos')?.includes('Sabine'));

    await a.reload(); await a.waitForSelector('#lock [name=secret]');
    assert.ok(!(await a.textContent('#main')).includes('Sabine'));
    await a.click('#locksos'); assert.match(await a.textContent('#locksosview'), /Sabine[\s\S]*Geheimbefund/);
    if (shots) await a.screenshot({ path: `${shots}/gesperrt.png`, fullPage: true });
    await a.fill('#lock [name=secret]', recovery.toLowerCase()); await a.click('#lock button.btn');
    await a.waitForSelector('#lock', { state: 'hidden' });
    await goTo(a, 'akte'); assert.match(await a.textContent('#main'), /Sabine/);
    await a.click('[data-view=letters]');
    await a.click('[data-act=open-letter]'); await a.click('[data-act=show-letter]');
    const [dl] = await Promise.all([a.waitForEvent('download'), a.click('#notice a[download]')]);
    assert.equal((await readFile(await dl.path())).subarray(0, 5).toString(), '%PDF-');
    await a.click('[data-act=close-notice]');

    // zweites Gerät fragt nach dem Passwort
    b.removeAllListeners('dialog'); b.on('dialog', d => d.type() === 'prompt' ? d.accept(PASS) : d.accept());
    await b.click('#chip'); await chipIs(b, 'Passwort nötig');
    await b.click('#chip'); await chipIs(b, 'In Drive gesichert');
    assert.ok(!(await stored(b)).includes('Sabine'));
    assert.deepEqual(await rawFiles(b), ['GAENC1']);
    await goTo(b, 'akte'); assert.match(await b.textContent('#main'), /Sabine/);

    // wieder ausschalten: beide Geräte und Drive im Klartext, nichts verloren
    await goTo(a, 'settings'); await a.fill('[name=pwoff]', PASS); await a.click('[data-act=crypt-off]');
    await until(() => [...files.values()][0].startsWith('{"version"') && live().join() === '%PDF-1', 'wieder unverschlüsselt');
    await chipIs(a, 'In Drive gesichert');
    for (const word of [/Sabine/, /Geheimbefund/]) assert.match([...files.values()][0], word);
    assert.deepEqual((await rawFiles(a)).filter(h => h !== '%PDF-1'), []);
    await b.click('#chip');
    await b.waitForFunction(() => localStorage.getItem('ga.db').includes('Sabine') && !localStorage.getItem('ga.vault'));
    await chipIs(b, 'In Drive gesichert');
    assert.deepEqual(await rawFiles(b), ['%PDF-1']);
    assert.equal(files.size, 1);
    assert.deepEqual(errors, []);
    console.log('ok schutz');
  }

  // Körperbild, Fotos, Plan einlesen
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    await ctx.route(/accounts\.google\.com/, r => r.abort());
    await ctx.addInitScript(() => {
      window.BarcodeDetector = class { async detect() { return window.code ? [{ rawValue: window.code }] : []; } };
    });
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
    await p.goto(url);
    await p.click('nav [data-view=more]'); await p.click('#main [data-view=conditions]'); await p.click('[data-act=new-condition]');
    await p.selectOption('[name=template]', 'haut'); await p.click('[data-act=create-condition]');
    await p.click('nav [data-view=today]'); await p.click('.tile [data-act=entry]');
    await p.click('.region[data-value="Knie links"]'); await p.click('.region[data-value="Bauch"]');
    assert.match(await p.textContent('.picked'), /Bauch, Knie links/);
    const picture = async text => Buffer.from(await p.evaluate(t => { const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 500 }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 500); g.fillStyle = '#000'; g.font = '44px Arial'; t.forEach((l, i) => g.fillText(l, 40, 90 + i * 90)); return c.toDataURL('image/png').split(',')[1]; }, text), 'base64');
    await p.locator('.photoinput').last().setInputFiles({ name: 'haut.png', mimeType: 'image/png', buffer: await picture(['Haut']) });
    await p.waitForSelector('.thumb img[src]');
    if (shots) await p.screenshot({ path: `${shots}/koerperbild.png`, fullPage: true });
    await p.click('button.btn.full[data-act=save-entry]');
    await p.waitForSelector('.tile');
    const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('ga.db')));
    assert.equal((await db()).photos.length, 1);
    assert.deepEqual((await db()).entries[0].values.body, ['Bauch', 'Knie links']);

    await p.click('nav [data-view=akte]'); await p.click('[data-view=meds]'); await p.click('[data-view=medscan]');
    await p.evaluate(() => { window.code = '<MP v="027" l="de-DE"><P b="19800101"/><A t="20260105"/><S><M p="1" a="Glucophage" m="1" v="1" r="Zucker"><W w="Metformin" s="1000 mg"/></M><M p="2" m="1"/></S></MP>'; });
    await p.setInputFiles('#planpick', { name: 'plan.png', mimeType: 'image/png', buffer: await picture(['Plan']) });
    await p.waitForSelector('.scanrow');
    assert.equal(await p.locator('.scanrow.unsure').count(), 1);
    await p.locator('.scanrow').nth(1).locator('[data-f=name]').fill('Ramipril');
    await p.click('[data-act=save-scan]'); await p.waitForSelector('[data-act=new-med]');
    assert.match(await p.textContent('#main'), /Glucophage[\s\S]*Ramipril/);
    assert.equal((await db()).medChanges.length, 2);

    // derselbe Plan noch einmal: nichts doppelt
    await p.click('[data-view=medscan]');
    await p.setInputFiles('#planpick', { name: 'plan.png', mimeType: 'image/png', buffer: await picture(['Plan']) });
    await p.waitForSelector('.scanrow'); await p.click('[data-act=save-scan]'); await p.waitForSelector('[data-act=new-med]');
    assert.equal((await db()).medChanges.length, 2);

    // ohne Strichcode: echte Texterkennung
    await p.evaluate(() => { window.code = ''; });
    await p.click('[data-view=medscan]');
    await p.setInputFiles('#planpick', { name: 'plan.png', mimeType: 'image/png', buffer: await picture(['Medikationsplan', 'Metformin 1000 mg   1 - 0 - 1 - 0', 'Ramipril 5 mg   1 - 0 - 0']) });
    await p.click('[data-act=ocr]');
    await p.waitForSelector('.scanrow', { timeout: 90000 });
    assert.equal(await p.locator('.scanrow [data-f=name]').first().inputValue(), 'Metformin');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Querscrollen beim Einlesen');
    if (shots) await p.screenshot({ path: `${shots}/einlesen.png`, fullPage: true });
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log('ok erfassen');
  }
} finally { await browser.close(); server.close(); }
