// TNB domestic general tariff, Peninsular Malaysia, 1 Jul 2025 to 31 Dec 2027 (RP4). Rates in RM per kWh.
export const tariff = {
  url: "https://www.mytnb.com.my/tariff",
  rates: "https://paultan.org/2025/06/21/tnb-new-electricity-tariff-calculation-from-july-2025/",
  date: "23 Dec 2026",
  energy: 0.2703,
  energyAbove1500: 0.3703,
  capacity: 0.0455,
  network: 0.1285,
  retail: 10,
  // Retail charge, AFA and SST only apply to use above this.
  exemptUpTo: 600,
  afaMax: 0.03,
  sst: 0.08,
  kwtbb: 0.016,
  kwtbbAbove: 300,
  // Confirmed: 25 sen up to 200 kWh, 0.5 sen at 901 to 1,000 kWh, none above. The steps between are estimated.
  eei: { full: 0.25, fullUpTo: 200, last: 0.005, upTo: 1000, confirmed: false },
};
