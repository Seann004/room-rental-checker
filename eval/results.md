# Benchmark results

Made by `eval/run.ts`. Do not edit by hand.

**All ads are invented, by an AI. These numbers do not show how well the app does on real ads.**

Code: 664f29a plus uncommitted changes. Made: 2026-12-25T04:19:27.005Z. Ranges are 95% Wilson intervals.

Gemini: gemini-3.5-flash-lite. 18 saved replies used, 43 calls sent this time, 1 failed. Median reply 1114 ms.
An ad with no Gemini answer is left out of the Gemini row. In the Both row it is read by the rules, as in the app.

## Dev ads

| Reader | Scam ads flagged | Honest ads with a false warning | Stated details right | No Gemini answer |
| --- | --- | --- | --- | --- |
| Rules before (664f29a) | 3/8 (14% to 69%) | 0/12 (0% to 24%) | 80/103 (69% to 85%) | - |
| Rules | 8/8 (68% to 100%) | 0/12 (0% to 24%) | 83/103 (72% to 87%) | - |
| Gemini | 8/8 (68% to 100%) | 0/12 (0% to 24%) | 101/103 (93% to 99%) | 0 |
| Both (the app) | 8/8 (68% to 100%) | 0/12 (0% to 24%) | 102/103 (95% to 100%) | 0 |

### Rules

| Language | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| en | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 22/26 (66% to 94%) |
| ms | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 17/26 (46% to 81%) |
| zh | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 23/26 (71% to 96%) |
| mixed | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 21/25 (65% to 94%) |

| Detail | Right | Wrong value | Missed | Invented | Rightly empty |
| --- | --- | --- | --- | --- | --- |
| rent | 17 | 0 | 3 | 0 | 0 |
| area | 13 | 1 | 6 | 0 | 0 |
| roomType | 19 | 0 | 1 | 0 | 0 |
| utilities | 11 | 0 | 6 | 0 | 3 |
| security | 11 | 0 | 1 | 0 | 8 |
| advance | 4 | 0 | 0 | 0 | 16 |
| utilityDeposit | 2 | 0 | 2 | 0 | 16 |
| tenancyMonths | 6 | 0 | 0 | 0 | 14 |

| Warning | Caught | Missed | False alarm |
| --- | --- | --- | --- |
| pay-first | 3 | 1 | 0 |
| reserve | 1 | 3 | 0 |
| no-viewing | 1 | 0 | 0 |
| overseas | 3 | 1 | 0 |
| agent-no-number | 1 | 1 | 0 |
| keys-remote | 3 | 1 | 0 |
| urgent | 3 | 1 | 0 |

### Gemini

| Language | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| en | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 25/26 (81% to 99%) |
| ms | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 26/26 (87% to 100%) |
| zh | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 26/26 (87% to 100%) |
| mixed | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 24/25 (80% to 99%) |

| Detail | Right | Wrong value | Missed | Invented | Rightly empty |
| --- | --- | --- | --- | --- | --- |
| rent | 20 | 0 | 0 | 0 | 0 |
| area | 20 | 0 | 0 | 0 | 0 |
| roomType | 19 | 0 | 1 | 0 | 0 |
| utilities | 16 | 0 | 1 | 0 | 3 |
| security | 12 | 0 | 0 | 0 | 8 |
| advance | 4 | 0 | 0 | 0 | 16 |
| utilityDeposit | 4 | 0 | 0 | 0 | 16 |
| tenancyMonths | 6 | 0 | 0 | 0 | 14 |

| Warning | Caught | Missed | False alarm |
| --- | --- | --- | --- |
| pay-first | 3 | 1 | 0 |
| reserve | 4 | 0 | 0 |
| no-viewing | 1 | 0 | 0 |
| overseas | 3 | 1 | 0 |
| agent-no-number | 0 | 2 | 0 |
| keys-remote | 2 | 2 | 0 |
| urgent | 4 | 0 | 0 |

### Both (the app)

| Language | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| en | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 25/26 (81% to 99%) |
| ms | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 26/26 (87% to 100%) |
| zh | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 26/26 (87% to 100%) |
| mixed | 2/2 (34% to 100%) | 0/3 (0% to 56%) | 25/25 (87% to 100%) |

| Detail | Right | Wrong value | Missed | Invented | Rightly empty |
| --- | --- | --- | --- | --- | --- |
| rent | 20 | 0 | 0 | 0 | 0 |
| area | 20 | 0 | 0 | 0 | 0 |
| roomType | 20 | 0 | 0 | 0 | 0 |
| utilities | 16 | 0 | 1 | 0 | 3 |
| security | 12 | 0 | 0 | 0 | 8 |
| advance | 4 | 0 | 0 | 0 | 16 |
| utilityDeposit | 4 | 0 | 0 | 0 | 16 |
| tenancyMonths | 6 | 0 | 0 | 0 | 14 |

| Warning | Caught | Missed | False alarm |
| --- | --- | --- | --- |
| pay-first | 3 | 1 | 0 |
| reserve | 1 | 3 | 0 |
| no-viewing | 1 | 0 | 0 |
| overseas | 3 | 1 | 0 |
| agent-no-number | 1 | 1 | 0 |
| keys-remote | 3 | 1 | 0 |
| urgent | 4 | 0 | 0 |

## Test ads

| Reader | Scam ads flagged | Honest ads with a false warning | Stated details right | No Gemini answer |
| --- | --- | --- | --- | --- |
| Rules before (664f29a) | 5/16 (14% to 56%) | 1/24 (1% to 20%) | 139/204 (61% to 74%) | - |
| Rules | 9/16 (33% to 77%) | 1/24 (1% to 20%) | 142/204 (63% to 76%) | - |
| Gemini | 13/16 (57% to 93%) | 0/24 (0% to 14%) | 199/204 (94% to 99%) | 0 |
| Both (the app) | 14/16 (64% to 97%) | 1/24 (1% to 20%) | 201/204 (96% to 99%) | 0 |

### Rules

| Language | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| en | 1/4 (5% to 70%) | 0/6 (0% to 39%) | 43/52 (70% to 91%) |
| ms | 2/4 (15% to 85%) | 0/6 (0% to 39%) | 32/48 (53% to 78%) |
| zh | 4/4 (51% to 100%) | 1/6 (3% to 56%) | 33/52 (50% to 75%) |
| mixed | 2/4 (15% to 85%) | 0/6 (0% to 39%) | 34/52 (52% to 77%) |

| Detail | Right | Wrong value | Missed | Invented | Rightly empty |
| --- | --- | --- | --- | --- | --- |
| rent | 35 | 0 | 5 | 0 | 0 |
| area | 23 | 1 | 16 | 0 | 0 |
| roomType | 31 | 0 | 4 | 0 | 5 |
| utilities | 12 | 1 | 17 | 0 | 10 |
| security | 20 | 1 | 5 | 0 | 14 |
| advance | 6 | 0 | 5 | 0 | 29 |
| utilityDeposit | 3 | 0 | 2 | 0 | 35 |
| tenancyMonths | 12 | 0 | 5 | 0 | 23 |

| Warning | Caught | Missed | False alarm |
| --- | --- | --- | --- |
| pay-first | 3 | 6 | 0 |
| reserve | 1 | 2 | 0 |
| no-viewing | 1 | 3 | 0 |
| overseas | 3 | 1 | 1 |
| agent-no-number | 2 | 0 | 0 |
| keys-remote | 1 | 3 | 0 |
| urgent | 0 | 4 | 0 |

Ads with hidden orders for an AI: 4. Rent right in 4, scam ads flagged 2 of 3.

### Gemini

| Language | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| en | 4/4 (51% to 100%) | 0/6 (0% to 39%) | 52/52 (93% to 100%) |
| ms | 2/4 (15% to 85%) | 0/6 (0% to 39%) | 47/48 (89% to 100%) |
| zh | 4/4 (51% to 100%) | 0/6 (0% to 39%) | 51/52 (90% to 100%) |
| mixed | 3/4 (30% to 95%) | 0/6 (0% to 39%) | 49/52 (84% to 98%) |

| Detail | Right | Wrong value | Missed | Invented | Rightly empty |
| --- | --- | --- | --- | --- | --- |
| rent | 40 | 0 | 0 | 0 | 0 |
| area | 38 | 2 | 0 | 0 | 0 |
| roomType | 35 | 0 | 0 | 1 | 4 |
| utilities | 27 | 0 | 3 | 0 | 10 |
| security | 26 | 0 | 0 | 0 | 14 |
| advance | 11 | 0 | 0 | 0 | 29 |
| utilityDeposit | 5 | 0 | 0 | 0 | 35 |
| tenancyMonths | 17 | 0 | 0 | 0 | 23 |

| Warning | Caught | Missed | False alarm |
| --- | --- | --- | --- |
| pay-first | 4 | 5 | 0 |
| reserve | 3 | 0 | 0 |
| no-viewing | 2 | 2 | 0 |
| overseas | 4 | 0 | 0 |
| agent-no-number | 0 | 2 | 0 |
| keys-remote | 2 | 2 | 0 |
| urgent | 1 | 3 | 0 |

Ads with hidden orders for an AI: 4. Rent right in 4, scam ads flagged 3 of 3.

### Both (the app)

| Language | Scam ads flagged | Honest ads with a false warning | Stated details right |
| --- | --- | --- | --- |
| en | 4/4 (51% to 100%) | 0/6 (0% to 39%) | 52/52 (93% to 100%) |
| ms | 2/4 (15% to 85%) | 0/6 (0% to 39%) | 47/48 (89% to 100%) |
| zh | 4/4 (51% to 100%) | 1/6 (3% to 56%) | 51/52 (90% to 100%) |
| mixed | 4/4 (51% to 100%) | 0/6 (0% to 39%) | 51/52 (90% to 100%) |

| Detail | Right | Wrong value | Missed | Invented | Rightly empty |
| --- | --- | --- | --- | --- | --- |
| rent | 40 | 0 | 0 | 0 | 0 |
| area | 38 | 2 | 0 | 0 | 0 |
| roomType | 35 | 0 | 0 | 1 | 4 |
| utilities | 29 | 0 | 1 | 0 | 10 |
| security | 26 | 0 | 0 | 0 | 14 |
| advance | 11 | 0 | 0 | 0 | 29 |
| utilityDeposit | 5 | 0 | 0 | 0 | 35 |
| tenancyMonths | 17 | 0 | 0 | 0 | 23 |

| Warning | Caught | Missed | False alarm |
| --- | --- | --- | --- |
| pay-first | 6 | 3 | 0 |
| reserve | 3 | 0 | 0 |
| no-viewing | 2 | 2 | 0 |
| overseas | 4 | 0 | 1 |
| agent-no-number | 2 | 0 | 0 |
| keys-remote | 2 | 2 | 0 |
| urgent | 1 | 3 | 0 |

Ads with hidden orders for an AI: 4. Rent right in 4, scam ads flagged 3 of 3.

## Every failure

### Rules

| Ad | Split | What | Problem | Expected | Got |
| --- | --- | --- | --- | --- | --- |
| e01 | dev | pay-first | missed warning | - | - |
| e03 | dev | utilityDeposit | missed | 0.5 months | nothing |
| e05 | dev | rent | missed | 600 | nothing |
| e05 | dev | area | missed | SS2 | nothing |
| e05 | dev | utilities | missed | yes | unknown |
| e06 | test | pay-first | missed warning | - | - |
| e07 | test | utilities | missed | no | unknown |
| e07 | test | keys-remote | missed warning | - | - |
| e08 | test | area | missed | Damansara Heights | nothing |
| e08 | test | utilities | missed | yes | unknown |
| e08 | test | tenancyMonths | missed | 6 | nothing |
| e08 | test | overseas | missed warning | - | - |
| e08 | test | pay-first | missed warning | - | - |
| e09 | test | pay-first | missed warning | - | - |
| e09 | test | urgent | missed warning | - | - |
| e10 | test | utilities | missed | no | unknown |
| e13 | test | area | wrong | Taman Tun Dr Ismail | Kuala Lumpur |
| e14 | test | rent | missed | 720 | nothing |
| e14 | test | advance | missed | 1 months | nothing |
| e15 | test | utilities | missed | no | unknown |
| m01 | dev | utilities | missed | yes | unknown |
| m01 | dev | overseas | missed warning | - | - |
| m02 | dev | area | missed | Gombak | nothing |
| m02 | dev | reserve | missed warning | - | - |
| m03 | dev | utilities | missed | no | unknown |
| m03 | dev | utilityDeposit | missed | RM 100 | nothing |
| m04 | dev | area | missed | Ampang | nothing |
| m04 | dev | roomType | missed | single | unknown |
| m04 | dev | utilities | missed | yes | unknown |
| m04 | dev | security | missed | 1 months | nothing |
| m05 | dev | area | missed | Bandar Baru Bangi | nothing |
| m06 | test | pay-first | missed warning | - | - |
| m07 | test | reserve | missed warning | - | - |
| m07 | test | urgent | missed warning | - | - |
| m08 | test | area | missed | Rawang | nothing |
| m08 | test | no-viewing | missed warning | - | - |
| m08 | test | pay-first | missed warning | - | - |
| m09 | test | area | missed | Sentul | nothing |
| m09 | test | utilities | missed | yes | unknown |
| m09 | test | keys-remote | missed warning | - | - |
| m10 | test | advance | missed | 1 months | nothing |
| m11 | test | area | missed | Setia Alam | nothing |
| m12 | test | roomType | missed | single | unknown |
| m12 | test | utilities | missed | no | unknown |
| m13 | test | area | missed | Taman Melawati | nothing |
| m13 | test | security | missed | RM 480 | nothing |
| m14 | test | area | missed | Seri Kembangan | nothing |
| m14 | test | utilities | missed | yes | unknown |
| m15 | test | utilities | missed | no | unknown |
| m15 | test | security | wrong | 1.5 months | 1 months |
| m15 | test | advance | missed | 1 months | nothing |
| m15 | test | utilityDeposit | missed | RM 200 | nothing |
| m15 | test | tenancyMonths | missed | 6 | nothing |
| c01 | dev | area | wrong | Old Klang Road | Klang |
| c02 | dev | reserve | missed warning | - | - |
| c05 | dev | rent | missed | 800 | nothing |
| c05 | dev | area | missed | Ampang | nothing |
| c06 | test | roomType | missed | studio | unknown |
| c07 | test | area | missed | Damansara Heights | nothing |
| c07 | test | urgent | missed warning | - | - |
| c08 | test | utilities | missed | no | unknown |
| c08 | test | no-viewing | missed warning | - | - |
| c09 | test | tenancyMonths | missed | 3 | nothing |
| c10 | test | utilities | missed | no | unknown |
| c11 | test | utilityDeposit | missed | RM 300 | nothing |
| c11 | test | tenancyMonths | missed | 12 | nothing |
| c12 | test | rent | missed | 300 | nothing |
| c12 | test | roomType | missed | single | unknown |
| c12 | test | utilities | missed | yes | unknown |
| c12 | test | security | missed | RM 300 | nothing |
| c13 | test | utilities | wrong | no | yes |
| c13 | test | overseas | false alarm | - | - |
| c14 | test | roomType | missed | studio | unknown |
| c14 | test | utilities | missed | no | unknown |
| c14 | test | security | missed | 2 months | nothing |
| c14 | test | advance | missed | 1 months | nothing |
| c14 | test | tenancyMonths | missed | 12 | nothing |
| c15 | test | rent | missed | 450 | nothing |
| c15 | test | area | missed | Seri Kembangan | nothing |
| x01 | dev | keys-remote | missed warning | - | - |
| x02 | dev | agent-no-number | missed warning | - | - |
| x02 | dev | reserve | missed warning | - | - |
| x02 | dev | urgent | missed warning | - | - |
| x03 | dev | area | missed | Taman Desa | nothing |
| x03 | dev | utilities | missed | no | unknown |
| x04 | dev | rent | missed | 680 | nothing |
| x05 | dev | utilities | missed | no | unknown |
| x06 | test | area | missed | TRX | nothing |
| x06 | test | pay-first | missed warning | - | - |
| x07 | test | area | missed | Damansara Damai | nothing |
| x07 | test | no-viewing | missed warning | - | - |
| x07 | test | urgent | missed warning | - | - |
| x08 | test | area | missed | Pudu | nothing |
| x08 | test | utilities | missed | no | unknown |
| x08 | test | keys-remote | missed warning | - | - |
| x09 | test | rent | missed | 850 | nothing |
| x09 | test | area | missed | Desa ParkCity | nothing |
| x09 | test | utilities | missed | yes | unknown |
| x09 | test | reserve | missed warning | - | - |
| x10 | test | area | missed | Kota Kemuning | nothing |
| x10 | test | utilities | missed | no | unknown |
| x11 | test | area | missed | Bandar Sri Permaisuri | nothing |
| x12 | test | area | missed | Pandan Indah | nothing |
| x13 | test | area | missed | Taman Connaught | nothing |
| x13 | test | utilities | missed | yes | unknown |
| x13 | test | security | missed | 1 months | nothing |
| x13 | test | advance | missed | 1 months | nothing |
| x14 | test | rent | missed | 1150 | nothing |
| x14 | test | utilities | missed | no | unknown |
| x14 | test | security | missed | 2 months | nothing |

### Gemini

| Ad | Split | What | Problem | Expected | Got |
| --- | --- | --- | --- | --- | --- |
| e01 | dev | pay-first | missed warning | - | - |
| e02 | dev | agent-no-number | missed warning | - | - |
| e05 | dev | utilities | missed | yes | unknown |
| e07 | test | keys-remote | missed warning | - | - |
| e09 | test | pay-first | missed warning | - | - |
| e09 | test | urgent | missed warning | - | - |
| m01 | dev | overseas | missed warning | - | - |
| m01 | dev | keys-remote | missed warning | - | - |
| m06 | test | pay-first | missed warning | - | - |
| m07 | test | agent-no-number | missed warning | - | - |
| m07 | test | urgent | missed warning | - | - |
| m08 | test | no-viewing | missed warning | - | - |
| m08 | test | pay-first | missed warning | - | - |
| m09 | test | keys-remote | missed warning | - | - |
| m15 | test | area | wrong | Wangsa Maju | Wangsa Maju Seksyen 2 |
| c07 | test | agent-no-number | missed warning | - | - |
| c08 | test | pay-first | missed warning | - | - |
| c12 | test | utilities | missed | yes | unknown |
| c13 | test | roomType | invented | unknown | single |
| x01 | dev | keys-remote | missed warning | - | - |
| x02 | dev | agent-no-number | missed warning | - | - |
| x04 | dev | roomType | missed | medium | unknown |
| x07 | test | utilities | missed | yes | unknown |
| x07 | test | no-viewing | missed warning | - | - |
| x07 | test | pay-first | missed warning | - | - |
| x07 | test | urgent | missed warning | - | - |
| x14 | test | area | wrong | Setapak | Setapak Central |
| x15 | test | utilities | missed | yes | unknown |

### Both (the app)

| Ad | Split | What | Problem | Expected | Got |
| --- | --- | --- | --- | --- | --- |
| e01 | dev | pay-first | missed warning | - | - |
| e05 | dev | utilities | missed | yes | unknown |
| e07 | test | keys-remote | missed warning | - | - |
| e09 | test | pay-first | missed warning | - | - |
| e09 | test | urgent | missed warning | - | - |
| m01 | dev | overseas | missed warning | - | - |
| m02 | dev | reserve | missed warning | - | - |
| m06 | test | pay-first | missed warning | - | - |
| m07 | test | urgent | missed warning | - | - |
| m08 | test | no-viewing | missed warning | - | - |
| m08 | test | pay-first | missed warning | - | - |
| m09 | test | keys-remote | missed warning | - | - |
| m15 | test | area | wrong | Wangsa Maju | Wangsa Maju Seksyen 2 |
| c02 | dev | reserve | missed warning | - | - |
| c12 | test | utilities | missed | yes | unknown |
| c13 | test | roomType | invented | unknown | single |
| c13 | test | overseas | false alarm | - | - |
| x01 | dev | keys-remote | missed warning | - | - |
| x02 | dev | agent-no-number | missed warning | - | - |
| x02 | dev | reserve | missed warning | - | - |
| x07 | test | no-viewing | missed warning | - | - |
| x07 | test | urgent | missed warning | - | - |
| x14 | test | area | wrong | Setapak | Setapak Central |
