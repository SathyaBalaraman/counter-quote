const { chromium, expect, request } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const results = [];
const output = '/results';
const baseURL = process.env.BASE_URL;
const money = amount => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);

(async () => {
  const api = await request.newContext();
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await api.get(`${baseURL}/api/materials`)).ok()) break; } catch {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  const browser = await chromium.launch();
  let context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  let page = await context.newPage(); page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', error => errors.push(String(error)));
  let writes = 0; page.on('request', req => { if (req.url().includes('/api/jobs') && ['POST','PUT'].includes(req.method())) writes++; });
  async function test(name, run) {
    try { await run(); results.push({ name, passed: true }); console.log(`PASS ${name}`); }
    catch (error) { results.push({ name, passed: false, error: String(error.stack || error) }); console.error(`FAIL ${name}: ${error.message}`); await page.screenshot({ path: `${output}/pdf-failure-${results.length}.png`, fullPage: true }).catch(() => {}); }
  }
  async function settings(title) {
    const section = page.locator('details.option-section').filter({ has: page.locator('summary span', { hasText: title }) });
    if (!(await section.evaluate(el => el.open))) await section.locator('summary').click();
  }
  async function download(name, amount, expected) {
    const event = page.waitForEvent('download', { timeout: 45000 });
    await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
    const file = await event;
    assert.equal(await file.failure(), null);
    assert.match(file.suggestedFilename(), /^counter-quote-.*\.pdf$/);
    const path = `${output}/${name}.pdf`; await file.saveAs(path);
    const text = execFileSync('pdftotext', ['-layout', path, '-'], { encoding: 'utf8' });
    assert.ok(text.includes('Counter Quote'));
    assert.ok(text.includes('Price breakdown'));
    assert.ok(text.includes('Total estimate'));
    assert.ok(text.includes(money(amount)), `${money(amount)} missing from PDF`);
    assert.ok(!/NaN|undefined/.test(text));
    for (const value of expected) assert.ok(text.includes(value), `Missing PDF text: ${value}`);
    const info = execFileSync('pdfinfo', [path], { encoding: 'utf8' });
    const pages = Number(info.match(/Pages:\s+(\d+)/)[1]);
    const fonts = execFileSync('pdffonts', [path], { encoding: 'utf8' });
    assert.ok(fonts.includes('NotoSans'));
    fs.writeFileSync(`${output}/${name}.txt`, text);
    for (const previous of fs.readdirSync(output)) {
      if (new RegExp(`^${name}-\\d+\\.png$`).test(previous)) fs.unlinkSync(`${output}/${previous}`);
    }
    execFileSync('pdftoppm', ['-scale-to', '1500', '-png', path, `${output}/${name}`]);
    return { pages, text, filename: file.suggestedFilename() };
  }
  await page.goto('/jobs/new');
  await test('PDF disabled before customer details are valid', async () => {
    await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeDisabled();
    await page.getByLabel('Customer name', { exact: true }).fill('Sharma & Sons');
    await page.getByLabel('Project / Location', { exact: true }).fill('Anna Nagar, Chennai');
    await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled();
  });
  await test('Rectangle draft PDF renders INR, customer details, and one-page layout', async () => {
    const before = writes;
    const doc = await download('estimate-rectangle-draft', 2200, ['Sharma & Sons', 'Anna Nagar, Chennai', 'DRAFT', '20 sq ft', 'Length: 10 ft 0 in']);
    assert.equal(doc.pages, 1);
    assert.ok(doc.filename.endsWith('-draft.pdf'));
    assert.equal(writes, before);
    await expect(page.getByRole('status')).toHaveText('Unsaved changes');
  });
  await test('Upgrades PDF matches INR 4000 without reducing billable area', async () => {
    await settings('Edge finishing'); await page.getByLabel('Edge finish', { exact: true }).selectOption('Bevel');
    await page.getByRole('button', { name: /^Edge 1,/ }).focus(); await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /^Corner C1,/ }).click();
    await page.getByRole('button', { name: /^Corner C2,/ }).click();
    await page.getByRole('button', { name: 'Add sink', exact: true }).click();
    await expect(page.locator('.quote-total strong')).toHaveText(money(4000));
    const doc = await download('estimate-upgrades', 4000, ['Undermount', '20 sq ft', money(500), money(300), money(1000)]);
    assert.equal(doc.pages, 1);
  });
  await test('L and unequal U PDF geometry and price', async () => {
    await page.getByRole('button', { name: 'L-shape', exact: true }).click();
    await download('estimate-l', 4300, ['L-shape', '30 sq ft', 'left 7 ft 0 in']);
    await page.getByRole('button', { name: 'U-shape', exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Right overall return feet', exact: true }).fill('5');
    await download('estimate-u', 4960, ['U-shape', '36 sq ft', 'right 5 ft 0 in']);
  });
  await test('Long notes paginate without truncating text', async () => {
    const notes = `${'Verify the wall and cabinet alignment before fabrication. '.repeat(16)}END OF CUSTOMER NOTES`;
    await page.getByLabel('Job notes (optional)', { exact: true }).fill(notes.slice(0, 1000));
    const doc = await download('estimate-long-notes', 4960, ['END OF CUSTOMER NOTES']);
    assert.ok(doc.pages >= 2 && doc.pages <= 3);
    await page.getByLabel('Job notes (optional)', { exact: true }).fill('Check cabinet alignment.');
  });
  await test('Saved estimate exports without draft label or another API write', async () => {
    await page.getByRole('button', { name: 'Save job', exact: true }).last().click();
    await expect(page).toHaveURL(/\/jobs\/\d+$/);
    const before = writes;
    const doc = await download('estimate-saved', 4960, ['Saved design - current demo rates', 'Check cabinet alignment.']);
    assert.equal(doc.pages, 1, 'A short saved quote should not leave a disclaimer-only extra page');
    assert.ok(!doc.filename.endsWith('-draft.pdf'));
    assert.equal(writes, before);
  });
  await test('Invalid geometry disables PDF export', async () => {
    await page.getByRole('spinbutton', { name: 'Left overall return feet', exact: true }).fill('2');
    await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeDisabled();
    await page.getByRole('spinbutton', { name: 'Left overall return feet', exact: true }).fill('7');
    await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled();
  });
  await context.close();
  context = await browser.newContext({ baseURL, viewport: { width: 390, height: 900 }, acceptDownloads: true });
  page = await context.newPage(); page.setDefaultTimeout(15000);
  await test('Font-load error is recoverable and mobile export works', async () => {
    await page.goto('/jobs/new'); await page.getByLabel('Customer name', { exact: true }).fill('PDF retry test');
    await page.route(/NotoSans-Regular\.ttf/, route => route.request().resourceType() === 'fetch' ? route.fulfill({ status: 503, body: 'unavailable' }) : route.continue());
    await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('font could not load');
    await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled();
    await page.unroute(/NotoSans-Regular\.ttf/);
    await download('estimate-retry-mobile', 2200, ['PDF retry test']);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  });
  await test('No uncaught PDF generation errors', async () => assert.deepEqual(errors, []));
  const report = { passed: results.filter(r => r.passed).length, failed: results.filter(r => !r.passed).length, results };
  fs.writeFileSync(`${output}/pdf-report.json`, JSON.stringify(report, null, 2));
  console.log(`PDF RESULT ${report.passed} passed, ${report.failed} failed`);
  await context.close(); await browser.close(); await api.dispose(); process.exitCode = report.failed ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
