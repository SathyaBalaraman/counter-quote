const { webkit, expect } = require('@playwright/test');
const fs = require('node:fs');
(async () => {
  const browser = await webkit.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await page.goto(`${process.env.BASE_URL}/jobs/new`);
    await expect(page.locator('.quote-total strong')).toHaveText('₹2,200.00');
    const shape = page.getByRole('button', { name: 'L-shape', exact: true });
    await page.screenshot({ path: '/results/webkit-before.png', fullPage: true });
    console.log(JSON.stringify(await shape.evaluate(el => ({ box: el.getBoundingClientRect().toJSON(), visible: getComputedStyle(el).visibility, display: getComputedStyle(el).display, disabled: el.disabled, detailsOpen: el.closest('details')?.open })), null, 2));
    await shape.click({ timeout: 20000 });
    await expect(page.locator('.quote-total strong')).toHaveText('₹3,300.00');
    await page.screenshot({ path: '/results/webkit-after.png', fullPage: true });
    fs.writeFileSync('/results/webkit-result.json', JSON.stringify({ passed: true }));
    console.log('PASS WebKit pointer shape selection');
  } catch (error) {
    fs.writeFileSync('/results/webkit-result.json', JSON.stringify({ passed: false, error: String(error) }));
    await page.screenshot({ path: '/results/webkit-failure.png', fullPage: true });
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
