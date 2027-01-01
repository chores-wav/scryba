(() => {
  const n = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const sheetOf = character => character.sheets?.[character.sheetSystem] || character.sheet || {};
  const legacyRating = (sheet, group, label) => {
    const path = `${group.toLowerCase().replace(/\s+/g, '-')}.${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    return path.split('.').reduce((value, key) => value?.[key], sheet) ?? sheet[path];
  };
  const vampireTracks = sheet => {
    const attributes = sheet.attributes || {}, stats = sheet.stats || {};
    const stamina = n(attributes.physical?.stamina ?? legacyRating(sheet, 'Físicos', 'Vigor'), 1);
    const composure = n(attributes.social?.composure ?? legacyRating(sheet, 'Sociais', 'Autocontrole'), 1);
    const resolve = n(attributes.mental?.resolve ?? legacyRating(sheet, 'Mentais', 'Determinação'), 1);
    const healthMax = Math.max(1, 3 + stamina), willpowerMax = Math.max(0, composure + resolve);
    const superficial = n(sheet.damage?.superficial ?? stats.superficialDamage ?? sheet.superficialDamage);
    const aggravated = n(sheet.damage?.aggravated ?? stats.aggravatedDamage ?? sheet.aggravatedDamage);
    return { healthMax, healthCurrent: Math.max(0, healthMax - superficial - aggravated), willpowerMax, willpowerCurrent: Math.max(0, willpowerMax - n(sheet.damage?.willpowerSuperficial) - n(sheet.damage?.willpowerAggravated)) };
  };
  const vampireBloodPotency = value => {
    const level = Math.max(0, Math.min(10, Math.trunc(n(value))));
    const rows = [
      { surge: 1, mend: 1, powerBonus: 0, rerollLevel: 0, baneSeverity: 0 },
      { surge: 2, mend: 1, powerBonus: 0, rerollLevel: 1, baneSeverity: 2 }, { surge: 2, mend: 2, powerBonus: 1, rerollLevel: 1, baneSeverity: 2 },
      { surge: 3, mend: 2, powerBonus: 1, rerollLevel: 2, baneSeverity: 3 }, { surge: 3, mend: 3, powerBonus: 2, rerollLevel: 2, baneSeverity: 3 },
      { surge: 4, mend: 3, powerBonus: 2, rerollLevel: 3, baneSeverity: 4 }, { surge: 4, mend: 3, powerBonus: 3, rerollLevel: 3, baneSeverity: 4 },
      { surge: 5, mend: 3, powerBonus: 3, rerollLevel: 4, baneSeverity: 5 }, { surge: 5, mend: 4, powerBonus: 4, rerollLevel: 4, baneSeverity: 5 },
      { surge: 6, mend: 4, powerBonus: 4, rerollLevel: 5, baneSeverity: 6 }, { surge: 6, mend: 5, powerBonus: 5, rerollLevel: 5, baneSeverity: 6 }
    ];
    return { level, ...rows[level] };
  };
  const resolveVampireTest = (results, hungerDice = 0, difficulty = 1) => {
    const dice = Array.isArray(results) ? results.map(Number) : [], hunger = Math.max(0, Math.min(dice.length, Math.trunc(n(hungerDice)))), target = Math.max(1, Math.trunc(n(difficulty, 1))), criticalPairs = Math.floor(dice.filter(value => value === 10).length / 2), successes = dice.filter(value => value >= 6).length + criticalPairs * 2, success = successes >= target, hungerValues = dice.slice(0, hunger);
    return { dice, hungerDice: hunger, hungerValues, difficulty: target, successes, criticalPairs, success, messyCritical: success && criticalPairs > 0 && hungerValues.includes(10), bestialFailure: !success && hungerValues.includes(1) };
  };
  const resolveVampireRouse = (roll, hunger) => { const current = Math.max(0, Math.min(5, Math.trunc(n(hunger)))); if (current >= 5) return { success: false, hunger: 5, blocked: true }; const success = n(roll) >= 6; return { success, hunger: success ? current : Math.min(5, current + 1), blocked: false }; };
  const summarize = character => {
    const sheet = sheetOf(character), id = character.sheetSystem, identity = sheet.identity || {}, stats = sheet.stats || {};
    if (id === 'dnd5e') {
      const wisdom = n(sheet.abilities?.wisdom ?? sheet['stats.wisdom'], 10), bonus = n(sheet.combat?.proficiencyBonus ?? sheet.proficiencyBonus, 2), skill = sheet.skills?.['Percepção'] || {}, passive = 10 + Math.floor((wisdom - 10) / 2) + (skill.proficient ? bonus : 0) + (skill.expertise ? bonus : 0);
      const hp = sheet.combat || {};
      return { role: [identity.characterClass || sheet.className, identity.race || sheet.race, (identity.level || sheet.level) && `Nv. ${identity.level || sheet.level}`].filter(Boolean).join(' · '), defense: `CA ${hp.armorClass ?? sheet.armorClass ?? '—'}`, hp: `PV ${hp.hpCurrent ?? sheet.hpCurrent ?? '—'} / ${hp.hpMax ?? sheet.hpMax ?? '—'}`, passive: `Percepção passiva ${passive}`, resources: 'Consulte os recursos da ficha' };
    }
    if (id === 'vampire-masquerade') {
      const tracks = vampireTracks(sheet), clan = identity.clan ?? sheet.clan, generation = identity.generation ?? sheet.generation;
      return { role: [clan, generation].filter(Boolean).join(' · ') || 'Vampiro', defense: 'Defesa situacional', hp: `Vitalidade ${tracks.healthCurrent}/${tracks.healthMax}`, passive: `Fome ${n(stats.hunger ?? sheet.hunger)} · Humanidade ${n(stats.humanity ?? sheet.humanity)}`, resources: `Força de Vontade ${tracks.willpowerCurrent}/${tracks.willpowerMax}` };
    }
    if (id === 'mutants-masterminds') { const build=window.ScrybaMutantsMasterminds.mutantsMastermindsPointSummary(sheet); return { role: [identity.concept, `NP ${n(identity.powerLevel,10)}`].filter(Boolean).join(' · '), defense: `Esquiva ${n(sheet.defenses?.dodge)} · Aparar ${n(sheet.defenses?.parry)}`, hp: `Resistência ${n(sheet.defenses?.toughness)} · ${n(sheet.combat?.bruises)} penalidade(s)`, passive: `Fortitude ${n(sheet.defenses?.fortitude)} · Vontade ${n(sheet.defenses?.will)}`, resources: `${n(sheet.combat?.heroPoints)} ponto(s) de herói · ${build.remaining} PP restantes` }; }
    if (id === 'zombicide-chronicles') {
      const tracks = window.ScrybaZombicideChronicles.tracks(sheet);
      return { role: [identity.archetype, identity.occupation, `Nível ${n(identity.level, 1)}`].filter(Boolean).join(' · '), defense: 'Defesa situacional', hp: `PV ${tracks.hitPointsCurrent}/${tracks.hitPointsMax}`, passive: `Estresse ${tracks.stressCurrent}/${tracks.stressMax}`, resources: `Adrenalina ${tracks.adrenaline}/43` };
    }
    return { role: character.role || 'Personagem', defense: 'Defesa não registrada', hp: 'Vitalidade não registrada', passive: 'Passivas não registradas', resources: 'Recursos não registrados' };
  };
  const makeCombatant = (character, uid) => {
    const sheet = sheetOf(character), system = character.sheetSystem || 'unknown', identity = sheet.identity || {}, stats = sheet.stats || {};
    let hp = { label: 'PV', current: 0, max: 0, temp: 0 }, defense = '—', initiative = 0, resources = [];
    if (system === 'dnd5e') {
      const combat = sheet.combat || {};
      hp = { label: 'PV', current: n(combat.hpCurrent ?? sheet.hpCurrent), max: n(combat.hpMax ?? sheet.hpMax), temp: n(combat.hpTemp ?? sheet.hpTemp) }; defense = combat.armorClass ?? sheet.armorClass ?? '—'; initiative = n(combat.initiative ?? sheet.initiative);
      for (let level = 1; level <= 9; level++) { const raw = sheet.spellSlots?.[level] ?? sheet.spellSlots?.[String(level)] ?? sheet[`spellSlots${level}`]; if (raw == null) continue; const current = typeof raw === 'object' ? n(raw.current ?? raw.max) : n(raw), max = typeof raw === 'object' ? n(raw.max ?? raw.current, current) : n(raw); resources.push({ key: `spell-${level}`, label: `Espaços ${level}º círculo`, current, max }); }
    } else if (system === 'vampire-masquerade') {
      const tracks = vampireTracks(sheet); hp = { label: 'Vitalidade', current: tracks.healthCurrent, max: tracks.healthMax, temp: 0 }; initiative = n(sheet.attributes?.mental?.wits, 1) + n(sheet.attributes?.social?.composure, 1); defense = 'Situacional';
      resources = [{ key: 'hunger', label: 'Fome', current: n(stats.hunger ?? sheet.hunger), max: 5 }, { key: 'humanity', label: 'Humanidade', current: n(stats.humanity ?? sheet.humanity), max: 10 }, { key: 'willpower', label: 'Força de Vontade', current: tracks.willpowerCurrent, max: tracks.willpowerMax }, { key: 'blood-potency', label: 'Potência de Sangue', current: n(stats.bloodPotency ?? sheet.bloodPotency), max: 10 }];
    } else if (system === 'zombicide-chronicles') {
      const tracks = window.ScrybaZombicideChronicles.tracks(sheet); hp = { label: 'PV', current: tracks.hitPointsCurrent, max: tracks.hitPointsMax, temp: 0 }; defense = 'Situacional';
      resources = [{ key: 'stress', label: 'Estresse', current: tracks.stressCurrent, max: tracks.stressMax }, { key: 'adrenaline', label: 'Adrenalina', current: tracks.adrenaline, max: 43 }];
    } else if (system === 'mutants-masterminds') { defense = `Esq ${n(sheet.defenses?.dodge)} / Apa ${n(sheet.defenses?.parry)}`; initiative=n(sheet.combat?.initiative); hp={label:'Penalidades',current:n(sheet.combat?.bruises),max:99,temp:0}; resources=[{key:'hero-points',label:'Pontos de her?i',current:n(sheet.combat?.heroPoints),max:n(sheet.combat?.heroPointsMax,1)}]; }
    return { id: uid(), characterId: character.id, name: character.name, kind: character.characterType === 'npc' ? 'NPC' : 'PJ', system, role: identity.characterClass || identity.clan || sheet.clan || character.role || '', defense: String(defense), initiative, hp, resources, attacks: sheet.attacks || sheet.weapons || sheet.classAbilities || [], conditions: '' };
  };
  const rules = system => system === 'mutants-masterminds' ? [['Testes','Role d20 + modificador e compare com a CD; cada 5 pontos acima ou abaixo acrescentam um grau.'],['Ataques','Ataque corpo a corpo mira Aparar; ataque à distância mira Esquiva. CD 10 + defesa.'],['Resistência a dano','Role Resistência contra CD 15 + graduação do dano; falhas aplicam penalidades e condições.'],['Nível de poder','Confira os limites de ataque/efeito e defesa/Resistência na construção.'],['Pontos de herói','Registre recompensas e gastos para repetir testes ou remover Atordoado.']] : system === 'zombicide-chronicles' ? [
    ['Paradas de a??o', 'Cruze a aptid?o da a??o com a profici?ncia correspondente; a soma define a quantidade de d6. Resultados 6 s?o sucessos; 1 ? falha e os demais podem ser for?ados: 4+ na miss?o, ou a precis?o da arma em combate.'],
    ['Dificuldade e condi??es', 'Dificuldade desafiadora remove 1 dado; dif?cil remove 2. Condi??o que atrapalha converte o maior resultado num?rico comum em falha; condi??o que prejudica converte os dois maiores. Dados de maestria ficam imunes.'],
    ['Dados de maestria e qualidade', 'Role at? 6 dados comuns; os extras s?o dados de maestria, limitados a 12 dados no total. Um 1 de maestria pode ser rolado novamente uma vez. 1 sucesso ? comum, 2 superior e 3 ou mais excepcional.'],
    ['Estresse, vida e adrenalina', 'Estresse m?ximo: (Intelecto + Coragem) ? 2. Vida m?xima: Coragem + M?sculo. Cada sucesso de uma a??o significativa d? 1 adrenalina; marcos liberam habilidades.'],
    ['Combate e hordas', 'Turno de sobrevivente: 1 a??o principal e 1 de suporte. Lutar usa Lutar; armas de fogo usam Atirar. Ataques dos zumbis somam a For?a de cada um; Runner tamb?m ataca antes da fase dos sobreviventes.'],
    ['Recupera??o', 'Pausa di?ria gasta adrenalina para baixar estresse. Tratar ferimentos usa Curar uma vez por dia. Descanso requer 6 horas cont?nuas e comida; recupera Intelecto em estresse e M?sculo em vida. Inspirar ? uma a??o di?ria para um sobrevivente e concede adrenalina aos demais.']
  ] : system === 'vampire-masquerade' ? [
    ['Parada de dados', 'Some um Atributo e uma Habilidade apropriados. Cada resultado 6–10 é um sucesso; compare a quantidade à dificuldade. Em oposição, vença a parada adversária.'],
    ['Dados de Fome', 'Substitua dados normais por dados de Fome até o valor atual. Um 1 em dado de Fome pode causar falha bestial; um crítico com Fome pode ser crítico brutal.'],
    ['Fome e Testes de Despertar', 'A Fome vai de 0 a 5. Testes de Despertar acontecem quando uma regra de poder ou efeito pede; uma falha aumenta a Fome em 1.'],
    ['Vitalidade e Vontade', 'Vitalidade tem Vigor + 3 caixas; Força de Vontade tem Autocontrole + Determinação. Registre danos superficiais e agravados em cada trilha.']
  ] : system === 'dnd5e' ? null : [
    ['Resolução', 'Use os procedimentos e termos do sistema ativo. A ficha e a ordem de combate permanecem disponíveis no painel.'],
    ['Dificuldade', 'Defina a dificuldade pelas regras da campanha e informe os riscos antes da rolagem.'],
    ['Consequências', 'Registre custos e efeitos no estado da cena e nos recursos específicos da ficha quando aplicável.']
  ];
  window.ScrybaGmSystemAdapters = { summarize, makeCombatant, rules, vampireTracks, vampireBloodPotency, resolveVampireTest, resolveVampireRouse };
})();
