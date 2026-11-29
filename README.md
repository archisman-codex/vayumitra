# VayuMitra

A winter-smog and urban air-pollution assistant for Indian cities.

## What it does

| Tab                | Purpose                                                              |
| ------------------ | -------------------------------------------------------------------- |
| AI Advisor         | Answers questions using your profile and live Open-Meteo conditions  |
| Daily Routines     | Time-of-day guidance and a checklist                                 |
| Indoor Hacks       | Estimates how interventions change indoor PM2.5                      |
| Impact & Community | CO2 from switching commute, and a notice for residents' associations |

## Run locally

Needs Node.js 22.12 or newer.

```bash
npm ci
npm run dev:server   # terminal 1, API on :3001
npm run dev          # terminal 2, app on :5173
```

An AI key is optional; see `.env.example`.

## Quality checks

```bash
npm run check        # lint, formatting, tests with coverage, build
```

## Layout

```
api/            serverless handler (Vercel) and its modules in api/_lib
server/         local Express wrapper around the same handler
shared/         CPCB AQI calculation used by API and client
client/src/     components, features (one per tab), lib
tests/          API and logic tests
```

## Security

- Request fields are validated against allow-lists; bodies are size-limited.
- Keys stay on the server and are sent to providers in headers.
- Provider errors are logged without being returned to the browser.
- Security headers, including a Content Security Policy, are set in `vercel.json`.
- Rate limiting is per server instance, not a global quota.

## Accessibility

Keyboard-operable controls, a skip link, text tables behind charts, live status messages and a
still hero image for reduced-motion users. Automated axe checks run in the tests.

## Limits

This is general guidance, not medical advice. AQI here is the PM2.5 sub-index only. Indoor
reduction factors are rough planning assumptions. Transport CO2 factors are mostly European
(EEA) averages, and the motorcycle figure is a non-EEA estimate.
