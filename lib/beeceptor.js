const path = require('path');

const ARTIFACT_DIR = path.join(__dirname, '..', 'artifacts');

function endpointUrl(name) {
  return `https://${name}.free.beeceptor.com`;
}

function consoleUrl(name) {
  return `https://beeceptor.com/console/${name}`;
}

async function shot(page, label) {
  const safe = label.replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, `${safe}.png`),
    fullPage: true,
  });
}

async function createOrReuseEndpoint(page, name) {
  await page.goto('https://beeceptor.com/', { waitUntil: 'domcontentloaded' });

  const nameField = page
    .getByPlaceholder(/payments-api/i)
    .or(page.getByRole('textbox').first())
    .first();
  await nameField.waitFor({ state: 'visible' });
  await nameField.fill(name);

  const createButton = page.getByRole('button', {
    name: /create mock server/i,
  });
  await createButton.click();

  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2_000);
  return page.url().includes('/console/') || page.url().includes(name);
}

// Proxy/callout rules sit behind sign-in and a paid plan, so an anonymous run
// hits a wall here. Detect it instead of failing on something we don't control.
async function isFeatureGated(page) {
  const gates = [
    page.getByText(/sign in|log in|create.*account/i),
    page.getByText(/upgrade|paid plan|premium|not available on your plan/i),
  ];
  for (const gate of gates) {
    if (await gate.first().isVisible().catch(() => false)) return true;
  }
  return false;
}

module.exports = {
  ARTIFACT_DIR,
  endpointUrl,
  consoleUrl,
  shot,
  createOrReuseEndpoint,
  isFeatureGated,
};
