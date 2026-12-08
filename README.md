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
Browser tests build on the existing `dist` output, start Vite preview, and run real headless Chromium at that subpath. Run `npm run build` first. Screenshots and the JSON browser report go to `/tmp/yas-acres-auto-course-proof/`.

## Scorekeeping

- Exactly nine holes. One shared gross score per team per hole, not a sum of individual scores.
- One team initially; optionally add up to four. Names and players are editable in setup.
- Whole strokes from 1–30 only. Blank means unplayed, not zero.
- Totals, to-par and progress count only holes with a team score.
- Changes save in this browser's localStorage. Existing version1 and unitless saves migrate without clearing scores/settings. Corrupt round data starts a fresh card with a warning. A confirmed new round clears teams/scores and returns to hole 1/today/08:00 UAE, but **keeps pars, tee, hole lengths, landing targets, bag and units**. Optional wind override resets to unknown. Weather cache is separate.
- Native device sharing where supported; otherwise a readable summary with copy and manual-select fallback.
- No accounts, backend, GPS, analytics, handicap or Stableford. No service worker: local persistence does **not** promise offline page loading.

## Course-data provenance and limits

Bundled factual subset: `src/course.js`, version `yas-acres-black-2026-12-08`, public evidence reviewed 2026-12-08. No runtime scorecard fetch, account or key.

- [Official Viya course page](https://www.viyagolf.com/yasacres/golf-course/): nine holes, par 36, 3,700 yards. This is the current official source, not the previously attempted long domain.
- [Hole19 public page](https://www.hole19golf.com/courses/yas-acres-golf-country-club): nine-hole `default_course_scorecard`, pars **5,4,3,4,4,3,4,4,5** (36). Black hole lengths **497,325,213,424,443,141,420,432,489 metres**. The public club JSON explicitly says `distance_unit: "metric"`. Its HTML incorrectly labels the unconverted values “yds”; metric metadata and official 3,700 yd ≈ 3,383 m establish the imported unit. Hole lengths sum to **3,384 m**, while Hole19's Black aggregate says **3,383 m**. The app preserves hole values; it does not silently rescale to match the aggregate. These are attributed third-party figures, not a verified official hole-by-hole card.
- Hole19's public nine-hole course/active-version centre is **24.4996568 N, 54.6114014 E**. Used for forecast requests, not a weather station or tee position.
- Only Black has sourced per-hole lengths in this subset. Other tee aggregates are insufficient to autofill nine holes. The tee control offers Black or custom/saved, not invented tee options.
- No verified, reusable nine-hole tee→initial-fairway/green geometry was obtained. OSM around the official clubhouse had no course/hole results; the course-centre Overpass request returned no usable JSON. The club website linked by Hole19 timed out. No restricted mapping API or third-party map key was used. **Automatic relative wind is not delivered**: the UI explicitly says unavailable per hole. No nine guessed bearings, map tracing, or compass-as-headwind fallback.
- Rights: limited attributed extraction of factual pars, distances and centre coordinates only; **no open licence is asserted for Hole19 data**. No source HTML, database, maps, imagery, assets, tokens or keys are bundled. Official club text/artwork is not reproduced. Artwork and flag mark are original SVG/CSS.

New cards automatically use published pars and Black lengths. Existing v1 saves retain scores, names, edited pars/distances, units, targets and bag. Only all-4 unscored pars on an otherwise untouched placeholder course, and all-empty lengths with the original unverified tee label, are upgraded; a nonblocking notice explains the update. A persisted data-version marker prevents repeated migration. Selecting published Black explicitly replaces lengths and, only on an unscored card, pars; scored pars stay unchanged.

Minimum missing evidence for full automation: nine reliably numbered, reusable true-north Black tee→initial-aim coordinates/headings, with provenance and permission/licence; equivalent per-hole distances/geometry for any additional tees. A public licensed or club-authorised card/map would suffice. No paid provider/account/backend is assumed.

## Weather

Source: [Open-Meteo Forecast API documentation](https://open-meteo.com/en/docs), [Open-Meteo](https://open-meteo.com/). Forecast data attribution: Open-Meteo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- Public no-key CORS request for the sourced **24.4996568° N, 54.6114014° E** course centre, not a club station. A new `yas-weather:course-centre-v2:` cache namespace avoids using the old area's forecast as the new location.
- Chosen round day and tee time in **Asia/Dubai (UAE, UTC+4)**. Uses the selected hour's forecast (08:35 uses 08:00). °C, relative humidity %, 10 m wind km/h and meteorological direction **from**; daily temperature min/max if available.
- Today through the next 15 days. Past/out-of-range dates do not request weather or block scoring.
- Thirty-minute cache, fetch timestamp and source visible. A failed refresh can show labelled stale cache; stale weather never adjusts club carry. A 12-second timeout, loading/error states and response-generation guard prevent late responses replacing a newer selected day.
- Only fixed area coordinates, weather variables and selected day are sent. No GPS, names, scores, hole lengths or carry profile. The public provider sees the browser's normal network metadata (including IP).
- Weather tests use deterministic fixtures, **not live forecast assertions**. Example screenshot weather is test fixture data, not a report of actual conditions.

## Tee estimates

Choose **yards (yd) or metres (m)** in Bag setup. The choice applies to club carries, hole lengths, landing targets and advice, and is saved locally. All distances are carry, not total roll. Values display as whole units. Conversion uses exactly 1 yd = 0.9144 m; canonical yards retain their precision across repeated toggles, so switching units never reinterprets existing numbers. Editing a displayed number replaces that value in the selected unit. Whole-unit input limits are rounded (carry 20–400 yd / 18–366 m; lengths and targets 30–800 yd / 27–732 m); rounding at a boundary is clamped to the exact canonical limit. Old saves without a unit restore as yards, preserving all prior data.

Build your own **1–14-club bag**: edit every club name and carry, add clubs or remove them. Club names are 1–24 characters. New clubs start with a blank carry and do not influence advice until a valid carry is entered. The original four carries remain clearly labelled samples: Driver 220 yd (~201 m), 5 wood 190 yd (~174 m), 7 iron 140 yd (~128 m), Pitching wedge 100 yd (~91 m). None is a real person's profile.

Published Black lengths autofill; custom lengths and landing targets remain optional overrides. Par 3 chooses the closest carry to hole length; par 4–6 chooses the longest carry within the landing target, or a full tee shot within hole length if no target exists. A too-short target or large carry gap prompts a partial-shot warning. Targets above hole length are capped.

Cardinal wind direction never establishes headwind. The projection implementation uses meteorological FROM minus true shot heading: speed × cosine is head-positive/tail-negative, speed × sine is from-right-positive/from-left-negative. It rejects missing headings, missing weather and stale forecasts. All bundled headings are null because no verified geometry was available, so automatic relative wind is explicitly unavailable. When sourced geometry exists, the integrated projection path feeds only the along-hole component to the deliberately coarse allowance (0.3%/km/h, maximum 15%). An optional advanced manual head/tail/cross override remains for custom use; it is not required and resets on hole changes. Crosswind, unknown wind and unavailable/stale weather do not change carry. Temperature and humidity are display-only. These estimates do not account for hazards, elevation, turf, skill, gusts or ball-flight physics; use judgment and the club card.

## Deploy to GitHub Pages

Intended public repository: `bensincs/yas-acres-scramble-scorecard`.
Intended URL: `https://bensincs.github.io/yas-acres-scramble-scorecard/`.

`vite.config.js` sets that exact subpath. No router, API key, build environment or server rewrites are needed. For a different repository name, change Vite's base.

The included Pages workflow runs `npm ci`, unit tests and the production build, uploads only `dist`, then deploys with Pages/OIDC permissions. Enable **Settings → Pages → Source: GitHub Actions** and push to `main` (or run the workflow manually). Browser fixtures are available locally; CI's minimal deploy workflow does not download Chromium.

Repository creation, pushing, enabling Pages and verifying the final deployed HTTPS URL are separate publishing steps. No deployment has been performed by this implementation.
