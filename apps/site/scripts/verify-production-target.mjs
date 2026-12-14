import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { currentDeployment, matchProduction } from "../../../tools/release/policy.mjs";

/** Expected identity must come from authenticated evidence; this CLI never adopts live state. */
export function verifyProductionTarget(envelope, expected, request) {
  return matchProduction(currentDeployment(envelope, request), expected);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [providerPath, expectedPath, scopePath] = process.argv.slice(2);
  if (!providerPath || !expectedPath || !scopePath || process.argv.length !== 5) throw new Error("Explicit provider, authenticated expected identity and request scope files are required");
  const read = path => JSON.parse(readFileSync(path, "utf8"));
  console.log(JSON.stringify({acceptance: "PASS", ...verifyProductionTarget(read(providerPath), read(expectedPath), read(scopePath))}));
}
