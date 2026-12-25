import { isMentioned, type Item } from "./mentions";
import { normalise } from "./parse";
import type { Details } from "./types";

function askAboutRoom(adText: string): string[] {
  const ad = normalise(adText);
  const silent = (item: Item) => !isMentioned(item, ad);
  const furniture = (["bed", "desk", "wardrobe"] as const).filter(silent);
  const list = furniture.join(", ").replace(/, (?=\w+$)/, " or ");
  return [
    ...(silent("window") ? ["Does the room have a window?"] : []),
    ...(silent("fan") && silent("aircond") ? ["Is there a fan or aircond?"] : []),
    ...(list ? [`Is there a ${list}?`] : []),
  ];
}

// The main details the ad leaves out, with the question that fills each one.
export function getMissing(details: Details, zeroDeposit = false): { label: string; question: string }[] {
  const all: [boolean, string, string][] = [
    [details.rent === null, "rent", "How much is the monthly rent?"],
    [!details.area, "area", "What is the full address?"],
    [details.roomType === "unknown", "room type", "Is it a single, medium or master room?"],
    [details.utilities === "unknown", "utilities", "Are water, electricity and WiFi included?"],
    [details.security === null && !zeroDeposit, "security deposit", "How much is the security deposit?"],
    [details.advance === null, "advance rent", "How much rent do I pay in advance?"],
    [details.utilityDeposit === null, "utility deposit", "How much is the utility deposit?"],
    [details.tenancyMonths === null, "tenancy length", "How long is the tenancy?"],
  ];
  return all.filter(([isMissing]) => isMissing).map(([, label, question]) => ({ label, question }));
}

export function getQuestions(details: Details, adText?: string, zeroDeposit = false): string[] {
  return [
    "Does the bank account name match the owner's name?",
    "Can I view the room in person, or see recent photos first?",
    "Will I get a written tenancy agreement?",
    "Can you show proof that you own the unit or may sublet it?",
    ...(zeroDeposit ? ["With zero deposit, is the rent higher, and what else must I pay?"] : []),
    ...getMissing(details, zeroDeposit).map(({ question }) => question),
    ...(adText === undefined ? [] : askAboutRoom(adText)),
  ];
}
