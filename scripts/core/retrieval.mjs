/** DSC Mission Retrieval rules (DSC Field Agent Guide), extended to level 20. */

/** Lump-sum wealth by level in credits (the guide's 6–10 values; same table extended). */
export const LUMP_SUM = {
  1: 150, 2: 300, 3: 750, 4: 1400, 5: 2700, 6: 4500, 7: 7200, 8: 11000, 9: 16000, 10: 23000,
  11: 32000, 12: 45000, 13: 64000, 14: 93000, 15: 135000, 16: 200000, 17: 300000, 18: 450000, 19: 690000, 20: 1120000
};

export function budget(level, pcs) {
  const lvl = Math.min(20, Math.max(1, Math.round(level)));
  const perPc = Math.round(LUMP_SUM[lvl] / 10);
  return { level: lvl, perPc, cell: perPc * Math.max(1, Math.round(pcs)) };
}

/**
 * @param {{name:string, level:number, price:number, rarity:string, consumable:boolean}} item
 * @param {{partyLevel:number, remaining:number, uncommonAccess?:boolean}} ctx
 * @returns {{ok:boolean, checks:{label:string, ok:boolean, detail:string}[]}}
 */
export function eligibility(item, ctx) {
  const checks = [];
  const rarityOk = item.rarity === "common" || (item.rarity === "uncommon" && ctx.uncommonAccess);
  checks.push({
    label: "Rarity",
    ok: rarityOk,
    detail: rarityOk ? item.rarity : `${item.rarity} (needs ${item.rarity === "uncommon" ? "mission access to uncommon gear" : "a specific mission grant"})`
  });
  const maxLevel = item.consumable ? ctx.partyLevel : ctx.partyLevel - 1;
  checks.push({
    label: item.consumable ? "Level (consumable ≤ party level)" : "Level (permanent ≤ party level – 1)",
    ok: item.level <= maxLevel,
    detail: `item level ${item.level}, max ${maxLevel}`
  });
  checks.push({
    label: "Budget",
    ok: item.price <= ctx.remaining,
    detail: `${item.price.toLocaleString()} of ${ctx.remaining.toLocaleString()} credits remaining`
  });
  return { ok: checks.every((c) => c.ok), checks };
}

/** Credits for an SF2e price object ({sp: n, gp: n, cp: n}); 1 credit = 1 sp. */
export function credits(price) {
  const v = price?.value ?? price ?? {};
  return (v.pp ?? 0) * 100 + (v.gp ?? 0) * 10 + (v.sp ?? 0) + (v.cp ?? 0) / 10;
}
