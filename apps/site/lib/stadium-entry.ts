import { firstRoundEntry } from "./playoff-venues.ts";
import type { Stadium } from "./types.ts";

const checkedOn = "2026-12-17";
const policyPages = new Set([
  "https://www.secsports.com/clearbag",
  "https://cubuffs.com/sports/2025/8/15/clear-bag-prohibited-permitted-items",
  "https://huskers.com/clearbag",
  "https://goducks.com/sports/2018/7/2/clear-bag-policy",
  "https://ukathletics.com/ClearBag/",
  "https://www.newryanfield.com/getting-in",
  "https://byucougars.com/lavell-edwards-stadium-policies",
  "https://utsports.com/sports/2019/7/29/football-gameday",
  "https://texaslonghorns.com/sports/2026/2/10/football-fan-guide",
]);

// A few policy pages publish the full prohibited-items list in the same guide.
const prohibitedItemPages = new Map([
  ["https://cubuffs.com/sports/2025/8/15/clear-bag-prohibited-permitted-items", ""],
  ["https://huskers.com/clearbag", ""],
  ["https://goducks.com/sports/2018/7/2/clear-bag-policy", ""],
  ["https://www.newryanfield.com/getting-in", "#prohibited-items"],
  ["https://byucougars.com/lavell-edwards-stadium-policies", "#prohibited"],
  ["https://utsports.com/sports/2019/7/29/football-gameday", ""],
  ["https://texaslonghorns.com/sports/2026/2/10/football-fan-guide", ""],
]);

export function stadiumEntry(stadium: Stadium) {
  const host = firstRoundEntry(stadium.slug);
  const official = stadium.entry;
  const legacyPolicyUrl = [host?.bagsUrl, ...(stadium.sources ?? [])].find((url) => url && policyPages.has(url));
  const policyUrl = official?.bagPolicy?.url ?? legacyPolicyUrl;
  const publishedPolicy = policyUrl && !stadium.clearBag.startsWith("A clear-bag policy is published") ? stadium.clearBag : undefined;
  const policy = host?.bags ?? publishedPolicy;
  const legacyAnchor = policyUrl && prohibitedItemPages.get(policyUrl);
  const legacySize = policy && !policy.includes("no-bag policy")
    ? policy.match(/\b\d+\s*[×x]\s*\d+\s*[×x]\s*\d+ inches\b/)?.[0].replaceAll(" x ", " × ")
    : undefined;
  const gates = host?.gates ?? official?.gatesOpen?.value;
  const gatesUrl = host?.gatesUrl ?? official?.gatesOpen?.sourceUrl;
  const bagLine = policy?.split(/(?<=\.)\s+(?=[A-Z])/, 1)[0];
  return {
    bagLine: bagLine && policy?.includes("It can be opaque.") ? `${bagLine} It can be opaque.` : bagLine,
    size: official?.clearBagSize?.value ?? legacySize,
    clutchSize: official?.smallClutchSize?.value,
    prohibitedUrl: official?.prohibitedItems?.url ?? (legacyAnchor != null ? `${policyUrl}${legacyAnchor}` : undefined),
    gates,
    gatesUrl: gates ? gatesUrl : undefined,
    policyUrl,
    address: official?.address?.value,
    addressUrl: official?.address?.sourceUrl,
    capacity: official?.capacity?.value,
    capacityUrl: official?.capacity?.sourceUrl,
    parkingUrl: official?.parking?.url,
    checkedOn: official?.bagPolicy?.readOn ?? (policy ? checkedOn : undefined),
  };
}
