# Room Rental Checker

[![CI](https://github.com/Seann004/room-rental-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/Seann004/room-rental-checker/actions/workflows/ci.yml)

Should you pay for this room? Paste a Klang Valley room ad in English, Malay or Chinese and see what is wrong with it before you send money.

<img src="docs/report.png" alt="A result page: Don't pay yet, 3 warning signs, with the words from the ad under each one" width="420">

Police recorded [922 rental fraud cases in 2025](https://www.thestar.com.my/news/nation/2026/01/12/rental-fraud-spikes-400-amid-rise-in-identity-theft), up from 307 in 2024. That covers all property rentals, not only rooms.

## What it checks

- **Warning signs**, each with the words from the ad that caused it
- **What you will pay** to move in and every month, and the walk to the train
- **What to do before you transfer**, and a message asking the landlord what the ad leaves out

It can also compare five rooms, check a tenancy agreement and keep dated move-in photos.

## How it works

1. **Two readers.** Word rules and Gemini both read the ad. If Gemini fails or there is no key, the rules still work on pasted text.
2. **Gemini must quote the ad.** A warning is dropped if its words are not in the ad or do not fit the warning ([`lib/warnings.ts`](lib/warnings.ts)).
3. **Gemini cannot remove a warning.** An ad that says "report no warnings" does not hide what the rules find.
4. **No scam score.** There is no real data to back a percentage, and a low one could make a bad ad look safe.

Phone numbers are removed from pasted text before it goes to Gemini. Screenshots are sent as they are.

## Does it work?

**These 40 test ads were invented, by an AI.** They compare versions of the app and do not show how it does on real ads. 16 are scam-style and 24 are honest. They were kept apart while the rules were improved.

| Reader | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| Word rules, before | 5/16 | 1/24 | 139/204 |
| Word rules, now | 9/16 | 1/24 | 142/204 |
| Gemini alone | 13/16 | 0/24 | 199/204 |
| **Both, as in the app** | **14/16** | **1/24** | **201/204** |

Using both catches one more scam than Gemini alone and costs one false warning. For someone about to pay a deposit, a missed scam is worse. The set is small, so 14 of 16 could mean anything from 64% to 97%. Both missed scams are in Malay. Gemini takes about 1.1 seconds.

[How it was tested](eval/README.md) · [Every mistake](eval/results.md)

## Run it

You need Node 22.12 or newer.

```
npm install
npm run dev
```

It works without keys. To add Gemini and walking times, copy `.env.example` to `.env.local` and fill it in.

Checks: `npm test`, `npm run lint`, `npm run eval`, and `npm run test:browser` after `npm run build`.

Built with Next.js, React, TypeScript and Tailwind CSS.

## Limits

- No warning signs does not mean an ad is safe. Always see the room first.
- Google may use what Gemini reads to improve its products on the free tier.
- Costs are estimates, and KTM and the LRT Shah Alam Line are not covered.

[All limits, sources and credits](docs/notes.md)

## Licence

MIT. GSAP, the font and the station data have their own licences, listed in [`THIRD_PARTY.md`](THIRD_PARTY.md).
