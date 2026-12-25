import type { Warning } from "./types";

// The one line at the top of the result. A clean ad proves nothing, so it never says a room looks fine.
export function getVerdict(warnings: Warning[], checksLeft: number): string {
  if (warnings.length) return `Don't pay yet: ${warnings.length} warning ${warnings.length === 1 ? "sign" : "signs"}`;
  if (checksLeft) return `Don't pay yet: ${checksLeft} ${checksLeft === 1 ? "check" : "checks"} left`;
  return "All your checks are done";
}
