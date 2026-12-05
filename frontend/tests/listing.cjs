const { chromium, request, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const fs = require('node:fs');
const assert = require('node:assert/strict');
const baseURL = process.env.BASE_URL;
const apiURL = process.env.API_URL;
const results = [];
const money = amount => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
const basic = { customerName: 'Listing rectangle', material: 'Granite', quality: 'Budget', shape: 'Rectangle', lengthInches: 120, depthInches: 24, leftReturnInches: null, rightReturnInches: null, edgeFinish: 'Eased', exposedEdgeMask: 0, roundedCornerMask: 0, sinkType: 'None', sinkWidthInches: null, sinkDepthInches: null, sinkOffsetInches: null, estimatedPrice: 2200 };

(async () => {
  const api = await request.newContext();
  const catalogue = await (await api.get(`${apiURL}/api/materials`)).json();
  assert.ok(catalogue.length >= 3);
  const saved = [];
  for (const patch of [{}, { customerName: 'Listing L counter', shape: 'L', leftReturnInches: 84, material: 'Quartz', estimatedPrice: 3300 }, { customerName: 'Listing U counter', shape: 'U', leftReturnInches: 84, rightReturnInches: 60, quality: 'Premium', estimatedPrice: 8280 }]) {
    const response = await api.post(`${apiURL}/api/jobs`, { data: { ...basic, ...patch } });
    assert.equal(response.status(), 201); saved.push(await response.json());
  }
  const legacy = { ...saved[0], id: 900001, customerName: 'Legacy invalid material', material: 'string', estimatedPrice: null, updatedDate: null };
  const missing = { ...saved[0], id: 900002, customerName: 'Legacy incomplete', lengthInches: null, depthInches: null, estimatedPrice: null, updatedDate: null };
  const current = { ...saved[0], id: 900003, customerName: 'Legacy full design', estimatedPrice: null, updatedDate: null };
  const fixtures = [...saved, legacy, missing, current];
  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const errors = []; page.on('pageerror', error => errors.push(String(error)));
  await page.route('**/api/jobs', route => route.request().method() === 'GET' ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fixtures) }) : route.continue());
  async function test(name, run) {
    try { await run(); results.push({ name, passed: true }); console.log(`PASS ${name}`); }
    catch (error) { results.push({ name, passed: false, error: String(error.stack || error) }); console.log(`FAIL ${name}: ${error.message}`); await page.screenshot({ path: `/results/listing-failure-${results.length}.png`, fullPage: true }); }
  }
  const dataRows = () => page.locator('.jobs-listing tbody tr');
  await test('Nine columns, geometry previews, saved quotations, and compact rows', async () => {
    await page.goto('/');
    await expect(dataRows()).toHaveCount(fixtures.length);
    await expect(page.locator('.jobs-listing thead th')).toHaveCount(9);
    for (const job of saved) {
      const row = page.getByRole('row', { name: `Job ${job.id}, ${job.customerName}`, exact: true });
      await expect(row).toContainText(money(job.estimatedPrice));
      await expect(row.locator('svg.shape-thumbnail')).toHaveAttribute('viewBox', new RegExp(`^0 0 120 ${job.shape === 'Rectangle' ? 24 : 84}$`));
      assert.ok((await row.boundingBox()).height < 90);
    }
    await page.screenshot({ path: '/results/jobs-desktop.png', fullPage: true });
  });
  await test('Combined customer search, material filter, shape filter, and clear', async () => {
    await page.getByLabel('Search jobs', { exact: true }).fill('listing');
    await page.getByLabel('Material', { exact: true }).selectOption('Quartz');
    await page.getByLabel('Shape', { exact: true }).selectOption('L');
    await expect(dataRows()).toHaveCount(1);
    await expect(dataRows()).toContainText('Listing L counter');
    await expect(page.getByRole('status')).toContainText('1 matching job');
    await expect(page).toHaveURL(/material=Quartz/);
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await expect(dataRows()).toHaveCount(fixtures.length);
    await page.getByLabel('Search jobs', { exact: true }).fill(`#${saved[2].id}`);
    await expect(dataRows()).toHaveCount(1);
    await expect(dataRows()).toContainText('Listing U counter');
  });
  await test('Highest/lowest prices and recent/oldest ordering', async () => {
    await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
    await page.getByLabel('Sort by', { exact: true }).selectOption('highest');
    await expect(dataRows().first()).toContainText('Listing U counter');
    await page.getByLabel('Sort by', { exact: true }).selectOption('lowest');
    await expect(dataRows().first()).toContainText(money(2200));
    await expect(dataRows().last()).toContainText('Not available');
    await page.getByLabel('Sort by', { exact: true }).selectOption('recent');
    await expect(dataRows().first()).toContainText('Listing U counter');
    await page.getByLabel('Sort by', { exact: true }).selectOption('oldest');
    await expect(dataRows()).toHaveCount(fixtures.length);
  });
  await test('Legacy invalid material and missing configuration remain explicit', async () => {
    const invalid = page.getByRole('row', { name: 'Job 900001, Legacy invalid material', exact: true });
    await expect(invalid).toContainText('string'); await expect(invalid).toContainText('Unlisted material'); await expect(invalid).toContainText('Not available');
    const incomplete = page.getByRole('row', { name: 'Job 900002, Legacy incomplete', exact: true });
    await expect(incomplete).toContainText('Measurements not saved'); await expect(incomplete).toContainText('Not recorded');
    const oldFull = page.getByRole('row', { name: 'Job 900003, Legacy full design', exact: true });
    await expect(oldFull).toContainText('Current estimate'); await expect(oldFull).toContainText(money(2200));
    await expect(page.locator('.jobs-listing')).not.toContainText(/NaN|undefined|null/);
  });
  await test('No-match state and clear action', async () => {
    await page.getByLabel('Search jobs', { exact: true }).fill('no-such-customer');
    await expect(page.getByRole('heading', { name: 'No matching jobs' })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('0 matching jobs');
    await page.getByRole('button', { name: 'Clear filters', exact: true }).last().click();
    await expect(dataRows()).toHaveCount(fixtures.length);
  });
  await test('Desktop/tablet/mobile layout retains every column without page overflow', async () => {
    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const metrics = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, columns: [...document.querySelectorAll('.jobs-listing thead th')].filter(el => getComputedStyle(el).display !== 'none').length }));
      assert.ok(metrics.scroll <= metrics.width + 1, JSON.stringify(metrics)); assert.equal(metrics.columns, 9);
      if (width === 390) await page.screenshot({ path: '/results/jobs-mobile.png', fullPage: true });
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
  });
  await test('List accessibility scan', async () => {
    const scan = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    fs.writeFileSync('/results/jobs-accessibility.json', JSON.stringify(scan.violations, null, 2));
    assert.deepEqual(scan.violations.map(v => `${v.id}: ${v.description}`), []);
  });
  await test('Row keyboard navigation and Open action use existing details route', async () => {
    const row = page.getByRole('row', { name: `Job ${saved[1].id}, Listing L counter`, exact: true });
    await row.focus(); await page.keyboard.press('Enter'); await expect(page).toHaveURL(new RegExp(`/jobs/${saved[1].id}$`));
    await expect(page.getByRole('button', { name: 'L-shape', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/');
    await page.getByRole('link', { name: `Open job ${saved[2].id} for Listing U counter`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/jobs/${saved[2].id}$`));
    await page.goto('/');
    await page.getByRole('row', { name: `Job ${saved[0].id}, Listing rectangle`, exact: true }).getByRole('cell', { name: 'Budget', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/jobs/${saved[0].id}$`));
  });
  await test('Create Job navigation and catalogue-backed dropdown', async () => {
    await page.goto('/'); await page.locator('.jobs-listing').getByRole('link', { name: '+ Create job', exact: true }).click();
    await expect(page).toHaveURL(`${baseURL}/jobs/new`);
    await page.locator('details.option-section').filter({ has: page.locator('summary span', { hasText: 'Material & quality' }) }).locator('summary').click();
    assert.deepEqual(await page.getByLabel('Material', { exact: true }).locator('option').allTextContents(), catalogue.map(m => m.name));
  });
  await test('Invalid legacy material is preserved in editor and cannot save unchanged', async () => {
    await page.route('**/api/jobs/900001', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(legacy) }));
    await page.goto('/jobs/900001');
    await expect(page.locator('.notice')).toContainText('not in the catalogue');
    await expect(page.getByRole('button', { name: 'Save changes', exact: true }).last()).toBeDisabled();
    await page.locator('details.option-section').filter({ has: page.locator('summary span', { hasText: 'Material & quality' }) }).locator('summary').click();
    await expect(page.getByLabel('Material', { exact: true })).toHaveValue('string');
  });
  await test('No uncaught listing JavaScript errors', async () => assert.deepEqual(errors, []));
  const report = { passed: results.filter(r => r.passed).length, failed: results.filter(r => !r.passed).length, results };
  fs.writeFileSync('/results/listing-report.json', JSON.stringify(report, null, 2));
  console.log(`LISTING RESULT ${report.passed} passed, ${report.failed} failed`);
  await context.close(); await browser.close(); await api.dispose(); process.exitCode = report.failed ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
