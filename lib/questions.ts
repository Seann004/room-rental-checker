import type { Details } from "./types";

export function getQuestions(details: Details): string[] {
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
  ];
}
