require('dotenv').config();
const { test, expect, request } = require('@playwright/test');
const bee = require('../lib/beeceptor');

const ENDPOINT = process.env.BEECEPTOR_ENDPOINT || 'shashi-callout-demo';
const RECEIVER = `${ENDPOINT}-receiver`;
const EMAIL = process.env.BEECEPTOR_EMAIL;
const PASSWORD = process.env.BEECEPTOR_PASSWORD;

test.describe('Beeceptor HTTP Callout', () => {
  test('create endpoint, configure callout, trigger, verify, cleanup', async ({
    page,
  }) => {
    await test.step('Create or reuse the mock endpoint', async () => {
      const ready = await bee.createOrReuseEndpoint(page, ENDPOINT);
      await bee.shot(page, '01-endpoint-console');
      expect(ready, 'endpoint console should be reachable').toBeTruthy();
    });

    let calloutConfigured = false;
    await test.step('Configure the HTTP Callout rule', async () => {
      if (EMAIL && PASSWORD) {
        await signIn(page, EMAIL, PASSWORD);
      }

      await page.goto(bee.consoleUrl(ENDPOINT), {
        waitUntil: 'domcontentloaded',
      });

      if (await bee.isFeatureGated(page)) {
        test.info().annotations.push({
          type: 'gated',
          description:
            'Callout config needs a signed-in, callout-capable account. ' +
            'Ran anonymously, so this step was skipped by design.',
        });
        await bee.shot(page, '02-callout-gated');
        return;
      }

      await page.getByRole('link', { name: /mock rules/i }).first().click();
      await page
        .getByRole('button', { name: /additional rule types/i })
        .click();
      await page
        .getByRole('button', { name: /create proxy or callout/i })
        .click();

      // Async callout: reply instantly, fire the callout at the receiver.
      await page
        .getByRole('radio', { name: /instant mock response/i })
        .check();
      await page
        .getByLabel(/callout url|request path|target url/i)
        .first()
        .fill(bee.endpointUrl(RECEIVER));

      await page.getByRole('button', { name: /save/i }).first().click();
      await bee.shot(page, '02-callout-configured');
      calloutConfigured = true;
    });

    // Beeceptor's console tails requests live, so open it first and fire the
    // call while it's watching rather than reloading afterwards.
    await test.step('Open the console request log', async () => {
      const target = calloutConfigured ? RECEIVER : ENDPOINT;
      await page.goto(bee.consoleUrl(target), {
        waitUntil: 'domcontentloaded',
      });
      const accept = page.getByRole('button', { name: /^accept$/i });
      if (await accept.isVisible().catch(() => false)) await accept.click();
    });

    await test.step('Trigger the API call', async () => {
      const api = await request.newContext();
      const res = await api.post(bee.endpointUrl(ENDPOINT) + '/orders', {
        data: { orderId: 'PW-1001', source: 'playwright' },
      });
      expect(res.status(), 'mock endpoint should respond').toBeLessThan(500);
      await api.dispose();
    });

    await test.step('Verify the request was captured', async () => {
      await expect(
        page.getByText('/orders').first(),
        'the triggered call should appear in the live request log',
      ).toBeVisible({ timeout: 20_000 });
      await bee.shot(page, '03-request-captured');
    });

    await test.step('Clean up test data', async () => {
      await page.goto(bee.consoleUrl(ENDPOINT), {
        waitUntil: 'domcontentloaded',
      });

      const clearBtn = page.getByRole('button', {
        name: /clear (all )?(requests|history|logs)/i,
      });
      if (await clearBtn.first().isVisible().catch(() => false)) {
        await clearBtn.first().click();
        const confirm = page.getByRole('button', { name: /confirm|yes|ok/i });
        if (await confirm.first().isVisible().catch(() => false)) {
          await confirm.first().click();
        }
      }

      if (calloutConfigured) {
        const del = page.getByRole('button', { name: /delete|remove/i });
        if (await del.first().isVisible().catch(() => false)) {
          await del.first().click();
        }
      }
      await bee.shot(page, '04-cleanup');
    });
  });
});

async function signIn(page, email, password) {
  await page.goto('https://app.beeceptor.com/login', {
    waitUntil: 'domcontentloaded',
  });
  const emailField = page.locator('input[type="email"], input[name="email"]');
  if (!(await emailField.first().isVisible().catch(() => false))) return;
  await emailField.first().fill(email);
  await page
    .locator('input[type="password"], input[name="password"]')
    .first()
    .fill(password);
  await page.getByRole('button', { name: /sign in|log in/i }).first().click();
  await page.waitForLoadState('networkidle').catch(() => {});
}
