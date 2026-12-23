# ShiftFlow
A bilingual employee scheduling and attendance application for small teams in Japan.

## Problem
Small businesses and part-time employers need a simple way to manage workers, shifts, actual hours, and estimated wage costs without maintaining spreadsheets.

## Features
- Employee profiles and hourly wage rates; archive/restore
- Weekly schedule with overlapping-shift validation and break minutes
- Server-time clock-in/out, completed attendance corrections
- Monthly hours and base wage estimates, CSV export
- Japanese and English interface; dates and clock display use JST
- Owner-isolated persistent D1/SQLite tables

## Architecture
```mermaid
flowchart LR
    UI[Responsive JavaScript UI] --> API[Cloudflare Worker REST API]
    AUTH[Authenticated user identity] --> API
    API --> DB[(D1 SQLite)]
```

`index.html` is the UI. `worker.js` implements the API with parameterized SQL. `0000_initial.sql` defines employee, shift, attendance and index schema. All data queries use the authenticated owner identity.

## Build and tests
Requires Node.js 22.13+ with built-in SQLite.
```bash
npm run build
npm test
```
The tests run API handlers against temporary SQLite, covering authentication, record creation, cross-account isolation, overlapping shifts, invalid dates and attendance lifecycle.

## Deployment
The hosted version uses ChatGPT Sites to authenticate the owner and attach D1. A separate Cloudflare Workers deployment requires configuring D1 and a trusted identity provider. Do not expose the worker independently until server-verified authentication is implemented; never trust client-provided identity headers on a public endpoint. The placeholder wrangler.toml documents the required D1 binding. No paid API is used.

## Limitations
This is an owner-managed, single-workspace tool; separate employee accounts and payroll compliance are future work. Shifts must end on the same day. Base wages are estimates and exclude overtime, tax and other payroll adjustments. Attendance can be corrected by the manager, and initial data is empty until entered. Never use real employee data in public demos.

[日本語版](README.ja.md)

## Try it locally
Run `npm run dev` and open http://127.0.0.1:8787. The local demo uses a persistent SQLite file and an isolated mock owner identity. It binds only to localhost and must not be exposed publicly. No API keys or subscriptions are needed.

## Hosted demo
[ShiftFlow hosted preview](https://shiftflow-jp-portfolio.notablemyrtle.chatgpt.site) (currently owner-private).
