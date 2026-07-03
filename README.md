# Beeceptor HTTP Callout — Playwright Automation

End-to-end Playwright automation for Beeceptor's [HTTP Callout](https://beeceptor.com/docs/proxy-rule-http-callout/)
proxy rule. The test creates (or reuses) a mock endpoint, configures a callout
rule, triggers the endpoint, verifies the callout fired via request history,
and cleans up the test data.

## What it does

| Step | Action |
|------|--------|
| 1 | Create or reuse a Beeceptor mock endpoint |
| 2 | Configure an HTTP Callout rule (fires a background request at a receiver endpoint) |
| 3 | Trigger the mock endpoint with a `POST /orders` |
| 4 | Verify the call landed by reading the request history |
| 5 | Clear the history and remove the rule |

## The gating caveat (read this)

Configuring a Proxy / HTTP Callout rule is a **signed-in, paid-plan**
capability on Beeceptor. Creating an endpoint and triggering it are free and
anonymous.

The test is written to handle both cases:

- **With an account** (`BEECEPTOR_EMAIL` / `BEECEPTOR_PASSWORD` in `.env`): it
  signs in and configures the callout rule for real.
- **Anonymously**: it detects the sign-in / upgrade wall, records that the
  callout-config step was skipped by design, and still proves the reachable
  half of the flow — create → trigger → observe in request history.

This keeps the run green against something we control instead of failing on a
paywall.

## Setup

```bash
npm install
npx playwright install chromium
cp .env.example .env   # optional: add your Beeceptor login
```

## Run

```bash
npm run test:headed    # visible browser (use this for the demo)
npm test               # headless
npm run report         # open the HTML report + trace afterwards
```

Screenshots for each step are written to `artifacts/`, and a full Playwright
trace is captured on every run (`npm run report` to explore it).

## Project layout

```
tests/beeceptor-callout.spec.js   the end-to-end flow, one step per phase
lib/beeceptor.js                  URL builders + endpoint/gating helpers
playwright.config.js              headed-by-default, serial, trace on
.env.example                      configurable endpoint name + optional login
artifacts/                        step-by-step screenshots from the last run
```

## Configuration

| Variable | Default | Purpose |
|----------|---------|---------|
| `BEECEPTOR_ENDPOINT` | `shashi-callout-demo` | Endpoint name (stable so it's reused) |
| `BEECEPTOR_EMAIL` | — | Optional login for callout config |
| `BEECEPTOR_PASSWORD` | — | Optional login |
| `HEADED` | `true` | Run browser headed (`false` for CI) |
