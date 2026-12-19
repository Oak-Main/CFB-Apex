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
  // A first-round host's bag text is shown only when its own source is a direct policy page.
  const hostPolicyUrl = host && policyPages.has(host.bagsUrl) ? host.bagsUrl : undefined;
  const venuePolicyUrl = stadium.sources?.find((url) => policyPages.has(url));
  const legacyPolicyUrl = hostPolicyUrl ?? venuePolicyUrl;
  const policyUrl = official?.bagPolicy?.url ?? legacyPolicyUrl;
  const venuePolicySource = official?.bagPolicy?.url ?? venuePolicyUrl;
  const publishedPolicy = venuePolicySource && !stadium.clearBag.startsWith("A clear-bag policy is published") ? stadium.clearBag : undefined;
  const policy = hostPolicyUrl ? host?.bags : publishedPolicy;
  const legacyAnchor = legacyPolicyUrl && prohibitedItemPages.get(legacyPolicyUrl);
  const legacySize = policy && !policy.includes("no-bag policy")
    ? policy.match(/\b\d+\s*[×x]\s*\d+\s*[×x]\s*\d+ inches\b/)?.[0].replaceAll(" x ", " × ")
    : undefined;
  const hostGates = host && /\b(?:gates open|opens general gates|gate opening)\b/.test(host.gates) ? host.gates : undefined;
  const gates = hostGates ?? official?.gatesOpen?.value;
  const gatesUrl = hostGates ? host?.gatesUrl : official?.gatesOpen?.sourceUrl;
  const bagLine = policy?.split(/(?<=\.)\s+(?=[A-Z])/, 1)[0];
  return {
    bagLine: bagLine && policy?.includes("It can be opaque.") ? `${bagLine} It can be opaque.` : bagLine,
    size: official?.clearBagSize?.value ?? legacySize,
    clutchSize: official?.smallClutchSize?.value,
    prohibitedUrl: official?.prohibitedItems?.url ?? (legacyAnchor != null ? `${legacyPolicyUrl}${legacyAnchor}` : undefined),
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
