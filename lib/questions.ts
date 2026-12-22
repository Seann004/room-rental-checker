import type { Item, Mentions } from "./mentions";
import type { Details } from "./types";

function askAboutRoom(mentions: Mentions): string[] {
  const silent = (item: Item) => mentions[item].state === "not mentioned";
  const furniture = (["bed", "desk", "wardrobe"] as const).filter(silent);
  const list = furniture.join(", ").replace(/, (?=\w+$)/, " or ");
  return [
    ...(silent("window") ? ["Does the room have a window?"] : []),
    ...(silent("fan") && silent("aircond") ? ["Is there a fan or aircond?"] : []),
    ...(list ? [`Is there a ${list}?`] : []),
  ];
}

export function getQuestions(details: Details, mentions?: Mentions): string[] {
  const missing: [boolean, string][] = [
    [details.rent === null, "How much is the monthly rent?"],
    [!details.area, "What is the full address?"],
    [details.roomType === "unknown", "Is it a single, medium or master room?"],
    [details.utilities === "unknown", "Are water, electricity and WiFi included?"],
    [details.security === null, "How much is the security deposit?"],
    [details.advance === null, "How much rent do I pay in advance?"],
    [details.utilityDeposit === null, "How much is the utility deposit?"],
    [details.tenancyMonths === null, "How long is the tenancy?"],
  ];
  return [
    "Does the bank account name match the owner's name?",
    "Can I view the room in person, or see recent photos first?",
    "Will I get a written tenancy agreement?",
    "Can you show proof that you own the unit or may sublet it?",
    ...missing.filter(([isMissing]) => isMissing).map(([, question]) => question),
    ...(mentions ? askAboutRoom(mentions) : []),
  ];
}
