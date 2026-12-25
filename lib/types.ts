export type RoomType = "single" | "medium" | "master" | "studio" | "unknown";
export type Utilities = "yes" | "no" | "unknown";
export type Part = { value: number; unit: "months" | "rm" } | null;

export type Details = {
  rent: number | null;
  area: string | null;
  roomType: RoomType;
  utilities: Utilities;
  security: Part;
  advance: Part;
  utilityDeposit: Part;
  // Access card, key and similar deposits added together. Only set when the ad states one.
  otherDeposit?: Part;
  tenancyMonths: number | null;
  claimedWalkMin: number | null;
};

export type PriceResult = { kind: "guide"; low: number } | { kind: "none" };

// Words in the ad that Gemini linked to a warning id.
export type Quote = { id: string; phrase: string };

export type Warning = { id: string; title: string; reason: string; phrase: string };

export type Costs = {
  security: number | null;
  advance: number | null;
  utilityDeposit: number | null;
  otherDeposit: number | null;
  moveIn: number;
  stampDuty: number | null;
  moveInPartial: boolean;
};

export type Walk = {
  station: string;
  line: string;
  minutes: number;
  metres: number;
  from: string;
  // False when the walk starts from the middle of an area.
  precise?: boolean;
  // The station the ad names, when it is not the closest.
  named?: { station: string; line: string; minutes: number };
  // Only the area is known, so the room is placed at the station the ad names.
  unchecked?: boolean;
};
