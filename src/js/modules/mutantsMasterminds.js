(function(){
const MNM_ABILITIES = Object.freeze([
  ["strength", "Força", "STR"], ["stamina", "Vigor", "STA"], ["agility", "Agilidade", "AGL"], ["dexterity", "Destreza", "DEX"],
  ["fighting", "Luta", "LUT"], ["intellect", "Intelecto", "INT"], ["awareness", "Prontidão", "PRO"], ["presence", "Presença", "PRE"]
]);
const MNM_SKILLS = Object.freeze([
  ["Acrobacia", "agility"], ["Atletismo", "strength"], ["Combate corpo a corpo", "fighting"], ["Enganação", "presence"],
  ["Especialidade", "intellect"], ["Intuição", "awareness"], ["Intimidação", "presence"], ["Investigação", "intellect"],
  ["Percepção", "awareness"], ["Persuasão", "presence"], ["Combate à distância", "dexterity"], ["Prestidigitação", "dexterity"],
  ["Furtividade", "agility"], ["Tecnologia", "intellect"], ["Tratamento", "intellect"], ["Veículos", "dexterity"]
]);
const DEFENSES = Object.freeze(["dodge", "parry", "fortitude", "toughness", "will"]);
const clamp = (value, min, max) => Math.max(min, Math.min(max, Math.trunc(Number(value) || 0)));
const sum = values => values.reduce((total, value) => total + (Number(value) || 0), 0);

function emptyMutantsMastermindsSheet() {
  return {
    identity: { player: "", concept: "", origin: "", powerLevel: 10, campaign: "" },
    abilities: Object.fromEntries(MNM_ABILITIES.map(([key]) => [key, 0])),
    defenses: Object.fromEntries(DEFENSES.map(key => [key, 0])),
    attackBonuses: { close: 0, ranged: 0 },
    skills: Object.fromEntries(MNM_SKILLS.map(([name]) => [name, { ranks: 0, specialization: "" }])),
    advantages: [], powers: [], equipment: [], complications: "", conditions: [],
    combat: { initiative: 0, heroPoints: 1, heroPointsMax: 1, bruises: 0, dazed: false, staggered: false, incapacitated: false, fatigue: 0 },
    notes: ""
  };
}

function normalizeMutantsMastermindsSheet(source = {}) {
  const base = emptyMutantsMastermindsSheet(), input = source && typeof source === "object" ? source : {};
  const identity = { ...base.identity, ...(input.identity || {}) };
  identity.powerLevel = clamp(identity.powerLevel, 1, 20);
  const skills = Object.fromEntries(MNM_SKILLS.map(([name]) => {
    const value = input.skills?.[name];
    return [name, typeof value === "number" ? { ranks: clamp(value, 0, 100), specialization: "" } : { ranks: clamp(value?.ranks, 0, 100), specialization: String(value?.specialization || "") }];
  }));
  const combat = { ...base.combat, ...(input.combat || {}) };
  combat.heroPointsMax = clamp(combat.heroPointsMax, 0, 99); combat.heroPoints = clamp(combat.heroPoints, 0, combat.heroPointsMax);
  combat.bruises = clamp(combat.bruises, 0, 99); combat.fatigue = clamp(combat.fatigue, 0, 99);
  const lines = value => typeof value === "string" ? value.split(/\r?\n/).map(line => line.trim()).filter(Boolean) : Array.isArray(value) ? value : [];
  const advantages = lines(input.advantages).map(item => typeof item === "string" ? item.split("|") : [item.name, item.ranks, item.notes]).map(([name, ranks, notes]) => ({ name: String(name || "").trim(), ranks: clamp(ranks, 1, 40), notes: String(notes || "") })).filter(item => item.name);
  const powers = lines(input.powers).map(item => typeof item === "string" ? item.split("|") : [item.name, item.effect, item.descriptor, item.ranks, item.costPerRank, item.extras, item.flaws, item.flatCost, item.attackType, item.notes]).map(([name, effect, descriptor, ranks, costPerRank, extras, flaws, flatCost, attackType, notes]) => ({ name: String(name || "").trim(), effect: String(effect || ""), descriptor: String(descriptor || ""), ranks: clamp(ranks, 0, 40), costPerRank: Math.max(0, Number(costPerRank) || 0), extras: Math.max(0, Number(extras) || 0), flaws: Math.max(0, Number(flaws) || 0), flatCost: Math.max(0, Number(flatCost) || 0), attackType: ["close", "ranged"].includes(String(attackType).trim().toLowerCase()) ? String(attackType).trim().toLowerCase() : "none", notes: String(notes || "") })).filter(item => item.name);
  return {
    ...base, ...input, identity,
    abilities: Object.fromEntries(MNM_ABILITIES.map(([key]) => [key, clamp(input.abilities?.[key], -5, 30)])),
    defenses: Object.fromEntries(DEFENSES.map(key => [key, clamp(input.defenses?.[key], 0, 40)])),
    attackBonuses: { close: clamp(input.attackBonuses?.close, 0, 40), ranged: clamp(input.attackBonuses?.ranged, 0, 40) },
    skills, advantages, powers,
    equipment: lines(input.equipment).map(item => {
      if (typeof item !== "string") return { name: String(item?.name || "").trim(), points: Math.max(0, Number(item?.points) || 0), details: String(item?.details || "") };
      const [name, points, ...details] = item.split("|").map(value => value.trim());
      return { name, points: Math.max(0, Number(points) || 0), details: details.join(" | ") };
    }).filter(item => item.name),
    conditions: Array.isArray(input.conditions) ? [...new Set(input.conditions.map(String))] : [], combat,
    complications: String(input.complications || ""), notes: String(input.notes || "")
  };
}

function mutantsMastermindsPointSummary(source = {}) {
  const sheet = normalizeMutantsMastermindsSheet(source), pl = sheet.identity.powerLevel;
  const costs = {
    abilities: sum(Object.values(sheet.abilities)) * 2,
    skills: sum(Object.values(sheet.skills).map(item => item.ranks)) / 2,
    advantages: sum(sheet.advantages.map(item => item.ranks)),
    powers: sum(sheet.powers.map(item => item.ranks * Math.max(0, item.costPerRank + item.extras - item.flaws) + item.flatCost)),
    equipment: sum(sheet.equipment.map(item => item.points)),
    attacks: sum(Object.values(sheet.attackBonuses)),
    defenses: sum(Object.values(sheet.defenses))
  };
  const total = sum(Object.values(costs)), budget = pl * 15, cap = pl * 2;
  const limits = [
    { label: "Luta + bônus de ataque corpo a corpo", value: sheet.abilities.fighting + sheet.attackBonuses.close, max: cap },
    { label: "Destreza + bônus de ataque à distância", value: sheet.abilities.dexterity + sheet.attackBonuses.ranged, max: cap },
    { label: "Esquiva + Resistência", value: sheet.defenses.dodge + sheet.defenses.toughness, max: cap },
    { label: "Aparar + Resistência", value: sheet.defenses.parry + sheet.defenses.toughness, max: cap },
    { label: "Fortitude + Vontade", value: sheet.defenses.fortitude + sheet.defenses.will, max: cap }
  ];
  for (const power of sheet.powers.filter(item => item.ranks > 0 && item.attackType !== "none")) {
    const attack = power.attackType === "ranged" ? sheet.abilities.dexterity + sheet.attackBonuses.ranged : sheet.abilities.fighting + sheet.attackBonuses.close;
    limits.push({ label: `${power.name}: ataque + efeito`, value: attack + power.ranks, max: cap });
  }
  const invalidLimits = limits.filter(item => item.value > item.max);
  return { powerLevel: pl, budget, spent: total, remaining: budget - total, costs, limits, invalidLimits, valid: total <= budget && invalidLimits.length === 0 };
}

function mutantsMastermindsCheck(die, modifier = 0, dc = 10) {
  const result = clamp(die, 1, 20), bonus = Number(modifier) || 0, target = Number(dc) || 0, total = result + bonus;
  const success = result === 20 || (result !== 1 && total >= target);
  const degrees = result === 1 ? 1 : success ? 1 + Math.max(0, Math.floor((total - target) / 5)) : 1 + Math.max(0, Math.floor((target - total - 1) / 5));
  return { die: result, modifier: bonus, dc: target, total, success, degrees, critical: result === 20 };
}

function mutantsMastermindsDamageResistance(sheet, die, damageRank, defense = "toughness") {
  const next = normalizeMutantsMastermindsSheet(sheet), save = mutantsMastermindsCheck(die, next.defenses[defense] - next.combat.bruises, 15 + clamp(damageRank, 0, 40));
  const failures = save.success ? 0 : save.degrees;
  if (failures >= 1) next.combat.bruises += 1;
  if (failures >= 2) next.combat.dazed = true;
  if (failures >= 3) next.combat.staggered = true;
  if (failures >= 4) next.combat.incapacitated = true;
  return { sheet: next, save, failures, condition: failures >= 4 ? "incapacitated" : failures === 3 ? "staggered" : failures === 2 ? "dazed" : failures === 1 ? "bruised" : "none" };
}

function spendMutantsMastermindsHeroPoint(sheet, use = "reroll", die = 1, modifier = 0, dc = 10, rerollDie = 1) {
  const next = normalizeMutantsMastermindsSheet(sheet);
  if (next.combat.heroPoints < 1) return { sheet: next, spent: false, reason: "Sem pontos disponíveis." };
  next.combat.heroPoints -= 1;
  if (use === "shake-dazed") { next.combat.dazed = false; return { sheet: next, spent: true, use, cleared: "dazed" }; }
  const first = mutantsMastermindsCheck(die, modifier, dc), naturalReroll = clamp(rerollDie, 1, 20), improvedDie = naturalReroll <= 10 ? naturalReroll + 10 : naturalReroll, reroll = mutantsMastermindsCheck(improvedDie, modifier, dc);
  return { sheet: next, spent: true, use: "reroll", first, reroll, chosen: reroll.total >= first.total ? reroll : first };
}

function awardMutantsMastermindsHeroPoint(sheet, amount = 1) {
  const next = normalizeMutantsMastermindsSheet(sheet), gained = Math.min(clamp(amount, 0, 99), next.combat.heroPointsMax - next.combat.heroPoints);
  next.combat.heroPoints += gained;
  return { sheet: next, gained };
}

window.ScrybaMutantsMasterminds={MNM_ABILITIES,MNM_SKILLS,emptyMutantsMastermindsSheet,normalizeMutantsMastermindsSheet,mutantsMastermindsPointSummary,mutantsMastermindsCheck,mutantsMastermindsDamageResistance,spendMutantsMastermindsHeroPoint,awardMutantsMastermindsHeroPoint};
})();
