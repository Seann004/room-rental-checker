# Room Rental Checker

Paste a Klang Valley room ad and see if it is worth your time.

It reads ads in English, Malay and Chinese, then shows:

- how the rent compares with a rough guide
- how much cash you need to move in
- how long the walk to the nearest LRT, MRT or monorail station takes
- warning signs in the ad, with the words that triggered them
- questions to copy and send to the landlord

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

## Data sources

- Rent guide and the RM 100 to 250 utilities range: [SPEEDHOME](https://speedhome.com/blog/bilik-sewa-murah/), updated 5 Nov 2026. This is one rental company and it does not explain its method.
- Stamp duty formula: [StashAway](https://www.stashaway.my/r/stamp-duty-tenancy-agreement-malaysia) and [PwC](https://www.pwc.com/my/en/publications/mtb/stamp-duty.html).
- Stations: [rapidkl-rail-stations](https://github.com/thinesjs/rapidkl-rail-stations), MIT licence.
- Walking times: openrouteservice.org by HeiGIT, with map data from OpenStreetMap contributors.

`data/listings.json` is empty because no real listings have been collected. If an area and room type reach five listings, the app compares against those instead of the guide.

Licences are in `THIRD_PARTY.md`.

## Limits

- The guide covers single and master rooms in some areas only. The source names Shah Alam, Kajang and Puchong as outer. The other inner and outer areas are our own choice.
- The source gives two ranges for inner master rooms, so the app shows the widest one, RM 700 to 1,400.
- Stamp duty is an estimate and was not confirmed with LHDN.
- KTM and the LRT Shah Alam Line are missing from the station data.
- The walk starts from the map point for the area, not the exact building.
- Finding no warning signs does not prove an ad is safe. Always view the room first.
- Future work: rate limiting.
