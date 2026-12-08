# Yas Acres · The Scramble Card

A small, independent nine-hole **team scramble** scorecard. Vite + vanilla JavaScript; static hosting only. No official club affiliation.

## Run locally

Requires Node.js 22+ and npm.

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

## App screens & Home Screen

Persistent bottom navigation opens three separate screens: **Scorecard**, **Course setup**, **Bag setup**. Scoring is first; team details, sharing and compact forecast remain on Scorecard. Course owns tee/date/time/pars/lengths/targets. Bag owns units and 1–14 editable clubs. Hash deep links (`#scorecard`, `#course`, `#bag`) and browser back work at the Pages subpath; hidden screens are not focusable. Valid edits autosave. Invalid drafts stay visible and block leaving until corrected/cleared.

On iPhone Safari, open the app, use **Share → Add to Home Screen → Add** (menu wording may vary). The standalone manifest, scoped start URL, original PNG icons and Apple metadata support a Home Screen app. No service worker: internet is still needed to load the app and fetch weather. Physical Safari installation has not been tested by the Chromium suite.

The development and preview URLs use **/yas-acres-scramble-scorecard/**.
Browser tests build on the existing `dist` output, start Vite preview, and run real headless Chromium at that subpath. Run `npm run build` first. Screenshots and the JSON browser report go to `/tmp/yas-acres-mobile-review/`.

## Scorekeeping

- Exactly nine holes. One shared gross score per team per hole, not a sum of individual scores.
- One team initially; optionally add up to four. Names and players are editable in setup.
- Whole strokes from 1–30 only. Blank means unplayed, not zero.
- Totals, to-par and progress count only holes with a team score.
- Changes save in this browser's localStorage. Existing version1 and unitless saves migrate without clearing scores/settings. Corrupt round data starts a fresh card with a warning. A confirmed new round clears teams/scores and returns to hole 1/today/08:00 UAE, but **keeps pars, tee, hole lengths, landing targets, bag and units**. Wind confirmation resets to unknown. Weather cache is separate.
- Native device sharing where supported; otherwise a readable summary with copy and manual-select fallback.
- No accounts, backend, GPS, analytics, handicap or Stableford. No service worker: local persistence does **not** promise offline page loading.

## Course-data provenance and limits

**No official hole-by-hole par or yardage card was verified.** Every initial par is an editable **4 placeholder**, not an official Yas Acres value. Hole lengths and landing targets start blank. The UI explicitly marks provisional / user-set pars, unverified tees and sample carries. There are no invented official yardages, ratings, bearings, elevations or hazards.

Public verification attempts during implementation:
- `https://www.yasacresgolfandcountryclub.com`: DNS resolution failed.
- Alternate `.ae` domain and `https://www.yaslinks.com/yas-acres-golf-country-club/`: no usable source retrieved.
- Bing public search did not return a verifiable club scorecard. Search results were not treated as course evidence.

Use the current club card to enter pars, your tee label and lengths. Artwork and flag mark are original SVG/CSS, not club branding.

## Weather

Source: [Open-Meteo Forecast API documentation](https://open-meteo.com/en/docs), [Open-Meteo](https://open-meteo.com/). Forecast data attribution: Open-Meteo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- Public no-key CORS request for **24.50° N, 54.60° E**, explicitly an approximate **Yas Island area point**, not a verified club station.
- Chosen round day and tee time in **Asia/Dubai (UAE, UTC+4)**. Uses the selected hour's forecast (08:35 uses 08:00). °C, relative humidity %, 10 m wind km/h and meteorological direction **from**; daily temperature min/max if available.
- Today through the next 15 days. Past/out-of-range dates do not request weather or block scoring.
- Thirty-minute cache, fetch timestamp and source visible. A failed refresh can show labelled stale cache; stale weather never adjusts club carry. A 12-second timeout, loading/error states and response-generation guard prevent late responses replacing a newer selected day.
- Only fixed area coordinates, weather variables and selected day are sent. No GPS, names, scores, hole lengths or carry profile. The public provider sees the browser's normal network metadata (including IP).
- Weather tests use deterministic fixtures, **not live forecast assertions**. Example screenshot weather is test fixture data, not a report of actual conditions.

## Tee estimates

Choose **yards (yd) or metres (m)** inside the tee planner. The choice applies to club carries, hole lengths, landing targets and advice, and is saved locally. All distances are carry, not total roll. Values display as whole units. Conversion uses exactly 1 yd = 0.9144 m; canonical yards retain their precision across repeated toggles, so switching units never reinterprets existing numbers. Editing a displayed number replaces that value in the selected unit. Whole-unit input limits are rounded (carry 20–400 yd / 18–366 m; lengths and targets 30–800 yd / 27–732 m); rounding at a boundary is clamped to the exact canonical limit. Old saves without a unit restore as yards, preserving all prior data.

Build your own **1–14-club bag**: edit every club name and carry, add clubs or remove them. Club names are 1–24 characters. New clubs start with a blank carry and do not influence advice until a valid carry is entered. The original four carries remain clearly labelled samples: Driver 220 yd (~201 m), 5 wood 190 yd (~174 m), 7 iron 140 yd (~128 m), Pitching wedge 100 yd (~91 m). None is a real person's profile.

Enter hole lengths and optionally a landing target. Par 3 chooses the closest carry to hole length; par 4–6 chooses the longest carry within the landing target, or a full tee shot within hole length if no target exists. A too-short target or large carry gap prompts a partial-shot warning. Targets above hole length are capped.

Cardinal wind direction never establishes headwind. An explicit user head/tail/crosswind selection is for the current hole only and resets to unknown on hole changes. Only fresh forecast speed plus confirmed head/tailwind permits a deliberately coarse allowance (0.3%/km/h, maximum 15%). Crosswind, unknown wind and unavailable/stale weather do not change carry. Temperature and humidity are display-only. These estimates do not account for hazards, elevation, turf, skill, gusts or ball-flight physics; use judgment and the club card.

## Deploy to GitHub Pages

Intended public repository: `bensincs/yas-acres-scramble-scorecard`.
Intended URL: `https://bensincs.github.io/yas-acres-scramble-scorecard/`.

`vite.config.js` sets that exact subpath. No router, API key, build environment or server rewrites are needed. For a different repository name, change Vite's base.

The included Pages workflow runs `npm ci`, unit tests and the production build, uploads only `dist`, then deploys with Pages/OIDC permissions. Enable **Settings → Pages → Source: GitHub Actions** and push to `main` (or run the workflow manually). Browser fixtures are available locally; CI's minimal deploy workflow does not download Chromium.

Repository creation, pushing, enabling Pages and verifying the final deployed HTTPS URL are separate publishing steps. No deployment has been performed by this implementation.
