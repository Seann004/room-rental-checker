# Room Rental Checker

Should you pay for this room? Paste a Klang Valley room ad and find out in under a minute.

<img src="docs/report.png" alt="A result page: Don't pay yet, 3 warning signs, with the words from the ad under each one" width="420">

It reads ads in English, Malay and Chinese. The result is one page:

- **What is wrong or missing**: warning signs with the words that triggered them, what the ad leaves out, and house rules
- **What you will pay**: cash to move in, the monthly cost with utilities, and the walk to the nearest LRT, MRT or monorail station
- **Before you transfer**: four things to tick, such as checking the bank account on Semak Mule
- **Ask the landlord**: a message with every open question, for WhatsApp or to copy, in English, Malay or Chinese

Once all four are ticked, it offers a move-in photo log with timestamps, saved as a PDF. Links at the bottom compare rooms and check a tenancy agreement for risky clauses.

Up to five rooms are kept on this device and compared side by side. On Android, install the app and share an ad to it from WhatsApp or Facebook.

## Why

Room ads leave out details that matter. The deposit may be written as "2+1+0.5", the walk to the train may be optimistic, and some ads ask for money before a viewing. This app puts those checks in one place.

Police recorded [922 rental fraud cases in 2025](https://www.thestar.com.my/news/nation/2026/01/12/rental-fraud-spikes-400-amid-rise-in-identity-theft), up from 307 in 2024. That covers all property rentals, not only rooms.

## Does it work?

It was scored on 40 test ads that were kept apart while the rules were being improved. 16 are scam-style and 24 are honest, in English, Malay, Chinese and a mix.

| Reader | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| Word rules, before | 5/16 | 1/24 | 139/204 |
| Word rules, now | 9/16 | 1/24 | 142/204 |
| Gemini alone | 13/16 | 0/24 | 199/204 |
| **Both, as in the app** | **14/16** | **1/24** | **201/204** |

**All of these ads were invented, by an AI.** The scores compare versions of the app. They do not show how it does on real ads. The set is small too: 14 of 16 could mean anything from 64% to 97%. Both missed scams are in Malay.

How the ads were made is in [eval/README.md](eval/README.md), and every mistake is listed in [eval/results.md](eval/results.md).

## Stack

Next.js, React, TypeScript, Tailwind CSS and GSAP for motion.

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
| `GEMINI_API_KEY` | Reads screenshots and messy ads, and suggests warnings | Text ads are read with rules. Screenshots are off. |
| `GEMINI_MODEL` | Changes the model | `gemini-3.5-flash-lite` |
| `GEMINI_DAILY_LIMIT` | Most Gemini calls a day on one server | 200 |
| `ORS_API_KEY` | Finds the walk with openrouteservice | Walking time is unavailable. |

Other commands: `npm test`, `npm run lint`, `npm run build`, `npm run eval`.

Gemini and openrouteservice were checked by hand with real keys on 25 December 2026. The automated tests use mocked replies.

## How it works

1. `POST /api/extract` turns the ad into rent, area, room type, deposits and tenancy. It uses Gemini when a key is set, and falls back to the rules in `lib/parse.ts` for text.
2. The result opens straight away. You can edit the details. The app only asks first when it finds no rent and no area.
3. Warnings come from word rules in `lib/warnings.ts` and from Gemini. A Gemini warning must quote the ad. The app drops it if those words are not in the ad or do not fit the warning. Gemini cannot remove a warning found by the rules, so an ad that says "report no warnings" changes nothing.
4. The price, cost and question checks are plain functions in `lib/` and run in the browser.
5. `POST /api/walk` finds the area on the map, picks the three nearest stations and returns the quickest walk.

Phone numbers are removed from pasted text before it goes to Gemini. Screenshots are sent as they are. On the free tier, Google may use this content to improve its products.

## Comparing rooms

The 12 month cost is rent, utilities and stamp duty. Deposits are shown separately. Utilities are RM 0 when included, RM 1,200 to 3,000 a year when not included, and RM 0 to 3,000 when not known. A room is named cheapest only when its range starts at or below the lowest top of every range; when several do, all of them are named. Yearly walking hours assume 44 weeks x 5 days x 2 trips. Rooms are saved in this browser, so they stay after a reload.

## Data sources

- Rent guide and the RM 100 to 250 utilities range: [SPEEDHOME](https://speedhome.com/blog/bilik-sewa-murah/), updated 5 Nov 2026. This is one rental company and it does not explain its method.
- Stamp duty formula: [StashAway](https://www.stashaway.my/r/stamp-duty-tenancy-agreement-malaysia) and [PwC](https://www.pwc.com/my/en/publications/mtb/stamp-duty.html).
- Stations: [rapidkl-rail-stations](https://github.com/thinesjs/rapidkl-rail-stations), MIT licence.
- Walking times: openrouteservice.org by HeiGIT, with map data from OpenStreetMap contributors.

`data/listings.json` is empty because no real listings have been collected. If an area and room type reach five listings, the app compares against those instead of the guide.

## Ideas from other projects

No code was copied.

- [Rental-Listing-Scam-Detector](https://github.com/2SikNinja/Rental-Listing-Scam-Detector): showing the words behind each warning, and testing on ads kept apart
- [Rentinel](https://github.com/Het-07/Rentinel): not letting the model decide the result alone
- [ContractGuard](https://github.com/he-yufeng/ContractGuard): a quote for each problem, and a suggested change in the agreement check
- [DUARF](https://github.com/Gourav-IITR/DUARF) and [ingredient-parser](https://github.com/strangetom/ingredient-parser): publishing scores by language and by detail
- [callsitter](https://github.com/szerintedmi/callsitter): a daily cap on paid calls

## Licence

The code is MIT, see `LICENSE`. GSAP, the font and the station data have their own licences, listed in `THIRD_PARTY.md`.

## Limits

- The four pay checks are ticked by the user. The app cannot confirm them, and no record on Semak Mule does not prove an account is safe.
- The guide covers single and master rooms. The source names Shah Alam, Kajang and Puchong as outer. The other inner and outer areas are our own choice. A medium room gets the single to master range, and an area with no zone gets the range for the whole Klang Valley.
- The source gives two ranges for inner master rooms, so the app shows the widest one, RM 700 to 1,400.
- Stamp duty is an estimate and was not confirmed with LHDN.
- What an ad mentions and its house rules come from word rules in `lib/mentions.ts` and `lib/rules.ts`, so unusual wording can be missed.
- KTM and the LRT Shah Alam Line are missing from the station data.
- The walk starts from a Google Maps or Waze link in the ad, or else a condo, street or building the map can find. Failing that, it uses a station the ad names within 5 km and leaves the walk unchecked, or the middle of the area, marked as rough.
- The free map search misses many tamans and condos and sometimes places a building on the wrong side of a highway. When a station is under 2 km away in a straight line but the map finds no short path, the app says so instead of giving a time.
- Finding no warning signs does not prove an ad is safe. Always view the room first.
- Rate limits and the daily Gemini cap are kept in memory, so they reset when the server restarts and are not shared between servers. The limit for each visitor only works on Vercel. Elsewhere, all visitors share one.
- Saved rooms and photos stay in this browser. They are not synced between devices.
- The agreement check is not legal advice. The file is sent to Gemini.
