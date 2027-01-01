(() => {
const ZC_ACTIONS = {
  athletics: { muscle: "Acrobacia", brains: "Furtividade", grit: "Resistência" },
  attitude: { muscle: "Apelo", brains: "Convencer", grit: "Inspirar" },
  background: { muscle: "Segurança", brains: "Educação", grit: "Contatos" },
  combat: { muscle: "Lutar", brains: "Atirar", grit: "Frieza" },
  perception: { muscle: "Avistar", brains: "Avaliar", grit: "Explorar" },
  survival: { muscle: "Vasculhar", brains: "Consertar", grit: "Curar" }
};

const ZC_ZOMBIES = Object.freeze({
  walker: { id: "walker", name: "Walker", speed: 2, strength: 1, hitPoints: 1, priority: 1 },
  brute: { id: "brute", name: "Bruto", speed: 1, strength: 2, hitPoints: 2, priority: 0 },
  runner: { id: "runner", name: "Runner", speed: 3, strength: 1, hitPoints: 1, priority: 2, attacksPerRound: 2 },
  abomination: { id: "abomination", name: "Abominação", speed: 1, strength: 3, hitPoints: 3, priority: 0 }
});

const ZC_INVENTORY_SLOTS = Object.freeze({ ready: 2, holster: 2, backpack: 2 });
const ZC_SKILL_SLOTS = Object.freeze({ blue: 1, yellow: 2, orange: 2, red: 3 });

const ZC_ADRENALINE_BANDS = Object.freeze([
  { id: "blue", label: "Azul", min: 0, max: 6, slots: 1 },
  { id: "yellow", label: "Amarela", min: 7, max: 17, slots: 2 },
  { id: "red", label: "Vermelha", min: 18, max: 43, slots: 3 }
]);

const ZC_SKILLS = Object.freeze([
  ["Adrenaline Junkie","basic","Ganha 4 de adrenalina ao adquirir; se escolhida na faixa azul, começa com esses pontos."],
  ["Ambidextrous","master","Trata todas as armas como se tivessem o traço Dual."],
  ["Barbarian","ultimate","Em ataques corpo a corpo, pode trocar os dados da arma pela quantidade de adversarios; outros bonus de dados continuam valendo."],
  ["Blitz","master","Concede um ataque adicional com arma a distancia."],
  ["Bloodlust","master","Concede um ataque adicional corpo a corpo."],
  ["Born Leader","basic","Concede uma acao de suporte imediata a outro sobrevivente; nao pode ser usada para Evade."],
  ["Break-In","basic","Abre portas e janelas comuns sem ferramenta ou barulho; nao abre portas de seguranca."],
  ["Brother in Arms","ultimate","Ao obter, escolha uma habilidade Master ou inferior; aliados em alcance 0 tambem recebem seu efeito."],
  ["Bullseye","ultimate","+1 de dano com armas a distancia."],
  ["Charge","master","Pode gastar uma acao de suporte para ataque corpo a corpo extra, recebendo dados iguais ao dano da arma."],
  ["Combat Reflexes","advanced","No primeiro turno de cada combate, ganha um ataque extra em alcance 0."],
  ["Destiny","basic","Em busca de item ou arma, pode ignorar o primeiro resultado e rolar novamente."],
  ["Dreadnought","master","Uma vez por fase zumbi, ignora 1 ponto de dano recebido de zumbis."],
  ["Dual Expert","advanced","Com armas Dual equipadas, pode gastar uma acao de suporte para atacar."],
  ["Fast","master","Recebe uma acao extra para Evade ou Disengage."],
  ["Field Medic","basic","Recebe uma acao extra exclusiva para prestar primeiros socorros."],
  ["Full Auto","ultimate","Em ataque a distancia, pode trocar os dados da arma pelo numero de adversarios; demais bonus de dados continuam valendo."],
  ["Gunslinger","advanced","+1 dado em ataques a distancia; armas Dual recebem +1 dado cada."],
  ["Hit & Run","advanced","Depois de acertar, pode gastar suporte para Disengage, somando os acertos como dados ao teste STUNT."],
  ["Hoard","basic","A mochila comporta 4 itens em vez de 2."],
  ["Hold Your Nose","basic","Uma vez por fase de missao, encontrar um item aleatorio ao eliminar o ultimo zumbi de uma horda."],
  ["Improvised Weapon","advanced","Uma vez por turno, ataque extra com arma improvisada: distancia 0-1, 1 dado, precisao 5+, dano 1, silenciosa."],
  ["Is That All You've Got?","advanced","Ao sofrer dano, pode ganhar 1 estresse por ponto de dano evitado."],
  ["Jump","advanced","Se Disengage tiver sucesso, permanece em alcance 1 tambem na proxima rodada."],
  ["Lifesaver","basic","Uma vez por turno, concede a outro sobrevivente uma acao extra de Disengage."],
  ["Longshot","basic","Aumenta em 1 o alcance maximo das armas a distancia."],
  ["Low Profile","basic","Ignora fogo amigo (exceto Molotov) e o traço Noisy de armas."],
  ["Lucky","advanced","Por acao, pode rolar novamente todos os dados; os novos resultados substituem os anteriores."],
  ["Mindfulness","ultimate","No fim de cada rodada de combate, pode reduzir estresse em 1."],
  ["Point-Blank","basic","Pode usar arma a distancia em alcance 0 e escolher livremente os alvos."],
  ["Precision","master","Reduz em 1 o numero necessario na precisao de cada arma."],
  ["Reaper","master","Quando um ataque causa ao menos 1 acerto, recebe mais 1 acerto."],
  ["Regeneration","advanced","Pode descansar com 3 horas continuas e recupera todos os PV perdidos ao descansar."],
  ["Scavenger","basic","Ganha uma busca adicional por area e pode buscar durante combate como acao extra."],
  ["Shove","advanced","Disengage compara sucessos a maior Forca, e pode afastar outro sobrevivente em vez de si."],
  ["Sidestep","advanced","Pode iniciar o primeiro turno em alcance 1 sem teste; volta ao alcance 0 no inicio da rodada seguinte."],
  ["Slippery","basic","+1 dado em testes de Evade e Disengage."],
  ["Slugger","advanced","Dano de armas corpo a corpo passa a ser pelo menos 2."],
  ["Sniper","basic","Ganha uma acao extra exclusiva de Aim."],
  ["Sprint","advanced","Reduz em 1 os sucessos exigidos para Disengage, minimo 1."],
  ["Steady Hand","basic","Acao extra para Draw/Trade, Pick Up ou recarregar arma Reload."],
  ["Super Strength","ultimate","+1 dano com armas corpo a corpo."],
  ["Swordmaster","advanced","+1 dado em ataques corpo a corpo; armas Dual recebem +1 dado cada."],
  ["Tactician","basic","Nao pode ser surpreendido e age antes dos zumbis no combate."],
  ["Taunt","basic","Acao extra exclusiva de Make Noise; nao conta como uso de arma barulhenta."],
  ["Tough","basic","Aumenta PV atuais e maximos em 2."]
].map(([name, rank, effect]) => Object.freeze({ name, rank, effect })));

const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const bounded = (value, min, max) => Math.max(min, Math.min(max, Math.trunc(number(value))));
const clone = value => JSON.parse(JSON.stringify(value));

function normalizeZombicideSheet(source = {}) {
  const base = {
    identity: { level: 1, occupation: "", habit: "", looks: "", archetype: "", player: "" },
    attributes: { athletics: 0, attitude: 0, background: 0, combat: 0, perception: 0, survival: 0 },
    proficiencies: { muscle: 0, brains: 0, grit: 0 },
    stats: { adrenaline: 0, stress: 0, hitPointsCurrent: 0, stressSpentToday: false, healUsedToday: false, heartenUsedToday: false, restUsedToday: false, recoveryDay: "", hoard: false, deceased: false, majorInjury: null },
    skills: { blue: "", yellow: "", orange: "", red: "" },
    weapons: [], gear: [], conditions: "", favoredActions: [], notes: ""
  };
  const sheet = {
    ...base, ...source,
    identity: { ...base.identity, ...(source.identity || {}) },
    attributes: { ...base.attributes, ...(source.attributes || {}) },
    proficiencies: { ...base.proficiencies, ...(source.proficiencies || {}) },
    stats: { ...base.stats, ...(source.stats || {}) },
    skills: { ...base.skills, ...(source.skills || {}) },
    weapons: Array.isArray(source.weapons) ? source.weapons : typeof source.weapons === "string" ? source.weapons : [],
    gear: Array.isArray(source.gear) ? source.gear : typeof source.gear === "string" ? source.gear : [],
    conditions: Array.isArray(source.conditions) ? source.conditions.join("\n") : String(source.conditions || ""),
    favoredActions: Array.isArray(source.favoredActions) ? source.favoredActions : String(source.favoredActions || "").split(/\n+/).map(name => name.trim()).filter(Boolean).map(name => { const found=Object.entries(ZC_ACTIONS).flatMap(([attribute,items])=>Object.entries(items).map(([proficiency,label])=>({attribute,proficiency,label}))).find(item=>item.label.toLocaleLowerCase("pt-BR")===name.toLocaleLowerCase("pt-BR")||`${item.attribute}.${item.proficiency}`===name); return found?`${found.attribute}.${found.proficiency}`:name; })
  };
  const recoveryDay = new Date().toISOString().slice(0, 10);
  if (sheet.stats.recoveryDay !== recoveryDay) { sheet.stats.stressSpentToday = false; sheet.stats.healUsedToday = false; sheet.stats.heartenUsedToday = false; sheet.stats.restUsedToday = false; sheet.stats.recoveryDay = recoveryDay; }
  for (const key of Object.keys(base.attributes)) sheet.attributes[key] = bounded(sheet.attributes[key], 0, 5);
  for (const key of Object.keys(base.proficiencies)) sheet.proficiencies[key] = bounded(sheet.proficiencies[key], 0, 5);
  sheet.identity.level = bounded(sheet.identity.level, 1, 44);
  sheet.stats.adrenaline = bounded(sheet.stats.adrenaline, 0, 43);
  const tracks = zombicideTracks(sheet);
  sheet.stats.stress = bounded(sheet.stats.stress, 0, tracks.stressMax);
  sheet.stats.hitPointsCurrent = source.stats?.hitPointsCurrent == null ? tracks.hitPointsMax : bounded(sheet.stats.hitPointsCurrent, 0, tracks.hitPointsMax);
  for (const tier of Object.keys(base.skills)) sheet.skills[tier] = Array.isArray(sheet.skills[tier]) ? sheet.skills[tier].join("\n") : String(sheet.skills[tier] || "");
  return sheet;
}

function zombicideTracks(sheet = {}) {
  const p = sheet.proficiencies || {}, stats = sheet.stats || {};
  const stressMax = Math.max(0, 2 * (number(p.brains) + number(p.grit)));
  const skills = zombicideSkillNames(sheet);
  const hitPointsMax = Math.max(0, number(p.grit) + number(p.muscle) + (skills.has("Tough") ? 2 : 0));
  const adrenaline = bounded(stats.adrenaline, 0, 43);
  return { stressMax, stressCurrent: bounded(stats.stress, 0, stressMax), hitPointsMax, hitPointsCurrent: bounded(stats.hitPointsCurrent ?? hitPointsMax, 0, hitPointsMax), adrenaline, knockedOut: number(stats.hitPointsCurrent ?? hitPointsMax) <= 0, activeBands: ZC_ADRENALINE_BANDS.filter(band => adrenaline >= band.min).map(band => band.id) };
}

function zombicideSkillNames(sheet = {}) {
  const values = Object.values(sheet.skills || {}).flatMap(value => Array.isArray(value) ? value : String(value || "").split(/[\n,;]+/));
  return new Set(values.map(value => String(value).trim().toLocaleLowerCase("en-US")).filter(Boolean).map(value => ZC_SKILLS.find(skill => skill.name.toLocaleLowerCase("en-US") === value)?.name || value));
}

function zombicideSkillModifiers(sheet = {}, context = {}) {
  const skills = zombicideSkillNames(sheet), weapon = context.weapon || {}, melee = /melee|corpo/i.test(String(weapon.category || weapon.type || "")), ranged = /ranged|dist/i.test(String(weapon.category || weapon.type || ""));
  const dual = skills.has("Ambidextrous") || /dual/i.test(String(weapon.traits || ""));
  let dice = 0, damage = 0, accuracy = 0, range = 0;
  if (melee && skills.has("Swordmaster")) dice += dual ? 2 : 1;
  if (ranged && skills.has("Gunslinger")) dice += dual ? 2 : 1;
  if (melee && skills.has("Super Strength")) damage += 1;
  if (melee && skills.has("Slugger")) damage = Math.max(damage, 2 - number(weapon.damage, 1));
  if (ranged && skills.has("Bullseye")) damage += 1;
  if (skills.has("Precision")) accuracy -= 1;
  if (ranged && skills.has("Longshot")) range += 1;
  if ((context.move === "evade" || context.move === "disengage") && skills.has("Slippery")) dice += 1;
  return { skills: [...skills], dice, damage, accuracy, range, dual, reaper: skills.has("Reaper"), ignoresNoise: skills.has("Low Profile"), ignoresFriendlyFire: skills.has("Low Profile") || skills.has("Sniper") || skills.has("Point-Blank"), extraActions: ["Blitz","Bloodlust","Combat Reflexes","Fast","Field Medic","Improvised Weapon","Lifesaver","Scavenger","Sniper","Steady Hand","Taunt"].filter(skill => skills.has(skill)), replaceMeleeDiceWithAdversaries: melee && skills.has("Barbarian"), replaceRangedDiceWithAdversaries: ranged && skills.has("Full Auto"), luckyReroll: skills.has("Lucky"), canStartAtRangeOne: skills.has("Sidestep"), autoFirstTurn: skills.has("Tactician"), hasRegeneration: skills.has("Regeneration"), ignoresOneDamagePerZombiePhase: skills.has("Dreadnought"), canPreventDamageWithStress: skills.has("Is That All You\'ve Got?") };
}

function zombicideTurnActions(sheet = {}, { firstCombatRound = false, hasDualWeapons = false } = {}) {
  const skills = zombicideSkillModifiers(sheet), extra = [...skills.extraActions];
  if (firstCombatRound && skills.skills.includes("Combat Reflexes")) extra.push("Combat Reflexes: ataque adicional");
  if (hasDualWeapons && skills.skills.includes("Dual Expert")) extra.push("Dual Expert: ataque com acao de suporte");
  return { main: 1, support: 1, extra, total: 2 + extra.length, firstActor: skills.autoFirstTurn };
}

function applyZombicideCombatDamage(sheet, amount = 1, { stressToSpend = 0, firstDamageThisZombiePhase = false } = {}) {
  const next = normalizeZombicideSheet(sheet), skills = zombicideSkillNames(next);
  let incoming = bounded(amount, 0, 999), prevented = 0, stressGained = 0;
  if (incoming > 0 && firstDamageThisZombiePhase && skills.has("Dreadnought")) { incoming--; prevented++; }
  if (incoming > 0 && skills.has("Is That All You\'ve Got?")) {
    stressGained = Math.min(incoming, bounded(stressToSpend, 0, 999), Math.max(0, zombicideTracks(next).stressMax - next.stats.stress));
    incoming -= stressGained; prevented += stressGained; next.stats.stress += stressGained;
  }
  const applied = applyZombicideDamage(next, incoming);
  return { ...applied, prevented, stressGained, sheet: applied.sheet };
}

function applyZombicideCombatRoundEnd(sheet) {
  const next = normalizeZombicideSheet(sheet), mindfulness = zombicideSkillNames(next).has("Mindfulness");
  if (mindfulness) next.stats.stress = Math.max(0, next.stats.stress - 1);
  return { sheet: normalizeZombicideSheet(next), stressReduced: mindfulness ? Math.min(1, number(sheet.stats?.stress)) : 0 };
}

function acquireZombicideSkill(sheet, skillName, tier = "blue") {
  const next = normalizeZombicideSheet(sheet), skill = ZC_SKILLS.find(item => item.name.toLocaleLowerCase("en-US") === String(skillName).toLocaleLowerCase("en-US"));
  if (!skill) throw new RangeError("Habilidade de Zombicide: Chronicles desconhecida.");
  if (!(tier in next.skills)) throw new RangeError("Faixa de adrenalina desconhecida.");
  const selected = String(next.skills[tier] || "").split(/[\n,;]+/).map(value => value.trim()).filter(Boolean);
  const alreadyAcquired = zombicideSkillNames(next).has(skill.name);
  if (!alreadyAcquired && selected.length >= ZC_SKILL_SLOTS[tier]) throw new RangeError("Essa faixa ja esta preenchida; remova uma habilidade antes de escolher outra.");
  if (!alreadyAcquired) selected.push(skill.name);
  next.skills[tier] = selected.join("\n");
  if (!alreadyAcquired && skill.name === "Adrenaline Junkie") next.stats.adrenaline = Math.min(43, next.stats.adrenaline + 4);
  return normalizeZombicideSheet(next);
}

function zombicideDicePool(sheet = {}, action) {
  const entry = Object.entries(ZC_ACTIONS).flatMap(([attribute, actions]) => Object.entries(actions).map(([proficiency, name]) => ({ attribute, proficiency, name }))).find(item => item.name === action || `${item.attribute}.${item.proficiency}` === action);
  if (!entry) throw new RangeError("Ação de Zombicide: Chronicles desconhecida.");
  const favoredValues = Array.isArray(sheet.favoredActions) ? sheet.favoredActions : String(sheet.favoredActions || "").split(/\n+/).map(value => value.trim());
  const favored = favoredValues.some(value => value === `${entry.attribute}.${entry.proficiency}` || value.toLocaleLowerCase("pt-BR") === entry.name.toLocaleLowerCase("pt-BR"));
  const pool = Math.max(0, number(sheet.attributes?.[entry.attribute]) + number(sheet.proficiencies?.[entry.proficiency]));
  return { ...entry, pool, favored, bonusDice: favored ? 1 : 0 };
}

function resolveZombicideRoll(results, options = {}) {
  const raw = (Array.isArray(results) ? results : []).map(value => bounded(value, 1, 6));
  const difficulty = bounded(options.difficulty ?? 0, 0, 12);
  const bonusDice = bounded(options.bonusDice ?? 0, 0, 12);
  const maxDice = 12;
  const bonusResults = Array.isArray(options.bonusResults) ? options.bonusResults.map(value => bounded(value, 1, 6)) : [];
  const input = [...raw, ...bonusResults.slice(0, bonusDice)].slice(0, maxDice);
  const ordinaryCount = Math.min(6, input.length);
  const masteryCount = Math.max(0, input.length - ordinaryCount);
  const ordinary = input.slice(0, ordinaryCount);
  const mastery = input.slice(ordinaryCount).map(value => value || 1);
  let masteryRerolls = 0;
  if (Array.isArray(options.masteryRerolls)) {
    for (let index = 0; index < mastery.length; index++) if (mastery[index] === 1 && options.masteryRerolls[index] != null) {
      mastery[index] = bounded(options.masteryRerolls[index], 1, 6);
      masteryRerolls++;
    }
  }
  const conditionPenalty = bounded(options.conditionPenalty ?? 0, 0, 2);
  const penalizedIndexes = ordinary.map((value, index) => ({ value, index })).filter(row => row.value > 1).sort((a, b) => b.value - a.value).slice(0, conditionPenalty).map(row => row.index);
  const penalized = new Set(penalizedIndexes);
  const ordinaryAfterConditions = ordinary.map((value, index) => penalized.has(index) ? 1 : value);
  const dice = [...ordinaryAfterConditions, ...mastery];
  const freeSuccesses = dice.filter(value => value === 6).length;
  const forceThreshold = bounded(options.forceThreshold ?? (options.phase === "combat" ? options.weaponAccuracy ?? 6 : 4), 2, 6);
  const eligibleForce = dice.filter(value => value >= forceThreshold && value !== 6).length;
  const stress = bounded(options.stress ?? 0, 0, 999);
  const stressMax = bounded(options.stressMax ?? 0, 0, 999);
  const forceCount = options.forceAll ? eligibleForce : bounded(options.forceCount ?? 0, 0, 12);
  const forced = Math.min(eligibleForce, forceCount, Math.max(0, stressMax - stress));
  const successes = freeSuccesses + forced;
  const quality = successes >= 3 ? "outstanding" : successes === 2 ? "superior" : successes === 1 ? "ordinary" : "failure";
  return { dice, ordinaryDice: ordinaryAfterConditions, masteryDice: mastery, masteryRerolls, difficulty, bonusDice, conditionPenalty, freeSuccesses, eligibleForce, forced, stressCost: forced, successes, success: successes > 0, quality, adrenalineGained: options.meaningful === false ? 0 : successes };
}

function zombicideInventoryStatus(sheet = {}) {
  const capacities = { ...ZC_INVENTORY_SLOTS, backpack: sheet.stats?.hoard || zombicideSkillNames(sheet).has("Hoard") ? 4 : 2 };
  const entries = [
    ...(Array.isArray(sheet.weapons) ? sheet.weapons.map(item => ({ ...item, kind: "weapon" })) : []),
    ...(Array.isArray(sheet.gear) ? sheet.gear.map(item => ({ ...item, kind: item?.kind || "item" })) : [])
  ];
  const used = { ready: 0, holster: 0, backpack: 0 }, readyWeapons = [];
  for (const item of entries) {
    const slot = String(item?.slot || "backpack").toLowerCase();
    if (!(slot in used)) continue;
    const size = bounded(item?.size ?? 1, 1, 99), quantity = bounded(item?.quantity ?? 1, 1, 99);
    used[slot] += size * quantity;
    if (slot === "ready" && item?.kind === "weapon") readyWeapons.push(item);
  }
  return { capacities, used, overCapacity: Object.keys(used).filter(slot => used[slot] > capacities[slot]), readyWeaponCount: readyWeapons.length, readyWeaponLimitExceeded: readyWeapons.length > 1 && !(readyWeapons.length === 2 && readyWeapons[0].name === readyWeapons[1].name && readyWeapons.every(item => String(item.traits || "").toLowerCase().includes("dual"))) };
}

function resolveZombicideAttack(results, weapon = {}, options = {}) {
  const modifiers = zombicideSkillModifiers(options.sheet || {}, { weapon });
  const accuracy = bounded(number(weapon.accuracy ?? weapon.accuracyMin ?? 6) + modifiers.accuracy, 2, 6);
  const roll = resolveZombicideRoll(results, { ...options, phase: "combat", weaponAccuracy: accuracy, forceThreshold: accuracy });
  const damage = bounded(number(weapon.damage ?? 1) + modifiers.damage, 0, 99);
  const hits = roll.successes + (roll.successes > 0 && modifiers.reaper ? 1 : 0);
  return { ...roll, hits, damage, diceBonus: modifiers.dice, accuracy, range: weapon.range || "0", weaponName: weapon.name || "Arma", noisy: !modifiers.ignoresNoise && Boolean(weapon.noisy || /noisy/i.test(weapon.traits || "")), ignoresFriendlyFire: modifiers.ignoresFriendlyFire || /sniper/i.test(weapon.traits || ""), validTargetDamage: damage };
}

function resolveZombicideCombatMove(sheet, move, options = {}) {
  const skills = zombicideSkillModifiers(sheet, { move }), normalized = normalizeZombicideSheet(sheet), kind = String(move || "").toLowerCase();
  const successes = Array.isArray(options.results) ? resolveZombicideRoll(options.results, options).successes : bounded(options.successes, 0, 99);
  if (kind === "aim") return { move: kind, action: "support", actionsSpent: 1, aimed: true, mayIgnorePriority: true, mayIgnoreFriendlyFire: true };
  if (kind === "evade") { const incoming = bounded(options.incomingAttacks, 0, 999); return { move: kind, action: "either", actionsSpent: bounded(options.actionsSpent, 1, 2), successes, incomingAttacks: incoming, attacksRemaining: Math.max(0, incoming - successes) }; }
  if (kind === "disengage" || kind === "jump" || kind === "shove") {
    const required = Math.max(1, bounded(kind === "shove" ? options.enemyStrength : options.enemySpeed, 1, 99) - (skills.skills.includes("Sprint") ? 1 : 0));
    const success = successes >= required;
    return { move: kind, action: "main", actionsSpent: 1, successes, requiredSuccesses: required, success, movedSurvivor: kind === "shove" ? options.targetSurvivor || null : null, remainsAtRangeOneNextRound: success && (kind === "jump" || skills.skills.includes("Jump")) };
  }
  if (kind === "firstaid" || kind === "heal") {
    if (normalized.stats.healUsedToday) return { move: kind, recoveryBlocked: true, restoredHitPoints: 0 };
    const target = { ...normalized, stats: { ...normalized.stats, healUsedToday: false } };
    const healed = recoverZombicide(target, "heal", successes);
    return { move: kind, action: "either", actionsSpent: 1, successes, restoredHitPoints: zombicideTracks(healed).hitPointsCurrent - zombicideTracks(normalized).hitPointsCurrent, sheet: healed };
  }
  if (kind === "drawtrade" || kind === "pickup" || kind === "reload" || kind === "makenoise") return { move: kind, action: "either", actionsSpent: 1, createsNoise: kind === "makenoise" && !skills.ignoresNoise, otherSurvivorsDisengageAutomatically: kind === "makenoise" };
  throw new RangeError("Movimento de combate desconhecido.");
}

const ZC_SEARCH_CATEGORIES = Object.freeze(["Weapons", "Health", "Sports", "Outdoors", "Safety", "General"]);
const ZC_SEARCH_ITEMS = Object.freeze({
  General: ["Broken Item", "Tool Set", "Trade Magazines and Manuals", "Set of Lockpicks", "Quality Toiletries", "Methanol"],
  Health: ["Broken Item", "First Aid Kit", "Painkillers", "Surgical Masks and Gloves", "Antibiotics", "Alcohol"],
  Sports: ["Broken Item", "Climbing Tools", "Professional Sportswear", "Protective Gear", "Bike or Skateboard", "Paraffin Oil"],
  Outdoors: ["Broken Item", "Camping Tools", "Multi-function Compass", "Multi-purpose Binoculars", "Camo Fatigues", "Petrol"],
  Safety: ["Broken Item", "Fireproof Blanket", "Rechargeable Flashlight", "Gas Mask", "Flak Jacket", "Turpentine"]
});
const ZC_SEARCH_WEAPONS = Object.freeze(["Broken Weapon", "Baseball Bat", "Crowbar", "Fire Axe", "Chainsaw", "Machete", "Katana", "Kukri", "Pistol", "SMG", "Sniper Rifle", "Sawed-Off", "Shotgun", "Molotov"]);

function rollZombicideSearch({ categoryRoll = 1, itemRoll = 1, weaponRoll = 11 } = {}) {
  const category = ZC_SEARCH_CATEGORIES[bounded(categoryRoll, 1, 6) - 1];
  if (category === "Weapons") {
    const tens = Math.floor(bounded(weaponRoll, 11, 66) / 10), ones = bounded(weaponRoll, 11, 66) % 10;
    const d66 = `${tens}${ones}`;
    const ranges = [[11,16],[21,26],[31,33],[34,35],[36,36],[41,43],[44,45],[46,46],[51,53],[54,55],[56,56],[61,63],[64,65],[66,66]];
    const index = ranges.findIndex(([low, high]) => Number(d66) >= low && Number(d66) <= high);
    return { category, item: ZC_SEARCH_WEAPONS[index < 0 ? 0 : index], weaponRoll: d66 };
  }
  return { category, item: ZC_SEARCH_ITEMS[category][bounded(itemRoll, 1, 6) - 1], itemRoll: bounded(itemRoll, 1, 6) };
}

function resolveZombicideZombieAttacks(zombies = [], { includeRunnerOpeningPhase = false } = {}) {
  return zombies.reduce((sum, entry) => {
    const type = typeof entry === "string" ? ZC_ZOMBIES[entry] : ZC_ZOMBIES[entry?.type] || entry;
    if (!type) return sum;
    const phases = type.id === "runner" && includeRunnerOpeningPhase ? 2 : 1;
    return sum + bounded(type.strength, 0, 99) * bounded(entry?.count ?? 1, 0, 999) * phases;
  }, 0);
}

function assignZombicideRangedHits(zombies = [], hits = 0, damage = 1) {
  let remaining = bounded(hits, 0, 999);
  const attackDamage = bounded(damage, 1, 99);
  const ordered = zombies.map((entry, index) => {
    const type = typeof entry === "string" ? ZC_ZOMBIES[entry] : ZC_ZOMBIES[entry?.type] || entry;
    return { entry, type, index };
  }).filter(row => row.type).sort((a, b) => number(a.type.speed) - number(b.type.speed));
  const results = [];
  for (const { entry, type, index } of ordered) {
    if (remaining <= 0) break;
    const count = bounded(entry?.count ?? 1, 0, 999), hp = bounded(entry?.hitPoints ?? type.hitPoints, 1, 999), strength = bounded(type.strength, 1, 99), priorWounds = bounded(entry?.wounds ?? 0, 0, hp - 1);
    if (attackDamage < strength) {
      results.push({ index, type: type.id || type.name, count, kills: 0, wounds: 0, remainingCount: count, hitsApplied: remaining, damageBlocked: true });
      remaining = 0;
      break;
    }
    const availableHits = Math.max(0, count * hp - priorWounds), allocated = Math.min(remaining, availableHits), totalWounds = priorWounds + allocated, kills = Math.min(count, Math.floor(totalWounds / hp)), wounds = totalWounds % hp;
    remaining -= allocated;
    results.push({ index, type: type.id || type.name, count, kills, wounds, remainingCount: count - kills, hitsApplied: allocated, damageBlocked: false });
    if (allocated < availableHits) break;
  }
  return { results, unusedHits: remaining, damage: attackDamage };
}

function applyZombicideDamage(sheet, amount = 1) {
  const next = normalizeZombicideSheet(sheet), tracks = zombicideTracks(next);
  next.stats.hitPointsCurrent = Math.max(0, tracks.hitPointsCurrent - bounded(amount, 0, 999));
  return { sheet: next, damageTaken: tracks.hitPointsCurrent - next.stats.hitPointsCurrent, knockedOut: next.stats.hitPointsCurrent <= 0 };
}

function resolveZombicideMajorInjury(sheet, dieResult, attribute = "grit") {
  const next = normalizeZombicideSheet(sheet), result = bounded(dieResult, 1, 6);
  if (result === 1) { next.stats.deceased = true; next.stats.majorInjury = { result, kind: "fatality" }; return { sheet: next, result, fatality: true, unconscious: true, attributePenalty: null, weeks: 0 }; }
  if (result === 6) { next.stats.majorInjury = { result, kind: "that-was-close" }; return { sheet: next, result, fatality: false, unconscious: true, attributePenalty: null, weeks: 0 }; }
  const key = ["muscle", "brains", "grit"].includes(attribute) ? attribute : "grit";
  next.proficiencies[key] = Math.max(0, number(next.proficiencies[key]) - 1);
  next.stats.majorInjury = { result, kind: "serious-injury", attribute: key, weeks: result };
  return { sheet: normalizeZombicideSheet(next), result, fatality: false, unconscious: true, attributePenalty: key, weeks: result };
}

function recoverZombicide(sheet, kind, amount = 1) {
  const normalized = normalizeZombicideSheet(sheet), before = zombicideTracks(normalized), value = bounded(amount, 0, 43);
  if (kind === "stress") {
    if (normalized.stats.stressSpentToday) return { ...normalized, recoveryBlocked: true };
    const adrenalineFloor = Math.min(normalized.stats.adrenaline, Math.max(0, number(normalized.identity.level, 1)));
    const spend = Math.min(value, normalized.stats.adrenaline - adrenalineFloor, normalized.stats.stress);
    normalized.stats.stress -= spend;
    normalized.stats.adrenaline -= spend;
    normalized.stats.stressSpentToday = true;
  } else if (kind === "heal") {
    if (normalized.stats.healUsedToday) return { ...normalized, recoveryBlocked: true };
    normalized.stats.hitPointsCurrent = Math.min(before.hitPointsMax, before.hitPointsCurrent + value);
    normalized.stats.healUsedToday = true;
  } else if (kind === "rest") {
    if (normalized.stats.restUsedToday) return { ...normalized, recoveryBlocked: true };
    normalized.stats.stress = Math.max(0, before.stressCurrent - number(normalized.proficiencies.brains));
    normalized.stats.hitPointsCurrent = zombicideSkillNames(normalized).has("Regeneration") ? before.hitPointsMax : Math.min(before.hitPointsMax, before.hitPointsCurrent + number(normalized.proficiencies.muscle));
    normalized.stats.restUsedToday = true;
  } else if (kind === "hearten") {
    if (normalized.stats.heartenUsedToday) return { ...normalized, recoveryBlocked: true };
    normalized.stats.adrenaline = Math.min(43, normalized.stats.adrenaline + value);
    normalized.stats.heartenUsedToday = true;
  } else throw new RangeError("Tipo de recuperação desconhecido.");
  return normalizeZombicideSheet(normalized);
}

function gainZombicideAdrenaline(sheet, amount, { meaningful = true, boost = false } = {}) {
  const next = normalizeZombicideSheet(sheet);
  if (!meaningful) return next;
  next.stats.adrenaline = Math.min(43, next.stats.adrenaline + bounded(amount, 0, 99) + (boost ? 5 : 0));
  return next;
}

function createZombicideEncounter({ survivors = 1, threat = 0, hordeMultiplier, roll = 1 } = {}) {
  const group = bounded(survivors, 0, 99), tl = bounded(threat, 0, 9), multiplier = bounded(hordeMultiplier ?? tl + 1, 1, 6), compositionRoll = bounded(roll, 1, 6) + tl;
  let runnerFactor = 0, bruteFactor = 0, abominations = 0;
  if (compositionRoll >= 3 && compositionRoll <= 4) runnerFactor = 0.5;
  else if (compositionRoll >= 5 && compositionRoll <= 6) { runnerFactor = 1; bruteFactor = 0.5; }
  else if (compositionRoll >= 7 && compositionRoll <= 8) { runnerFactor = 2; bruteFactor = 1; }
  else if (compositionRoll >= 9) { runnerFactor = 2; bruteFactor = 1; abominations = 1; }
  const walkers = group * multiplier, runners = Math.ceil(group * runnerFactor), brutes = Math.ceil(group * bruteFactor);
  return { threat: tl, survivors: group, hordeMultiplier: multiplier, compositionRoll, zombies: [{ type: "walker", count: walkers }, ...(runners ? [{ type: "runner", count: runners }] : []), ...(brutes ? [{ type: "brute", count: brutes }] : []), ...(abominations ? [{ type: "abomination", count: abominations }] : [])] };
}

function rollZombicideHorde(noiseDice = 0, rolls = []) {
  const dice = (Array.isArray(rolls) ? rolls : []).slice(0, bounded(noiseDice, 0, 99)).map(value => bounded(value, 1, 6));
  const spawned = dice.some(value => value === 1);
  return { dice, spawned, count: spawned ? 1 : 0 };
}

window.ScrybaZombicideChronicles = { ZC_ACTIONS, ACTIONS: ZC_ACTIONS, ZC_ZOMBIES, ZC_SKILLS, ZC_SKILL_SLOTS, ZC_ADRENALINE_BANDS, ZC_INVENTORY_SLOTS, ZC_SEARCH_CATEGORIES, normalize: normalizeZombicideSheet, normalizeZombicideSheet, tracks: zombicideTracks, zombicideTracks, dicePool: zombicideDicePool, zombicideDicePool, skillNames: zombicideSkillNames, skillModifiers: zombicideSkillModifiers, turnActions: zombicideTurnActions, acquireSkill: acquireZombicideSkill, resolveRoll: resolveZombicideRoll, resolveZombicideRoll, resolveAttack: resolveZombicideAttack, resolveZombicideAttack, resolveCombatMove: resolveZombicideCombatMove, applyCombatDamage: applyZombicideCombatDamage, applyCombatRoundEnd: applyZombicideCombatRoundEnd, rollSearch: rollZombicideSearch, resolveZombicideMajorInjury, resolveZombicideZombieAttacks, assignZombicideRangedHits, zombicideInventoryStatus, applyZombicideDamage, recoverZombicide, gainZombicideAdrenaline, createZombicideEncounter, rollZombicideHorde };

})();
