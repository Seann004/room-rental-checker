# Room Rental Checker

Should you pay for this room? Paste a Klang Valley room ad and find out in under a minute.

It reads ads in English, Malay and Chinese. The result is one page:

- **What is wrong or missing**: warning signs with the words that triggered them, what the ad leaves out, and house rules
- **What you will pay**: cash to move in, the monthly cost with utilities, and the walk to the nearest LRT, MRT or monorail station
- **Before you transfer**: four things to tick, such as checking the bank account on Semak Mule
- **Ask the landlord**: a message with every open question, for WhatsApp or to copy, in English, Malay or Chinese

Once all four are ticked, it offers a move-in photo log with timestamps, saved as a PDF. Links at the bottom compare rooms and check a tenancy agreement for risky clauses.

Up to five rooms are kept on this device and compared side by side. On Android, install the app and share an ad to it from WhatsApp or Facebook.

## Why

Room ads leave out details that matter. The deposit may be written as "2+1+0.5", the walk to the train may be optimistic, and some ads ask for money before a viewing. This app puts those checks in one place.

## Stack

Next.js, React, TypeScript, Tailwind CSS and GSAP for motion. The charts are SVG.

## Setup

You need Node 22.12 or newer.

```
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

All keys are optional. Put them in `.env.local`.

| Name | Use | Without it |
| --- | --- | --- |
| `GEMINI_API_KEY` | Reads screenshots and messy ads | Text ads are read with rules. Screenshots are off. |
| `GEMINI_MODEL` | Changes the model | `gemini-3.5-flash-lite` |
| `ORS_API_KEY` | Finds the walk with openrouteservice | Walking time is unavailable. |

Other commands: `npm test`, `npm run lint`, `npm run build`.

Gemini and openrouteservice were checked by hand with real keys on 22 December 2026. The automated tests use mocked replies.

## How it works

1. `POST /api/extract` turns the ad into rent, area, room type, deposits and tenancy. It uses Gemini when a key is set, and falls back to the rules in `lib/parse.ts` for text.
2. The result opens straight away. You can edit the details. The app only asks first when it finds no rent and no area.
3. The price, cost, warning and question checks are plain functions in `lib/` and run in the browser.
4. `POST /api/walk` finds the area on the map, picks the three nearest stations and returns the quickest walk.

Phone numbers are removed from pasted text before it goes to Gemini. Screenshots are sent as they are. On the free tier, Google may use this content to improve its products.

## Comparing rooms

The 12 month cost is rent, utilities and stamp duty. Deposits are shown separately. Utilities are RM 0 when included, RM 1,200 to 3,000 a year when not included, and RM 0 to 3,000 when not known. A room is named cheapest only when its range starts at or below the lowest top of every range; when several do, all of them are named. Yearly walking hours assume 44 weeks x 5 days x 2 trips. Rooms are saved in this browser, so they stay after a reload.

## Data sources

- Rent guide and the RM 100 to 250 utilities range: [SPEEDHOME](https://speedhome.com/blog/bilik-sewa-murah/), updated 5 Nov 2026. This is one rental company and it does not explain its method.
- Stamp duty formula: [StashAway](https://www.stashaway.my/r/stamp-duty-tenancy-agreement-malaysia) and [PwC](https://www.pwc.com/my/en/publications/mtb/stamp-duty.html).
- Stations: [rapidkl-rail-stations](https://github.com/thinesjs/rapidkl-rail-stations), MIT licence.
- Walking times: openrouteservice.org by HeiGIT, with map data from OpenStreetMap contributors.
- Nearby places: OpenStreetMap contributors via the Overpass API (overpass-api.de, with maps.mail.ru as a fallback), ODbL.
- Train times are estimates: 2.5 min a stop, 5 min to change lines and a 4 min wait.
- Electricity: TNB domestic tariff from 1 Jul 2025 ([myTNB](https://www.mytnb.com.my/tariff), rates via paultan.org), checked 23 Dec 2026. The rebate steps between 200 and 1,000 kWh are estimated.
- The agreement check's idea of a suggested change for each flag comes from [ContractGuard](https://github.com/he-yufeng/ContractGuard), MIT licence. No code was copied.

`data/listings.json` is empty because no real listings have been collected. If an area and room type reach five listings, the app compares against those instead of the guide.

Licences are in `THIRD_PARTY.md`.

## Hidden for now

The price guide, walk details with the pin map, commute, nearby places, electricity estimate and list of what the ad mentions were taken off the page to keep it short. The code is in `components/ReportRows.tsx`. The viewing checklist is in `components/Viewing.tsx`. The very low rent warning still uses the price guide.

## Limits

- The four pay checks are ticked by the user. The app cannot confirm them, and no record on Semak Mule does not prove an account is safe.

- The guide covers single and master rooms. The source names Shah Alam, Kajang and Puchong as outer. The other inner and outer areas are our own choice. A medium room gets the single to master range, and an area with no zone gets the range for the whole Klang Valley. The report says when this happens.
- The source gives two ranges for inner master rooms, so the app shows the widest one, RM 700 to 1,400.
- Stamp duty is an estimate and was not confirmed with LHDN.
- What an ad mentions and its house rules come from word rules in `lib/mentions.ts` and `lib/rules.ts`, so unusual wording can be missed.
- KTM and the LRT Shah Alam Line are missing from the station data.
- The walk starts from your pin if you set one, then a Google Maps or Waze link in the ad, then a condo, street or building the map can find. Failing that, it uses a station the ad names within 5 km and leaves the walk unchecked, or the middle of the area, marked as rough.
- The free map search misses many tamans and condos and sometimes places a building on the wrong side of a highway. When a station is under 2 km away in a straight line but the map finds no short path, the app says so instead of giving a time.
- Finding no warning signs does not prove an ad is safe. Always view the room first.
- Rate limits are kept in memory, so they reset when the server restarts and are not shared between servers.
- Saved rooms, viewing notes and photos stay in this browser. They are not synced between devices.
- The pin map loads its images from the OpenStreetMap tile servers, which see the area you look at. The pin itself stays in this browser and is only sent to this app's server to measure the walk.
- The agreement check is not legal advice. The file is sent to Gemini.
