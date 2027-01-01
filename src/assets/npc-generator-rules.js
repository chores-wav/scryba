/* Rule-aware progression for the local NPC generator. */
(() => {
  const originalGenerate = window.SCRYBA_NPC_GENERATOR?.generate;
  if (!originalGenerate) return;
  const choose = values => values[Math.floor(Math.random() * values.length)];
  const shuffle = values => [...values].sort(() => Math.random() - .5);
  const key = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]/g, '');
  const subclasses = {
    'bárbaro':['Caminho do Furioso','Caminho do Coração Selvagem','Caminho da Árvore do Mundo','Caminho do Zelote'],
    'bardo':['Colégio da Dança','Colégio do Glamour','Colégio do Conhecimento','Colégio do Valor'],
    'bruxo':['Patrono Arquifada','Patrono Celestial','Patrono Ínfero','Patrono Grande Antigo'],
    'clérigo':['Domínio da Vida','Domínio da Luz','Domínio da Trapaça','Domínio da Guerra'],
    'druida':['Círculo da Terra','Círculo da Lua','Círculo do Mar','Círculo das Estrelas'],
    'feiticeiro':['Feitiçaria Aberrante','Feitiçaria Mecânica','Feitiçaria Dracônica','Feitiçaria da Magia Selvagem'],
    'guerreiro':['Mestre de Batalha','Campeão','Cavaleiro Arcano','Guerreiro Psiônico'],
    'ladino':['Trapaceiro Arcano','Assassino','Lâmina Psíquica','Ladrão'],
    'mago':['Abjurador','Adivinho','Evocador','Ilusionista'],
    'monge':['Guerreiro da Misericórdia','Guerreiro das Sombras','Guerreiro dos Elementos','Guerreiro da Mão Aberta'],
    'paladino':['Juramento de Devoção','Juramento de Glória','Juramento dos Anciões','Juramento de Vingança'],
    'patrulheiro':['Mestre das Feras','Andarilho Feérico','Perseguidor Sombrio','Caçador']
  };
  const dndClasses = Object.keys(subclasses);
  // Stable ASCII keys keep accented Portuguese class names matching after normalization.
  subclasses.barbaro = ['Caminho do Furioso','Caminho do Cora\u00e7\u00e3o Selvagem','Caminho da \u00c1rvore do Mundo','Caminho do Zelote'];
  subclasses.clerigo = ['Dom\u00ednio da Vida','Dom\u00ednio da Luz','Dom\u00ednio da Trapa\u00e7a','Dom\u00ednio da Guerra'];
  const dndCantrips = {bardo:2,bruxo:2,clerigo:3,druida:2,feiticeiro:4,mago:3};
  const dndPrepared = {
    bardo:{2:5,3:6,5:9}, bruxo:{2:3,3:4,5:6}, clerigo:{2:5,3:6,5:9},
    druida:{2:5,3:6,5:9}, feiticeiro:{2:4,3:6,5:9}, mago:{2:5,3:6,5:9},
    paladino:{2:3,3:4,5:6}, patrulheiro:{2:3,3:4,5:6}
  };
  function preparedSpellCount(classKey, level) {
    return dndPrepared[classKey]?.[level] || 0;
  }
  const fullSlots = {2:{1:3},3:{1:4,2:2},5:{1:4,2:3,3:2}};
  const halfSlots = {2:{1:2},3:{1:3},5:{1:4,2:2}};
  const warlockSlots = {2:{1:2},3:{2:2},5:{3:2}};
  const abilityForClass = {bardo:'charisma',bruxo:'charisma',clerigo:'wisdom',druida:'wisdom',feiticeiro:'charisma',mago:'intelligence',paladino:'charisma',patrulheiro:'wisdom'};
  const cantripAt = (classKey, level) => classKey === 'feiticeiro' ? 4 + (level >= 4 ? 1 : 0) : classKey === 'clerigo' ? 3 + (level >= 4 ? 1 : 0) : classKey === 'mago' ? 3 + (level >= 4 ? 1 : 0) : classKey === 'druida' ? 2 + (level >= 4 ? 1 : 0) : classKey === 'bardo' ? 2 + (level >= 4 ? 1 : 0) : classKey === 'bruxo' ? 2 + (level >= 4 ? 1 : 0) : 0;
  const spellClassNames = {bardo:['bardo'],bruxo:['bruxo'],clerigo:['clerigo'],druida:['druida'],feiticeiro:['feiticeiro'],mago:['mago'],paladino:['paladino'],patrulheiro:['patrulheiro','guardiao']};
  const themeTerms = {
    'dominio da vida':['cura','curar','restaur','bencao','protecao','vida'],
    'dominio da luz':['luz','fogo','chama','radiante','brilho'],
    'dominio da trapaca':['ilusao','invis','disfarce','encantar','sombra'],
    'dominio da guerra':['arma','escudo','golpe','forca','guerra'],
    'feitiçaria dracônica':['dragao','fogo','elemental','sopro'],
    'feitiçaria aberrante':['mente','psiqu','telep','aberra'],
    'patrono celestial':['cura','radiante','protecao','luz'],
    'patrono ínfero':['fogo','chama','medo','dano'],
    'patrono grande antigo':['mente','psiqu','telep','medo'],
    'círculo da lua':['animal','fera','cura','natureza'],
    'círculo do mar':['agua','vento','tempest','frio']
  };
  function spellRank(spell, subclass) {
    const normalized = key(`${spell.name} ${spell.school || ''} ${spell.effect || ''}`);
    const terms = Object.entries(themeTerms).find(([name]) => key(name) === key(subclass))?.[1] || [];
    return terms.reduce((score, term) => score + (normalized.includes(key(term)) ? 1 : 0), 0);
  }
  function chooseSpells(catalog, count, subclass) {
    return shuffle(catalog).sort((a,b) => spellRank(b,subclass)-spellRank(a,subclass)).slice(0,count);
  }
  function applyDnd(candidate) {
    const sheet = candidate.sheets.dnd5e || candidate.sheet;
    const className = sheet.identity?.characterClass || candidate.npcProfile.className;
    const classKey = key(className);
    const level = choose([2,3,5]);
    const subclass = level >= 3 ? choose(subclasses[classKey] || []) : "";
    sheet.identity ||= {}; sheet.identity.level = level;
    const hitDice = {barbaro:12,guerreiro:10,paladino:10,patrulheiro:10,monge:8,ladino:8,bardo:8,clerigo:8,druida:8,bruxo:8,feiticeiro:6,mago:6};
    const die = hitDice[classKey] || 8, conModifier = Math.floor(((Number(sheet.abilities?.constitution) || 10) - 10) / 2);
    const hp = Math.max(1, die + conModifier + (level - 1) * (Math.floor(die / 2) + 1 + conModifier));
    sheet.combat ||= {}; sheet.combat.hpCurrent = hp; sheet.combat.hpMax = hp;
    sheet.combat.proficiencyBonus = 2 + Math.floor((level - 1) / 4);
    sheet.combat.hitDice = String(level) + 'd' + die;
    const attackAbility = Math.max(
      Math.floor(((Number(sheet.abilities?.strength) || 10) - 10) / 2),
      Math.floor(((Number(sheet.abilities?.dexterity) || 10) - 10) / 2)
    );
    for (const attack of sheet.attacks || []) attack.bonus = '+' + (sheet.combat.proficiencyBonus + attackAbility);
    if (subclass) { sheet.identity.subclass = subclass; sheet.subclass = subclass; sheet.classFeatures = [{name:subclass,description:`Subclasse escolhida no nível 3; use as características liberadas até o nível ${level}.`}]; }
    else { delete sheet.identity.subclass; delete sheet.subclass; sheet.classFeatures = []; }
    const spellcasting = Object.hasOwn(spellClassNames,classKey);
    const maxCircle = Math.max(0,...Object.keys(classKey === 'bruxo' ? warlockSlots[level] || {} : ['paladino','patrulheiro'].includes(classKey) ? halfSlots[level] || {} : fullSlots[level] || {}).map(Number));
    const allowedClassNames = spellClassNames[classKey] || [];
    const spellCatalog = (window.SCRYBA_DND5E_SPELLS || []).filter(spell => (Array.isArray(spell.classes) ? spell.classes : String(spell.classes || '').split(/[,;|]/)).some(name => allowedClassNames.includes(key(name))));
    const cantripCount = cantripAt(classKey,level);
    const availableCantrips = spellCatalog.filter(spell => Number(spell.level) === 0);
    const availableSpells = spellCatalog.filter(spell => Number(spell.level) > 0 && Number(spell.level) <= maxCircle);
    const cantrips = spellcasting ? chooseSpells(availableCantrips, Math.min(cantripCount,availableCantrips.length),subclass).map(spell=>({name:spell.name,details:`Truque de ${className} · nível ${level}`})) : [];
    const preparedCount = spellcasting ? preparedSpellCount(classKey,level) : 0;
    const prepared = spellcasting ? chooseSpells(availableSpells,Math.min(preparedCount,availableSpells.length),subclass).map(spell=>({name:spell.name,details:`${spell.level}º círculo · preparada · ${className} nível ${level}`})) : [];
    sheet.spellsKnown = cantrips;
    sheet.spellsPrepared = prepared;
    sheet.spellSlots = structuredClone(classKey === 'bruxo' ? warlockSlots[level] || {} : ['paladino','patrulheiro'].includes(classKey) ? halfSlots[level] || {} : spellcasting ? fullSlots[level] || {} : {});
    const abilityName = abilityForClass[classKey];
    if (abilityName) {
      const modifier = Math.floor(((Number(sheet.abilities?.[abilityName]) || 10)-10)/2), proficiency = Number(sheet.combat?.proficiencyBonus) || 2;
      sheet.combat.spellAbility = abilityName; sheet.combat.spellSaveDc = 8 + proficiency + modifier; sheet.combat.spellAttackBonus = proficiency + modifier;
    }
    candidate.sheet = sheet; candidate.sheets.dnd5e = sheet;
    const oldDefenses = candidate.npcProfile.defenses;
    candidate.npcProfile.defenses = 'CA ' + sheet.combat.armorClass + ' · ' + hp + ' PV · Iniciativa ' + (sheet.combat.initiative >= 0 ? '+' : '') + sheet.combat.initiative;
    candidate.notes = candidate.notes.replace(oldDefenses, candidate.npcProfile.defenses);
    candidate.npcProfile.levelLabel = `Nível ${level}`; candidate.npcProfile.subclass = subclass;
    candidate.npcProfile.abilities = [...new Set([...(candidate.npcProfile.abilities || []), ...(cantrips.concat(prepared).slice(0,2).map(item=>`Conjura ${item.name}`))])];
    candidate.notes = candidate.notes.replace(/Nível: [^\n]+\n/, '').replace(/Subclasse: [^\n]+\n/, '') + `Nível: ${level}\nSubclasse: ${subclass}\nMagias preparadas (${prepared.length}/${preparedCount}): ${prepared.map(item=>item.name).join(', ') || 'nenhuma'}\nTruques (${cantrips.length}/${cantripCount}): ${cantrips.map(item=>item.name).join(', ') || 'nenhum'}\n`;
  }
  const daggerSubclasses = {
    bardo:['Troubadour','Wordsmith'], druida:['Warden of the Elements','Warden of Renewal'], guardiao:['Stalwart','Vengeance'],
    guerreiro:['Call of the Brave','Call of the Slayer'], ladino:['Nightwalker','Syndicate'], mago:['School of Knowledge','School of War'],
    patrulheiro:['Beastbound','Wayfinder'], serafim:['Divine Wielder','Winged Sentinel'], feiticeiro:['Elemental Origin','Primal Origin']
  };
  const daggerClassItems = {
    bardo:['Romance novel','An unopened letter'], druida:['A small bag of rocks and bones','A strange pendant found in the dirt'],
    guardiao:['A totem from your mentor','A secret key'], guerreiro:['A drawing of a lover','A sharpening stone'],
    ladino:['A set of forgery tools','A grappling hook'], mago:['A book you are trying to translate','A tiny, harmless elemental pet'],
    patrulheiro:['A trophy from your first kill','A seemingly broken compass'], serafim:['A bundle of offerings','A sigil of your god'], feiticeiro:['A whispering orb','A family heirloom']
  };
  
  
  function applyVampire(candidate) {
    const sheet = candidate.sheets['vampire-masquerade'] || candidate.sheet;
    const generation = sheet.identity?.generation || '13ª';
    sheet.experience = 0;
    candidate.sheet = sheet; candidate.sheets['vampire-masquerade'] = sheet;
    candidate.npcProfile.levelLabel = `Geração ${generation} · 0 XP`;
    candidate.npcProfile.subclass = `Clã ${sheet.identity?.clan || candidate.npcProfile.className}`;
    candidate.notes += `\nProgressão: Geração ${generation} · 0 XP (Vampiro usa experiência, não níveis).`;
  }
  window.SCRYBA_NPC_GENERATOR.generate = systemId => {
    if (!['dnd5e', 'vampire-masquerade'].includes(systemId)) throw new Error("Unsupported RPG system");
    const candidate = originalGenerate(systemId);
    candidate.npcProfile.socialDifficulty = choose(['Fácil','Moderada','Difícil','Muito difícil']);
    candidate.npcProfile.socialBehavior = choose(['É reservado e precisa de tempo para confiar.','É cordial, mas observa cada detalhe antes de se abrir.','É direto e prefere conversas objetivas.','É expansivo e costuma revelar o que pensa sem rodeios.','É desconfiado e testa a intenção de quem se aproxima.','É diplomático e evita conflitos até ser pressionado.']);
    if (systemId === 'dnd5e') applyDnd(candidate);
    else applyVampire(candidate);
    return candidate;
  };
})();
