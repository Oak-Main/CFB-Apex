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
  const hostPolicyUrl = host && policyPages.has(host.bagsUrl) ? host.bagsUrl : undefined;
  const venuePolicyUrl = stadium.sources?.find((url) => policyPages.has(url));
  const policyUrl = hostPolicyUrl ?? venuePolicyUrl;
  const publishedPolicy = venuePolicyUrl && !stadium.clearBag.startsWith("A clear-bag policy is published") ? stadium.clearBag : undefined;
  const policy = hostPolicyUrl ? host?.bags : publishedPolicy;
  const prohibitedAnchor = policyUrl && prohibitedItemPages.get(policyUrl);
  const size = policy && !policy.includes("no-bag policy")
    ? policy.match(/\b\d+\s*[×x]\s*\d+\s*[×x]\s*\d+ inches\b/)?.[0].replaceAll(" x ", " × ")
    : undefined;
  const gates = host && /\b(?:gates open|opens general gates|gate opening)\b/.test(host.gates) ? host.gates : undefined;
  const bagLine = policy?.split(/(?<=\.)\s+(?=[A-Z])/, 1)[0];
  return {
    bagLine: bagLine && policy?.includes("It can be opaque.") ? `${bagLine} It can be opaque.` : bagLine,
    size,
    prohibitedUrl: prohibitedAnchor != null ? `${policyUrl}${prohibitedAnchor}` : undefined,
    gates,
    gatesUrl: gates ? host?.gatesUrl : undefined,
    policyUrl,
    checkedOn: policy ? checkedOn : undefined,
  };
}
