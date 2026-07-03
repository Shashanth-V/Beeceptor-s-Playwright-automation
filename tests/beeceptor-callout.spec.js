require('dotenv').config();
const { test, expect, request } = require('@playwright/test');
const bee = require('../lib/beeceptor');

const ENDPOINT = process.env.BEECEPTOR_ENDPOINT || 'shashi-callout-demo';
const EMAIL = process.env.BEECEPTOR_EMAIL;
const PASSWORD = process.env.BEECEPTOR_PASSWORD;
const CALLOUT_TARGET = process.env.CALLOUT_TARGET || 'https://postman-echo.com/get';

test.describe('Beeceptor HTTP Callout', () => {
  test('create endpoint, configure callout, trigger, verify, cleanup', async ({
    page,
  }) => {
    const signedIn = Boolean(EMAIL && PASSWORD);

    // Deleting a rule triggers a native confirm() dialog; accept them all so
    // cleanup actually removes rules instead of cancelling.
    page.on('dialog', (d) => d.accept().catch(() => {}));

    await test.step('Sign in', async () => {
      if (signedIn) await bee.signIn(page, EMAIL, PASSWORD);
    });

    await test.step('Create or reuse the mock endpoint', async () => {
      const ready = await bee.createOrReuseEndpoint(page, ENDPOINT);
      await bee.shot(page, '01-endpoint-console');
      expect(ready, 'endpoint console should be reachable').toBeTruthy();
    });

    let calloutConfigured = false;
    await test.step('Configure the HTTP Callout rule', async () => {
      if (!signedIn) {
        test.info().annotations.push({
          type: 'skipped',
          description:
            'No credentials given. Configuring an HTTP Callout rule needs a ' +
            'signed-in account, so this runs the anonymous create/trigger/' +
            'verify flow instead. Set BEECEPTOR_EMAIL/PASSWORD to enable it.',
        });
        return;
      }

      await bee.openConsole(page, ENDPOINT);
      await bee.openMockRules(page);
      await bee.deleteAllRules(page); // clean slate so our rule is the match
      await bee.configureCallout(page, CALLOUT_TARGET);
      await bee.shot(page, '02-callout-configured');
      calloutConfigured = true;
    });

    await test.step('Trigger the API call and verify', async () => {
      const api = await request.newContext();

      if (calloutConfigured) {
        // The callout is synchronous, so Beeceptor relays the target's
        // response back to us. A 200 carrying postman-echo's body — stamped
        // with our endpoint as x-forwarded-host — proves the callout fired
        // and reached the external target.
        const res = await api.get(bee.endpointUrl(ENDPOINT) + '/');
        const body = await res.text();
        expect(res.status(), 'callout should relay a 200').toBe(200);
        expect(body, 'body should come from the callout target').toContain(
          'postman-echo.com',
        );
        expect(body, 'body should show it passed through the endpoint').toContain(
          ENDPOINT,
        );
        await test
          .info()
          .attach('relayed-callout-response', {
            body,
            contentType: 'application/json',
          });
      } else {
        // Anonymous fallback: open the live request log, fire a call while it
        // watches, and confirm the request shows up.
        await bee.openConsole(page, ENDPOINT);
        const res = await api.post(bee.endpointUrl(ENDPOINT) + '/orders', {
          data: { orderId: 'PW-1001', source: 'playwright' },
        });
        expect(res.status(), 'endpoint should respond').toBeLessThan(500);
        await expect(
          page.getByText('/orders').first(),
          'the triggered call should appear in the live request log',
        ).toBeVisible({ timeout: 20_000 });
      }

      await api.dispose();
      await bee.shot(page, '03-verified');
    });

    await test.step('Clean up test data', async () => {
      if (calloutConfigured) {
        await bee.openConsole(page, ENDPOINT);
        await bee.openMockRules(page);
        await bee.deleteAllRules(page);
      }
      await bee.shot(page, '04-cleanup');
    });
  });
});
