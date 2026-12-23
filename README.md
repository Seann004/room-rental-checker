# Room Rental Checker

Paste a Klang Valley room ad and see if it is worth your time.

It reads ads in English, Malay and Chinese. The report opens with four lines: warnings, price, cash to move in and the walk to the train. Everything else sits in rows you tap to open:

- how the rent compares with a rough guide
- how much cash you need to move in
- how long the walk to the nearest LRT, MRT or monorail station takes
- warning signs in the ad, with the words that triggered them
- house rules such as female only, no cooking or no visitors
- what the ad says and does not mention
- a map to pin the room when the location is rough, or "I'm here" at the viewing
- the door-to-door commute to where you go every day, and food, shops, laundry and clinics nearby
- an electricity estimate when utilities are not included
- questions to copy, or send to the landlord on WhatsApp in English, Malay or Chinese

A separate Next steps page helps after the ad:

- a viewing checklist with photos and notes
- a tenancy agreement check that flags risky clauses and what to ask for instead
- a move-in photo log with timestamps, saved as a PDF

Up to five rooms are kept on this device and compared side by side. On Android, install the app and share an ad to it from WhatsApp or Facebook.

## Why

Room ads leave out details that matter. The deposit may be written as "2+1+0.5", the walk to the train may be optimistic, and some ads ask for money before a viewing. This app puts those checks in one place.

## Stack

Next.js, React, TypeScript, Tailwind CSS and GSAP for motion. The room is built with CSS 3D transforms and the charts are SVG.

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
2. You check and fix the details.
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

## Limits

- The guide covers single and master rooms. The source names Shah Alam, Kajang and Puchong as outer. The other inner and outer areas are our own choice. A medium room gets the single to master range, and an area with no zone gets the range for the whole Klang Valley. The report says when this happens.
- The source gives two ranges for inner master rooms, so the app shows the widest one, RM 700 to 1,400.
- Stamp duty is an estimate and was not confirmed with LHDN.
- What an ad mentions and its house rules come from word rules in `lib/mentions.ts` and `lib/rules.ts`, so unusual wording can be missed.
- The room pictures are examples, not photos of the room.
- KTM and the LRT Shah Alam Line are missing from the station data.
- The walk starts from your pin if you set one, then a Google Maps or Waze link in the ad, then a condo, street or building the map can find. Failing that, it uses a station the ad names within 5 km and leaves the walk unchecked, or the middle of the area, marked as rough.
- The free map search misses many tamans and condos and sometimes places a building on the wrong side of a highway. When a station is under 2 km away in a straight line but the map finds no short path, the app says so instead of giving a time.
- Finding no warning signs does not prove an ad is safe. Always view the room first.
- Rate limits are kept in memory, so they reset when the server restarts and are not shared between servers.
- Saved rooms, viewing notes and photos stay in this browser. They are not synced between devices.
- The pin map loads its images from the OpenStreetMap tile servers, which see the area you look at. The pin itself stays in this browser and is only sent to this app's server to measure the walk.
- The agreement check is not legal advice. The file is sent to Gemini.
