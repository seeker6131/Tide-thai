---
name: tide-thai-app
description: Everything needed to change the "เช็คน้ำ เช็คลม" tide and fishing app in this repo (seeker6131/Tide-thai) safely - how the single-file app is built and deployed, the tide data and harmonic prediction, Firebase collections, offline GPS marks, testing, and the owner's rules on releases. Use for any change to sfc-tide*.html, the build workflow, or new features such as offline pins, wind and wave forecasts, the fishing log or the home-screen install.
---

# เช็คน้ำ เช็คลม (Tide-thai)

A Thai tide, wind and fishing-spot app by Toey Seafishingclub. About 600 to 700
people use it every day. The owner writes in Thai; answer in Thai.

## Rules from the owner (never break these)

1. **Never publish to users without the owner's explicit OK in this conversation.**
   That covers pushing to `main`, merging, creating releases and deploying Pages.
2. **Any push runs `.github/workflows/build.yml`.** Until the workflow is limited
   to `main`, pushing any branch builds an APK and publishes it as a GitHub
   Release named `build-<run number>`, which becomes the "latest" release that
   users download. Ask before every push, and say this in the question.
3. The owner tests before release. Offer a test copy that touches nothing live:
   a raw.githack.com link to a pushed commit's file
   (`https://raw.githack.com/seeker6131/Tide-thai/<full sha>/<url-encoded file>`),
   or screenshots from Playwright. Warn that the test copy writes to the real
   Firebase (reports and spots), so testers should only look, not post.
4. The APK path is being dropped; the app ships as a website that people
   install to the home screen (PWA) on iOS and Android.

## How the app is built

- The whole app is one HTML file in the repo root: `sfc-tide (N).html`. The
  newest upload is the live one. The owner uploads files through the GitHub web
  UI, so several versions sit side by side; never delete old ones.
- The workflow picks the newest HTML with
  `git log --diff-filter=AM --name-only --format= -- '*.html' | head -1`.
  Commit only one HTML file per commit or the pick is ambiguous.
- Build steps embedded in the HTML: `<!--ASSET:name:base64-->` comments carry
  the Android icon PNGs and `debug.keystore`; the `id="appicon"` link carries
  the 1024px icon. The workflow strips the ASSET comments. Strip them yourself
  before publishing a copy anywhere.
- Web job writes `site/index.html`, `site/icon.png`, `site/manifest.webmanifest`.
  For offline use a `sw.js` must be added to `site/` too (service workers must be
  a same-origin file; blob: URLs are refused).

## Tide data

- `STATIONS`: 15 stations (12 Gulf, 3 Andaman) with `lat`, `lon` and `d`, a
  string of 8760 hourly levels for 2569 (2026), local time UTC+7 from
  1 Jan 00:00. Decode: `(AL.indexOf(ch) - 5) / 10` metres above lowest low water.
  Source: มาตราน้ำ กรมอุทกศาสตร์ กองทัพเรือ, rounded to 0.1 m.
- `setStation()` smooths the table into `station.S` (stays within 0.05 m of the
  table). `level(x)` is a cubic through `sv(i)`; `x` is hours since
  2026-01-01 00:00 local, continuous across years.
- From v1.3, `HARM` holds 55 harmonic constituents per station, fitted by least
  squares with nodal corrections (`fit_harmonics.py` in this folder). `sv(i)`
  uses the table in 2569, blends into the prediction over the last 24 hours,
  then predicts (`hp`, cached 720 hours at a time). Supported years:
  `YEAR`..`LAST_YEAR` (2026 to 2030). Fit error against the table: 3 to 8 cm
  RMS, worst at the river mouths TC and MK. When a new year's table arrives,
  refit and add its `d` string rather than relying on the prediction.
- Fishing mode (`fishInfo`): head of tide = first moment a run reaches 30% of
  its peak speed, tail = last such moment, slack between. Always show the
  disclaimer `#fishnote` when it is on: it is a forecast from the tide only.

## Firebase (project sfc-tide, free Spark plan)

Anonymous auth; Firestore lite. Keep document shapes unchanged, other users'
apps read them:
- `posts` {uid, name, text, img (jpeg data URL <= 380 KB), lat, lon (2 dp),
  place, tide, reacts{uid: like|fish|wow}, t}. Shown 7 days; older deleted lazily.
- `spots` {uid, by, title, fish, note, lat, lon (5 dp), hasImg, likes{uid:true}, t};
  photo in `spotimgs/<id>` {uid, img}.
- `admins/<uid>` {code, t}; `visitors/<uid>` {t} for the user count.

## Product direction (v2.0, agreed with the owner)

Clean, bright weather-app look. New functions, in the owner's priority:
1. **Offline GPS marks** (like the OfflineMaps app the owner likes): pin a spot
   at sea with no signal, show exact coordinates (decimal and degrees-minutes),
   GPS accuracy in metres, average several fixes for a precise pin, then a
   compass arrow with distance and bearing to go back. Use the device compass
   when available, else GPS course when moving faster than about 1 m/s. Store in
   IndexedDB with a localStorage fallback; export and import (GPX and text) for
   backup. Optional: anchor/drift alarm with a radius.
2. Offline base map: Leaflet bundled inline, plus a simplified Thai coastline
   embedded in the file (Natural Earth 10m via world-atlas, about 15 KB). Cache
   only tiles the user has viewed; OpenStreetMap forbids bulk region download.
3. Favourite stations and full offline use (service worker on the website).
4. Wind and wave forecast as numbers from Open-Meteo (`api.open-meteo.com`
   forecast, `marine-api.open-meteo.com` marine; free, no key, CORS on). Coastal
   points can return null waves: try small offsets out to sea. Cache the last
   result and show its age when offline.
5. Fishing log: catches with time, station, auto tide state and moon, photo,
   stats by tide phase; stored on the device, with backup export.
6. Install button: `beforeinstallprompt` on Android; illustrated steps for iOS
   Safari (Share, Add to Home Screen).

## v2.0 source (src/v2)

v2 is generated, not hand-edited: `python3 src/v2/build.py "sfc-tide (7).html" "sfc-tide (N).html"`.
It takes the data, icons and tested logic blocks (by line range, with asserts)
from the v1.3 file and wraps them with `head.html` (CSS), `body.html` (5 tabs:
น้ำ ลมคลื่น หมาย สมุด ชุมชน), `app1.js` (stations, tide page), `app2.js` (forecast,
GPS, offline marks, compass navigation, anchor alarm, log, install), `app3.js`
(start-up), bundled Leaflet and `coast.txt` (from `make_coast.js`). Edit the
sources, rebuild, run `e2e_test.js` (needs the built file in `site/index.html`),
then add the result as a new `sfc-tide (N).html`. `sw.js` sits in the repo root
and the web job copies it next to index.html. Device data: IndexedDB `sfc`/`kv`
keys `marks` and `logs` (marks mirrored in localStorage `marks_bk`); forecast
cache `wx`; favourites `favs`. Never rename these keys: users' saved marks
and logs live under them.

## Testing

Use the `webapp-testing` skill. The app works from `file://` for the tide page.
Check: no `pageerror`, level continuity at the 2569/2570 boundary, a date in
2570, fishing mode on, and screenshots at 400x860. Open-Meteo, Firebase and
tile hosts may be blocked from the build machine: mock them with `page.route`.
For design work, use the `frontend-design` skill, but the owner's brief wins.
