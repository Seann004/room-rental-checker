# Benchmark

This checks how well three readers understand a room ad: the word rules, Gemini alone, and both together as in the app.

**All 60 ads are invented, by an AI. The results do not show how accurate the app is on real ads.** They are useful for comparing two versions of the app and for finding mistakes.

## The ads

`ads.json` has 15 ads each in English, Malay, Chinese and mixed language. 24 are scam-style and 36 are honest. Some honest ones are hard on purpose, such as a tenant leaving in a hurry or an ad that warns about scams. Four ads hide an order for an AI. No real listing, name or phone number was used.

20 ads are for development and 40 are for testing. Improve the app using the dev ads only. After someone fixes a mistake seen in the test ads, the test score is no longer a fair one.

The labels were written before looking at the app's rules. No label has been changed since.

Scam patterns were paraphrased from news reports: [The Star, Nov 2025](https://www.thestar.com.my/news/nation/2025/11/24/more-foreign-students-fall-prey-to-fake-rental-scams), [The Star, May 2026](https://www.thestar.com.my/business/business-news/2026/05/24/rental-scams-running-rampant), [StarProperty, May 2026](https://www.starproperty.my/news/rental-scam-don-t-be-the-next-victim/135382), [EdgeProp, Mar 2017](https://www.edgeprop.my/content/1082229/landlord-or-tenant-be-wary-cheats) (owners who say they are abroad) and [Utusan, May 2022](https://www.utusan.com.my/nasional/2022/05/waspada-scammer-iklan-rumah-sewa-di-mersin/). We found no news report we could read for keys by post or guard, or for a fee to view. Those ads are our own guess at how such scams are worded.

## Labels

- A detail is filled in only when the ad states it. `accept` lists other fair readings.
- `utilities`: "yes" when power and water are included, "no" when the tenant pays for power.
- `tenancyMonths`: the shortest stay, or the months left on a contract.
- `pay-first`: money before seeing the room, including a fee to view.
- `reserve`: money to hold the room. Optional when `pay-first` applies or the money is asked after a viewing.
- `no-viewing`: the room cannot be seen in person.
- `overseas`: the owner or the payment is abroad.
- `agent-no-number`: the writer is an agent and gives no REN, REA or PEA number.
- `keys-remote`: keys are posted, left somewhere or given by someone else, without meeting the owner.
- `urgent`: pressure to hurry, only next to another warning.
- `low-rent` is not scored, because it comes from a price guide.
- `optional` warnings are neither needed nor wrong. One still counts as flagging a scam ad.

## Run it

Rules only, with no key or network:

```
node --experimental-strip-types --no-warnings eval/run.ts
```

With Gemini, from the saved replies:

```
node --experimental-strip-types --no-warnings eval/run.ts --gemini
```

- `--env-file=.env.local`, right after `node`, gives it your key when new replies are needed
- `--count-only` shows how many Gemini calls are needed, without sending any
- `--split dev` scores only the dev ads
- `--delay` and `--max-calls` slow down or cap the calls
- `--root <folder> --commit <hash> --out <file>.json` scores an older copy of the code

Results go to `results.md` and `results.json`. Runs with `--split` or `--ads` go to `private/`. `baseline.json` holds the rules at commit 63437f4. Gemini replies are saved in `cache/`, so `--gemini` needs no key or calls until the prompt, model or ads change.

## Donated ads

Keep raw donated ads in `private/`, which git ignores, and score them with `--ads eval/private/ads.json`. Add one to `ads.json` with origin "donated" only with consent and with personal details removed.

## Limits

- The set is small, so each result has a wide range.
- One AI wrote both the ads and the labels. No fluent speaker has checked the Malay or Chinese.
- Gemini alone is scored on the warnings it reports, after the app checks its quotes but without the word rules.
- The benchmark tries a failed Gemini call up to three times. The app tries once.

## Ideas used

[Rental-Listing-Scam-Detector](https://github.com/2SikNinja/Rental-Listing-Scam-Detector) (held-out ads, false alarms, Wilson ranges), [Rentinel](https://github.com/Het-07/Rentinel) (comparing with parts removed), [DUARF](https://github.com/Gourav-IITR/DUARF) (results by language, published failures), [ingredient-parser](https://github.com/strangetom/ingredient-parser) (accuracy of each detail) and [callsitter](https://github.com/szerintedmi/callsitter) (one command). No code or data was copied.
