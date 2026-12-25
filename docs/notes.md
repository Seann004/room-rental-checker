# Notes

The sums, sources and limits behind the app.

## Comparing rooms

The 12 month cost is rent, utilities and stamp duty. Deposits are shown separately. Utilities are RM 0 when included, RM 1,200 to 3,000 a year when not included, and RM 0 to 3,000 when not known. A room is named cheapest only when its range starts at or below the lowest top of every range; when several do, all of them are named. Yearly walking hours assume 44 weeks x 5 days x 2 trips. Rooms are saved in this browser, so they stay after a reload.

## Data sources

- Rent guide and the RM 100 to 250 utilities range: [SPEEDHOME](https://speedhome.com/blog/bilik-sewa-murah/), updated 5 Nov 2026. This is one rental company and it does not explain its method.
- Stamp duty formula: [StashAway](https://www.stashaway.my/r/stamp-duty-tenancy-agreement-malaysia) and [PwC](https://www.pwc.com/my/en/publications/mtb/stamp-duty.html).
- Stations: [rapidkl-rail-stations](https://github.com/thinesjs/rapidkl-rail-stations), MIT licence.
- Walking times: openrouteservice.org by HeiGIT, with map data from OpenStreetMap contributors.

`data/listings.json` is empty because no real listings have been collected. If an area and room type reach five listings, the app compares against those instead of the guide.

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

## Ideas from other projects

No code was copied.

- [Rental-Listing-Scam-Detector](https://github.com/2SikNinja/Rental-Listing-Scam-Detector): showing the words behind each warning, and testing on ads kept apart
- [Rentinel](https://github.com/Het-07/Rentinel): not letting the model decide the result alone
- [ContractGuard](https://github.com/he-yufeng/ContractGuard): a quote for each problem, and a suggested change in the agreement check
- [DUARF](https://github.com/Gourav-IITR/DUARF) and [ingredient-parser](https://github.com/strangetom/ingredient-parser): publishing scores by language and by detail
- [callsitter](https://github.com/szerintedmi/callsitter): a daily cap on paid calls
