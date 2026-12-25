// What to do before sending any money. The ids are saved with the room.
export const PAY_CHECKS = [
  { id: "seen", text: "I saw the room in person" },
  { id: "name", text: "The bank account name matches the owner's name" },
  {
    id: "mule",
    text: "I checked the bank account and phone number on Semak Mule",
    note: "Run by the police. No record does not prove an account is safe.",
    link: { url: "https://semakmule.rmp.gov.my/", label: "Open Semak Mule" },
  },
  {
    id: "owner",
    text: "I saw proof they own the room or may rent it out",
    note: "If it is an agent, look up the REN number.",
    link: { url: "https://lppeh.gov.my/", label: "Open the agent board" },
  },
];

const IDS = PAY_CHECKS.map(({ id }) => id);

// Keeps only known ids, once each, so old or broken saves never count as done.
export const cleanTicks = (value: unknown): string[] =>
  Array.isArray(value) ? IDS.filter((id) => value.includes(id)) : [];
