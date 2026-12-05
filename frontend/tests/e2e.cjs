const { chromium, firefox, webkit, expect, request } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const fs = require('node:fs');
const assert = require('node:assert/strict');

const baseURL = process.env.BASE_URL || 'http://localhost:5173';
const apiURL = process.env.API_URL || 'http://localhost:5080';
const output = process.env.TEST_OUTPUT || '/results';
fs.mkdirSync(output, { recursive: true });
const results = [];
const consoleErrors = [];
const fullFlowName = `Browser full-flow test ${Date.now()}`;
const basic = {
  customerName: 'Automated test customer', material: 'Granite', quality: 'Budget',
  projectLocation: 'Chennai', installationArea: 'Kitchen', jobNotes: 'Isolated test data',
  shape: 'Rectangle', lengthInches: 120, depthInches: 24,
  leftReturnInches: null, rightReturnInches: null, edgeFinish: 'Eased', exposedEdgeMask: 0,
  roundedCornerMask: 0, sinkType: 'None', sinkWidthInches: null, sinkDepthInches: null, sinkOffsetInches: null,
};
const money = amount => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);

async function waitReady(api, url) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await api.get(url)).ok()) return; } catch { /* Service is still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`Service did not become ready: ${url}`);
}
async function test(name, work, page) {
  const start = Date.now();
  try { await work(); results.push({ name, passed: true, ms: Date.now()-start }); console.log(`PASS ${name}`); }
  catch (error) {
    results.push({ name, passed: false, error: String(error.stack || error), ms: Date.now()-start });
    console.log(`FAIL ${name}: ${error.message}`);
    if (page) await page.screenshot({ path: `${output}/failure-${results.length}.png`, fullPage: true }).catch(() => {});
  }
}
async function fresh(browser, viewport = { width: 1672, height: 1000 }) {
  const context = await browser.newContext({ viewport, baseURL });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => consoleErrors.push(String(error)));
  return { context, page };
}
const total = page => page.locator('.quote-total strong');
async function openSettings(page, title) {
  const section = page.locator('details.option-section').filter({ has: page.locator('summary span', { hasText: title }) });
  if (!(await section.evaluate(node => node.open))) await section.locator('summary').click();
  return section;
}

(async () => {
  const api = await request.newContext();
  await waitReady(api, `${apiURL}/api/jobs`);
  await waitReady(api, baseURL);
  if (process.env.RESTART_CHECK === '1') {
    const expected = JSON.parse(fs.readFileSync(`${output}/restart-fixture.json`, 'utf8'));
    const response = await api.get(`${apiURL}/api/jobs/${expected.id}`);
    assert.equal(response.status(), 200);
    assert.deepEqual(await response.json(), expected);
    console.log('PASS saved design survives API container restart');
    await api.dispose();
    return;
  }
  let fixture;
  await test('HTTP create/read/update and all persisted fields', async () => {
    const response = await api.post(`${apiURL}/api/jobs`, { data: { ...basic, id: 999999, createdDate: '2000-01-01T00:00:00Z' } });
    assert.equal(response.status(), 201);
    const created = await response.json();
    assert.notEqual(created.id, 999999);
    assert.ok(Date.parse(created.createdDate) > Date.parse('2026-01-01'));
    const get = await api.get(`${apiURL}/api/jobs/${created.id}`);
    assert.deepEqual(await get.json(), created);
    const changed = { ...created, shape: 'U', leftReturnInches: 84, rightReturnInches: 60,
      edgeFinish: 'Bullnose', exposedEdgeMask: 17, roundedCornerMask: 3, quality: 'Premium',
      sinkType: 'Undermount', sinkWidthInches: 30, sinkDepthInches: 18, sinkOffsetInches: 45,
      projectLocation: 'Adyar', installationArea: 'Bathroom', jobNotes: 'Restart persistence fixture',
      id: 999999, createdDate: '2000-01-01T00:00:00Z' };
    const update = await api.put(`${apiURL}/api/jobs/${created.id}`, { data: changed });
    assert.equal(update.status(), 200);
    fixture = await update.json();
    assert.equal(fixture.id, created.id);
    assert.equal(fixture.createdDate, created.createdDate);
    for (const key of Object.keys(basic)) assert.deepEqual(fixture[key], changed[key], key);
    fs.writeFileSync(`${output}/restart-fixture.json`, JSON.stringify(fixture, null, 2));
  });
  await test('HTTP invalid payloads return 400 without creating records', async () => {
    const before = (await (await api.get(`${apiURL}/api/jobs`)).json()).length;
    const invalid = [
      { customerName: '   ' }, { material: 'Unknown' }, { quality: 'Unknown' },
      { lengthInches: 0 }, { depthInches: -1 }, { lengthInches: 12001 },
      { lengthInches: null }, { shape: 'U', leftReturnInches: 84, rightReturnInches: null },
      { shape: 'U', lengthInches: 48, leftReturnInches: 84, rightReturnInches: 84 },
      { shape: 'L', leftReturnInches: 24 }, { exposedEdgeMask: 16 }, { roundedCornerMask: 16 },
      { shape: 'L', leftReturnInches: 84, roundedCornerMask: 8 },
      { sinkType: 'Undermount' }, { sinkType: 'Undermount', sinkWidthInches: 30, sinkDepthInches: 23, sinkOffsetInches: 45 },
      { projectLocation: 'x'.repeat(201) }, { jobNotes: 'x'.repeat(1001) }, { installationArea: 'Unknown' },
    ];
    for (const patch of invalid) {
      const response = await api.post(`${apiURL}/api/jobs`, { data: { ...basic, ...patch } });
      assert.equal(response.status(), 400, `Unexpected acceptance: ${JSON.stringify(patch)}`);
    }
    const after = (await (await api.get(`${apiURL}/api/jobs`)).json()).length;
    assert.equal(after, before);
  });
  await test('HTTP missing job and malformed JSON are handled', async () => {
    assert.equal((await api.get(`${apiURL}/api/jobs/2147483647`)).status(), 404);
    assert.equal((await api.put(`${apiURL}/api/jobs/2147483647`, { data: basic })).status(), 404);
    assert.equal((await api.post(`${apiURL}/api/jobs`, { data: '{invalid', headers: { 'Content-Type': 'application/json' } })).status(), 400);
  });
  const browser = await chromium.launch();
  let { context, page } = await fresh(browser);
  await test('Default rectangle, required customer, and baseline INR 2200', async () => {
    await page.goto('/jobs/new');
    await expect(page.getByRole('heading', { name: 'Create a countertop quote' })).toBeVisible();
    await expect(total(page)).toHaveText(money(2200));
    await expect(page.getByRole('button', { name: 'Save job', exact: true }).last()).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Rectangle', exact: true })).toHaveAttribute('aria-pressed', 'true');
  }, page);
  await test('SVG spacing regression and responsive overflow checks', async () => {
    for (const width of [1672, 1440, 1366, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.evaluate(() => document.fonts.ready);
      const problems = await page.evaluate(() => {
        const failures = [];
        if (document.documentElement.scrollWidth > window.innerWidth + 1) failures.push(`horizontal overflow ${document.documentElement.scrollWidth}/${window.innerWidth}`);
        for (const icon of document.querySelectorAll('.ui-icon')) {
          const box = icon.getBoundingClientRect();
          if (box.height > 32 || box.width > 32) failures.push(`oversized icon ${box.width}x${box.height}`);
        }
        for (const button of document.querySelectorAll('.plan-toolbar button')) {
          if (button.getBoundingClientRect().height > 64) failures.push('stretched toolbar button');
        }
        for (const row of document.querySelectorAll('.price-breakdown tbody tr')) {
          if (row.getBoundingClientRect().height > 115) failures.push('stretched quote row');
        }
        return failures;
      });
      assert.deepEqual(problems, [], `viewport ${width}: ${problems.join(', ')}`);
      if ([1672, 390].includes(width)) await page.screenshot({ path: `${output}/rectangle-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 1672, height: 1000 });
  }, page);
  await test('All quality tiers and material controls', async () => {
    await openSettings(page, 'Material & quality');
    await page.getByLabel('Quality', { exact: true }).selectOption('Mid-range');
    await expect(total(page)).toHaveText(money(3400));
    await page.getByLabel('Quality', { exact: true }).selectOption('Premium');
    await expect(total(page)).toHaveText(money(4600));
    await page.getByLabel('Material', { exact: true }).selectOption('Quartz');
    await expect(total(page)).toHaveText(money(4600));
    await page.getByLabel('Quality', { exact: true }).selectOption('Budget');
  }, page);
  await test('Drawing units and toolbar focus actions', async () => {
    await page.getByRole('button', { name: 'Metric (m)', exact: true }).click();
    await expect(page.locator('.counter-plan')).toContainText('3.048 m');
    await page.getByRole('button', { name: 'Feet & inches', exact: true }).click();
    await expect(page.locator('.counter-plan')).toContainText('10 ft 0 in');
    await page.getByRole('button', { name: 'Add note', exact: true }).click();
    await expect(page.getByLabel('Job notes (optional)', { exact: true })).toBeFocused();
    await page.getByRole('button', { name: 'Add sink', exact: true }).click();
    await expect(page.getByLabel('Cutout type', { exact: true })).toHaveValue('Undermount');
    await expect(total(page)).toHaveText(money(3200));
  }, page);
  await test('Edge mouse/keyboard controls, corner upgrades, and INR 4000 example', async () => {
    await openSettings(page, 'Edge finishing');
    await page.getByLabel('Edge finish', { exact: true }).selectOption('Bevel');
    const edge = page.getByRole('button', { name: /^Edge 1,/ });
    const box = await edge.boundingBox();
    assert.ok(box);
    await page.mouse.click(box.x + box.width/2, box.y + box.height/2);
    await expect(edge).toHaveAttribute('aria-pressed', 'true');
    await expect(total(page)).toHaveText(money(3700));
    await page.getByRole('button', { name: /^Corner C1,/ }).click();
    await page.getByRole('button', { name: /^Corner C2,/ }).focus();
    await page.keyboard.press('Space');
    await expect(total(page)).toHaveText(money(4000));
    await edge.focus(); await page.keyboard.press('Enter');
    await expect(total(page)).toHaveText(money(3500));
    await page.keyboard.press('Enter');
    await expect(total(page)).toHaveText(money(4000));
  }, page);
  let savedId;
  await test('Save complete job, navigate without warning, refresh and reopen', async () => {
    await page.getByLabel('Customer name', { exact: true }).fill(fullFlowName);
    await page.getByLabel('Project / Location', { exact: true }).fill('Anna Nagar');
    await page.getByLabel('Installation area', { exact: true }).selectOption('Kitchen');
    await page.getByLabel('Job notes (optional)', { exact: true }).fill('Full design persistence');
    const responsePromise = page.waitForResponse(response => response.url().endsWith('/api/jobs') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Save job', exact: true }).last().click();
    const response = await responsePromise;
    assert.equal(response.status(), 201);
    const saved = await response.json(); savedId = saved.id;
    await expect(page).toHaveURL(new RegExp(`/jobs/${savedId}$`));
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await expect(total(page)).toHaveText(money(4000));
    await page.reload();
    await expect(page.getByLabel('Customer name', { exact: true })).toHaveValue(fullFlowName);
    await expect(total(page)).toHaveText(money(4000));
    await expect(page.getByLabel('Project / Location', { exact: true })).toHaveValue('Anna Nagar');
    await expect(page.getByLabel('Job notes (optional)', { exact: true })).toHaveValue('Full design persistence');
  }, page);
  await test('Edit, save, and refresh a complete quote', async () => {
    await page.getByRole('spinbutton', { name: 'Length feet', exact: true }).fill('5');
    await openSettings(page, 'Sink cutout');
    await expect(page.getByRole('button', { name: 'Save changes', exact: true }).last()).toBeDisabled();
    await page.getByLabel('Offset from left edge (in)', { exact: true }).fill('15');
    await expect(total(page)).toHaveText(money(2650));
    await page.getByRole('button', { name: 'Save changes', exact: true }).last().click();
    await expect(page.getByRole('status')).toHaveText('Changes saved');
    await page.reload(); await expect(total(page)).toHaveText(money(2650));
  }, page);
  await test('Unsaved navigation: stay, revert, discard, and browser Back', async () => {
    const notes = page.getByLabel('Job notes (optional)', { exact: true });
    await notes.fill('Unsaved note');
    await page.getByRole('link', { name: 'Jobs', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Stay here', exact: true }).click();
    await expect(notes).toHaveValue('Unsaved note');
    await notes.fill('Full design persistence');
    await page.getByRole('link', { name: 'Jobs', exact: true }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await page.getByRole('link', { name: fullFlowName, exact: true }).click();
    await notes.fill('Discard this');
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Discard and leave', exact: true }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await page.getByRole('link', { name: fullFlowName, exact: true }).click();
    await expect(notes).toHaveValue('Full design persistence');
  }, page);
  await context.close();
  ({ context, page } = await fresh(browser));
  await page.goto('/jobs/new');
  await test('L/U areas, unequal returns, and clearing obsolete selections', async () => {
    await page.getByRole('button', { name: 'L-shape', exact: true }).click();
    await expect(total(page)).toHaveText(money(3300));
    await page.getByRole('button', { name: /^Corner C1,/ }).click();
    await page.getByRole('button', { name: 'L-shape', exact: true }).click();
    await expect(total(page)).toHaveText(money(3450));
    await page.getByRole('button', { name: 'U-shape', exact: true }).click();
    await expect(total(page)).toHaveText(money(4400));
    await expect(page.getByRole('button', { name: /^Corner C1,/ })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('spinbutton', { name: 'Right overall return feet', exact: true }).fill('5');
    await expect(total(page)).toHaveText(money(3960));
    await page.screenshot({ path: `${output}/unequal-u-desktop.png`, fullPage: true });
  }, page);
  await test('Invalid geometry and cutouts block saving and explain why', async () => {
    await page.getByLabel('Customer name', { exact: true }).fill('Invalid input test');
    await page.getByRole('spinbutton', { name: 'Left overall return feet', exact: true }).fill('2');
    await expect(page.getByRole('button', { name: 'Save job', exact: true }).last()).toBeDisabled();
    await expect(page.locator('#dimensions-error')).toContainText('longer than the depth');
    await page.getByRole('spinbutton', { name: 'Left overall return feet', exact: true }).fill('7');
    await page.getByRole('button', { name: 'Add sink', exact: true }).click();
    await page.getByLabel('Cutout depth (in)', { exact: true }).fill('30');
    await expect(page.locator('#sink-error')).toContainText('1 inch');
    await expect(page.getByRole('button', { name: 'Save job', exact: true }).last()).toBeDisabled();
    await page.getByLabel('Cutout type', { exact: true }).selectOption('None');
    await expect(total(page)).toHaveText(money(3960));
  }, page);
  await test('Reset confirmation preserves customer details', async () => {
    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(total(page)).toHaveText(money(3960));
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(total(page)).toHaveText(money(2200));
    await expect(page.getByLabel('Customer name', { exact: true })).toHaveValue('Invalid input test');
  }, page);
  await test('Failed save preserves draft and retry succeeds', async () => {
    let fail = true;
    await page.route('**/api/jobs', async route => {
      if (route.request().method() === 'POST' && fail) { fail = false; await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }); }
      else await route.continue();
    });
    await page.getByRole('button', { name: 'Save job', exact: true }).last().click();
    await expect(page.getByRole('alert')).toContainText('Request failed');
    await expect(page.getByLabel('Customer name', { exact: true })).toHaveValue('Invalid input test');
    await expect(page.getByRole('status')).toHaveText('Unsaved changes');
    await page.getByRole('button', { name: 'Save job', exact: true }).last().click();
    await expect(page).toHaveURL(/\/jobs\/\d+$/);
    await page.unroute('**/api/jobs');
  }, page);
  await context.close();
  for (const width of [1672, 390]) {
    ({ context, page } = await fresh(browser, { width, height: 1000 }));
    await page.goto('/jobs/new');
    await test(`Accessibility scan at ${width}px`, async () => {
      const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      fs.writeFileSync(`${output}/accessibility-${width}.json`, JSON.stringify(scan.violations, null, 2));
      assert.deepEqual(scan.violations.map(v => `${v.id}: ${v.description}`), []);
    }, page);
    await context.close();
  }
  ({ context, page } = await fresh(browser));
  await test('Jobs empty state and recovery action', async () => {
    await page.route('**/api/jobs', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'No jobs yet' })).toBeVisible();
    await page.locator('.empty-state').getByRole('link', { name: '+ Create job' }).click();
    await expect(page.locator('.live-quote-total')).toHaveText(money(2200));
  }, page);
  await context.close();
  ({ context, page } = await fresh(browser));
  await test('Jobs API error state and retry', async () => {
    let fail = true;
    await page.route('**/api/jobs', route => fail ? route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }) : route.continue());
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Jobs couldn’t load' })).toBeVisible({ timeout: 20000 });
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Your jobs', exact: true })).toBeVisible();
  }, page);
  await context.close();
  await browser.close();
  for (const [name, engine] of [['Firefox', firefox], ['WebKit', webkit]]) {
    await test(`${name} basic form and quote smoke test`, async () => {
      const otherBrowser = await engine.launch();
      const other = await fresh(otherBrowser, { width: 1280, height: 900 });
      try {
        await other.page.goto('/jobs/new');
        await expect(total(other.page)).toHaveText(money(2200));
        // Capture the first rendered frame before WebKit's cold-start actionability check.
        await other.page.screenshot({ path: `${output}/${name.toLowerCase()}-smoke.png`, fullPage: true });
        await other.page.getByRole('button', { name: 'L-shape', exact: true }).click({ timeout: 30000 });
        await expect(total(other.page)).toHaveText(money(3300));
      } finally { await other.context.close(); await otherBrowser.close(); }
    });
  }
  await test('No uncaught JavaScript errors', async () => assert.deepEqual(consoleErrors, []));
  const report = { date: new Date().toISOString(), passed: results.filter(r => r.passed).length, failed: results.filter(r => !r.passed).length, results };
  fs.writeFileSync(`${output}/e2e-report.json`, JSON.stringify(report, null, 2));
  console.log(`RESULT ${report.passed} passed, ${report.failed} failed`);
  await api.dispose();
  process.exitCode = report.failed ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
