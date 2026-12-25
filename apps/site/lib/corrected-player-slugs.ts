/**
 * Player addresses retired by a spelling correction in the 2026 portal records
 * (checked against school rosters on 2026-12-25), mapped to the corrected slug.
 * The old address answers with a permanent redirect, so earlier links still work.
 */
const correctedPlayerSlugs: ReadonlyMap<string, string> = new Map([
  ["aiesa-moa", "aisea-moa"],
  ["alex-drag", "max-drag"],
  ["donoavan-faupel", "donovan-faupel"],
  ["emaeka-ugorji", "emeka-ugorji"],
  ["jaheim-johnson", "jahiem-johnson"],
  ["jaheim-oatis", "jehiem-oatis"],
  ["neshaun-montgomery", "naeshaun-montgomery"],
  ["santana-hooper", "santana-hopper"],
  ["taren-hedrick", "tj-hedrick"],
]);

export function correctedPlayerSlug(slug: string | undefined): string | undefined {
  return slug ? correctedPlayerSlugs.get(slug) : undefined;
}

export function retiredPlayerSlugs() {
  return correctedPlayerSlugs.entries();
}
