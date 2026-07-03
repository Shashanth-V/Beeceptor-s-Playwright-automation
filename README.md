# Beeceptor HTTP Callout — Playwright Automation

End-to-end Playwright automation for Beeceptor's [HTTP Callout](https://beeceptor.com/docs/proxy-rule-http-callout/)
proxy rule. The test signs in, creates (or reuses) a mock endpoint, configures
a synchronous HTTP Callout rule, triggers the endpoint, verifies the callout
fired, and cleans up the rules it created.

## What it does

| Step | Action |
|------|--------|
| 1 | Sign in to Beeceptor (email + password) |
| 2 | Create or reuse a mock endpoint |
| 3 | Configure an HTTP Callout rule that forwards to an external target |
| 4 | Trigger the endpoint and verify the callout fired |
| 5 | Delete every rule to leave the endpoint clean |

## How verification works

The callout is **synchronous** ("wait for target response"), so Beeceptor
relays the target's response straight back to the caller. The target is
[`postman-echo.com`](https://postman-echo.com), which echoes the request it
receives. So triggering the endpoint returns a `200` whose body contains
`postman-echo.com` **and** an `x-forwarded-host` header naming our endpoint —
proof the request routed through Beeceptor, out via the callout, and back. No
brittle UI scraping needed; the HTTP response is the evidence.

Two things worth knowing, both learned the hard way and baked into the code:

- **The callout target must be external.** Beeceptor rejects callouts pointing
  back at a `*.beeceptor.com` endpoint with `HTTP 582 – invalid target`, so a
  second Beeceptor endpoint can't be used as the receiver.
- **Configuring a callout requires signing in.** Without credentials the test
  falls back to the anonymous create → trigger → verify-in-live-log flow and
  annotates that the callout step was skipped.

## Setup

```bash
npm install
npx playwright install chromium
cp .env.example .env    # then add your Beeceptor email + password
```

## Run

```bash
npm run test:headed     # visible browser (use this for the demo)
npm test                # headless
npm run report          # open the HTML report + trace afterwards
```

Step-by-step screenshots land in `artifacts/`, and a full Playwright trace is
captured on every run.

## Configuration

| Variable | Default | Purpose |
|----------|---------|---------|
| `BEECEPTOR_ENDPOINT` | `shashi-callout-demo` | Endpoint name (stable so it's reused) |
| `BEECEPTOR_EMAIL` | — | Beeceptor login; enables the callout-config step |
| `BEECEPTOR_PASSWORD` | — | Beeceptor login |
| `CALLOUT_TARGET` | `https://postman-echo.com/get` | External URL the callout forwards to |
| `HEADED` | `true` | Run browser headed (`false` for CI) |

`.env` is gitignored, so credentials never get committed.

## Project layout

```
tests/beeceptor-callout.spec.js   the end-to-end flow, one step per phase
lib/beeceptor.js                  sign-in, endpoint, rule + callout helpers
playwright.config.js              headed-by-default, serial, trace on
.env.example                      configurable endpoint, login, target
artifacts/                        step-by-step screenshots from the last run
```
