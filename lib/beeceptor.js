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

  await page.getByRole('button', { name: /create mock server/i }).click();
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2_000);
  return page.url().includes('/console/') || page.url().includes(name);
}

// The login page also offers OTP and social sign-in, so switch to the password
// tab and click the exact "Sign in" submit rather than "Send OTP".
async function signIn(page, email, password) {
  await page.goto('https://app.beeceptor.com/login', {
    waitUntil: 'domcontentloaded',
  });

  const passwordTab = page.getByRole('button', {
    name: /sign in with password/i,
  });
  if (await passwordTab.isVisible().catch(() => false)) {
    await passwordTab.click();
  }

  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes('/login'), {
    timeout: 20_000,
  });
}

// Open the endpoint console and clear the onboarding popup + cookie banner that
// otherwise sit on top of the rule controls.
async function openConsole(page, name) {
  await page.goto(consoleUrl(name), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6_000); // the console hydrates its config async
  await page
    .getByText("I'll explore myself!")
    .click({ force: true, timeout: 2_000 })
    .catch(() => {});
  await page
    .getByRole('button', { name: /^accept$/i })
    .click({ timeout: 1_500 })
    .catch(() => {});
}

async function openMockRules(page) {
  await page.getByText(/mock rules/i).first().click({ force: true });
  await page.waitForTimeout(1_200);
}

// Delete every rule on the endpoint for a clean, idempotent slate (the free
// plan caps rule count, so leftover rules from prior runs would pile up).
// Each delete fires a native confirm() dialog — the caller must register a
// page 'dialog' handler that accepts it, or the deletion is cancelled.
async function deleteAllRules(page) {
  for (let i = 0; i < 10; i++) {
    const before = await page.locator('button[title="Delete rule"]').count();
    if (before === 0) break;
    await page
      .locator('button[title="Delete rule"]')
      .first()
      .click({ force: true })
      .catch(() => {});
    // Wait for the row to actually detach before deleting the next one.
    await page
      .waitForFunction(
        (n) =>
          document.querySelectorAll('button[title="Delete rule"]').length < n,
        before,
        { timeout: 6_000 },
      )
      .catch(() => {});
  }
}

// Create a synchronous HTTP Callout rule that forwards to targetUrl. Assumes the
// Mock Rules panel is open. The target must be an external URL — Beeceptor
// rejects callouts back to a *.beeceptor.com endpoint (HTTP 582 invalid target).
async function configureCallout(page, targetUrl) {
  await page
    .getByRole('button', { name: /toggle dropdown/i })
    .first()
    .click({ force: true });
  await page.waitForTimeout(600);
  await page.getByText(/new callout rule/i).first().click({ force: true });

  const target = page.locator('#targetEndpoint:visible').first();
  await target.waitFor({ state: 'visible' });
  await target.fill(targetUrl);

  await page.getByRole('button', { name: /save/i }).last().click();
  await page.waitForTimeout(2_000);
}

module.exports = {
  ARTIFACT_DIR,
  endpointUrl,
  consoleUrl,
  shot,
  createOrReuseEndpoint,
  signIn,
  openConsole,
  openMockRules,
  deleteAllRules,
  configureCallout,
};
