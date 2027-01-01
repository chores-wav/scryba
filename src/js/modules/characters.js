/**
 * MÃ“DULO DE PERSONAGENS â€” GALERIA COM RETRATOS E UPLOAD DE IMAGEM
 * Galeria estilo "capas de livro": retrato como capa + nome abaixo.
 * Suporte a upload de imagem local (via Electron) e URL remota.
 */

const CHARACTER_SHEET_SYSTEMS = {
  'mutants-masterminds': { label: 'Mutantes & Malfeitores 3e', columns: [{ title: 'Ficha do heroi', sections: [
    { title: 'Identidade', fields: [['Conceito','identity.concept'],['Origem','identity.origin'],['Nivel de poder','identity.powerLevel'],['Campanha','identity.campaign']] },
    { title: 'Atributos', fields: [['Forca','abilities.strength'],['Vigor','abilities.stamina'],['Agilidade','abilities.agility'],['Destreza','abilities.dexterity'],['Luta','abilities.fighting'],['Intelecto','abilities.intellect'],['Prontidao','abilities.awareness'],['Presenca','abilities.presence']] },
    { title: 'Defesas e ataque', fields: [['Esquiva','defenses.dodge'],['Aparar','defenses.parry'],['Fortitude','defenses.fortitude'],['Resistencia','defenses.toughness'],['Vontade','defenses.will'],['Ataque corpo a corpo','attackBonuses.close'],['Ataque a distancia','attackBonuses.ranged']] },
    { title: 'Poderes e recursos', fields: [['Pericias','skills','mnmSkills'],['Vantagens','advantages','mnmAdvantages'],['Poderes e dispositivos','powers','mnmPowers'],['Equipamento','equipment','mnmEquipment'],['Complicacoes','complications'],['Pontos de heroi','combat.heroPoints']] }
  ] }] },
  'zombicide-chronicles': {
    label: 'Zombicide: Chronicles',
    columns: [
      { title: 'Sobrevivente & aÃ§Ãµes', sections: [
        { title: 'Identidade', fields: [['ArquÃ©tipo', 'identity.archetype'], ['OcupaÃ§Ã£o', 'identity.occupation'], ['HÃ¡bito', 'identity.habit'], ['AparÃªncia', 'identity.looks', 'textarea'], ['A\u00e7\u00f5es favoritas (+1 dado, uma por linha)', 'favoredActions', 'textarea'], ['N\u00edvel', 'identity.level', 'number']] },
        { title: 'Atributos de aÃ§Ã£o', kind: 'ratings', pathMap: { "Atletismo": 'attributes.athletics', "Atitude": 'attributes.attitude', "Antecedentes": 'attributes.background', "Combate": 'attributes.combat', "PercepÃ§Ã£o": 'attributes.perception', "SobrevivÃªncia": 'attributes.survival' }, fields: ['Atletismo', 'Atitude', 'Antecedentes', 'Combate', 'PercepÃ§Ã£o', 'SobrevivÃªncia'] },
        { title: 'ProficiÃªncias', kind: 'ratings', pathMap: { "MÃºsculo": 'proficiencies.muscle', "Intelecto": 'proficiencies.brains', "Coragem": 'proficiencies.grit' }, fields: ['MÃºsculo', 'Intelecto', 'Coragem'] }
      ] },
      { title: 'Estado & equipamento', sections: [
        { title: 'SobrevivÃªncia', fields: [['Adrenalina', 'stats.adrenaline', 'number'], ['Estresse atual', 'stats.stress', 'number'], ['Limite de estresse Â· (Intelecto + Coragem) Ã— 2', 'stats.stressMax', 'zcStress'], ['Pontos de vida atuais', 'stats.hitPointsCurrent', 'number'], ['Pontos de vida mÃ¡ximos Â· Coragem + MÃºsculo', 'stats.hitPointsMax', 'zcHitPoints'], ['CondiÃ§Ãµes', 'conditions', 'textarea'], ['Hoard', 'stats.hoard', 'checkbox']] },
        { title: 'Habilidades por faixa', fields: [['Azul', 'skills.blue', 'textarea'], ['Amarela', 'skills.yellow', 'textarea'], ['Laranja', 'skills.orange', 'textarea'], ['Vermelha', 'skills.red', 'textarea']] },
        { title: 'Armas & inventÃ¡rio', fields: [['Armas', 'weapons', 'textarea'], ['Equipamento', 'gear', 'textarea'], ['Notas', 'notes', 'textarea']] }
      ] }
    ]
  },
  dnd5e: {
    label: 'D&D 5e (2024)',
    columns: [
      { title: 'Atributos & perÃ­cias', sections: [
        { title: 'Atributos', kind: 'stats', fields: [['ForÃ§a', 'strength'], ['Destreza', 'dexterity'], ['ConstituiÃ§Ã£o', 'constitution'], ['InteligÃªncia', 'intelligence'], ['Sabedoria', 'wisdom'], ['Carisma', 'charisma']] },
        { title: 'Salvaguardas', kind: 'savingThrows', fields: [['ForÃ§a', 'strength'], ['Destreza', 'dexterity'], ['ConstituiÃ§Ã£o', 'constitution'], ['InteligÃªncia', 'intelligence'], ['Sabedoria', 'wisdom'], ['Carisma', 'charisma']] },
        { title: 'PerÃ­cias', kind: 'skills', fields: ['Acrobacia|dexterity', 'Adestrar Animais|wisdom', 'Arcanismo|intelligence', 'Atletismo|strength', 'AtuaÃ§Ã£o|charisma', 'EnganaÃ§Ã£o|charisma', 'Furtividade|dexterity', 'HistÃ³ria|intelligence', 'IntimidaÃ§Ã£o|charisma', 'IntuiÃ§Ã£o|wisdom', 'InvestigaÃ§Ã£o|intelligence', 'Medicina|wisdom', 'Natureza|intelligence', 'PercepÃ§Ã£o|wisdom', 'PersuasÃ£o|charisma', 'PrestidigitaÃ§Ã£o|dexterity', 'ReligiÃ£o|intelligence', 'SobrevivÃªncia|wisdom'] }
      ] },
      { title: 'Identidade & combate', sections: [
        { title: 'IdentificaÃ§Ã£o', fields: [['Classe', 'className'], ['Subclasse', 'subclass'], ['NÃ­vel', 'level', 'number'], ['Antecedente', 'background'], ['EspÃ©cie', 'race'], ['Talento de origem', 'feat']] },
        { title: 'Combate', fields: [['Classe de Armadura', 'armorClass', 'number'], ['Iniciativa', 'initiative', 'number'], ['Deslocamento', 'speed', 'number'], ['PV atuais', 'hpCurrent', 'number'], ['PV mÃ¡ximos', 'hpMax', 'number'], ['PV temporÃ¡rios', 'hpTemp', 'number']] },
        { title: 'Ataques & conjuraÃ§Ã£o', fields: [['Ataques', 'attacks', 'textarea'], ['Atributo de conjuraÃ§Ã£o', 'spellAbility'], ['CD para resistir', 'spellSaveDc', 'number'], ['BÃ´nus de ataque mÃ¡gico', 'spellAttackBonus', 'number'], ['EspaÃ§os de magia de 1Âº cÃ­rculo', 'spellSlots1', 'number'], ['EspaÃ§os de magia de 2Âº cÃ­rculo', 'spellSlots2', 'number'], ['EspaÃ§os de magia de 3Âº cÃ­rculo', 'spellSlots3', 'number'], ['EspaÃ§os de magia de 4Âº cÃ­rculo', 'spellSlots4', 'number'], ['EspaÃ§os de magia de 5Âº cÃ­rculo', 'spellSlots5', 'number'], ['EspaÃ§os de magia de 6Âº cÃ­rculo', 'spellSlots6', 'number'], ['EspaÃ§os de magia de 7Âº cÃ­rculo', 'spellSlots7', 'number'], ['EspaÃ§os de magia de 8Âº cÃ­rculo', 'spellSlots8', 'number'], ['EspaÃ§os de magia de 9Âº cÃ­rculo', 'spellSlots9', 'number']] }
      ] },
      { title: 'HistÃ³ria & recursos', sections: [
        { title: 'TraÃ§os & motivaÃ§Ãµes', fields: [['TraÃ§os de personalidade', 'personality', 'textarea'], ['Ideais', 'ideals', 'textarea'], ['VÃ­nculos', 'bonds', 'textarea'], ['Fraquezas', 'flaws', 'textarea']] },
        { title: 'Equipamento & magias', fields: [['Item de homebrew', 'item'], ['Magia de homebrew', 'spell'], ['Equipamento', 'equipment', 'textarea'], ['Truques', 'spellsCantrips', 'textarea'], ['Magias de 1Âº cÃ­rculo', 'spells1', 'textarea'], ['Magias de 2Âº cÃ­rculo', 'spells2', 'textarea'], ['Magias de 3Âº cÃ­rculo', 'spells3', 'textarea'], ['Magias de 4Âº cÃ­rculo ou maior', 'spellsHigher', 'textarea'], ['AÃ§Ãµes e caracterÃ­sticas de classe', 'classFeatures', 'textarea']] }
      ] }
    ]
  },
  'vampire-masquerade': {
    label: 'Vampiro: A MÃ¡scara V5', columns: [
      { title: 'Identidade & atributos', sections: [
        { title: 'Dados do personagem', fields: [['Jogador', 'identity.player'], ['Conceito', 'identity.concept'], ['Desejo', 'identity.desire'], ['AmbiÃ§Ã£o', 'identity.ambition'], ['ClÃ£', 'identity.clan'], ['Tipo de predador', 'identity.predatorType'], ['GeraÃ§Ã£o', 'identity.generation'], ['CrÃ´nica', 'identity.chronicle'], ['RefÃºgio', 'identity.haven']] },
        { title: 'Atributos FÃ­sicos', kind: 'ratings', pathMap: { "ForÃ§a": 'attributes.physical.strength', "Destreza": 'attributes.physical.dexterity', "Vigor": 'attributes.physical.stamina' }, fields: ['ForÃ§a', 'Destreza', 'Vigor'] },
        { title: 'Atributos Sociais', kind: 'ratings', pathMap: { "Carisma": 'attributes.social.charisma', "ManipulaÃ§Ã£o": 'attributes.social.manipulation', "Autocontrole": 'attributes.social.composure' }, fields: ['Carisma', 'ManipulaÃ§Ã£o', 'Autocontrole'] },
        { title: 'Atributos Mentais', kind: 'ratings', pathMap: { "InteligÃªncia": 'attributes.mental.intelligence', "RaciocÃ­nio": 'attributes.mental.wits', "DeterminaÃ§Ã£o": 'attributes.mental.resolve' }, fields: ['InteligÃªncia', 'RaciocÃ­nio', 'DeterminaÃ§Ã£o'] }
      ] },
      { title: 'Habilidades', sections: [
        { title: 'Habilidades FÃ­sicas', kind: 'ratings', pathMap: Object.fromEntries(['Atletismo','Briga','OfÃ­cios','ConduÃ§Ã£o','Armas de Fogo','Ladinagem','Armas Brancas','Furtividade','SobrevivÃªncia'].map(name => [name, `abilities.${name}`])), fields: ['Atletismo', 'Briga', 'OfÃ­cios', 'ConduÃ§Ã£o', 'Armas de Fogo', 'Ladinagem', 'Armas Brancas', 'Furtividade', 'SobrevivÃªncia'] },
        { title: 'Habilidades Sociais', kind: 'ratings', pathMap: Object.fromEntries(['Empatia com Animais','Etiqueta','IntuiÃ§Ã£o','IntimidaÃ§Ã£o','LideranÃ§a','AtuaÃ§Ã£o','PersuasÃ£o','Manha','LÃ¡bia'].map(name => [name, `abilities.${name}`])), fields: ['Empatia com Animais', 'Etiqueta', 'IntuiÃ§Ã£o', 'IntimidaÃ§Ã£o', 'LideranÃ§a', 'AtuaÃ§Ã£o', 'PersuasÃ£o', 'Manha', 'LÃ¡bia'] },
        { title: 'Habilidades Mentais', kind: 'ratings', pathMap: Object.fromEntries(['AcadÃªmicos','ProntidÃ£o','FinanÃ§as','InvestigaÃ§Ã£o','Medicina','Ocultismo','PolÃ­tica','CiÃªncias','Tecnologia'].map(name => [name, `abilities.${name}`])), fields: ['AcadÃªmicos', 'ProntidÃ£o', 'FinanÃ§as', 'InvestigaÃ§Ã£o', 'Medicina', 'Ocultismo', 'PolÃ­tica', 'CiÃªncias', 'Tecnologia'] }
      ] },
      { title: 'Estado & vantagens', sections: [
        { title: 'Recursos', fields: [['Fome', 'stats.hunger', 'number'], ['Humanidade', 'stats.humanity', 'number'], ['Manchas', 'stats.stains', 'number'], ['PotÃªncia de Sangue', 'stats.bloodPotency', 'number'], ['Vitalidade mÃ¡xima Â· Vigor + 3', 'derived.healthMax', 'vampireHealth'], ['Vitalidade atual', 'derived.healthCurrent', 'vampireHealthCurrent'], ['ForÃ§a de Vontade mÃ¡xima Â· Autocontrole + DeterminaÃ§Ã£o', 'derived.willpowerMax', 'vampireWillpower'], ['ForÃ§a de Vontade atual', 'derived.willpowerCurrent', 'vampireWillpowerCurrent'], ['Dano superficial de Vitalidade', 'damage.superficial', 'number'], ['Dano agravado de Vitalidade', 'damage.aggravated', 'number'], ['Dano superficial de Vontade', 'damage.willpowerSuperficial', 'number'], ['Dano agravado de Vontade', 'damage.willpowerAggravated', 'number']] },
        { title: 'ConvicÃ§Ãµes & vÃ­nculos', fields: [['ConvicÃ§Ãµes', 'convictions', 'textarea'], ['Toques de humanidade', 'touchstones', 'textarea'], ['PrincÃ­pios da crÃ´nica', 'chronicleTenets', 'textarea'], ['ClÃ£: maldiÃ§Ã£o', 'clanBane', 'textarea']] },
        { title: 'Vantagens & poderes', fields: [['Antecedentes e vantagens', 'backgrounds', 'vampireCollection'], ['Disciplinas e poderes', 'disciplines', 'vampireCollection'], ['Equipamento', 'equipment', 'textarea'], ['ExperiÃªncia', 'experience', 'number']] }
      ] }
    ]
  }
};

const CHARACTER_CREATION_CHOICES = {
  dnd5e: {
    className: ['BÃ¡rbaro','Bardo','Bruxo','ClÃ©rigo','Druida','Feiticeiro','Guerreiro','Ladino','Mago','Monge','Paladino','Patrulheiro'],
    race: ['Aasimar','AnÃ£o','Draconato','Elfo','Gnomo','Golias','Humano','Orc','Pequenino','Tiferino'],
    background: ['AcÃ³lito','ArtesÃ£o','CharlatÃ£o','Criminoso','Artista','Fazendeiro','Guarda','Guia','Eremita','Mercador','Nobre','SÃ¡bio','Marinheiro','Escriba','Soldado','Andarilho'],
    alignment: ['Leal e bom','Neutro e bom','CaÃ³tico e bom','Leal e neutro','Neutro','CaÃ³tico e neutro','Leal e mau','Neutro e mau','CaÃ³tico e mau']
  },
  'vampire-masquerade': {
    clan: ['Brujah','Gangrel','Malkaviano','Nosferatu','Toreador','Tremere','Ventrue','Caitiff','Banu Haqim','Hecata','Lasombra','Ministry','Ravnos','Salubri','Tzimisce','Sangue-fraco (Duskborn)'],
    generation: ['16Âª','15Âª','14Âª','13Âª','12Âª','11Âª','10Âª','9Âª','8Âª','7Âª','6Âª','5Âª'],
    nature: ['Arquiteto','Autocrata','Bon Vivant','Bravo','Celebrante','Competidor','Conformista','CrianÃ§a','Diretor','FanÃ¡tico','Juiz','MÃ¡rtir','Monstro','Pedagogo','Penitente','Ranzinza','Rebelde','Sobrevivente','Tradicionalista','VisionÃ¡rio'],
    predatorType: ['Alleycat â€” Predador de rua','Bagger â€” Coletor de bolsas','Blood Leech â€” Sanguessuga','Cleaver â€” AÃ§ougueiro','Consensualist â€” Consensualista','Extortionist â€” Extorsionista','Farmer â€” Fazendeiro','Osiris â€” OsÃ­ris','Sandman â€” Sandman','Scene Queen â€” Rainha da cena','Siren â€” Sirene']
  }
};

function vampireCollectionText(value) {
  if (!Array.isArray(value)) return String(value || '');
  return value.map(item => [item?.name || '', item?.rating ?? '', item?.details || ''].join(' | ')).join('\n');
}

function vampireCollectionValue(value) {
  if (Array.isArray(value)) return value;
  return String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const [name, rating, ...details] = line.split('|').map(part => part.trim());
    return { name, rating: Number(rating) || 0, details: details.join(' | ') };
  });
}

function normalizeVampireSheet(source = {}, characterName = '') {
  const defaults = {
    identity: { player: '', concept: '', desire: '', ambition: '', clan: '', predatorType: '', generation: '13Âª', chronicle: '', haven: '' },
    attributes: { physical: { strength: 1, dexterity: 1, stamina: 1 }, social: { charisma: 1, manipulation: 1, composure: 1 }, mental: { intelligence: 1, wits: 1, resolve: 1 } },
    abilities: {}, stats: { hunger: 1, humanity: 7, stains: 0, bloodPotency: 1 }, damage: { superficial: 0, aggravated: 0, willpowerSuperficial: 0, willpowerAggravated: 0 },
    convictions: '', touchstones: '', chronicleTenets: '', clanBane: '', backgrounds: [], disciplines: [], equipment: '', experience: 0, advancementHistory: []
  };
  const sheet = { ...source, identity: { ...defaults.identity }, attributes: structuredClone(defaults.attributes), abilities: { ...defaults.abilities }, stats: { ...defaults.stats }, damage: { ...defaults.damage }, advancementHistory: Array.isArray(source.advancementHistory) ? source.advancementHistory : [] };
  for (const key of Object.keys(defaults.identity)) sheet.identity[key] = source.identity?.[key] ?? source[key] ?? defaults.identity[key];
  sheet.identity.player ||= source.playerName || '';
  for (const [group, attributes] of Object.entries(defaults.attributes)) for (const key of Object.keys(attributes)) {
    const legacyLabel = { strength: 'ForÃ§a', dexterity: 'Destreza', stamina: 'Vigor', charisma: 'Carisma', manipulation: 'ManipulaÃ§Ã£o', composure: 'Autocontrole', intelligence: 'InteligÃªncia', wits: 'RaciocÃ­nio', resolve: 'DeterminaÃ§Ã£o' }[key];
    const legacyGroup = { physical: 'FÃ­sicos', social: 'Sociais', mental: 'Mentais' }[group];
    const legacyKey = `${legacyGroup.toLowerCase().replace(/\s+/g, '-')}.${legacyLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    sheet.attributes[group][key] = source.attributes?.[group]?.[key] ?? sheetPathValue(source, legacyKey) ?? source[legacyKey] ?? 1;
  }
  for (const column of CHARACTER_SHEET_SYSTEMS['vampire-masquerade'].columns) for (const section of column.sections) if (section.kind === 'ratings') for (const label of section.fields) {
    const path = section.pathMap[label];
    if (!path.startsWith('abilities.')) continue;
    const legacyTitle = section.title.replace(/^Habilidades\s+/i, '');
    const oldKey = `${legacyTitle.toLowerCase().replace(/\s+/g, '-')}.${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    sheet.abilities[label] = source.abilities?.[label] ?? sheetPathValue(source, oldKey) ?? source[oldKey] ?? 0;
  }
  for (const key of Object.keys(defaults.stats)) sheet.stats[key] = source.stats?.[key] ?? source[key] ?? defaults.stats[key];
  sheet.stats.hunger = Math.max(0, Math.min(5, Number(sheet.stats.hunger) || 0));
  sheet.stats.humanity = Math.max(0, Math.min(10, Number(sheet.stats.humanity) || 0));
  sheet.stats.stains = Math.max(0, Math.min(10, Number(sheet.stats.stains) || 0));
  sheet.stats.bloodPotency = Math.max(0, Math.min(10, Number(sheet.stats.bloodPotency) || 0));
  sheet.damage.superficial = source.damage?.superficial ?? source.superficialDamage ?? 0;
  sheet.damage.aggravated = source.damage?.aggravated ?? source.aggravatedDamage ?? 0;
  sheet.damage.willpowerSuperficial = source.damage?.willpowerSuperficial ?? 0;
  sheet.damage.willpowerAggravated = source.damage?.willpowerAggravated ?? 0;
  for (const key of ['convictions', 'touchstones', 'chronicleTenets', 'clanBane', 'equipment']) sheet[key] = source[key] ?? '';
  sheet.backgrounds = vampireCollectionValue(source.backgrounds);
  sheet.disciplines = vampireCollectionValue(source.disciplines);
  sheet.experience = Math.max(0, Number(source.experience ?? source.identity?.experience) || 0);
  if (characterName && !sheet.identity.concept) sheet.identity.concept = source.concept || '';
  return sheet;
}

function vampireTracks(sheet = {}) {
  const healthMax = Math.max(1, 3 + (Number(sheet.attributes?.physical?.stamina) || 1));
  const willpowerMax = Math.max(0, (Number(sheet.attributes?.social?.composure) || 1) + (Number(sheet.attributes?.mental?.resolve) || 1));
  const superficial = Math.max(0, Number(sheet.damage?.superficial) || 0), aggravated = Math.max(0, Number(sheet.damage?.aggravated) || 0);
  const willpowerSuperficial = Math.max(0, Number(sheet.damage?.willpowerSuperficial) || 0), willpowerAggravated = Math.max(0, Number(sheet.damage?.willpowerAggravated) || 0);
  return { healthMax, healthCurrent: Math.max(0, healthMax - superficial - aggravated), willpowerMax, willpowerCurrent: Math.max(0, willpowerMax - willpowerSuperficial - willpowerAggravated) };
}


function helpKey(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").replace(/\s*\([^)]*\)/g,"").trim();}
const FIELD_HELP={forca:"Mede potencia fisica; aplica-se a esforcos e acoes de forca.",destreza:"Mede agilidade, reflexos e precisao.",constituicao:"Mede saude e resistencia fisica.",inteligencia:"Mede memoria, raciocinio e conhecimento.",sabedoria:"Mede percepcao, intuicao e leitura do ambiente.",carisma:"Mede presenca, influencia e comunicacao.",agility:"Agilidade, reflexos e equilibrio.",strength:"Forca fisica e resistencia.",finesse:"Precisao, controle e habilidade manual.",instinct:"Percepcao, intuicao e reacao.",presence:"Presenca, influencia e expressao.",knowledge:"Conhecimento, memoria e raciocinio.",intelecto:"Raciocinio, memoria e conhecimento tecnico.",vigor:"Resistencia fisica e tolerancia a esforco.",classe:"Define as habilidades, recursos e opcoes disponiveis ao personagem.",subclasse:"Especializa a classe e concede caracteristicas proprias.",ancestralidade:"Registra a origem do personagem e os tracos que ela concede.",origem:"Resume o passado do agente e seus beneficios.",nex:"Percentual de exposicao paranormal que determina avancos e capacidades.","pontos de vida":"Quanto dano o personagem suporta antes de cair.","pontos de esforco":"Recurso usado para ativar habilidades que exigem esforco.",sanidade:"Estabilidade mental diante de experiencias perturbadoras.",defesa:"Dificuldade para um ataque acertar o personagem.",esperanca:"Recurso gasto para obter beneficios e ativar recursos de classe.",estresse:"Pressao acumulada que pode impor consequencias.",armadura:"Protecao que reduz ou absorve dano conforme as regras.","carta de nivel 1 - grace":"Escolha uma carta de nivel 1 do dominio Grace da classe.","carta de nivel 1 - codex":"Escolha uma carta de nivel 1 do dominio Codex da classe.","carta de nivel 1 - sage":"Escolha uma carta de nivel 1 do dominio Sage da classe.","carta de nivel 1 - arcana":"Escolha uma carta de nivel 1 do dominio Arcana da classe.","carta de nivel 1 - valor":"Escolha uma carta de nivel 1 do dominio Valor da classe.","carta de nivel 1 - blade":"Escolha uma carta de nivel 1 do dominio Blade da classe.","carta de nivel 1 - bone":"Escolha uma carta de nivel 1 do dominio Bone da classe.","carta de nivel 1 - midnight":"Escolha uma carta de nivel 1 do dominio Midnight da classe.","carta de nivel 1 - splendor":"Escolha uma carta de nivel 1 do dominio Splendor da classe."};
const FIELD_ITEM_HELP={agilidade:"Usada para movimento, reflexos e equilibrio.",forca:"Representa potencia fisica e capacidade de superar resistencia.",finesse:"Representa precisao, controle e habilidade manual.",instinto:"Ajuda a perceber o ambiente e reagir de forma intuitiva.",presenca:"Representa expressao, influencia e forca de personalidade.",conhecimento:"Representa memoria, estudo e compreensao de informacoes.","dados":"Quantidade de dados rolados nos testes desta pericia.","bonus":"Valor adicional aplicado ao teste da pericia.",treinamento:"Graduacao de dominio da pericia; aumenta o bonus aplicado nos testes.","classe":"Define as opcoes e habilidades principais do personagem.","origem":"Representa o passado do agente e concede beneficios proprios."};
const FIELD_SKILL_HELP={acrobacia:"Equilibrio, saltos e manobras ageis.","adestrar animais":"Acalmar, entender e controlar animais.",adestramento:"Controlar, conduzir ou treinar animais.",arcanismo:"Conhecimento sobre magia, planos e efeitos arcanos.",atletismo:"Escalada, corrida, salto e esforco fisico prolongado.",atuacao:"Interpretar, tocar musica, dancar ou entreter.",artes:"Criar, reconhecer e avaliar trabalhos artisticos.",atualidades:"Recordar fatos recentes e informacoes de contexto.",ciencias:"Aplicar conhecimentos cientificos e compreender fenomenos.",crime:"Arrombar, furtar, sabotar ou avaliar atividades criminosas.",diplomacia:"Negociar e resolver conflitos com tato.",enganacao:"Esconder a verdade ou convencer alguem por meio de uma mentira.",fortitude:"Resistir a doencas, venenos, dor e esforco fisico.",furtividade:"Mover-se sem ser percebido ou esconder a propria presenca.",historia:"Recordar fatos historicos, culturas e acontecimentos passados.",iniciativa:"Agir rapidamente quando comeca uma cena de conflito.",intimidacao:"Influenciar alguem por ameaca ou demonstracao de forca.",intuicao:"Perceber intencoes, emocoes ou quando algo parece errado.",investigacao:"Encontrar pistas e deduzir informacoes a partir delas.",luta:"Atacar e se defender em combate corpo a corpo.",medicina:"Estabilizar feridos e reconhecer doencas ou lesoes.",natureza:"Conhecimento sobre ambientes naturais, animais e plantas.",ocultismo:"Reconhecer fenomenos paranormais, rituais e entidades.",percepcao:"Notar sons, objetos, movimentos e detalhes ao redor.",persuasao:"Convencer alguem por conversa, diplomacia ou argumento.",pilotagem:"Conduzir veiculos e executar manobras com eles.",pontaria:"Acertar alvos com armas a distancia.",profissao:"Aplicar conhecimento pratico de uma profissao especifica.",prestidigitacao:"Fazer truques manuais, esconder objetos ou furtar discretamente.",reflexos:"Reagir a ameacas repentinas e evitar perigos.",religiao:"Conhecimento sobre divindades, cultos e ritos religiosos.",sobrevivencia:"Rastrear, orientar-se e obter recursos na natureza.",tatica:"Planejar acoes e avaliar vantagens em uma situacao de combate.",tecnologia:"Usar, reparar e compreender dispositivos tecnologicos."};
function showSheetHelp(button,open){const tip=button._sheetHelpTooltip;if(!tip)return;button.setAttribute("aria-expanded",String(open));if(!open){if(tip.matches(":popover-open"))tip.hidePopover();tip.style.display="none";return;}tip.style.display="block";if(tip.popover&& !tip.matches(":popover-open"))tip.showPopover();const r=button.getBoundingClientRect(),w=Math.min(280,innerWidth-24),h=tip.getBoundingClientRect().height,gap=8,right=r.right+gap,left=right+w<=innerWidth-8?right:Math.max(8,r.left-gap-w),top=Math.max(8,Math.min(r.top+(r.height-h)/2,innerHeight-h-8));tip.style.left=Math.max(8,Math.min(left,innerWidth-w-8))+"px";tip.style.top=top+"px";}
function decorateSheetHelp(root,system){if(!root)return;document.querySelectorAll(".sheet-help-tooltip[data-sheet-help-portal]").forEach(tip=>{if(!tip._sheetHelpButton?.isConnected)tip.remove();});root.querySelectorAll(".form-label[for],.sheet-field>span,.sheet-stat>span,.sheet-rating>span,.sheet-skill>span,.sheet-op-skill>span,.sheet-attribute label span,.sheet-check>span,.sheet-check-field>span,.sheet-inline-select>span,.sheet-skill strong").forEach(node=>{if(node.querySelector("[data-sheet-help]"))return;const label=node.textContent.trim();if(!label)return;const button=document.createElement("button");button.type="button";button.className="sheet-help-button";button.dataset.sheetHelp="";button.textContent="?";const description=FIELD_ITEM_HELP[helpKey(label)]||FIELD_HELP[helpKey(label)]||FIELD_SKILL_HELP[helpKey(label)]||((DND5E_SKILL_OPTIONS||[]).some(item=>helpKey(item)===helpKey(label))?`Pericia usada em testes de ${label.toLocaleLowerCase("pt-BR")} quando a situacao exige essa aptidao.`:`Registra ${label.toLocaleLowerCase("pt-BR")} na ficha do personagem.`);button.setAttribute("aria-label",`Ajuda: ${label}`);button.setAttribute("aria-expanded","false");const tip=document.createElement("span");tip.className="sheet-help-tooltip";tip.dataset.sheetHelpPortal="";tip.setAttribute("role","tooltip");tip.textContent=description;button._sheetHelpTooltip=tip;tip._sheetHelpButton=button;button.addEventListener("mouseenter",()=>showSheetHelp(button,true));button.addEventListener("mouseleave",()=>showSheetHelp(button,false));button.addEventListener("focus",()=>showSheetHelp(button,true));button.addEventListener("blur",()=>showSheetHelp(button,false));node.append(button);document.body.append(tip);});}
const DND5E_SKILL_OPTIONS = ['Acrobacia','Adestrar Animais','Arcanismo','Atletismo','AtuaÃ§Ã£o','EnganaÃ§Ã£o','Furtividade','HistÃ³ria','IntimidaÃ§Ã£o','IntuiÃ§Ã£o','InvestigaÃ§Ã£o','Medicina','Natureza','PercepÃ§Ã£o','PersuasÃ£o','PrestidigitaÃ§Ã£o','ReligiÃ£o','SobrevivÃªncia'];
const DND5E_SAVING_THROW_OPTIONS = {
  'bÃ¡rbaro':['strength','constitution'], 'bardo':['dexterity','charisma'], 'bruxo':['wisdom','charisma'],
  'clÃ©rigo':['wisdom','charisma'], 'druida':['intelligence','wisdom'], 'feiticeiro':['constitution','charisma'],
  'guerreiro':['strength','constitution'], 'ladino':['dexterity','intelligence'], 'mago':['intelligence','wisdom'],
  'monge':['strength','dexterity'], 'paladino':['wisdom','charisma'], 'patrulheiro':['strength','dexterity']
};
const DND5E_CLASS_SKILL_OPTIONS = {
  'bÃ¡rbaro':['Adestrar Animais','Atletismo','IntimidaÃ§Ã£o','Natureza','PercepÃ§Ã£o','SobrevivÃªncia'],
  'bardo':DND5E_SKILL_OPTIONS,
  'bruxo':['Arcanismo','EnganaÃ§Ã£o','HistÃ³ria','IntimidaÃ§Ã£o','InvestigaÃ§Ã£o','Natureza','ReligiÃ£o'],
  'clÃ©rigo':['HistÃ³ria','IntuiÃ§Ã£o','Medicina','PersuasÃ£o','ReligiÃ£o'],
  'druida':['Adestrar Animais','Arcanismo','IntuiÃ§Ã£o','Medicina','Natureza','PercepÃ§Ã£o','ReligiÃ£o','SobrevivÃªncia'],
  'feiticeiro':['Arcanismo','EnganaÃ§Ã£o','IntuiÃ§Ã£o','IntimidaÃ§Ã£o','PersuasÃ£o','ReligiÃ£o'],
  'guerreiro':['Acrobacia','Adestrar Animais','Atletismo','HistÃ³ria','IntuiÃ§Ã£o','IntimidaÃ§Ã£o','PercepÃ§Ã£o','SobrevivÃªncia'],
  'ladino':['Acrobacia','Atletismo','EnganaÃ§Ã£o','IntuiÃ§Ã£o','IntimidaÃ§Ã£o','InvestigaÃ§Ã£o','PercepÃ§Ã£o','AtuaÃ§Ã£o','PersuasÃ£o','PrestidigitaÃ§Ã£o','Furtividade'],
  'mago':['Arcanismo','HistÃ³ria','IntuiÃ§Ã£o','InvestigaÃ§Ã£o','Medicina','ReligiÃ£o'],
  'monge':['Acrobacia','Atletismo','HistÃ³ria','IntuiÃ§Ã£o','ReligiÃ£o','Furtividade'],
  'paladino':['Atletismo','IntuiÃ§Ã£o','IntimidaÃ§Ã£o','Medicina','PersuasÃ£o','ReligiÃ£o'],
  'patrulheiro':['Adestrar Animais','Atletismo','IntuiÃ§Ã£o','InvestigaÃ§Ã£o','Natureza','PercepÃ§Ã£o','Furtividade','SobrevivÃªncia']
};
const DND5E_BACKGROUND_SKILLS = {
  'acÃ³lito':['IntuiÃ§Ã£o','ReligiÃ£o'], 'artesÃ£o':['InvestigaÃ§Ã£o','PersuasÃ£o'], 'charlatÃ£o':['EnganaÃ§Ã£o','PrestidigitaÃ§Ã£o'],
  'criminoso':['PrestidigitaÃ§Ã£o','Furtividade'], 'artista':['Acrobacia','AtuaÃ§Ã£o'], 'fazendeiro':['Adestrar Animais','Natureza'],
  'guarda':['Atletismo','PercepÃ§Ã£o'], 'guia':['Furtividade','SobrevivÃªncia'], 'eremita':['Medicina','ReligiÃ£o'],
  'mercador':['Adestrar Animais','PersuasÃ£o'], 'nobre':['HistÃ³ria','PersuasÃ£o'], 'sÃ¡bio':['Arcanismo','HistÃ³ria'],
  'marinheiro':['Acrobacia','PercepÃ§Ã£o'], 'escriba':['InvestigaÃ§Ã£o','PercepÃ§Ã£o'], 'soldado':['Atletismo','IntimidaÃ§Ã£o'], 'andarilho':['IntuiÃ§Ã£o','Furtividade']
};
const DND5E_STARTING_EQUIPMENT = {
  classes: {
    'bÃ¡rbaro': [['a','Machado grande, 4 machadinhas, kit de explorador, 15 PO',['Machado grande','Machadinhas (4)','Kit de explorador'],15],['b','75 PO',[],75]],
    'bardo': [['a','Armadura de couro, 2 adagas, instrumento musical Ã  escolha, kit de artista, 19 PO',['Armadura de couro','Adagas (2)','Instrumento musical Ã  escolha','Kit de artista'],19],['b','90 PO',[],90]],
    'clÃ©rigo': [['a','Cota de malha, escudo, maÃ§a, sÃ­mbolo sagrado, kit de sacerdote, 7 PO',['Cota de malha','Escudo','MaÃ§a','SÃ­mbolo sagrado','Kit de sacerdote'],7],['b','110 PO',[],110]],
    'druida': [['a','Armadura de couro, escudo, foice, foco druÃ­dico (bordÃ£o), kit de explorador, kit de herbalismo, 9 PO',['Armadura de couro','Escudo','Foice','Foco druÃ­dico (bordÃ£o)','Kit de explorador','Kit de herbalismo'],9],['b','50 PO',[],50]],
    'guerreiro': [['a','Cota de malha, espada grande, mangual, 8 azagaias, kit de masmorra, 4 PO',['Cota de malha','Espada grande','Mangual','Azagaias (8)','Kit de masmorra'],4],['b','Armadura de couro batido, cimitarra, espada curta, arco longo, 20 flechas, aljava, kit de masmorra, 11 PO',['Armadura de couro batido','Cimitarra','Espada curta','Arco longo','Flechas (20)','Aljava','Kit de masmorra'],11],['c','155 PO',[],155]],
    'monge': [['a','LanÃ§a, 5 adagas, ferramenta de artesÃ£o ou instrumento musical Ã  escolha, kit de explorador, 11 PO',['LanÃ§a','Adagas (5)','Ferramenta ou instrumento Ã  escolha','Kit de explorador'],11],['b','50 PO',[],50]],
    'paladino': [['a','Cota de malha, escudo, espada longa, 6 azagaias, sÃ­mbolo sagrado, kit de sacerdote, 9 PO',['Cota de malha','Escudo','Espada longa','Azagaias (6)','SÃ­mbolo sagrado','Kit de sacerdote'],9],['b','150 PO',[],150]],
    'patrulheiro': [['a','Armadura de couro batido, cimitarra, espada curta, arco longo, 20 flechas, aljava, foco druÃ­dico (ramo de visco), kit de explorador, 7 PO',['Armadura de couro batido','Cimitarra','Espada curta','Arco longo','Flechas (20)','Aljava','Foco druÃ­dico (ramo de visco)','Kit de explorador'],7],['b','150 PO',[],150]],
    'ladino': [['a','Armadura de couro, 2 adagas, espada curta, arco curto, 20 flechas, aljava, ferramentas de ladrÃ£o, kit de assaltante, 8 PO',['Armadura de couro','Adagas (2)','Espada curta','Arco curto','Flechas (20)','Aljava','Ferramentas de ladrÃ£o','Kit de assaltante'],8],['b','100 PO',[],100]],
    'feiticeiro': [['a','LanÃ§a, 2 adagas, foco arcano (cristal), kit de masmorra, 28 PO',['LanÃ§a','Adagas (2)','Foco arcano (cristal)','Kit de masmorra'],28],['b','50 PO',[],50]],
    'bruxo': [['a','Armadura de couro, foice, 2 adagas, foco arcano (orbe), livro de saber oculto, kit de estudioso, 15 PO',['Armadura de couro','Foice','Adagas (2)','Foco arcano (orbe)','Livro de saber oculto','Kit de estudioso'],15],['b','100 PO',[],100]],
    'mago': [['a','2 adagas, foco arcano (bordÃ£o), robe, grimÃ³rio, kit de estudioso, 5 PO',['Adagas (2)','Foco arcano (bordÃ£o)','Robe','GrimÃ³rio','Kit de estudioso'],5],['b','55 PO',[],55]]
  },
  backgrounds: {
    'acÃ³lito':['Suprimentos de calÃ­grafo','Livro de oraÃ§Ãµes','SÃ­mbolo sagrado','Pergaminho (10 folhas)','Robe'],
    'artesÃ£o':['Ferramentas de artesÃ£o Ã  escolha','Bolsas (2)','Roupas de viajante'],
    'charlatÃ£o':['Kit de falsificaÃ§Ã£o','Fantasia','Roupas finas'],
    'criminoso':['Adagas (2)','Ferramentas de ladrÃ£o','PÃ© de cabra','Bolsas (2)','Roupas de viajante'],
    'artista':['Instrumento musical Ã  escolha','Fantasias (2)','Espelho','Perfume','Roupas de viajante'],
    'fazendeiro':['Foice','Ferramentas de carpinteiro','Kit de curandeiro','Panela de ferro','PÃ¡','Roupas de viajante'],
    'guarda':['LanÃ§a','Besta leve','Virotes (20)','Jogo Ã  escolha','Lanterna coberta','Algemas','Aljava','Roupas de viajante'],
    'guia':['Arco curto','Flechas (20)','Ferramentas de cartÃ³grafo','ColchÃ£o de dormir','Aljava','Barraca','Roupas de viajante'],
    'eremita':['BordÃ£o','Kit de herbalismo','ColchÃ£o de dormir','Livro de filosofia','Lamparina','Ã“leo (3 frascos)','Roupas de viajante'],
    'mercador':['Ferramentas de navegaÃ§Ã£o','Bolsas (2)','Roupas de viajante'],
    'nobre':['Jogo Ã  escolha','Roupas finas','Perfume'],
    'sÃ¡bio':['BordÃ£o','Suprimentos de calÃ­grafo','Livro de histÃ³ria','Pergaminho (8 folhas)','Robe'],
    'marinheiro':['Adaga','Ferramentas de navegaÃ§Ã£o','Corda','Roupas de viajante'],
    'escriba':['Suprimentos de calÃ­grafo','Roupas finas','Lamparina','Ã“leo (3 frascos)','Pergaminho (12 folhas)'],
    'soldado':['LanÃ§a','Arco curto','Flechas (20)','Jogo Ã  escolha','Kit de curandeiro','Aljava','Roupas de viajante'],
    'andarilho':['Adagas (2)','Ferramentas de ladrÃ£o','Jogo Ã  escolha','ColchÃ£o de dormir','Bolsas (2)','Roupas de viajante']
  }
};
const DND5E_STARTING_ITEM_CHOICES = {
  instrument: ['Gaita de foles','Tambor','SaltÃ©rio','Flauta','AlaÃºde','Lira','Trompa','Flauta de pÃ£','Charamela','Viola'],
  artisan: ['Suprimentos de alquimista','Suprimentos de cervejeiro','Suprimentos de calÃ­grafo','Ferramentas de carpinteiro','Ferramentas de cartÃ³grafo','Ferramentas de sapateiro','UtensÃ­lios de cozinheiro','Ferramentas de soprador de vidro','Ferramentas de joalheiro','Ferramentas de trabalhador em couro','Ferramentas de pedreiro','Suprimentos de pintor','Ferramentas de oleiro','Ferramentas de ferreiro','Ferramentas de funileiro','Ferramentas de tecelÃ£o','Ferramentas de entalhador'],
  gaming: ['Conjunto de dados','Baralho de cartas','Conjunto de xadrez dos dragÃµes','Conjunto de Three-Dragon Ante']
};
const DND5E_BACKGROUND_STARTING_GOLD = { 'acÃ³lito':8,'artesÃ£o':32,'charlatÃ£o':15,'criminoso':16,'artista':11,'fazendeiro':30,'guarda':12,'guia':3,'eremita':16,'mercador':22,'nobre':29,'sÃ¡bio':8,'marinheiro':20,'escriba':23,'soldado':14,'andarilho':16 };
const dndKey = value => String(value || '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const dndClassKey = value => String(value || '').trim().toLocaleLowerCase('pt-BR');
const dndHomebrew = (type, name) => window.DndHomebrewLibrary?.list(type).find(item => dndClassKey(item.data.name) === dndClassKey(name));
const dndLines = value => String(value || '').split(/\r?\n/).map(item => item.trim()).filter(Boolean);
const dndClassSkillCount = className => { const custom = dndHomebrew('class', className); return custom ? Math.max(0, Number(custom.data.skillChoiceCount) || 0) : ({'bardo':3,'ladino':4,'patrulheiro':3})[dndClassKey(className)] ?? (DND5E_CLASS_SKILL_OPTIONS[dndClassKey(className)] ? 2 : 0); };
const dndClassSkills = className => { const custom = dndHomebrew('class', className); return custom ? dndLines(custom.data.skillChoices) : DND5E_CLASS_SKILL_OPTIONS[dndClassKey(className)] || []; };
const dndBackgroundSkills = background => { const custom = dndHomebrew('background', background); return custom ? dndLines(custom.data.skills) : DND5E_BACKGROUND_SKILLS[dndClassKey(background)] || []; };

function creationChoiceField(label, key, value, choices, required = false) {
  const options = [...new Set([...choices, ...(value && !choices.includes(String(value)) ? [String(value)] : [])])];
  return `<label class="sheet-field"><span>${escapeHtml(label)}</span><select class="form-select" data-sheet-key="${escapeHtml(key)}" ${required ? 'required' : ''}><option value="">Selecioneâ€¦</option>${options.map(option => `<option value="${escapeHtml(option)}" ${String(value) === option ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select></label>`;
}

function sheetPathValue(object, path) {
  return path.split('.').reduce((value, key) => value && value[key], object);
}

function sheetPathSet(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((node, key) => node[key] || (node[key] = {}), object);
  target[last] = value;
}

function renderSheetField(label, key, type = 'text', value = '') {
  const safeLabel = escapeHtml(label);
  const safeKey = escapeHtml(key);
  if (type.startsWith('vampire') || type.startsWith('zc')) return `<label class="sheet-field"><span>${safeLabel}</span><input class="form-input" type="number" data-vampire-derived="${type === 'vampireHealth' ? 'healthMax' : type === 'vampireHealthCurrent' ? 'healthCurrent' : type === 'vampireWillpowerCurrent' ? 'willpowerCurrent' : type === 'zcStress' ? 'stressMax' : type === 'zcHitPoints' ? 'hitPointsMax' : 'willpowerMax'}" value="${escapeHtml(value)}" readonly></label>`;
  if (type === 'vampireCollection') return `<label class="sheet-field sheet-field-wide"><span>${safeLabel}</span><textarea class="form-textarea" data-sheet-key="${safeKey}" data-sheet-type="vampireCollection" rows="4" placeholder="Nome | pontos | detalhes">${escapeHtml(vampireCollectionText(value))}</textarea></label>`;
  if (type === 'textarea') return `<label class="sheet-field sheet-field-wide"><span>${safeLabel}</span><textarea class="form-textarea" data-sheet-key="${safeKey}" rows="3">${escapeHtml(value || '')}</textarea></label>`;
  if (type === 'checkbox') return `<label class="sheet-check-field"><input type="checkbox" data-sheet-key="${safeKey}" ${value ? 'checked' : ''}><span>${safeLabel}</span></label>`;
  if (type === 'calculated') return `<label class="sheet-field"><span>${safeLabel}</span><input class="form-input" type="number" data-calculated="defense" value="10" readonly></label>`;
  const inputType = type === 'number' ? 'number' : 'text';
  const vampireRange = type === 'number' && key === 'stats.hunger' ? 'min="0" max="5"' : type === 'number' && key === 'stats.humanity' ? 'min="0" max="10"' : type === 'number' && key === 'stats.stains' ? 'min="0" max="10"' : type === 'number' && key === 'stats.bloodPotency' ? 'min="0" max="10"' : '';
  return `<label class="sheet-field"><span>${safeLabel}</span><input class="form-input" type="${inputType}" data-sheet-key="${safeKey}" value="${escapeHtml(value ?? '')}" ${vampireRange || (type === 'number' ? 'min="0"' : '')}></label>`;
}

class CharactersModule {
  constructor() {
    this.currentFilter = 'all'; // 'all', 'pj', 'npc'
    this.pendingImagePath = '';  // Caminho da imagem selecionada no formulÃ¡rio
    this.editingCharacterId = null;
    this.viewingCharacterId = null;
    this.characterClipboard = null;
    this.sortMode = 'creation';
    this.sortDirection = 1;
    this.currentSystem = 'dnd5e';
    this.formSheetData = {};
    this.creationMode = 'manual';
    this.creationStep = 0;
    this.initElements();
    this.bindEvents();
  }

  initElements() {
    this.galleryEl = document.getElementById('characters-gallery');
    this.btnNewChar = document.getElementById('btn-new-character');
    this.btnRandomNpc = document.getElementById('btn-random-npc');
    this.creationChoiceModal = document.getElementById('modal-character-creation-choice');
    this.wizardProgress = document.getElementById('character-wizard-progress');
    this.wizardStepLabel = document.getElementById('character-wizard-step-label');
    this.wizardProgressBar = document.getElementById('character-wizard-progress-bar');
    this.wizardPrevButton = document.getElementById('btn-character-wizard-prev');
    this.wizardNextButton = document.getElementById('btn-character-wizard-next');
    this.filterButtons = document.querySelectorAll('.char-filter-btn');
    this.btnGalleryMenu = document.getElementById('btn-characters-menu');
    this.galleryMenu = document.getElementById('characters-menu');

    // Modal
    this.modal = document.getElementById('modal-character');
    this.form = document.getElementById('form-character');
    this.wizardSubmitButton = this.form?.querySelector('[type="submit"]');
    this.btnCloseModal = document.getElementById('btn-close-char-modal');
    this.btnCancelModal = document.getElementById('btn-cancel-char-modal');
    this.btnSubmitCharacter = this.form
      ? this.form.querySelector('[type="submit"]')
      : null;
    this.detailsModal = document.getElementById('modal-character-details');
    this.detailsTitle = document.getElementById('character-details-title');
    this.detailsContent = document.getElementById('character-details-content');
    this.btnEditDetails = document.getElementById('btn-edit-character-details');
    this.btnCloseDetails = document.getElementById('btn-close-character-details');

    // Campos do modal

    // Upload de imagem
    this.avatarPreview = document.getElementById('char-avatar-preview');
    this.avatarUploadArea = document.querySelector('.char-avatar-upload-area');
    this.avatarImg = document.getElementById('char-avatar-img');
    this.btnUploadAvatar = document.getElementById('btn-upload-avatar');
    this.btnRemoveAvatar = document.getElementById('btn-remove-avatar');
    this.inputAvatarUrl = document.getElementById('char-avatar-url');
    this.charTypeSelect = document.getElementById('char-subtype-select');
    this.systemLabel = document.getElementById('char-system-label');
    this.sheetFieldsEl = document.getElementById('character-sheet-fields');
    this.sheetSaveIndicator = document.getElementById('sheet-save-indicator');
    this.builderNav = document.getElementById('sheet-builder-nav');
    this.builderStatus = document.getElementById('sheet-builder-status');
    this.builderCanvas = this.form?.querySelector('.sheet-builder-canvas');
  }

  bindEvents() {
    if (this.btnNewChar) {
      this.btnNewChar.addEventListener('click', () => this.openCreationChoice());
    }
    this.btnRandomNpc?.addEventListener('click', () => this.openNpcGenerator());
    this.creationChoiceModal?.addEventListener('click', event => {
      const choice = event.target.closest('[data-character-creation-mode]');
      if (choice) {
        this.creationChoiceModal.classList.remove('active');
        this.openModal(null, choice.dataset.characterCreationMode);
      } else if (event.target === this.creationChoiceModal || event.target.closest('[data-close-character-creation]')) {
        this.creationChoiceModal.classList.remove('active');
      }
    });
    this.wizardPrevButton?.addEventListener('click', () => this.setCreationStep(this.creationStep - 1));
    this.builderNav?.addEventListener('click', event => {
      const button = event.target.closest('[data-creation-step]');
      if (button) { this.setCreationStep(Number(button.dataset.creationStep)); return; }
      const level = event.target.closest('[data-builder-progress-level]');
      if (level) {
        const field = this.sheetFieldsEl?.querySelector('[data-sheet-key="classFeatures"]');
        const canvas = this.builderCanvas;
        if (field && canvas) {
          const section = field.closest('.sheet-section');
          if (section) {
            const top = section.getBoundingClientRect().top - canvas.getBoundingClientRect().top + canvas.scrollTop;
            canvas.scrollTo({ top: Math.max(0, top - 12), behavior: 'smooth' });
          }
          field.focus();
        }
      }
    });
    this.wizardNextButton?.addEventListener('click', () => {
      const steps = this.getCreationSteps();
      ;
      if (this.creationStep === 0 && !document.getElementById('char-name')?.value.trim()) {
        alert('Informe o nome do personagem para continuar.');
        document.getElementById('char-name')?.focus();
        return;
      }
      const missingChoice = [...(steps[this.creationStep]?.element.querySelectorAll('select[data-sheet-key]') || [])].find(select => !select.value);
      if (missingChoice) { alert('Escolha uma opÃ§Ã£o para continuar.'); missingChoice.focus(); return; }
      if (this.creationStep >= steps.length - 1) this.handleSaveCharacter();
      else this.setCreationStep(this.creationStep + 1);
    });

    if (this.btnCloseModal) this.btnCloseModal.addEventListener('click', () => this.closeModal());
    if (this.btnCancelModal) this.btnCancelModal.addEventListener('click', () => this.closeModal());
    if (this.btnCloseDetails) {
      this.btnCloseDetails.addEventListener('click', () => this.closeDetails());
    }
    this.detailsContent?.addEventListener('click', event => {
      const button = event.target.closest('[data-npc-detail-tab]');
      if (button) {
        const root = button.closest('[data-npc-detail-tabs]');
        root?.querySelectorAll('[data-npc-detail-tab]').forEach(item => item.setAttribute('aria-selected', String(item === button)));
        root?.querySelectorAll('[data-npc-detail-panel]').forEach(panel => { panel.hidden = panel.dataset.npcDetailPanel !== button.dataset.npcDetailTab; });
        return;
      }
      const jump = event.target.closest('[data-character-view-jump]');
      if (jump) {
        this.detailsContent.querySelectorAll('[data-character-view-jump]').forEach(item => item.setAttribute('aria-current', String(item === jump ? 'location' : 'false')));
        const section = this.detailsContent.querySelector(`[data-character-view-section="${jump.dataset.characterViewJump}"]`);
        const canvas = this.detailsContent.querySelector('.character-view-canvas');
        if (section && canvas) {
          const top = section.getBoundingClientRect().top - canvas.getBoundingClientRect().top + canvas.scrollTop;
          canvas.scrollTo({ top: Math.max(0, top - 12), behavior: 'smooth' });
        }
      }
    });
    if (this.btnEditDetails) {
      this.btnEditDetails.addEventListener('click', () => {
        const characterId = this.viewingCharacterId;
        this.closeDetails();
        this.openModal(characterId);
      });
    }
    if (this.btnGalleryMenu) {
      this.btnGalleryMenu.addEventListener('click', event => {
        event.stopPropagation();
        this.toggleMenu(this.galleryMenu, this.btnGalleryMenu);
      });
    }
    if (this.galleryMenu) {
      this.galleryMenu.addEventListener('click', event => {
        const item = event.target.closest('[data-action]');
        if (!item) return;
        event.stopPropagation();
        if (item.dataset.action === 'paste') this.pasteCharacter();
        if (item.dataset.action === 'clear') this.clearCharacters();
        if (item.dataset.action === 'sort-name') this.sortCharacters('name');
        if (item.dataset.action === 'sort-creation') this.sortCharacters('creation');
        this.closeMenus();
      });
    }
    if (this.galleryEl) {
      this.galleryEl.addEventListener('click', event => this.handleGalleryClick(event));
      this.galleryEl.addEventListener('keydown', event => {
        if (event.target.matches('.char-portrait-card') &&
            (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          this.openCharacterDetails(event.target.dataset.id);
        }
      });
    }
    document.addEventListener('click', event => {
      if (!event.target.closest('.char-menu-anchor, .char-card-menu-anchor')) this.closeMenus();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        this.closeMenus();
        this.closeDetails();
      }
    });

    // Filtros PJ / NPC / Todos
    this.filterButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        this.filterButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentFilter = btn.dataset.filter;
        this.renderGallery();
      });
    });

    // Clique no preview da imagem abre o seletor de arquivo local
    if (this.avatarPreview) {
      this.avatarPreview.addEventListener('click', () => this.handleSelectImage());
      this.avatarPreview.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.handleSelectImage();
        }
      });
    }

    this.avatarUploadArea?.addEventListener('dragenter', event => {
      if (!this.hasDroppedImages(event.dataTransfer)) return;
      event.preventDefault();
      this.avatarUploadArea.classList.add('is-drag-over');
    });
    this.avatarUploadArea?.addEventListener('dragover', event => {
      if (!this.hasDroppedImages(event.dataTransfer)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      this.avatarUploadArea.classList.add('is-drag-over');
    });
    this.avatarUploadArea?.addEventListener('dragleave', event => {
      if (event.relatedTarget && this.avatarUploadArea.contains(event.relatedTarget)) return;
      this.avatarUploadArea.classList.remove('is-drag-over');
    });
    this.avatarUploadArea?.addEventListener('drop', event => {
      if (!this.hasDroppedImages(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      this.avatarUploadArea.classList.remove('is-drag-over');
      const file = [...event.dataTransfer.files].find(item => this.isImageFile(item));
      if (file) this.handleDroppedAvatar(file);
    });
    this.modal?.addEventListener('dragover', event => {
      if (this.hasDroppedImages(event.dataTransfer)) event.preventDefault();
    });
    this.modal?.addEventListener('drop', event => {
      if (!this.hasDroppedImages(event.dataTransfer)) return;
      event.preventDefault();
      if (event.target.closest('.char-avatar-upload-area')) return;
      const file = [...event.dataTransfer.files].find(item => this.isImageFile(item));
      if (file) this.handleDroppedAvatar(file);
    });

    // BotÃ£o Procurar imagem no PC
    if (this.btnUploadAvatar) {
      this.btnUploadAvatar.addEventListener('click', (e) => {
        e.preventDefault();
        this.handleSelectImage();
      });
    }

    // Remover imagem
    if (this.btnRemoveAvatar) {
      this.btnRemoveAvatar.addEventListener('click', (e) => {
        e.preventDefault();
        this.pendingImagePath = '';
        this.updateAvatarPreview('');
        if (this.inputAvatarUrl) this.inputAvatarUrl.value = '';
      });
    }

    // URL digitada manualmente
    if (this.inputAvatarUrl) {
      this.inputAvatarUrl.addEventListener('input', () => {
        const url = this.inputAvatarUrl.value.trim();
        this.pendingImagePath = url;
        this.updateAvatarPreview(url);
        if (this.creationMode !== 'automatic') this.persistCharacterDraft();
      });
    }

    // SubmissÃ£o do formulÃ¡rio
    if (this.form) {
      this.form.addEventListener('click',event=>{const button=event.target.closest('[data-sheet-help]');if(button){event.stopPropagation();const opening=button.getAttribute('aria-expanded')!=='true';this.form.querySelectorAll('[data-sheet-help][aria-expanded=true]').forEach(item=>showSheetHelp(item,false));showSheetHelp(button,opening,{x:event.clientX,y:event.clientY});return;}if(event.target.closest('[data-zc-roll],[data-zc-recover],[data-zc-acquire-skill],[data-zc-move],[data-zc-injury]'))this.handleZombicideAction(event);if(event.target.closest('[data-mnm-check],[data-mnm-attack],[data-mnm-reroll],[data-mnm-resist],[data-mnm-hero-dazed],[data-mnm-hero-award]'))this.handleMutantsMastermindsAction(event);});
      this.form.addEventListener('input', event => this.handleSheetInput(event));
      this.form.addEventListener('change', event => this.handleSheetInput(event));
      this.form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSaveCharacter();
      });
    }

    // Reatividade ao estado global
    window.appState.subscribe(() => {
      this.renderGallery();
    });
  }

  // --- GERENCIAMENTO DE IMAGEM ---

  async handleSelectImage() {
    if (window.scrybaPlatform && window.scrybaPlatform.selectImage) {
      const res = await window.scrybaPlatform.selectImage();
      if (res.success && res.filePath) {
        const fileUrl = res.fileUrl || 'file:///' + res.filePath.replace(/\\/g, '/');
        this.pendingImagePath = fileUrl;
        this.updateAvatarPreview(fileUrl);
        if (this.inputAvatarUrl) this.inputAvatarUrl.value = fileUrl;
        if (this.creationMode !== 'automatic') this.persistCharacterDraft();
      }
    } else {
      // Fallback: abre o input de URL para o usuÃ¡rio colar um link
      if (this.inputAvatarUrl) this.inputAvatarUrl.focus();
    }
  }

  hasDroppedImages(dataTransfer) {
    return Boolean(dataTransfer && (dataTransfer.types?.includes('Files') || [...(dataTransfer.files || [])].some(file => this.isImageFile(file))));
  }

  isImageFile(file) {
    return file.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(file.name || '');
  }

  async handleDroppedAvatar(file) {
    let imageUrl = '';
    try {
      if (window.scrybaPlatform?.getDroppedFileUrl) imageUrl = window.scrybaPlatform.getDroppedFileUrl(file);
    } catch (error) {
      console.warn('Falha ao acessar caminho da imagem; usando uma cÃ³pia incorporada.', error);
    }
    if (!imageUrl) {
      imageUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
    this.pendingImagePath = imageUrl;
    this.updateAvatarPreview(imageUrl);
    if (this.inputAvatarUrl) this.inputAvatarUrl.value = imageUrl;
    if (this.creationMode !== 'automatic') this.persistCharacterDraft();
  }

  updateAvatarPreview(src) {
    if (!this.avatarPreview) return;

    if (src) {
      const image = document.createElement('img');
      image.id = 'char-avatar-img';
      image.alt = 'Retrato do personagem';
      image.src = src;
      image.addEventListener('error', () => {
        this.avatarPreview.innerHTML = `
          <div class="upload-hint">
            ${iconSvg('image')}
            <span>Imagem invÃ¡lida</span>
          </div>
        `;
      }, { once: true });
      this.avatarPreview.replaceChildren(image);
      if (this.btnRemoveAvatar) this.btnRemoveAvatar.style.display = 'inline-flex';
    } else {
      this.avatarPreview.innerHTML = `
        <div class="upload-hint">
          ${iconSvg('image')}
          <span>Clique ou arraste uma imagem</span>
        </div>
      `;
      if (this.btnRemoveAvatar) this.btnRemoveAvatar.style.display = 'none';
    }
  }

  // --- ABRIR / FECHAR MODAL ---

  openCreationChoice() {
    this.creationChoiceModal?.classList.add('active');
  }

  openModal(charId = null, creationMode = 'manual') {
    const proj = window.appState.getActiveProject();
    const character = charId && proj && proj.characters
      ? proj.characters.find(item => item.id === charId)
      : null;

    if (this.form) this.form.reset();
    this.editingCharacterId = character ? character.id : null;
    this.creationMode = character ? 'manual' : creationMode;
    this.creationStep = 0;
    this.currentSystem = proj?.type === 'rpg' && CHARACTER_SHEET_SYSTEMS[proj.systemId]
      ? proj.systemId
      : character?.systemId && CHARACTER_SHEET_SYSTEMS[character.systemId] ? character.systemId : 'dnd5e';
    this.formSheetData = character && character.sheets
      ? JSON.parse(JSON.stringify(character.sheets))
      : {};
    if (character && !character.sheets && character.type === 'rpg') {
      this.formSheetData.dnd5e = {
        stats: {
          strength: character.stats?.for ?? 10,
          dexterity: character.stats?.des ?? 10,
          constitution: character.stats?.con ?? 10,
          intelligence: character.stats?.int ?? 10,
          wisdom: character.stats?.sab ?? 10,
          charisma: character.stats?.car ?? 10
        },
        equipment: character.equipment || '',
        attacks: character.skills || '',
        personality: character.notes || ''
      };
    }
    if (this.currentSystem === 'vampire-masquerade') this.formSheetData[this.currentSystem] = normalizeVampireSheet(this.formSheetData[this.currentSystem] || {}, character?.name || '');
    if (this.currentSystem === 'zombicide-chronicles') this.formSheetData[this.currentSystem] = window.ScrybaZombicideChronicles.normalize(this.formSheetData[this.currentSystem] || {});
    if (this.currentSystem === 'mutants-masterminds') this.formSheetData[this.currentSystem] = window.ScrybaMutantsMasterminds.normalizeMutantsMastermindsSheet(this.formSheetData[this.currentSystem] || {});
    ;
    if (this.systemLabel) this.systemLabel.textContent = `Sistema do projeto · ${CHARACTER_SHEET_SYSTEMS[this.currentSystem].label}`;
    if (this.systemLabel) this.systemLabel.hidden = proj?.type !== 'rpg';
    this.pendingImagePath = '';
    this.updateAvatarPreview('');
    if (this.btnRemoveAvatar) this.btnRemoveAvatar.style.display = 'none';

    if (character) {
      document.getElementById('char-name').value = character.name || '';
      document.getElementById('char-summary').value = character.summary || '';
      if (this.charTypeSelect) this.charTypeSelect.value = character.subType || 'pj';
      this.pendingImagePath = character.imageSrc || '';
      if (this.inputAvatarUrl) this.inputAvatarUrl.value = this.pendingImagePath;
      this.updateAvatarPreview(this.pendingImagePath);

    }
    this.renderSystemSheet();
    this.prepareAutomaticSheet();
    decorateSheetHelp(this.modal,this.currentSystem);

    this.updateSheetTitle();
    if (this.btnSubmitCharacter) {
      this.btnSubmitCharacter.textContent = character ? 'Salvar AlteraÃ§Ãµes' : 'Salvar Personagem';
    }

    this.modal.classList.add('active');
    setTimeout(() => {
      const nameInput = document.getElementById('char-name');
      if (nameInput) nameInput.focus();
    }, 80);
  }

  closeModal() {
    document.querySelectorAll(".sheet-help-tooltip[data-sheet-help-portal]").forEach(tip=>tip.remove());
    this.modal.classList.remove('active');
    this.modal?.querySelector('form')?.classList.remove('is-automatic-creation');
    if (this.wizardProgress) this.wizardProgress.hidden = true;
    if (this.wizardPrevButton) this.wizardPrevButton.hidden = true;
    if (this.wizardNextButton) this.wizardNextButton.hidden = true;
    if (this.wizardSubmitButton) this.wizardSubmitButton.hidden = false;
    this.pendingImagePath = '';
    this.editingCharacterId = null;
  }

  updateSheetTitle() {
    const modalTitle = this.modal && this.modal.querySelector('.modal-header h3');
    const system = CHARACTER_SHEET_SYSTEMS[this.currentSystem];
    if (!modalTitle || !system) return;
    const prefix = this.editingCharacterId ? 'Editar ficha' : 'Ficha de personagem';
    modalTitle.textContent = `${prefix} · ${system.label}`;
  }

  getCreationSteps() {
    const sections = [...(this.sheetFieldsEl?.querySelectorAll('.sheet-section') || [])];
    return [
      { title: 'Identidade', element: this.form?.querySelector('.sheet-common-fields') },
      ...sections.map(element => ({ title: element.querySelector('h5')?.textContent || 'Ficha', element })),
      { title: 'Resumo', element: this.form?.querySelector('.sheet-summary-field') }
    ].filter(step => step.element);
  }

  prepareAutomaticSheet() {
    const automatic = this.creationMode === 'automatic' && !this.editingCharacterId;
    this.form?.classList.toggle('is-automatic-creation', automatic);
    if (this.wizardProgress) this.wizardProgress.hidden = !automatic;
    if (this.wizardPrevButton) this.wizardPrevButton.hidden = !automatic;
    if (this.wizardNextButton) this.wizardNextButton.hidden = !automatic;
    if (this.wizardSubmitButton) this.wizardSubmitButton.hidden = automatic;
    if (automatic) this.setCreationStep(0);
    else {
      this.getCreationSteps().forEach(step => { step.element.hidden = false; });
      this.sheetFieldsEl?.querySelectorAll('.sheet-column').forEach(column => { column.hidden = false; });
      this.renderBuilderSidebar();
    }
  }

  renderBuilderSidebar() {
    const steps = this.getCreationSteps();
    if (!this.builderNav) return;
    const data = this.formSheetData[this.currentSystem] || {};
    const identity = data.identity || data;
    const progress = this.currentSystem === 'vampire-masquerade'
      ? (identity.generation ? `GeraÃ§Ã£o ${identity.generation}` : 'CriaÃ§Ã£o do vampiro')
      : identity.level ? `NÃ­vel ${identity.level}`
        : identity.nex ? `NEX ${identity.nex}` : 'Construção da ficha';
    if (this.builderStatus) this.builderStatus.textContent = progress;
    let primaryFields = this.currentSystem === 'dnd5e'
      ? [{ label: 'EspÃ©cie', key: 'race' }, { label: 'Antecedente', key: 'background' }, { label: 'Classe', key: 'className' }]
      : this.currentSystem === 'vampire-masquerade'
        ? [{ label: 'ClÃ£', key: 'identity.clan' }, { label: 'Tipo de predador', key: 'identity.predatorType' }, { label: 'GeraÃ§Ã£o', key: 'identity.generation' }]
        : [];
    if (!primaryFields.length) {
      const labels = { species: 'EspÃ©cie', race: 'EspÃ©cie', ancestry: 'Ancestralidade', heritage: 'HeranÃ§a', background: 'Antecedente', origin: 'Origem', className: 'Classe', characterClass: 'Classe', class: 'Classe', clan: 'ClÃ£', predatorType: 'Tipo de predador', generation: 'GeraÃ§Ã£o' };
      const identityData = data.identity || data;
      const prefix = data.identity ? 'identity.' : '';
      primaryFields = Object.keys(identityData).filter(key => labels[key]).map(key => ({ label: labels[key], key: `${prefix}${key}` }));
    }
    const choices = primaryFields.map(field => {
      const value = String(sheetPathValue(data, field.key) ?? '');
      const options = this.automaticChoicesFor(field.key, 'text') || [];
      const allOptions = [...new Set([...options, ...(value && !options.includes(value) ? [value] : [])])];
      const control = allOptions.length
        ? `<select class="form-select" data-sheet-key="${field.key}" data-builder-choice><option value="">Escolher</option>${allOptions.map(option => `<option value="${escapeHtml(option)}" ${String(option) === value ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select>`
        : `<input class="form-input" data-sheet-key="${field.key}" data-builder-choice value="${escapeHtml(value)}" aria-label="${escapeHtml(field.label)}">`;
      return `<label class="builder-choice-card"><span>${escapeHtml(field.label)}</span>${control}</label>`;
    }).join('');
    const stepNav = steps.map((step, index) => `<button type="button" data-creation-step="${index}" aria-current="${index === this.creationStep ? 'step' : 'false'}"><small>${String(index + 1).padStart(2, '0')}</small><span>${escapeHtml(step.title)}</span><b>${index < this.creationStep ? 'âœ“' : index === this.creationStep ? 'ATUAL' : ''}</b></button>`).join('');
    let progression = '';
    if (this.currentSystem === 'dnd5e') {
      const currentLevel = Math.max(1, Math.min(20, Number(identity.level) || 1));
      const classKey = dndClassKey(identity.characterClass || identity.className || data.className);
      const asiLevels = [4, 8, 12, 16, 19, ...(classKey === 'guerreiro' ? [6, 14] : []), ...(classKey === 'ladino' ? [10] : [])];
      const history = Array.isArray(data.advancementHistory) ? data.advancementHistory : [];
      progression = `<section class="builder-progression"><header><span>PROGRESSÃƒO</span><strong>NÃ­vel ${currentLevel} <i>ATUAL</i></strong></header>${Array.from({ length: 20 }, (_, index) => {
        const level = index + 1, record = history.find(item => Number(item.level) === level);
        const features = typeof record?.features === 'string' ? record.features : Array.isArray(record?.features) ? record.features.map(item => item.name || item).join(', ') : '';
        const milestones = [level === 3 ? 'Subclasse' : '', asiLevels.includes(level) ? 'Aumento de atributo ou talento' : '', [5, 9, 13, 17].includes(level) ? `BÃ´nus de proficiÃªncia +${2 + Math.floor((level - 1) / 4)}` : ''].filter(Boolean);
        const current = level === currentLevel;
        return `<button type="button" class="builder-level-card ${current ? 'is-current' : level < currentLevel ? 'is-reached' : ''}" data-builder-progress-level="${level}" aria-current="${current ? 'step' : 'false'}"><span>NÃVEL ${level}${current ? ' Â· ATUAL' : ''}</span>${features ? `<small>${escapeHtml(features)}</small>` : milestones.map(item => `<small>${escapeHtml(item)}</small>`).join('') || '<small>CaracterÃ­sticas de classe conforme a classe escolhida</small>'}${level === 1 ? '<small>Talento do antecedente Â· proficiÃªncias Â· equipamento</small>' : ''}</button>`;
      }).join('')}</section>`;
    } else if (this.currentSystem === 'vampire-masquerade') {
      const history = Array.isArray(data.advancementHistory) ? data.advancementHistory : [];
      progression = `<section class="builder-progression"><header><span>EVOLUÃ‡ÃƒO</span><strong>${Number(data.experience) || 0} XP</strong></header><article class="builder-level-card is-current"><span>CRIAÃ‡ÃƒO DO PERSONAGEM</span><small>Atributos, habilidades, vantagens e Disciplinas</small></article>${history.map(item => `<article class="builder-level-card is-reached"><span>${escapeHtml(item.trait || item.type || 'EvoluÃ§Ã£o')} Â· ${Number(item.rating) || ''}</span><small>${Number(item.cost) || 0} XP${item.notes ? ` Â· ${escapeHtml(item.notes)}` : ''}</small></article>`).join('') || '<p class="builder-progression-empty">As compras de experiÃªncia registradas aparecerÃ£o aqui.</p>'}</section>`;
    } else {
      const history = Array.isArray(data.advancementHistory) ? data.advancementHistory : [];
      progression = `<section class="builder-progression"><header><span>PROGRESSÃƒO</span><strong>${identity.level ? `NÃ­vel ${identity.level}` : identity.nex ? `NEX ${identity.nex}` : 'AvanÃ§os'}</strong></header>${history.map(item => `<article class="builder-level-card is-reached"><span>${escapeHtml(item.title || item.trait || item.level || 'AvanÃ§o')}</span><small>${escapeHtml(item.features || item.notes || 'EvoluÃ§Ã£o registrada')}</small></article>`).join('') || '<p class="builder-progression-empty">AvanÃ§os do sistema aparecerÃ£o aqui conforme forem registrados.</p>'}</section>`;
    }
    this.builderNav.innerHTML = `<div class="builder-primary-fields">${choices}</div>${progression}<div class="builder-section-navigation">${stepNav}</div>`;
  }

  setCreationStep(step) {
    const steps = this.getCreationSteps();
    if (!steps.length) return;
    this.creationStep = Math.max(0, Math.min(steps.length - 1, step));
    steps.forEach(item => { item.element.hidden = false; });
    this.sheetFieldsEl?.querySelectorAll('.sheet-column').forEach(column => {
      column.hidden = false;
    });
    if (this.wizardStepLabel) this.wizardStepLabel.textContent = `Etapa ${this.creationStep + 1} de ${steps.length} · ${steps[this.creationStep].title}`;
    if (this.wizardProgressBar) this.wizardProgressBar.style.width = `${((this.creationStep + 1) / steps.length) * 100}%`;
    if (this.wizardPrevButton) this.wizardPrevButton.disabled = this.creationStep === 0;
    if (this.wizardNextButton) this.wizardNextButton.textContent = this.creationStep === steps.length - 1 ? 'Criar ficha' : 'Próxima etapa';
    this.renderBuilderSidebar();
    const target = steps[this.creationStep].element;
    if (this.builderCanvas && target) {
      const top = target.getBoundingClientRect().top - this.builderCanvas.getBoundingClientRect().top + this.builderCanvas.scrollTop;
      this.builderCanvas.scrollTo({ top: Math.max(0, top - 12), behavior: 'smooth' });
    }
  }

  openCharacterDetails(characterId) {
    const proj = window.appState.getActiveProject();
    const character = proj && proj.characters
      ? proj.characters.find(item => item.id === characterId)
      : null;
    if (!character) return;

    this.viewingCharacterId = character.id;
    this.detailsTitle.textContent = character.name || 'Ficha do Personagem';
    this.detailsContent.innerHTML = `<div class="character-view-layout"><aside class="character-view-sidebar"><div class="character-view-sidebar-heading"><span>FICHA</span><strong>${escapeHtml(character.name || 'Personagem')}</strong><small data-character-view-status></small></div><div class="character-view-sidebar-scroll"><div class="character-view-primary"></div><div class="character-view-progression"></div><nav aria-label="SeÃ§Ãµes da ficha"></nav></div></aside><main class="character-view-canvas">${this.renderCharacterDetails(character)}</main></div>`;
    this.prepareCharacterDetailsNavigation(character);
    this.detailsModal.classList.add('active');
  }

  prepareCharacterDetailsNavigation(character) {
    const nav = this.detailsContent?.querySelector('.character-view-sidebar nav');
    const canvas = this.detailsContent?.querySelector('.character-view-canvas');
    if (!nav || !canvas) return;
    const systemId = character.systemId || window.appState.getActiveProject()?.systemId;
    const sheet = character.sheets?.[systemId] || {};
    const identity = sheet.identity || sheet;
    const status = systemId === 'vampire-masquerade' ? (identity.generation ? `GeraÃ§Ã£o ${identity.generation}` : 'Vampiro')
      : identity.level ? `NÃ­vel ${identity.level}` : identity.nex ? `NEX ${identity.nex}` : 'Personagem';
    const statusNode = this.detailsContent.querySelector('[data-character-view-status]');
    if (statusNode) statusNode.textContent = status;
    let primaryFields = systemId === 'dnd5e'
      ? [{ label: 'EspÃ©cie', key: 'race' }, { label: 'Antecedente', key: 'background' }, { label: 'Classe', key: 'className' }]
      : systemId === 'vampire-masquerade'
        ? [{ label: 'ClÃ£', key: 'clan' }, { label: 'Tipo de predador', key: 'predatorType' }, { label: 'GeraÃ§Ã£o', key: 'generation' }]
        : [];
    if (!primaryFields.length) {
      const labels = { species: 'EspÃ©cie', race: 'EspÃ©cie', ancestry: 'Ancestralidade', heritage: 'HeranÃ§a', background: 'Antecedente', origin: 'Origem', className: 'Classe', characterClass: 'Classe', class: 'Classe', clan: 'ClÃ£', predatorType: 'Tipo de predador', generation: 'GeraÃ§Ã£o' };
      primaryFields = Object.keys(identity).filter(key => labels[key]).map(key => ({ label: labels[key], key }));
    }
    const primary = primaryFields.map(field => {
      const value = sheetPathValue(sheet, field.key);
      return value === undefined || value === '' ? '' : `<article class="character-view-choice"><span>${escapeHtml(field.label)}</span><strong>${escapeHtml(value)}</strong></article>`;
    }).join('');
    const primaryNode = this.detailsContent.querySelector('.character-view-primary');
    if (primaryNode) primaryNode.innerHTML = primary;
    const history = Array.isArray(sheet.advancementHistory) ? sheet.advancementHistory : [];
    let progression = '';
    if (systemId === 'dnd5e') {
      const level = Math.max(1, Math.min(20, Number(identity.level) || 1));
      progression = `<section class="character-view-progression-list"><header><span>PROGRESSÃƒO DA CLASSE</span><strong>NÃ­vel ${level} Â· ATUAL</strong></header>${Array.from({ length: 20 }, (_, index) => {
        const at = index + 1, item = history.find(entry => Number(entry.level) === at);
        const details = typeof item?.features === 'string' ? item.features : Array.isArray(item?.features) ? item.features.map(value => value.name || value).join(', ') : '';
        return `<article class="character-view-level ${at === level ? 'is-current' : at < level ? 'is-reached' : ''}"><span>NÃVEL ${at}${at === level ? ' Â· ATUAL' : ''}</span><small>${escapeHtml(details || 'CaracterÃ­sticas da classe')}</small>${at === 1 ? '<small>Talento do antecedente Â· equipamento inicial</small>' : ''}</article>`;
      }).join('')}</section>`;
    } else if (systemId === 'vampire-masquerade') {
      progression = `<section class="character-view-progression-list"><header><span>EVOLUÃ‡ÃƒO</span><strong>${Number(sheet.experience) || 0} XP</strong></header><article class="character-view-level is-current"><span>CRIAÃ‡ÃƒO INICIAL</span><small>Atributos Â· habilidades Â· vantagens Â· Disciplinas</small></article>${history.map(item => `<article class="character-view-level is-reached"><span>${escapeHtml(item.trait || item.type || 'EvoluÃ§Ã£o')} Â· ${Number(item.rating) || ''}</span><small>${Number(item.cost) || 0} XP</small></article>`).join('') || '<p class="builder-progression-empty">EvoluÃ§Ãµes por experiÃªncia aparecerÃ£o aqui.</p>'}</section>`;
    }
    const progressionNode = this.detailsContent.querySelector('.character-view-progression');
    if (progressionNode) progressionNode.innerHTML = progression;
    let sections = [...canvas.querySelectorAll('.sheet-read-section')];
    if (!sections.length) sections = [...canvas.querySelectorAll('.sheet-read-column')];
    if (!sections.length) sections = [...canvas.querySelectorAll('.character-details-hero, .npc-profile-readonly')];
    sections.forEach((section, index) => { section.dataset.characterViewSection = String(index); });
    nav.innerHTML = sections.map((section, index) => {
      const title = section.querySelector(':scope > h5')?.textContent || section.querySelector(':scope > h4')?.textContent || section.querySelector(':scope > h3')?.textContent || 'Resumo';
      return `<button type="button" data-character-view-jump="${index}" aria-current="${index === 0 ? 'location' : 'false'}"><small>${String(index + 1).padStart(2, '0')}</small><span>${escapeHtml(title)}</span></button>`;
    }).join('');
  }

  closeDetails() {
    if (this.detailsModal) this.detailsModal.classList.remove('active');
    this.viewingCharacterId = null;
  }

  renderCharacterDetails(character) {
    const project = window.appState.getActiveProject();
    const systemId = project?.type === 'rpg' && CHARACTER_SHEET_SYSTEMS[project.systemId]
      ? project.systemId : character.systemId || (character.type === 'rpg' ? 'dnd5e' : null);
    const system = systemId ? CHARACTER_SHEET_SYSTEMS[systemId] : null;
    let data = character.sheets && character.sheets[systemId]
      ? character.sheets[systemId]
      : {};
    if (systemId === 'vampire-masquerade') data = normalizeVampireSheet(data, character.name || '');
    if (systemId === 'zombicide-chronicles') data = window.ScrybaZombicideChronicles.normalize(data);

    if (systemId === 'dnd5e' && !character.sheets) {
      const stats = character.stats || {};
      data = {
        stats: {
          strength: stats.for ?? 10, dexterity: stats.des ?? 10,
          constitution: stats.con ?? 10, intelligence: stats.int ?? 10,
          wisdom: stats.sab ?? 10, charisma: stats.car ?? 10
        },
        equipment: character.equipment || '', attacks: character.skills || '',
        personality: character.notes || ''
      };
    }

    const portrait = character.imageSrc
      ? `<img class="character-details-image" src="${escapeHtml(character.imageSrc)}" alt="Retrato de ${escapeHtml(character.name)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='grid'">`
      : '';
    const hero = `
      <div class="character-details-hero">
        <div class="character-details-portrait">
          ${portrait}
          <div class="character-details-image-placeholder" ${character.imageSrc ? 'style="display:none;"' : ''}>${iconSvg('user')}</div>
        </div>
        <div class="character-details-intro">
          <div class="character-details-tags">
            ${system ? `<span class="character-system-tag">${escapeHtml(system.label)}</span>` : '<span class="character-system-tag">Narrativa</span>'}
            ${character.type === 'rpg' ? `<span class="character-kind-tag ${character.subType === 'npc' ? 'is-npc' : ''}">${character.subType === 'npc' ? 'NPC' : 'PJ'}</span>` : ''}
          </div>
          ${character.role ? `<span class="character-details-role">${escapeHtml(character.role)}</span>` : ''}
          ${character.summary ? `<p>${escapeHtml(character.summary)}</p>` : ''}
        </div>
      </div>`;
    const npcProfileSection = character.npcProfile ? `<section class="npc-profile-readonly"><h4>Perfil do NPC</h4><div class="npc-profile-facts">${[['ProgressÃ£o',character.npcProfile.levelLabel],['Subclasse / trilha',character.npcProfile.subclass],['Idade',character.npcProfile.age],['GÃªnero',character.npcProfile.gender],['OrientaÃ§Ã£o',character.npcProfile.orientation],['EspÃ©cie',character.npcProfile.species],['Classe',character.npcProfile.className],['ProfissÃ£o',character.npcProfile.profession],['Dinheiro',character.npcProfile.money],['Itens',(character.npcProfile.items||[]).join(', ')],['Objetivo',character.npcProfile.motive],['Segredo',character.npcProfile.secret],['Habilidades',(character.npcProfile.abilities||[]).join(', ')],['Dificuldade de socializaÃ§Ã£o',character.npcProfile.socialDifficulty],['Como costuma agir',character.npcProfile.socialBehavior]].map(([label,value])=>`<article><small>${escapeHtml(label)}</small><strong>${escapeHtml(value||'â€”')}</strong></article>`).join('')}</div><p>${escapeHtml(character.npcProfile.personality||'')}</p></section>` : '';
    const withNpcTabs = body => {
      if (character.subType !== 'npc' && character.characterType !== 'npc') return body;
      const labels=['inimigos mortais','inimigos','hostil','neutro','amigÃ¡vel','amigos','grandes amigos','romance'];
      const pcs=(project?.characters||[]).filter(item=>item.id!==character.id&&item.characterType!=='npc'&&item.subType!=='npc');
      const rows=pcs.map(pc=>{const value=Math.max(-3,Math.min(4,Number(character.relationships?.[pc.id]||0)));return `<article class="npc-relationship-row"><div><strong>${escapeHtml(pc.name||'PJ')}</strong><span>${labels[value+3]}</span></div><div class="npc-relationship-track" role="img" aria-label="RelaÃ§Ã£o ${labels[value+3]}"><i style="--relationship-progress:${((value+3)/7)*100}%"></i><b class="is-negative"></b><b></b><b></b><b></b><b></b><b></b><b class="is-positive"></b></div></article>`;}).join('')||'<p class="sheet-read-empty">Adicione PJs Ã  campanha para acompanhar relaÃ§Ãµes.</p>';
      return `<div data-npc-detail-tabs><nav class="npc-detail-tabs" role="tablist"><button type="button" role="tab" data-npc-detail-tab="sheet" aria-selected="true">Ficha</button><button type="button" role="tab" data-npc-detail-tab="relationships" aria-selected="false">Relacionamentos</button></nav><div role="tabpanel" data-npc-detail-panel="sheet">${body}</div><section role="tabpanel" data-npc-detail-panel="relationships" hidden><h3>Relacionamentos</h3><p>Como este NPC se sente em relaÃ§Ã£o a cada personagem jogador.</p><div class="npc-relationship-list">${rows}</div></section></div>`;
    };

    if (!system) {
      const narrative = [
        ['Arco do personagem', character.arc],
        ['Detalhes e personalidade', character.details]
      ].filter(([, value]) => value);
      return withNpcTabs(`${hero}${npcProfileSection}<div class="character-sheet-read-columns"><section class="sheet-read-column"><h4>HistÃ³ria & personalidade</h4>${narrative.map(([label, value]) => `<article class="sheet-read-field"><h5>${escapeHtml(label)}</h5><p>${escapeHtml(value)}</p></article>`).join('') || '<p class="sheet-read-empty">Nenhum detalhe adicional.</p>'}</section></div>`);
    }

    const renderReadSection = section => {
      let content = '';
      if (section.kind === 'stats') {
        content = `<div class="sheet-read-stats">${section.fields.map(([label, key]) => {
          const value = sheetPathValue(data, `stats.${key}`);
          if (value === undefined || value === '') return '';
          const modifier = Math.floor((Number(value || 0) - 10) / 2);
          return `<div class="sheet-read-stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong>${systemId === 'dnd5e' ? `<small>${modifier >= 0 ? '+' : ''}${modifier}</small>` : ''}</div>`;
        }).join('')}</div>`;
      } else if (section.kind === 'skills') {
        content = `<div class="sheet-read-skills">${section.fields.map(item => {
          const [label, ability] = item.split('|');
          const key = label.toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          const trained = Boolean(sheetPathValue(data, `proficiencies.${key}`));
          return `<div class="sheet-read-skill ${trained ? 'is-trained' : ''}"><span class="skill-mark">${trained ? 'âœ“' : 'Â·'}</span><span>${escapeHtml(label)}</span><small>${escapeHtml(ability.slice(0, 3).toUpperCase())}</small></div>`;
        }).join('')}</div>`;
      } else if (section.kind === 'savingThrows') {
        const level = Math.max(1, Math.min(20, Number(sheetPathValue(data, 'level')) || 1));
        const proficiencyBonus = 2 + Math.floor((level - 1) / 4);
        content = `<div class="sheet-read-skills">${section.fields.map(([label, ability]) => {
          const proficient = Boolean(sheetPathValue(data, `savingThrows.${ability}`));
          const score = Number(sheetPathValue(data, `stats.${ability}`) ?? 10);
          const modifier = Math.floor((score - 10) / 2) + (proficient ? proficiencyBonus : 0);
          return `<div class="sheet-read-skill ${proficient ? 'is-trained' : ''}"><span class="skill-mark">${proficient ? 'âœ“' : 'Â·'}</span><span>${escapeHtml(label)}</span><strong>${modifier >= 0 ? '+' : ''}${modifier}</strong></div>`;
        }).join('')}</div>`;
      } else if (section.kind === 'ratings') {
        content = `<div class="sheet-read-ratings">${section.fields.map(label => {
          const key = section.pathMap?.[label] || `${section.title.toLowerCase().replace(/\s+/g, '-')}.${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
          const value = Number(sheetPathValue(data, key) || 0);
          return `<div class="sheet-read-rating"><span>${escapeHtml(label)}</span><span class="rating-dots" aria-label="${value} de 5">${[1, 2, 3, 4, 5].map(dot => `<i class="${dot <= value ? 'filled' : ''}"></i>`).join('')}</span><small>${value}</small></div>`;
        }).join('')}</div>`;
      } else if (section.kind === 'skillRatings') {
        content = `<div class="sheet-read-op-skills">${section.fields.map(label => {
          const key = label.trim().toLowerCase('pt-BR').replace(/[^a-z0-9]+/g, '-');
          const rank = sheetPathValue(data, `skillRanks.${key}`);
          const bonus = sheetPathValue(data, `skillBonuses.${key}`);
          if ((rank === undefined || rank === 0) && (bonus === undefined || bonus === 0)) return '';
          return `<div><span>${escapeHtml(label.trim())}</span><strong>${escapeHtml(rank ?? 'â€”')} dados</strong><small>${Number(bonus) > 0 ? '+' : ''}${escapeHtml(bonus ?? 0)}</small></div>`;
        }).join('')}</div>`;
      } else {
        content = `<div class="sheet-read-fields">${section.fields.map(([label, key, type]) => {
          if (key === 'name') return '';
          const value = sheetPathValue(data, key);
          const tracks = systemId === 'vampire-masquerade' ? vampireTracks(data) : null;
          const resolvedValue = type === 'vampireHealth' ? tracks?.healthMax : type === 'vampireHealthCurrent' ? tracks?.healthCurrent : type === 'vampireWillpower' ? tracks?.willpowerMax : type === 'vampireWillpowerCurrent' ? tracks?.willpowerCurrent : value;
          if (resolvedValue === undefined || resolvedValue === null || resolvedValue === '' || (type === 'checkbox' && !resolvedValue)) return '';
          const displayValue = type === 'checkbox' ? 'Marcado' : type === 'vampireCollection' ? vampireCollectionText(resolvedValue).replace(/\s*\|\s*/g, ' Â· ')  : type === 'mnmSkills' ? Object.entries(resolvedValue||{}).filter(([,item])=>Number(item?.ranks)>0).map(([name,item])=>name+' '+item.ranks).join(' ? ') : type === 'mnmAdvantages' || type === 'mnmPowers' ? (Array.isArray(resolvedValue)?resolvedValue.map(item=>item.name).join(' ? '):String(resolvedValue)) : type === 'mnmEquipment' ? (Array.isArray(resolvedValue)?resolvedValue.join(' ? '):String(resolvedValue)): String(resolvedValue);
          return `<article class="sheet-read-field"><h5>${escapeHtml(label)}</h5><p>${escapeHtml(displayValue)}</p></article>`;
        }).join('')}</div>`;
      }
      if (!content.replace(/<[^>]*>/g, '').trim()) return '';
      return `<section class="sheet-read-section"><h5>${escapeHtml(section.title)}</h5>${content}</section>`;
    };

    const columns = system.columns.map(column => {
      const sections = column.sections.map(renderReadSection).join('');
      return sections ? `<section class="sheet-read-column"><h4>${escapeHtml(column.title)}</h4>${sections}</section>` : '';
    }).join('');
    return withNpcTabs(`${hero}${npcProfileSection}<div class="character-sheet-read-columns">${columns || '<p class="sheet-read-empty">Esta ficha ainda nÃ£o possui dados.</p>'}</div>`);
  }

  handleGalleryClick(event) {
    const target = event.target;
    const evolutionButton=target.closest('[data-share-evolution]');
    if(evolutionButton){event.stopPropagation();void this.startCharacterEvolutionShare(evolutionButton.dataset.shareEvolution);return;}
    const advancementButton = target.closest('[data-level-up]');
    if (advancementButton) {
      event.stopPropagation();
      this.openAdvancement(advancementButton.dataset.levelUp);
      return;
    }
    const menuButton = target.closest('.char-card-menu-trigger');
    if (menuButton) {
      event.stopPropagation();
      const menu = menuButton.parentElement.querySelector('.char-context-menu');
      this.toggleMenu(menu, menuButton);
      return;
    }

    const menuItem = target.closest('.char-menu-item[data-action]');
    if (menuItem) {
      event.stopPropagation();
      const card = menuItem.closest('.char-portrait-card');
      this.handleCharacterAction(menuItem.dataset.action, card.dataset.id);
      this.closeMenus();
      return;
    }

    const card = target.closest('.char-portrait-card');
    if (card) this.openCharacterDetails(card.dataset.id);
  }

  async startCharacterEvolutionShare(characterId) {
    const project=window.appState.getActiveProject();
    const character=project?.characters?.find(item=>item.id===characterId);
    const system=project?.systemId||character?.systemId;
    const sheet=character?.sheets?.[system]||character?.sheet;
    const delta=sheet?.advancementHistory?.at(-1)?.shareDelta;
    if(!delta){window.alert('FaÃ§a uma evoluÃ§Ã£o antes de compartilhÃ¡-la.');return;}
    const api=window.scrybaPlatform||window.nativeAPI;
    if(!api?.startCharacterEvolutionShareSession){window.alert('O envio de evoluÃ§Ã£o nÃ£o estÃ¡ disponÃ­vel nesta instalaÃ§Ã£o.');return;}
    const dialog=document.createElement('dialog');dialog.className='character-advancement-dialog character-evolution-share-dialog';
    dialog.innerHTML='<form method="dialog"><h2>Compartilhar evoluÃ§Ã£o</h2><p>Mostre este QR Code ao jogador. Ele receberÃ¡ somente as alteraÃ§Ãµes desta evoluÃ§Ã£o e poderÃ¡ aplicÃ¡-las Ã  ficha que jÃ¡ possui.</p><img alt="QR Code da evoluÃ§Ã£o" style="display:block;width:min(280px,70vw);margin:1rem auto"><p data-evolution-share-status>Iniciando sessÃ£o localâ€¦</p><button class="btn btn-primary" value="close">Encerrar</button></form>';
    document.body.append(dialog);dialog.addEventListener('close',()=>{void api.stopCharacterEvolutionShareSession?.();dialog.remove();},{once:true});dialog.showModal();
    try{const result=await api.startCharacterEvolutionShareSession(delta);if(!result.success)throw new Error(result.error||'NÃ£o foi possÃ­vel iniciar o envio.');dialog.querySelector('img').src=result.qrDataUrl;dialog.querySelector('[data-evolution-share-status]').textContent=`SessÃ£o local ativa em http://${result.host}:${result.port}. Expira em cinco minutos e aceita um recebimento.`;}
    catch(error){dialog.querySelector('[data-evolution-share-status]').textContent=`NÃ£o foi possÃ­vel iniciar: ${error.message}`;}
  }

  toggleMenu(menu, trigger) {
    if (!menu) return;
    const shouldOpen = menu.hidden;
    this.closeMenus();
    menu.hidden = !shouldOpen;
    trigger.setAttribute('aria-expanded', String(shouldOpen));
  }

  closeMenus() {
    document.querySelectorAll('.char-context-menu:not([hidden])').forEach(menu => {
      menu.hidden = true;
      const trigger = menu.parentElement.querySelector('[aria-expanded="true"]');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    });
  }

  handleCharacterAction(action, characterId) {
    const proj = window.appState.getActiveProject();
    const character = proj && proj.characters
      ? proj.characters.find(item => item.id === characterId)
      : null;
    if (!character) return;

    if (action === 'edit') {
      this.openModal(character.id);
    } else if (action === 'duplicate') {
      this.ensureCharacterCreationOrder(proj);
      const copy = JSON.parse(JSON.stringify(character));
      if (proj.type === 'rpg' && CHARACTER_SHEET_SYSTEMS[proj.systemId]) {
        copy.systemId = proj.systemId;
        copy.sheets ||= {};
        copy.sheets[proj.systemId] ||= {};
      }
      copy.id = this.createCharacterId(proj.characters);
      copy.createdOrder = this.getNextCharacterCreationOrder(proj.characters);
      copy.name = `${character.name} (cÃ³pia)`;
      proj.characters.push(copy);
      window.appState.updateActiveProject({ characters: proj.characters });
    } else if (action === 'copy') {
      this.characterClipboard = JSON.parse(JSON.stringify(character));
      this.updateGalleryMenuState();
      alert(`"${character.name}" foi copiado. Abra a galeria de outro projeto e escolha Colar.`);
    } else if (action === 'delete') {
      if (!confirm(`Excluir "${character.name}"? Esta aÃ§Ã£o nÃ£o pode ser desfeita.`)) return;
      proj.characters = proj.characters.filter(item => item.id !== character.id);
      window.appState.updateActiveProject({ characters: proj.characters });
    }
  }

  createCharacterId(characters) {
    let id;
    do {
      id = `char-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    } while (characters.some(character => character.id === id));
    return id;
  }

  ensureCharacterCreationOrder(proj) {
    if (!proj.characters) proj.characters = [];
    let nextOrder = proj.characters.reduce((max, character) => {
      return Number.isFinite(character.createdOrder)
        ? Math.max(max, character.createdOrder + 1)
        : max;
    }, 0);
    let changed = false;

    proj.characters.forEach(character => {
      if (!Number.isFinite(character.createdOrder)) {
        character.createdOrder = nextOrder++;
        changed = true;
      }
    });

    return changed;
  }

  getNextCharacterCreationOrder(characters) {
    return characters.reduce((max, character) => {
      return Number.isFinite(character.createdOrder)
        ? Math.max(max, character.createdOrder + 1)
        : max;
    }, 0);
  }

  sortCharacters(mode) {
    if (this.sortMode === mode) {
      this.sortDirection *= -1;
    } else {
      this.sortMode = mode;
      this.sortDirection = 1;
    }
    this.updateSortingMenuState();
    this.renderGallery();
  }

  updateSortingMenuState() {
    if (!this.galleryMenu) return;
    const sortOptions = [
      ['name', 'A-Z'],
      ['creation', 'Ordem de CriaÃ§Ã£o']
    ];
    sortOptions.forEach(([mode, label]) => {
      const button = this.galleryMenu.querySelector(`[data-action="sort-${mode}"]`);
      if (!button) return;
      const selected = this.sortMode === mode;
      const direction = this.sortDirection === 1 ? 'â†‘' : 'â†“';
      button.textContent = selected ? `${label} ${direction}` : label;
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  pasteCharacter() {
    const proj = window.appState.getActiveProject();
    if (!this.characterClipboard) {
      alert('Nenhum personagem copiado. Use Copiar no menu de um personagem primeiro.');
      return;
    }
    if (!proj) {
      alert('Abra um projeto antes de colar um personagem.');
      return;
    }

    if (!proj.characters) proj.characters = [];
    this.ensureCharacterCreationOrder(proj);
    const copy = JSON.parse(JSON.stringify(this.characterClipboard));
    if (proj.type === 'rpg' && CHARACTER_SHEET_SYSTEMS[proj.systemId]) {
      copy.systemId = proj.systemId;
      copy.sheets ||= {};
      copy.sheets[proj.systemId] ||= {};
    }
    copy.id = this.createCharacterId(proj.characters);
    copy.createdOrder = this.getNextCharacterCreationOrder(proj.characters);
    proj.characters.push(copy);
    window.appState.updateActiveProject({ characters: proj.characters });
  }

  clearCharacters() {
    const proj = window.appState.getActiveProject();
    if (!proj || !proj.characters || proj.characters.length === 0) return;
    if (!confirm(`Remover os ${proj.characters.length} personagens deste projeto? Esta aÃ§Ã£o nÃ£o pode ser desfeita.`)) return;
    window.appState.updateActiveProject({ characters: [] });
  }

  updateGalleryMenuState() {
    const pasteButton = this.galleryMenu && this.galleryMenu.querySelector('[data-action="paste"]');
    if (pasteButton) pasteButton.disabled = !this.characterClipboard;
  }

  automaticChoicesFor(key, type) {
    const systemChoices = CHARACTER_CREATION_CHOICES[this.currentSystem] || {};
    const fieldKey = String(key).split('.').at(-1);
    if (this.currentSystem === 'dnd5e' && ['subclass','feat','spell','item'].includes(fieldKey)) {
      const customType = fieldKey === 'subclass' ? 'subclass' : fieldKey;
      const records = window.DndHomebrewLibrary?.list(customType) || [];
      const filtered = customType === 'subclass' ? records.filter(item => !item.data.parentClass || dndClassKey(item.data.parentClass) === dndClassKey(this.formSheetData.dnd5e?.className)) : records;
      return filtered.map(item => item.data.name);
    }
    ;
    ;
    ;
    if (systemChoices[fieldKey]) {
      const customType = fieldKey === 'className' ? 'class' : ['race','species'].includes(fieldKey) ? 'species' : fieldKey === 'background' ? 'background' : fieldKey === 'subclass' ? 'subclass' : fieldKey === 'feat' ? 'feat' : fieldKey === 'spell' ? 'spell' : fieldKey === 'item' ? 'item' : null;
      const custom = customType ? window.DndHomebrewLibrary?.list(customType).map(item => item.data.name) || [] : [];
      if (fieldKey === 'subclass') { const selectedClass = this.formSheetData.dnd5e?.className; return [...new Set([...systemChoices[fieldKey], ...((window.DndHomebrewLibrary?.list('subclass') || []).filter(item => !item.data.parentClass || dndClassKey(item.data.parentClass) === dndClassKey(selectedClass)).map(item => item.data.name))])]; }
      return [...new Set([...systemChoices[fieldKey], ...custom])];
    }
    if (key === 'level') return Array.from({ length: 20 }, (_, index) => String(index + 1));
    if (key === 'nex') return Array.from({ length: 20 }, (_, index) => `${(index + 1) * 5}%`);
    if (this.currentSystem === 'dnd5e' && key.startsWith('stats.')) return Array.from({ length: 16 }, (_, index) => String(index + 3));
    ;
    ;
    if (this.currentSystem === 'vampire-masquerade' && type === 'ratings') return ['0','1','2','3','4','5'];
    if (this.currentSystem === 'zombicide-chronicles' && type === 'ratings') return ['0','1','2','3','4','5'];
    return null;
  }

  renderAutomaticField(label, key, type, value, choices = this.automaticChoicesFor(key, type)) {
    ;
    ;
    if (!choices || this.creationMode !== 'automatic') return renderSheetField(label, key, type || 'text', value);
    return creationChoiceField(label, key, value, choices);
  }

  syncDndAutomaticProficiencies() {
    if (this.creationMode !== 'automatic' || this.currentSystem !== 'dnd5e') return;
    const data = this.formSheetData.dnd5e || (this.formSheetData.dnd5e = {});
    const className = dndClassKey(data.className);
    const backgroundSkills = dndBackgroundSkills(data.background);
    const allowedClassSkills = dndClassSkills(data.className).filter(skill => !backgroundSkills.includes(skill));
    const count = dndClassSkillCount(data.className);
    const selected = Array.isArray(data.classSkillChoices) ? data.classSkillChoices : [];
    data.classSkillChoices = [...new Set(selected.filter(skill => allowedClassSkills.includes(skill)))].slice(0, count);
    const proficientSkills = new Set([...backgroundSkills, ...data.classSkillChoices]);
    data.proficiencies = Object.fromEntries(DND5E_SKILL_OPTIONS.map(skill => [dndKey(skill), proficientSkills.has(skill)]));
    const customClass = dndHomebrew('class', data.className);
    const saves = customClass ? dndLines(customClass.data.savingThrows) : DND5E_SAVING_THROW_OPTIONS[className] || [];
    data.savingThrows = Object.fromEntries(['strength','dexterity','constitution','intelligence','wisdom','charisma'].map(ability => [ability, saves.includes(ability)]));
  }

  renderDndClassSkillChoices(data) {
    const className = data.className || '';
    const count = dndClassSkillCount(className);
    if (!count) return `<p class="sheet-choice-hint">As perÃ­cias disponÃ­veis aparecem depois que vocÃª escolher uma classe.</p>`;
    const excluded = new Set(dndBackgroundSkills(data.background));
    const eligible = dndClassSkills(className).filter(skill => !excluded.has(skill));
    const selected = Array.isArray(data.classSkillChoices) ? data.classSkillChoices : [];
    return `<div class="sheet-builder-choices"><h5>PerÃ­cias da classe</h5><p>Escolha ${count} perÃ­cia${count === 1 ? '' : 's'} entre as opÃ§Ãµes da classe. As perÃ­cias do antecedente jÃ¡ serÃ£o marcadas automaticamente.</p>${Array.from({length:count},(_,index)=>{
      const usedElsewhere = new Set(selected.filter((_,otherIndex)=>otherIndex!==index));
      return `<label class="sheet-field"><span>Escolha ${index+1}</span><select class="form-select" data-sheet-key="classSkillChoices.${index}"><option value="">Selecione uma perÃ­cia</option>${eligible.filter(skill=>!usedElsewhere.has(skill)||selected[index]===skill).map(skill=>`<option value="${escapeHtml(skill)}" ${selected[index]===skill?'selected':''}>${escapeHtml(skill)}</option>`).join('')}</select></label>`;
    }).join('')}</div>`;
  }

  renderDndStartingEquipment(data) {
    const choices = data.startingEquipmentChoices || (data.startingEquipmentChoices = {});
    const className = String(data.className || '');
    const background = String(data.background || '');
    const classKey = dndClassKey(className), backgroundKey = dndClassKey(background);
    if (choices.classFor !== classKey) { choices.classFor = classKey; choices.class = ''; choices.classDetail = ''; }
    if (choices.backgroundFor !== backgroundKey) { choices.backgroundFor = backgroundKey; choices.background = ''; choices.backgroundDetail = ''; }
    const classPackages = DND5E_STARTING_EQUIPMENT.classes[classKey] || [];
    const backgroundItems = DND5E_STARTING_EQUIPMENT.backgrounds[backgroundKey] || [];
    const classOptions = classPackages.map(([id, label]) => `<option value="${id}" ${choices.class === id ? 'selected' : ''}>${id.toUpperCase()} Â· ${escapeHtml(label)}</option>`).join('');
    const backgroundGold = DND5E_BACKGROUND_STARTING_GOLD[backgroundKey] ?? 0;
    const backgroundOptions = backgroundItems.length ? `<option value="a" ${choices.background === 'a' ? 'selected' : ''}>A Â· ${escapeHtml(backgroundItems.join(', '))}, ${backgroundGold} PO</option><option value="b" ${choices.background === 'b' ? 'selected' : ''}>B Â· 50 PO</option>` : '';
    const selectChoice = (key, label, options) => `<label class="sheet-field"><span>${label}</span><select class="form-select" data-sheet-key="startingEquipmentChoices.${key}" required><option value="">Escolha uma opÃ§Ã£o</option>${options.map(option=>`<option value="${escapeHtml(option)}" ${choices[key]===option?'selected':''}>${escapeHtml(option)}</option>`).join('')}</select></label>`;
    let extraChoices = '';
    if (choices.class === 'a' && ['bardo','monge'].includes(classKey)) extraChoices += selectChoice('classDetail', classKey === 'bardo' ? 'Instrumento do pacote da classe' : 'Ferramenta ou instrumento do pacote da classe', classKey === 'bardo' ? DND5E_STARTING_ITEM_CHOICES.instrument : [...DND5E_STARTING_ITEM_CHOICES.artisan,...DND5E_STARTING_ITEM_CHOICES.instrument]);
    if (choices.background === 'a' && backgroundKey === 'artesÃ£o') extraChoices += selectChoice('backgroundDetail', 'Ferramenta do pacote do antecedente', DND5E_STARTING_ITEM_CHOICES.artisan);
    if (choices.background === 'a' && backgroundKey === 'artista') extraChoices += selectChoice('backgroundDetail', 'Instrumento do pacote do antecedente', DND5E_STARTING_ITEM_CHOICES.instrument);
    if (choices.background === 'a' && ['guarda','nobre','soldado'].includes(backgroundKey)) extraChoices += selectChoice('backgroundDetail', 'Jogo do pacote do antecedente', DND5E_STARTING_ITEM_CHOICES.gaming);
    const classLabel = className ? `Classe: ${escapeHtml(className)}` : 'Classe (selecione na etapa de identificaÃ§Ã£o)';
    const backgroundLabel = background ? `Antecedente: ${escapeHtml(background)}` : 'Antecedente (selecione na etapa de identificaÃ§Ã£o)';
    return `<section class="sheet-section sheet-starting-equipment"><h5>Equipamento inicial</h5><p class="sheet-choice-hint">Escolha um pacote de cada origem. Itens que exigem escolha adicional tambÃ©m aparecem aqui; tudo serÃ¡ registrado no campo Equipamento com a procedÃªncia identificada.</p><div class="sheet-fields-grid"><label class="sheet-field"><span>${classLabel}</span><select class="form-select" data-sheet-key="startingEquipmentChoices.class" required ${classOptions ? '' : 'disabled'}><option value="">Escolha uma opÃ§Ã£o da classe</option>${classOptions}</select></label><label class="sheet-field"><span>${backgroundLabel}</span><select class="form-select" data-sheet-key="startingEquipmentChoices.background" required ${backgroundOptions ? '' : 'disabled'}><option value="">Escolha uma opÃ§Ã£o do antecedente</option>${backgroundOptions}</select></label>${extraChoices}</div></section>`;
  }

  applyDndStartingEquipment(data) {
    const selections = data.startingEquipmentChoices || {};
    const className = String(data.className || ''), background = String(data.background || '');
    const classPackage = (DND5E_STARTING_EQUIPMENT.classes[dndClassKey(className)] || []).find(([id]) => id === selections.class);
    const backgroundKey = dndClassKey(background), backgroundItems = DND5E_STARTING_EQUIPMENT.backgrounds[backgroundKey];
    const backgroundGold = DND5E_BACKGROUND_STARTING_GOLD[backgroundKey] ?? 0;
    if (!classPackage || !backgroundItems || !selections.background) return;
    const replaceChoice = (item, selected) => /Ã  escolha/.test(item) && selected ? selected : item;
    const classItems = [...classPackage[2].map(item=>replaceChoice(item,selections.classDetail)), `Moedas: ${classPackage[3]} PO`];
    const originItems = selections.background === 'a' ? [...backgroundItems.map(item=>replaceChoice(item,selections.backgroundDetail)), `Moedas: ${backgroundGold} PO`] : ['Moedas: 50 PO'];
    const marker = 'â€” Itens iniciais escolhidos â€”';
    const existing = String(data.equipment || '').split(marker)[0].trim();
    data.equipment = [existing, marker, `Classe: ${className}`, ...classItems.map(item => `â€¢ ${item}`), `Antecedente: ${background}`, ...originItems.map(item => `â€¢ ${item}`)].filter(Boolean).join('\n');
  }

  applyDndHomebrewSelections(data) {
    const selected = [dndHomebrew('species', data.race), dndHomebrew('background', data.background), dndHomebrew('class', data.className), dndHomebrew('subclass', data.subclass), dndHomebrew('feat', data.feat), dndHomebrew('spell', data.spell), dndHomebrew('item', data.item)].filter(Boolean);
    data.homebrewSelections = selected.map(item => ({ id:item.id, type:item.type, name:item.data.name, data:structuredClone(item.data) }));
    const species=dndHomebrew('species',data.race); if(species?.data.speed && Number.isFinite(Number(species.data.speed))) data.speed=Number(species.data.speed);
    const classRecord=dndHomebrew('class',data.className); if(classRecord?.data.spellcastingAbility) data.spellAbility=classRecord.data.spellcastingAbility; if(classRecord?.data.hitDie) data.hitDice=classRecord.data.hitDie;
    const homeSpell=dndHomebrew('spell',data.spell); if(homeSpell){const level=Math.max(0,Math.min(9,Number(homeSpell.data.level)||0)),key=level===0?'spellsCantrips':level===1?'spells1':level===2?'spells2':level===3?'spells3':'spellsHigher';data[key]=[...new Set([...String(data[key]||'').split(/\r?\n/).filter(Boolean),homeSpell.data.name])].join('\n');}
    const level=Number(data.level)||1, features=selected.filter(item=>['class','subclass'].includes(item.type)).flatMap(item=>dndLines(item.data.features).map(line=>{const [at,...parts]=line.split('|').map(part=>part.trim());return Number(at)<=level?`${item.data.name} Â· NÃ­vel ${at}: ${parts.join(' | ')}`:''}).filter(Boolean));
    const training=[classRecord?.data.armorProficiencies,classRecord?.data.weaponProficiencies,classRecord?.data.toolProficiencies].filter(Boolean).map(value=>`ProficiÃªncias: ${value}`);
    const background=dndHomebrew('background',data.background), feat=dndHomebrew('feat',data.feat); if(background) for(const value of [background.data.tools,background.data.languages,background.data.feat,background.data.feature].filter(Boolean)) training.push(`Antecedente: ${value}`); if(species) training.push(...dndLines(species.data.traits).map(value=>`EspÃ©cie: ${value}`)); if(feat) training.push(...dndLines(feat.data.effects).map(value=>`Talento: ${value}`));
    if(features.length||training.length) data.classFeatures=[String(data.classFeatures||'').split('â€” Homebrew â€”')[0].trim(),'â€” Homebrew â€”',...training,...features].filter(Boolean).join('\n');
    const equipment = selected.flatMap(item => dndLines(item.data.startingEquipment || item.data.equipment || (item.type==='item'?item.data.name:'' )).map(name => `â€¢ ${name} (Homebrew Â· ${item.data.name})`));
    const marker='â€” Itens de homebrew â€”';
    const existing=String(data.equipment||'').split(marker)[0].trim();
    data.equipment=[existing,equipment.length?marker:'',...equipment].filter(Boolean).join('\n');
  }

  renderSystemSheet() {
    if (!this.sheetFieldsEl) return;
    this.syncDndAutomaticProficiencies();
    const system = CHARACTER_SHEET_SYSTEMS[this.currentSystem] || CHARACTER_SHEET_SYSTEMS.dnd5e;
    const data = this.formSheetData[this.currentSystem] || {};
    ;
    const editableColumns=this.currentSystem==='mutants-masterminds'?[]:system.columns;
    this.sheetFieldsEl.innerHTML = `<div class="sheet-columns">${editableColumns.map(column => `
      <section class="sheet-column"><h4>${escapeHtml(column.title)}</h4>
        ${column.sections.map(section => {
          let content = '';
          if (section.kind === 'stats') {
            content = `<div class="sheet-stats-grid">${section.fields.map(([label, key]) => {
              const automaticDefault = this.currentSystem === 'dnd5e' ? 10 : '';
              const dataPath = `stats.${key}`;
              const value = sheetPathValue(data, dataPath) ?? (this.creationMode === 'automatic' ? automaticDefault : '');
              const mod = Math.floor((Number(value || 0) - 10) / 2);
              const choices = this.automaticChoicesFor(dataPath, 'stats');
              const field = this.creationMode === 'automatic' && choices
                ? `<select class="form-select" data-sheet-key="${dataPath}" required>${choices.map(option => `<option value="${option}" ${String(value) === option ? 'selected' : ''}>${option}</option>`).join('')}</select>`
                : `<input type="number" min="${0}" max="${5}" data-sheet-key="${dataPath}" value="${escapeHtml(value)}">`;
              return `<label class="sheet-stat"><span>${escapeHtml(label)}</span>${field}${this.currentSystem === 'dnd5e' ? `<small data-mod-key="stats.${key}">${mod >= 0 ? '+' : ''}${mod}</small>` : ''}</label>`;
            }).join('')}</div>`;
          } else if (section.kind === 'skills') {
            content = `<div class="sheet-skills-list">${section.fields.map(item => {
              const [label, ability] = item.split('|');
              const key = label.toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
              return `<label class="sheet-skill"><input type="checkbox" data-sheet-key="proficiencies.${key}" ${sheetPathValue(data, `proficiencies.${key}`) ? 'checked' : ''}><span>${escapeHtml(label)}</span><small>${escapeHtml(ability.slice(0, 3).toUpperCase())}</small></label>`;
            }).join('')}</div>`;
          } else if (section.kind === 'savingThrows') {
            const level = Math.max(1, Math.min(20, Number(sheetPathValue(data, 'level')) || 1));
            const proficiencyBonus = 2 + Math.floor((level - 1) / 4);
            content = `<div class="sheet-skills-list sheet-saving-throws">${section.fields.map(([label, ability]) => {
              const score = Number(sheetPathValue(data, `stats.${ability}`) ?? 10);
              const modifier = Math.floor((score - 10) / 2) + (sheetPathValue(data, `savingThrows.${ability}`) ? proficiencyBonus : 0);
              return `<label class="sheet-skill"><input type="checkbox" data-sheet-key="savingThrows.${ability}" ${sheetPathValue(data, `savingThrows.${ability}`) ? 'checked' : ''} aria-label="ProficiÃªncia em salvaguarda de ${escapeHtml(label)}"><span>${escapeHtml(label)}</span><strong data-save-key="${ability}">${modifier >= 0 ? '+' : ''}${modifier}</strong></label>`;
            }).join('')}</div>`;
          } else if (section.kind === 'ratings') {
            content = `<div class="sheet-rating-list">${section.fields.map(label => {
              const key = section.pathMap?.[label] || `${section.title.toLowerCase().replace(/\s+/g, '-')}.${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
              const value = sheetPathValue(data, key) ?? 0;
              const isVampireAttribute = this.currentSystem === 'vampire-masquerade' && key.startsWith('attributes.');
              const ratingOptions = isVampireAttribute ? ['1','2','3','4','5'] : this.automaticChoicesFor(key, 'ratings');
              const control = this.creationMode === 'automatic' ? `<select class="form-select" data-sheet-key="${escapeHtml(key)}" aria-label="${escapeHtml(label)}, pontos">${ratingOptions.map(option => `<option value="${option}" ${String(value) === option ? 'selected' : ''}>${option}</option>`).join('')}</select>` : `<input type="number" min="${isVampireAttribute ? 1 : 0}" max="5" data-sheet-key="${escapeHtml(key)}" value="${escapeHtml(value)}" aria-label="${escapeHtml(label)}, pontos">`;
              return `<label class="sheet-rating"><span>${escapeHtml(label)}</span>${control}<span class="rating-dots" aria-hidden="true">${[1, 2, 3, 4, 5].map(dot => `<i class="${dot <= Number(value) ? 'filled' : ''}"></i>`).join('')}</span></label>`;
            }).join('')}</div>`;
          } else if (section.kind === 'skillRatings') {
            content = `<div class="sheet-rating-list">${section.fields.map(label => {
              const key = label.trim().toLowerCase('pt-BR').replace(/[^a-z0-9]+/g, '-');
              const rankValue=String(sheetPathValue(data, `skillRanks.${key}`) ?? 0),bonusValue=String(sheetPathValue(data, `skillBonuses.${key}`) ?? 0);
              const rankControl=this.creationMode==='automatic'?`<select class="form-select" data-sheet-key="skillRanks.${key}" required>${[...new Set(['0','1','2','3','4','5',rankValue])].map(value=>`<option value="${value}" ${value===rankValue?'selected':''}>${value}</option>`).join('')}</select>`:`<input type="number" min="0" max="5" data-sheet-key="skillRanks.${key}" value="${escapeHtml(rankValue)}">`;
              const bonusControl=this.creationMode==='automatic'?`<select class="form-select" data-sheet-key="skillBonuses.${key}" required>${[...new Set(['0','5','10','15',bonusValue])].map(value=>`<option value="${value}" ${value===bonusValue?'selected':''}>${value}</option>`).join('')}</select>`:`<input type="number" data-sheet-key="skillBonuses.${key}" value="${escapeHtml(bonusValue)}">`;
              return `<div class="sheet-op-skill"><span>${escapeHtml(label.trim())}</span><label>Dados${rankControl}</label><label>BÃ´nus${bonusControl}</label></div>`;
            }).join('')}</div>`;
          } else {
            content = `<div class="sheet-fields-grid">${section.fields.map(([label, key, type]) => {
              const tracks = this.currentSystem === 'vampire-masquerade' ? vampireTracks(data) : null;
              const zcTracks = this.currentSystem === 'zombicide-chronicles' ? window.ScrybaZombicideChronicles.tracks(data) : null;
              const value = type === 'calculated' ? '' : type === 'vampireHealth' ? tracks.healthMax : type === 'vampireHealthCurrent' ? tracks.healthCurrent : type === 'vampireWillpower' ? tracks.willpowerMax : type === 'vampireWillpowerCurrent' ? tracks.willpowerCurrent : type === 'zcStress' ? zcTracks.stressMax : type === 'zcHitPoints' ? zcTracks.hitPointsMax : sheetPathValue(data, key) ?? '';
              return this.renderAutomaticField(label, key, type, type === 'vampireCollection' ? vampireCollectionText(value) : value);
            }).join('')}</div>`;
          }
          if (this.creationMode === 'automatic' && this.currentSystem === 'dnd5e' && section.title === 'IdentificaÃ§Ã£o') content += this.renderDndClassSkillChoices(data);
          return `<section class="sheet-section"><h5>${escapeHtml(section.title)}</h5>${content}</section>`;
        }).join('')}
      </section>`).join('')}</div>`;
    if (this.currentSystem === 'zombicide-chronicles') this.sheetFieldsEl.insertAdjacentHTML('beforeend', this.renderZombicideTools(data));
    if (this.currentSystem === 'mutants-masterminds') this.sheetFieldsEl.insertAdjacentHTML('beforeend', this.renderMutantsMastermindsTools(data));
    if (this.creationMode === 'automatic' && this.currentSystem === 'dnd5e') {
      this.sheetFieldsEl.querySelector('.sheet-column:last-child')?.insertAdjacentHTML('beforeend', this.renderDndStartingEquipment(data));
    }
    ;
    decorateSheetHelp(this.sheetFieldsEl,this.currentSystem);
    this.updateSheetCalculations();
  }

  renderZombicideTools(data) {
    const actions = Object.entries(window.ScrybaZombicideChronicles.ZC_ACTIONS).flatMap(([attribute, entries]) => Object.entries(entries).map(([proficiency, name]) => ({ key: `${attribute}.${proficiency}`, name })));
    return `<section class="sheet-section"><h5>Regras de aÃ§Ã£o e combate Â· Zombicide: Chronicles</h5><div class="sheet-fields-grid"><label>AÃ§Ã£o<select data-zc-action>${actions.map(item => `<option value="${item.key}">${escapeHtml(item.name)}</option>`).join('')}</select></label><label>Fase<select data-zc-phase><option value="mission">MissÃ£o</option><option value="combat">Combate</option></select></label><label>Dados (vazio rola automaticamente)<input data-zc-results placeholder="Ex.: 6, 4, 2"></label><label>Dificuldade (dados removidos)<input type="number" min="0" max="12" value="0" data-zc-difficulty></label><label>Dados de bÃ´nus (resultados separados por vÃ­rgula)<input data-zc-bonus-results placeholder="Ex.: 5, 6"></label><label>PrecisÃ£o da arma<input type="number" min="2" max="6" value="4" data-zc-accuracy></label><label>CondiÃ§Ã£o<select data-zc-condition><option value="0">Sem penalidade</option><option value="1">Atrapalha (1 dado)</option><option value="2">Prejudica (2 dados)</option></select></label><label>Resultados numÃ©ricos a forÃ§ar<input type="number" min="0" value="0" data-zc-force></label></div><label><input type="checkbox" data-zc-meaningful checked> AÃ§Ã£o significativa (concede adrenalina)</label><button type="button" class="button" data-zc-roll>Resolver parada</button><output data-zc-result aria-live="polite"></output><div class="sheet-fields-grid"><label>Faixa da habilidade<select data-zc-skill-tier><option value="blue">Azul</option><option value="yellow">Amarela</option><option value="orange">Laranja</option><option value="red">Vermelha</option></select></label><label>Habilidade<select data-zc-skill-choice>${window.ScrybaZombicideChronicles.ZC_SKILLS.map(skill => `<option value="${escapeHtml(skill.name)}">${escapeHtml(skill.name)} ? ${escapeHtml(skill.rank)}</option>`).join("")}</select></label><button type="button" class="button" data-zc-acquire-skill>Adicionar habilidade</button></div><div class="sheet-fields-grid"><label>Movimento<select data-zc-move-kind><option value="aim">Aim</option><option value="disengage">Disengage</option><option value="evade">Evade</option><option value="firstaid">First Aid</option><option value="drawtrade">Draw/Trade</option><option value="pickup">Pick Up</option><option value="makenoise">Make Noise</option></select></label><label>Sucessos<input type="number" min="0" value="0" data-zc-move-successes></label><label>Ataques recebidos (Evade)<input type="number" min="0" value="0" data-zc-incoming-attacks></label><label>Velocidade zumbi (Disengage)<input type="number" min="1" value="1" data-zc-enemy-speed></label><button type="button" class="button" data-zc-move>Resolver movimento</button></div><output data-zc-move-result aria-live="polite"></output><div class="sheet-fields-grid"><label>Major injury die result (1-6)<input data-zc-injury-roll type="number" min="1" max="6" value="1"></label><label>Reduced attribute<select data-zc-injury-attribute><option value="grit">Grit</option><option value="brains">Brains</option><option value="muscle">Muscle</option></select></label><button type="button" class="button" data-zc-injury>Resolve injury at 0 HP</button></div><output data-zc-injury-result aria-live="polite"></output><div class="sheet-fields-grid"><label>PV a recuperar<input type="number" min="1" value="1" data-zc-heal-amount></label><label>Adrenalina para gastar na pausa<input type="number" min="0" value="1" data-zc-rest-stress></label><label>Sucessos de Inspirar<input type="number" min="0" value="0" data-zc-hearten-amount></label></div><button type="button" class="button" data-zc-recover="stress">Pausa</button> <button type="button" class="button" data-zc-recover="heal">Aplicar tratamento</button> <button type="button" class="button" data-zc-recover="rest">Descansar</button> <button type="button" class="button" data-zc-recover="hearten">Inspirar grupo</button><output data-zc-recovery-result aria-live="polite"></output></section>`;
  }

  renderMutantsMastermindsTools(data) {
    const rules = window.ScrybaMutantsMasterminds;
    const summary = rules.mutantsMastermindsPointSummary(data);
    const abilities = rules.MNM_ABILITIES;
    const skills = rules.MNM_SKILLS;
    const field = (label, key, value, options = {}) => {
      const type = options.type || 'text';
      const inputClass = type === 'textarea' ? 'form-textarea' : 'form-input';
      const control = type === 'textarea'
        ? `<textarea class="${inputClass}" data-sheet-key="${key}" rows="${options.rows || 3}">${escapeHtml(value ?? '')}</textarea>`
        : `<input class="${inputClass}" type="${type}" ${options.min != null ? `min="${options.min}"` : ''} ${options.max != null ? `max="${options.max}"` : ''} data-sheet-key="${key}" value="${escapeHtml(value ?? '')}">`;
      return `<label class="sheet-field ${options.wide ? 'sheet-field-wide' : ''}"><span>${label}</span>${control}</label>`;
    };
    const ratings = (items, path) => items.map(([key, label]) => field(label, `${path}.${key}`, sheetPathValue(data, `${path}.${key}`) ?? 0, { type: 'number', min: path === 'abilities' ? -5 : 0, max: 40 })).join('');
    const advantages = (data.advantages || []).map(item => [item.name, item.ranks, item.notes].join(' | ')).join('\n');
    const powers = (data.powers || []).map(item => [item.name, item.effect, item.descriptor, item.ranks, item.costPerRank, item.extras, item.flaws, item.flatCost, item.attackType, item.notes].join(' | ')).join('\n');
    const equipment = (data.equipment || []).map(item => [item.name, item.points, item.details].join(' | ')).join('\n');
    const capList = summary.limits.map(item => `<li>${escapeHtml(item.label)}: <strong>${item.value}/${item.max}</strong>${item.value > item.max ? ' · acima do limite' : ''}</li>`).join('');
    return `<section class="sheet-section mnm-sheet-tools">
      <h5>Mutantes &amp; Malfeitores 3e · construção e jogo</h5>
      <div class="sheet-fields-grid mnm-fields-grid">
        ${field('Conceito', 'identity.concept', data.identity?.concept)}
        ${field('Origem', 'identity.origin', data.identity?.origin)}
        ${field('Nível de poder', 'identity.powerLevel', data.identity?.powerLevel || 10, { type: 'number', min: 1, max: 20 })}
        ${field('Campanha', 'identity.campaign', data.identity?.campaign)}
      </div>
      <h6>Atributos · 2 PP por graduação</h6>
      <div class="sheet-fields-grid mnm-fields-grid">${ratings(abilities.map(([key, label]) => [key, label]), 'abilities')}</div>
      <h6>Defesas e bônus de ataque · 1 PP por graduação</h6>
      <div class="sheet-fields-grid mnm-fields-grid">
        ${ratings([['dodge', 'Esquiva'], ['parry', 'Aparar'], ['fortitude', 'Fortitude'], ['toughness', 'Resistência'], ['will', 'Vontade']], 'defenses')}
        ${ratings([['close', 'Ataque corpo a corpo'], ['ranged', 'Ataque à distância']], 'attackBonuses')}
      </div>
      <h6>Perícias · 1 PP a cada 2 graduações</h6>
      <div class="sheet-fields-grid mnm-fields-grid">${skills.map(([name, ability]) => field(`${escapeHtml(name)} · ${ability}`, `skills.${name}.ranks`, data.skills?.[name]?.ranks || 0, { type: 'number', min: 0, max: 100 })).join('')}</div>
      <div class="sheet-fields-grid mnm-fields-grid mnm-collection-grid">
        ${field('Vantagens · uma por linha: nome | graduações | notas', 'advantages', advantages, { type: 'textarea', rows: 4, wide: true })}
        ${field('Poderes · nome | efeito | descritor | graduações | custo/rank | extras | falhas | custo fixo | none/close/ranged | notas', 'powers', powers, { type: 'textarea', rows: 5, wide: true })}
        ${field('Equipamento · item | pontos | detalhes', 'equipment', equipment, { type: 'textarea', rows: 4, wide: true })}
        ${field('Complicações', 'complications', data.complications, { type: 'textarea', rows: 3, wide: true })}
      </div>
      <div class="sheet-fields-grid mnm-fields-grid">
        ${field('Pontos de herói', 'combat.heroPoints', data.combat?.heroPoints ?? 1, { type: 'number', min: 0, max: 99 })}
        ${field('Iniciativa', 'combat.initiative', data.combat?.initiative || 0, { type: 'number' })}
      </div>
      <div class="mnm-build-summary"><strong data-mnm-budget>${summary.spent}/${summary.budget} PP · saldo ${summary.remaining}</strong><ul class="mnm-cap-list" data-mnm-caps>${capList}</ul>${summary.valid ? '' : '<p class="form-error">A ficha excede o orçamento ou um limite de NP.</p>'}</div>
      <h6>Testes e combate</h6>
      <div class="sheet-fields-grid mnm-fields-grid">
        ${field('Bônus do teste', 'mnm.modifier', 0, { type: 'number' }).replace('data-sheet-key="mnm.modifier"', 'data-mnm-modifier')}
        ${field('CD', 'mnm.dc', 15, { type: 'number' }).replace('data-sheet-key="mnm.dc"', 'data-mnm-dc')}
        ${field('Bônus do ataque', 'mnm.attackBonus', 0, { type: 'number' }).replace('data-sheet-key="mnm.attackBonus"', 'data-mnm-attack-bonus')}
        ${field('Defesa do alvo', 'mnm.targetDefense', 10, { type: 'number' }).replace('data-sheet-key="mnm.targetDefense"', 'data-mnm-target-defense')}
      </div>
      <div class="mnm-action-row">
        <button type="button" class="btn btn-primary" data-mnm-attack>Rolar ataque</button>
        <button type="button" class="btn btn-secondary" data-mnm-check>Rolar teste d20</button>
        <button type="button" class="btn btn-secondary" data-mnm-reroll>Gastar ponto e repetir último teste</button>
      </div>
      <output class="mnm-action-output" data-mnm-attack-result aria-live="polite"></output>
      <output class="mnm-action-output" data-mnm-result aria-live="polite"></output>
      <div class="sheet-fields-grid mnm-fields-grid">
        ${field('Graduação de dano', 'mnm.damageRank', 0, { type: 'number', min: 0, max: 40 }).replace('data-sheet-key="mnm.damageRank"', 'data-mnm-damage-rank')}
        ${field('d20 de resistência', 'mnm.saveRoll', 10, { type: 'number', min: 1, max: 20 }).replace('data-sheet-key="mnm.saveRoll"', 'data-mnm-save-roll')}
      </div>
      <div class="mnm-action-row">
        <button type="button" class="btn btn-primary" data-mnm-resist>Resolver resistência</button>
        <button type="button" class="btn btn-secondary" data-mnm-hero-dazed>Remover Atordoado com ponto</button>
        <button type="button" class="btn btn-secondary" data-mnm-hero-award>Conceder ponto de herói</button>
      </div>
      <output class="mnm-action-output" data-mnm-combat-result aria-live="polite"></output>
    </section>`;
  }
  handleMutantsMastermindsAction(event) {
    event.preventDefault(); this.captureSheetInputs();
    const rules=window.ScrybaMutantsMasterminds, sheet=rules.normalizeMutantsMastermindsSheet(this.formSheetData['mutants-masterminds']||{}), die=()=>Math.floor(Math.random()*20)+1, button=event.target.closest('button'); let resultText='';
    if(button.hasAttribute('data-mnm-attack')){const bonus=Number(this.sheetFieldsEl.querySelector('[data-mnm-attack-bonus]')?.value)||0,defense=Number(this.sheetFieldsEl.querySelector('[data-mnm-target-defense]')?.value)||0,roll=die(),attack=rules.mutantsMastermindsCheck(roll,bonus,10+defense);sheet.combat.lastCheck={die:roll,modifier:bonus,dc:10+defense};this.sheetFieldsEl.querySelector('[data-mnm-attack-result]').textContent=`Ataque: ${attack.total} vs defesa ${10+defense}: ${attack.success?'acertou':'errou'}.`;}
    else if(button.hasAttribute('data-mnm-check')){const modifier=Number(this.sheetFieldsEl.querySelector('[data-mnm-modifier]')?.value)||0,dc=Number(this.sheetFieldsEl.querySelector('[data-mnm-dc]')?.value)||0,roll=die(),result=rules.mutantsMastermindsCheck(roll,modifier,dc);sheet.combat.lastCheck={die:roll,modifier,dc};resultText=`d20 ${roll} + ${modifier} = ${result.total} vs CD ${dc}: ${result.success?'sucesso':'falha'}, ${result.degrees} grau(s).`;this.sheetFieldsEl.querySelector('[data-mnm-result]').textContent=resultText;}
    else if(button.hasAttribute('data-mnm-reroll')){const last=sheet.combat.lastCheck;if(!last){window.alert('Faça um teste antes de repetir.');return;}const result=rules.spendMutantsMastermindsHeroPoint(sheet,'reroll',last.die,last.modifier,last.dc,die());if(!result.spent){window.alert(result.reason);return;}Object.assign(sheet,result.sheet);sheet.combat.lastCheck={die:result.chosen.die,modifier:last.modifier,dc:last.dc};this.sheetFieldsEl.querySelector('[data-mnm-result]').textContent=`Repetição: ${result.chosen.total} vs CD ${last.dc}: ${result.chosen.success?'sucesso':'falha'} · ${sheet.combat.heroPoints} ponto(s) restante(s).`;}
    else if(button.hasAttribute('data-mnm-resist')){const result=rules.mutantsMastermindsDamageResistance(sheet,Number(this.sheetFieldsEl.querySelector('[data-mnm-save-roll]')?.value)||10,Number(this.sheetFieldsEl.querySelector('[data-mnm-damage-rank]')?.value)||0);Object.assign(sheet,result.sheet);this.sheetFieldsEl.querySelector('[data-mnm-combat-result]').textContent=`ResistÃªncia: ${result.condition}; ${result.failures} grau(s) de falha.`;}
    else if(button.hasAttribute('data-mnm-hero-dazed')){if(!sheet.combat.dazed){window.alert('O personagem não está Atordoado.');return;}const result=rules.spendMutantsMastermindsHeroPoint(sheet,'shake-dazed');if(!result.spent){window.alert(result.reason);return;}Object.assign(sheet,result.sheet);this.sheetFieldsEl.querySelector('[data-mnm-combat-result]').textContent=`Atordoado removido · ${sheet.combat.heroPoints} ponto(s) restante(s).`;}
    else {const result=rules.awardMutantsMastermindsHeroPoint(sheet,1);Object.assign(sheet,result.sheet);this.sheetFieldsEl.querySelector('[data-mnm-combat-result]').textContent=`Concedido: ${result.gained} ponto(s) de herÃ³i.`;}
    this.formSheetData['mutants-masterminds']=sheet; this.updateSheetCalculations(); if(this.creationMode!=='automatic')this.persistCharacterDraft();
  }

  handleZombicideAction(event) {
    event.preventDefault();
    this.captureSheetInputs();
    let sheet = this.formSheetData['zombicide-chronicles'] || {}; const rules = window.ScrybaZombicideChronicles;
    if (event.target.closest('[data-zc-acquire-skill]')) { try { sheet = rules.acquireSkill(sheet, this.sheetFieldsEl.querySelector('[data-zc-skill-choice]')?.value, this.sheetFieldsEl.querySelector('[data-zc-skill-tier]')?.value || 'blue'); this.formSheetData['zombicide-chronicles'] = sheet; this.renderSystemSheet(); if (this.creationMode !== 'automatic') this.persistCharacterDraft(); return; } catch (error) { const output=this.sheetFieldsEl.querySelector('[data-zc-result]'); if(output)output.textContent=error.message; return; } }
    if (event.target.closest('[data-zc-injury]')) { if (window.ScrybaZombicideChronicles.tracks(sheet).hitPointsCurrent > 0) { const output=this.sheetFieldsEl.querySelector('[data-zc-injury-result]'); if(output)output.textContent='Major injury is resolved only when HP reaches 0.'; return; } const result=rules.resolveZombicideMajorInjury(sheet,Number(this.sheetFieldsEl.querySelector('[data-zc-injury-roll]')?.value)||1,this.sheetFieldsEl.querySelector('[data-zc-injury-attribute]')?.value||'grit'); this.formSheetData['zombicide-chronicles']=result.sheet; const output=this.sheetFieldsEl.querySelector('[data-zc-injury-result]'); if(output)output.textContent=result.fatality?'Fatality recorded.':result.kind==='that-was-close'?'Survived, but unconscious.':`Serious injury: ${result.attributePenalty} -1 for ${result.weeks} week(s).`; this.renderSystemSheet(); if(this.creationMode!=='automatic')this.persistCharacterDraft(); return; }
    if (event.target.closest('[data-zc-move]')) { const kind=this.sheetFieldsEl.querySelector('[data-zc-move-kind]')?.value, result=rules.resolveCombatMove(sheet,kind,{successes:Number(this.sheetFieldsEl.querySelector('[data-zc-move-successes]')?.value)||0,incomingAttacks:Number(this.sheetFieldsEl.querySelector('[data-zc-incoming-attacks]')?.value)||0,enemySpeed:Number(this.sheetFieldsEl.querySelector('[data-zc-enemy-speed]')?.value)||1}); const output=this.sheetFieldsEl.querySelector('[data-zc-move-result]'); if(output)output.textContent=JSON.stringify(result); return; }
    if (event.target.closest('[data-zc-roll]')) {
      const action = this.sheetFieldsEl.querySelector('[data-zc-action]')?.value, poolInfo = rules.zombicideDicePool(sheet, action), skillMods=rules.skillModifiers(sheet), pool = poolInfo.pool + (poolInfo.favored ? 1 : 0) + skillMods.dice;
      const difficulty = Math.max(0, Number(this.sheetFieldsEl.querySelector('[data-zc-difficulty]')?.value) || 0), bonusRaw = String(this.sheetFieldsEl.querySelector('[data-zc-bonus-results]')?.value || '').trim();
      const bonusResults = bonusRaw ? bonusRaw.split(/[ ,]+/).filter(Boolean).map(Number) : [];
      const raw = String(this.sheetFieldsEl.querySelector('[data-zc-results]')?.value || '').trim();
      const die = () => Math.floor(Math.random() * 6) + 1;
      const results = raw ? raw.split(/[ ,]+/).filter(Boolean).map(Number) : Array.from({ length: Math.max(0, pool - difficulty) }, die);
      if ([...results, ...bonusResults].some(value => !Number.isInteger(value) || value < 1 || value > 6)) return;
      const tracks = rules.zombicideTracks(sheet), phase = this.sheetFieldsEl.querySelector('[data-zc-phase]')?.value || 'mission';
      const resolved = rules.resolveZombicideRoll(results, { phase, forceThreshold: phase === 'combat' ? Math.max(2,(Number(this.sheetFieldsEl.querySelector('[data-zc-accuracy]')?.value) || 4)+skillMods.accuracy) : 4, forceCount: Number(this.sheetFieldsEl.querySelector('[data-zc-force]')?.value) || 0, bonusDice: bonusResults.length, bonusResults, difficulty, conditionPenalty: Number(this.sheetFieldsEl.querySelector('[data-zc-condition]')?.value) || 0, stress: tracks.stressCurrent, stressMax: tracks.stressMax, meaningful: this.sheetFieldsEl.querySelector('[data-zc-meaningful]')?.checked !== false, masteryRerolls: [...results, ...bonusResults].slice(6).map(value => value === 1 ? die() : null) });
      if (phase === 'combat' && skillMods.reaper && resolved.successes > 0) resolved.successes += 1;
      sheet.stats.stress = tracks.stressCurrent + resolved.stressCost;
      sheet.stats.adrenaline = Math.min(43, tracks.adrenaline + resolved.adrenalineGained);
      const output = this.sheetFieldsEl.querySelector('[data-zc-result]');
      if (output) output.textContent = `${action}: ${resolved.dice.join(', ')} Â· ${resolved.successes} sucesso(s) ${resolved.quality} Â· +${resolved.stressCost} estresse Â· adrenalina ${sheet.stats.adrenaline}/43`;
    } else {
      const kind = event.target.closest('[data-zc-recover]')?.dataset.zcRecover;
      const amount = kind === 'heal' ? Number(this.sheetFieldsEl.querySelector('[data-zc-heal-amount]')?.value) || 1 : kind === 'stress' ? Number(this.sheetFieldsEl.querySelector('[data-zc-rest-stress]')?.value) || 0 : kind === 'hearten' ? Number(this.sheetFieldsEl.querySelector('[data-zc-hearten-amount]')?.value) || 0 : 1;
      const next = rules.recoverZombicide(sheet, kind, amount);
      if (next.recoveryBlocked) { const output=this.sheetFieldsEl.querySelector('[data-zc-recovery-result]'); if(output)output.textContent='Esta recuperaÃ§Ã£o diÃ¡ria jÃ¡ foi usada.'; return; }
      sheet = next;
      const output=this.sheetFieldsEl.querySelector('[data-zc-recovery-result]'); if(output)output.textContent='RecuperaÃ§Ã£o aplicada Ã  ficha.';
    }
    this.formSheetData['zombicide-chronicles'] = sheet;
    this.updateSheetCalculations();
    if (this.creationMode !== 'automatic') this.persistCharacterDraft();
  }

  captureSheetInputs() {
    if (!this.sheetFieldsEl) return;
    const data = this.formSheetData[this.currentSystem] || {};
    this.sheetFieldsEl.querySelectorAll('[data-sheet-key]').forEach(input => {
      let value = input.type === 'checkbox' ? input.checked
        : input.type === 'number' ? (input.value === '' ? '' : Number(input.value))
          : input.value;
      if (input.dataset.sheetType === 'vampireCollection') value = vampireCollectionValue(value);
      sheetPathSet(data, input.dataset.sheetKey, value);
    });
    ;
    this.formSheetData[this.currentSystem] = data;
  }

  handleSheetInput(event) {
    if (!event.target.matches('[data-sheet-key], #char-name, #char-summary, #char-subtype-select')) return;
    if (event.target.matches('[data-sheet-key]')) {
      const key = event.target.dataset.sheetKey;
      const mirror = this.form?.querySelector(`[data-sheet-key="${CSS.escape(key)}"]:not([data-builder-choice])`);
      if (event.target.matches('[data-builder-choice]') && mirror) mirror.value = event.target.value;
      else if (event.target.closest('.sheet-fields') && this.builderNav) {
        const choice = this.builderNav.querySelector(`[data-builder-choice][data-sheet-key="${CSS.escape(key)}"]`);
        if (choice) choice.value = event.target.value;
      }
    }
    this.captureSheetInputs();
    this.syncDndAutomaticProficiencies();
    this.updateSheetCalculations();
    ;
    if (this.creationMode === 'automatic' && event.type === 'change' && event.target.matches('select[data-sheet-key]')) {
      const step = this.creationStep, key = event.target.dataset.sheetKey;
      this.renderSystemSheet();
      this.prepareAutomaticSheet();
      this.setCreationStep(step);
      this.sheetFieldsEl.querySelector(`[data-sheet-key="${CSS.escape(key)}"]`)?.focus();
      return;
    }
    if (this.creationMode !== 'automatic') this.persistCharacterDraft();
  }

  updateSheetCalculations() {
    if (!this.sheetFieldsEl) return;
    if(this.currentSystem==='mutants-masterminds'){const summary=window.ScrybaMutantsMasterminds.mutantsMastermindsPointSummary(this.formSheetData[this.currentSystem]||{}),budget=this.sheetFieldsEl.querySelector('[data-mnm-budget]'),caps=this.sheetFieldsEl.querySelector('[data-mnm-caps]');if(budget)budget.textContent=`${summary.spent}/${summary.budget} PP Â· saldo ${summary.remaining}`;if(caps)caps.innerHTML=summary.limits.map(item=>`<li>${escapeHtml(item.label)}: ${item.value}/${item.max}${item.value>item.max?' Â· ACIMA DO LIMITE':''}</li>`).join('');return;}
    if (this.currentSystem === 'vampire-masquerade') {
      const tracks = vampireTracks(this.formSheetData[this.currentSystem] || {});
      const stress = this.sheetFieldsEl.querySelector('[data-sheet-key="stats.stressMax"]'), hp = this.sheetFieldsEl.querySelector('[data-sheet-key="stats.hitPointsMax"]'); if (stress) stress.value = tracks.stressMax; if (hp) hp.value = tracks.hitPointsMax; this.sheetFieldsEl.querySelectorAll('.sheet-rating').forEach(row => { const input=row.querySelector('[data-sheet-key]'), value=Number(input?.value||0); row.querySelectorAll('.rating-dots i').forEach((dot,index)=>dot.classList.toggle('filled',index<value)); });
      return;
    }
    if (this.currentSystem === 'zombicide-chronicles') {
      const tracks = window.ScrybaZombicideChronicles.zombicideTracks(this.formSheetData[this.currentSystem] || {});
      const stress = this.sheetFieldsEl.querySelector(`[data-sheet-key="stats.stressMax"]`), hp = this.sheetFieldsEl.querySelector(`[data-sheet-key="stats.hitPointsMax"]`);
      if (stress) stress.value = tracks.stressMax; if (hp) hp.value = tracks.hitPointsMax;
      return;
    }
    this.sheetFieldsEl.querySelectorAll('[data-mod-key]').forEach(output => {
      const input = this.sheetFieldsEl.querySelector(`[data-sheet-key="${output.dataset.modKey}"]`);
      const modifier = Math.floor((Number(input && input.value || 0) - 10) / 2);
      output.textContent = `${modifier >= 0 ? '+' : ''}${modifier}`;
    });
    const levelInput = this.sheetFieldsEl.querySelector('[data-sheet-key="level"]');
    const level = Math.max(1, Math.min(20, Number(levelInput?.value) || 1));
    const proficiencyBonus = 2 + Math.floor((level - 1) / 4);
    this.sheetFieldsEl.querySelectorAll('[data-save-key]').forEach(output => {
      const ability = output.dataset.saveKey;
      const scoreInput = this.sheetFieldsEl.querySelector(`[data-sheet-key="stats.${ability}"]`);
      const proficientInput = this.sheetFieldsEl.querySelector(`[data-sheet-key="savingThrows.${ability}"]`);
      const modifier = Math.floor(((Number(scoreInput?.value) || 0) - 10) / 2) + (proficientInput?.checked ? proficiencyBonus : 0);
      output.textContent = `${modifier >= 0 ? '+' : ''}${modifier}`;
    });
    ;
    this.sheetFieldsEl.querySelectorAll('.sheet-rating').forEach(row => {
      const value = Number(row.querySelector('[data-sheet-key]')?.value || 0);
      row.querySelectorAll('.rating-dots i').forEach((dot, index) => dot.classList.toggle('filled', index < value));
    });
  }

  persistCharacterDraft() {
    const proj = window.appState.getActiveProject();
    const name = document.getElementById('char-name')?.value.trim();
    if (!proj) return;
    if (!name) {
      if (this.sheetSaveIndicator) this.sheetSaveIndicator.textContent = 'Informe o nome para salvar';
      return;
    }
    if (!proj.characters) proj.characters = [];
    this.ensureCharacterCreationOrder(proj);
    let character = this.editingCharacterId
      ? proj.characters.find(item => item.id === this.editingCharacterId)
      : null;
    if (!character) {
      character = {
        id: this.createCharacterId(proj.characters),
        createdOrder: this.getNextCharacterCreationOrder(proj.characters),
        type: 'rpg',
        subType: 'pj',
        sheets: {}
      };
      proj.characters.push(character);
      this.editingCharacterId = character.id;
    }
    this.captureSheetInputs();
    if (this.creationMode === 'automatic' && this.currentSystem === 'dnd5e') { const data = this.formSheetData.dnd5e || (this.formSheetData.dnd5e = {}); this.applyDndStartingEquipment(data); this.applyDndHomebrewSelections(data); }
    character.name = name;
    character.summary = document.getElementById('char-summary')?.value.trim() || '';
    character.subType = this.charTypeSelect?.value || character.subType || 'pj';
    character.imageSrc = this.pendingImagePath || '';
    character.type = 'rpg';
    character.systemId = this.currentSystem;
    character.sheets = this.formSheetData;
    if (this.currentSystem === 'vampire-masquerade') {
      character.sheets[this.currentSystem].name = name;
    }
    character.sheet = character.sheets[this.currentSystem] || {};
    ;
    window.appState.updateActiveProject({ characters: proj.characters });
    if (this.sheetSaveIndicator) this.sheetSaveIndicator.textContent = 'Salvo automaticamente';
  }

  // --- SALVAR PERSONAGEM ---

  handleSaveCharacter() {
    const name = document.getElementById('char-name').value.trim();
    if (!name) {
      alert('Informe o nome do personagem.');
      return;
    }
    this.persistCharacterDraft();
    this.closeModal();
    this.renderGallery();
  }

  openNpcGenerator() {
    const project = window.appState.getActiveProject();
    const generator = window.SCRYBA_NPC_GENERATOR;
    if (project?.type !== 'rpg' || !generator) return;
    let candidate = generator.generate(project.systemId);
    const dialog = document.createElement('dialog');
    dialog.className = 'npc-generator-dialog';
    const render = () => {
      const p = candidate.npcProfile, sheet = candidate.sheet;
      dialog.innerHTML = `<header><span class="npc-generator-kicker">GERADOR DE NPC Â· ${escapeHtml(CHARACTER_SHEET_SYSTEMS[project.systemId]?.label || project.systemId)}</span><h2>${escapeHtml(candidate.name)}</h2><p>${escapeHtml(candidate.role)}</p></header><div class="npc-generator-content"><section><h3>Identidade</h3><dl><div><dt>ProgressÃ£o</dt><dd>${escapeHtml(p.levelLabel||'â€”')}</dd></div><div><dt>Subclasse / trilha</dt><dd>${escapeHtml(p.subclass||'â€”')}</dd></div><div><dt>Idade</dt><dd>${p.age}</dd></div><div><dt>GÃªnero</dt><dd>${escapeHtml(p.gender)}</dd></div><div><dt>OrientaÃ§Ã£o</dt><dd>${escapeHtml(p.orientation)}</dd></div><div><dt>EspÃ©cie</dt><dd>${escapeHtml(p.species)}</dd></div><div><dt>Classe / clÃ£</dt><dd>${escapeHtml(p.className)}</dd></div><div><dt>ProfissÃ£o</dt><dd>${escapeHtml(p.profession)}</dd></div><div><dt>Dinheiro</dt><dd>${escapeHtml(p.money)}</dd></div><div><dt>Itens</dt><dd>${escapeHtml(p.items.join(', '))}</dd></div></dl><p><strong>Dificuldade de socializaÃ§Ã£o:</strong> ${escapeHtml(p.socialDifficulty||"Moderada")}</p></section><section><h3>InterpretaÃ§Ã£o</h3><p><strong>Como costuma agir:</strong> ${escapeHtml(p.socialBehavior||"")}</p><p>${escapeHtml(p.hook)}</p><p><strong>Objetivo:</strong> ${escapeHtml(p.motive)}</p><p><strong>Segredo:</strong> ${escapeHtml(p.secret)}</p><p><strong>Personalidade:</strong> ${escapeHtml(p.personality)}</p><p><strong>AparÃªncia:</strong> ${escapeHtml(p.appearance)}</p><p><strong>Habilidades:</strong> ${escapeHtml(p.abilities.join(', '))}</p></section><section class="npc-generator-mechanics"><h3>Ficha mecÃ¢nica Â· ${escapeHtml(p.systemId)}</h3><p>${escapeHtml(p.defenses)}</p><p>${escapeHtml(p.attacks)}</p><p>${escapeHtml(candidate.notes).replace(/\n/g,'<br>')}</p></section></div><footer><button type="button" data-npc-reroll>Gerar outro</button><button type="button" data-npc-cancel>Cancelar</button><button type="button" class="btn btn-primary" data-npc-save>Adicionar NPC Ã  campanha</button></footer>`;
    };
    render(); document.body.append(dialog); dialog.showModal();
    return new Promise(resolve => {
      let saved = false;
    dialog.addEventListener('click', async event => {
      const button = event.target.closest('button'); if (!button) return;
      if (button.hasAttribute('data-npc-cancel')) { dialog.close(); return; }
      if (button.hasAttribute('data-npc-reroll')) { candidate = generator.generate(project.systemId); render(); return; }
      if (!button.hasAttribute('data-npc-save')) return;
      const latestProject = window.appState.getActiveProject(); if (!latestProject || latestProject.id !== project.id) return;
      this.ensureCharacterCreationOrder(latestProject.characters ||= []);
      candidate.id = this.createCharacterId(latestProject.characters);
      candidate.createdOrder = this.getNextCharacterCreationOrder(latestProject.characters);
      candidate.imageSrc = ''; candidate.sheets[project.systemId].name = candidate.name;
      latestProject.characters.push(candidate);
      await window.appState.updateActiveProject({ characters: latestProject.characters });
      saved = true; dialog.close(); this.renderGallery(); resolve(candidate);
    });
      dialog.addEventListener('close', () => { dialog.remove(); if (!saved) resolve(null); }, { once:true });
    });
  }

  // --- GALERIA DE RETRATOS ---

  openAdvancement(characterId) {
    const project = window.appState.getActiveProject();
    const character = project?.characters?.find(item => item.id === characterId);
    const system = project?.systemId || character?.systemId;
    const sheet = character?.sheets?.[system] || character?.sheet;
    if (!character || !sheet) return;
    const sheetBeforeEvolution = structuredClone(sheet);
    const normalized = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
    const dialog = document.createElement('dialog');
    dialog.className = 'character-advancement-dialog';
    const form = document.createElement('form');
    form.method = 'dialog';
    const title = document.createElement('h2');
    title.textContent = 'Evoluir ' + character.name;
    form.append(title);
    const helpDescriptions={hpGain:'Some o valor mÃ©dio do Dado de Vida da classe com ConstituiÃ§Ã£o (mÃ­nimo +1). O total aumenta os PV mÃ¡ximos.',features:'Registre apenas caracterÃ­sticas liberadas pela tabela da classe neste nÃ­vel.',subclass:'No nÃ­vel 3, escolha uma subclasse vÃ¡lida e aplique suas caracterÃ­sticas.',asiChoice:'Nos nÃ­veis de Aumento de Atributo, escolha entre um talento e aumentar um atributo.',feat:'Informe o talento que a regra liberou neste nÃ­vel.',ability:'Selecione o atributo que recebeu o aumento.',abilityIncrease:'Aumente 1 ou 2 pontos, respeitando o limite do atributo.',spells:'Escolha exatamente o nÃºmero de magias indicado para a classe e nÃ­vel; a lista sÃ³ mostra cÃ­rculos acessÃ­veis.',cantrips:'Escolha exatamente os truques acrescentados pela progressÃ£o da classe neste nÃ­vel.',replaceSpell:'Se a regra da classe permitir, substitua uma magia conhecida por outra permitida.',notes:'Registre escolhas adicionais efetivamente liberadas pela tabela da classe.',advanceOne:'Primeira de duas melhorias do nÃ­vel. Melhorias de dois espaÃ§os consomem as duas escolhas.',advanceTwo:'Segunda melhoria. Escolha uma opÃ§Ã£o disponÃ­vel no tier atual ou em um tier anterior.',traitOne:'Escolha um traÃ§o ainda nÃ£o aumentado neste tier; ele recebe +1 permanente.',traitTwo:'Escolha outro traÃ§o diferente e ainda nÃ£o aumentado neste tier; ele recebe +1 permanente.',tierExperience:'Nos nÃ­veis 2, 5 e 8, crie uma ExperiÃªncia nova com +2.',experience:'Se escolheu Aumentar ExperiÃªncia, informe a ExperiÃªncia que recebe +1.',domain:'Escolha um dos domÃ­nios da classe ou o domÃ­nio permitido por multiclasse.',domainCard:'A cada nÃ­vel, escolha uma carta de domÃ­nio de nÃ­vel igual ou inferior ao personagem.',cardLevel:'O nÃ­vel da carta nÃ£o pode superar o nÃ­vel atual do personagem.',extraDomain:'DomÃ­nio permitido para a carta adicional.',extraDomainCard:'Preencha somente se escolheu carta adicional como avanÃ§o.',extraCardLevel:'A carta adicional tambÃ©m precisa ser de nÃ­vel igual ou inferior ao personagem.',subclass:'Aprimore para a prÃ³xima carta da subclasse. Multiclasse sÃ³ a partir do nÃ­vel 5, uma vez, e ocupa ambas escolhas.',classFeature:'Escolha a habilidade de trilha liberada neste NEX.',power:'Escolha o poder de classe liberado pela progressÃ£o neste NEX.',ritual:'Ocultistas aprendem um ritual a cada NEX; o cÃ­rculo mÃ¡ximo Ã© 1Âº em 5%, 2Âº em 25%, 3Âº em 55% e 4Âº em 85%.',ritualCircle:'Escolha somente atÃ© o cÃ­rculo jÃ¡ desbloqueado pelo NEX.',skill:'Em NEX 35% e 70%, aumente o grau de 2 + Intelecto perÃ­cias treinadas.',attribute:'Aumente um atributo em +1 nos NEX 20%, 50%, 80% ou 95%.',versatility:'No NEX 50%, escolha um poder de classe ou o primeiro poder de outra trilha da classe.',hpGain:'PV ganhos por NEX: Combatente 4 + Vigor; Especialista 3 + Vigor; Ocultista 2 + Vigor.',peGain:'PE ganhos por NEX: Combatente 2 + PresenÃ§a; Especialista 3 + PresenÃ§a; Ocultista 4 + PresenÃ§a.',sanityGain:'SAN por NEX: Combatente 3; Especialista 4; Ocultista 5.',xpEarned:'XP concedido pela crÃ´nica, somado ao saldo antes de calcular a compra.',traitType:'Custo pelo novo nÃ­vel: Atributo Ã—5, Habilidade Ã—3, Disciplina de clÃ£ Ã—5, outra Disciplina Ã—7, Vantagem Ã—3 por ponto, PotÃªncia de Sangue Ã—10.',trait:'Use o nome do traÃ§o da ficha. FaÃ§a uma compra por vez.',rating:'Informe somente o prÃ³ximo ponto. O custo usa esse nÃ­vel; nÃ£o salte valores.'};
    const addField = (name, label, type = 'text', options = [], hint = '') => {
      const wrapper = document.createElement('div');
      wrapper.className = 'character-advancement-field';
      if(type==='heading'){const heading=document.createElement('h3');heading.textContent=label;form.append(heading);return heading;}
      const caption = document.createElement('span');
      caption.textContent = label;
      const description=name==='hpGain'&&system==='dnd5e'?'Some a mÃ©dia do Dado de Vida da classe ao modificador de ConstituiÃ§Ã£o. Isso aumenta os PV mÃ¡ximos.':helpDescriptions[name]||'Confira a regra do sistema para este avanÃ§o.';
      const helpButton=document.createElement('button');helpButton.type='button';helpButton.className='sheet-help-button';helpButton.textContent='?';helpButton.setAttribute('aria-label','Ajuda: '+label);helpButton.setAttribute('aria-expanded','false');
      const tooltip=document.createElement('span');tooltip.className='sheet-help-tooltip';tooltip.dataset.sheetHelpPortal='';tooltip.setAttribute('role','tooltip');tooltip.setAttribute('popover','manual');tooltip.textContent=description;helpButton._sheetHelpTooltip=tooltip;tooltip._sheetHelpButton=helpButton;
      helpButton.addEventListener('mouseenter',()=>showSheetHelp(helpButton,true));helpButton.addEventListener('mouseleave',()=>showSheetHelp(helpButton,false));helpButton.addEventListener('focus',()=>showSheetHelp(helpButton,true));helpButton.addEventListener('blur',()=>showSheetHelp(helpButton,false));helpButton.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();showSheetHelp(helpButton,helpButton.getAttribute('aria-expanded')!=='true');});
      caption.append(helpButton);document.body.append(tooltip);
      wrapper.append(caption);
      let control;
      if (type === 'textarea') control = document.createElement('textarea');
      else if(type==='multiselect'){
        control=document.createElement('div');control.className='character-advancement-options';
        for(const item of options){const choice=document.createElement('label');choice.className='character-advancement-option';const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.name=name+'[]';checkbox.value=item.value;const text=document.createElement('span');text.textContent=item.label;choice.append(checkbox,text);control.append(choice);}
      } else if (type === 'select') {
        control = document.createElement('select');
        { const empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Selecione'; control.append(empty); }
        for (const item of options) { const option = document.createElement('option'); option.value = item.value; option.textContent = item.label; control.append(option); }
      } else { control = document.createElement('input'); control.type = type; }
      control.name = name;
      wrapper.append(control);
      if (hint) { const note = document.createElement('small'); note.textContent = hint; wrapper.append(note); }
      if(type==='multiselect'){const counter=document.createElement('small');counter.className='field-hint';counter.textContent='0 selecionadas';wrapper.append(counter);control.addEventListener('change',()=>{const max=Number(control.dataset.maxSelected),count=control.querySelectorAll('input:checked').length;for(const option of control.querySelectorAll('input'))option.disabled=!option.checked&&Number.isFinite(max)&&count>=max;counter.textContent=Number.isFinite(max)?count+'/'+max+' selecionadas':count+' selecionadas';});}
      form.append(wrapper);
      return control;
    };
    const level = Number(sheet.identity?.level ?? sheet.level) || 1;
    if (system === 'dnd5e') {
      const className = sheet.identity?.characterClass || sheet.className || '';
      const classKey=normalized(className).replace(/\s*\([^)]*\)/g,'').trim(),aliases={bardo:'bard',clerigo:'cleric',cleriga:'cleric',druida:'druid',paladino:'paladin',paladina:'paladin',patrulheiro:'ranger',patrulheira:'ranger',feiticeiro:'sorcerer',feiticeira:'sorcerer',bruxo:'warlock',bruxa:'warlock',mago:'wizard',maga:'wizard',guerreiro:'fighter',ladino:'rogue'},key=aliases[classKey]||classKey;
      const prepared={bard:[4,5,6,7,9,10,11,12,14,15,16,16,17,17,18,19,20,21,22,22],cleric:[4,5,6,7,9,10,11,12,14,15,16,16,17,17,18,19,20,21,22,22],druid:[4,5,6,7,9,10,11,12,14,15,16,16,17,17,18,19,20,21,22,22],paladin:[2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,13,13,14,14],ranger:[2,3,4,5,6,6,7,7,9,9,10,10,11,11,12,12,13,13,14,14],sorcerer:[2,4,6,7,9,10,11,12,14,15,16,16,17,17,18,19,20,21,22,22],warlock:[2,3,4,5,6,7,8,9,10,10,11,11,12,12,13,13,14,14,15,15],wizard:[4,5,6,7,9,10,11,12,14,15,16,16,17,17,18,19,20,21,22,22]},cantripTable={bard:[[1,2],[4,3],[10,4]],cleric:[[1,3],[4,4],[10,5]],druid:[[1,2],[4,3],[10,4]],sorcerer:[[1,4],[4,5],[10,6]],warlock:[[1,2],[4,3],[10,4]],wizard:[[1,3],[4,4],[10,5]]},next=level+1,spellProgression=prepared[key],previousPrepared=spellProgression?.[level-1]||0,preparedNow=spellProgression?.[next-1]||0,spellAllowance=key==='wizard'?2:Math.max(0,preparedNow-previousPrepared),cantripAllowance=(cantripTable[key]||[]).find(([unlock])=>unlock===next)?.[1]||0,maxCircle=key==='paladin'||key==='ranger'?Math.min(5,Math.max(1,Math.floor((next-1)/4)+1)):key==='warlock'?Math.min(9,Math.floor((next+1)/2)):Math.min(9,Math.floor((next+1)/2));
      const classSpellCatalog=(window.SCRYBA_DND5E_SPELLS||[]).filter(spell=>(Array.isArray(spell.classes)?spell.classes:String(spell.classes||'').split(/[,;|]/)).some(name=>{const classValue=normalized(name).replace(/[-\s]/g,'');return(aliases[classValue]||classValue)===key;})),hasCircleData=classSpellCatalog.some(spell=>Number(spell.level)>0),spellOptions=classSpellCatalog.filter(spell=>hasCircleData?Number(spell.level)>0&&Number(spell.level)<=maxCircle:Number(spell.level)===0).filter(spell=>{const prior=new Set([...(sheet.spellsKnown||[]),...(sheet.spellsPrepared||[]),...(sheet.advancementHistory||[]).flatMap(entry=>[...(entry.spells||[]),...(entry.cantrips||[])])].map(item=>typeof item==='string'?item:item.name));return!prior.has(spell.name);}).map(spell=>({value:spell.name,label:spell.name+(Number(spell.level)>0?' Â· '+spell.level+'Âº cÃ­rculo':' Â· magia da classe')}));
      const cantripOptions=hasCircleData?classSpellCatalog.filter(spell=>Number(spell.level)===0).map(spell=>({value:spell.name,label:spell.name})):[];
      addField('heading', 'NÃ­vel ' + level + ' â†’ ' + next+' Â· '+className, 'heading');
      const hpInput = addField('hpGain', 'PV ganhos neste nÃ­vel', 'number'); hpInput.required = true;
      const fixedHp = ({barbaro:7,guerreiro:6,paladino:6,patrulheiro:6,feiticeiro:4,mago:4}[normalized(className)]) ?? 5;
      hpInput.value = Math.max(1, fixedHp + Math.floor(((Number(sheet.stats?.constitution) || 10) - 10) / 2));
      if (['bard','cleric','druid','fighter','monk','paladin','ranger','rogue','sorcerer','warlock','wizard'].includes(key)) addField('features', 'CaracterÃ­sticas de classe liberadas no nÃ­vel '+next, 'textarea', [], 'Registre apenas caracterÃ­sticas listadas para este nÃ­vel na classe e subclasse.');
      if (next === 3) addField('subclass', 'Subclasse escolhida').required = true;
      const asi = [4,8,12,16,19].concat(key==='fighter'?[6,14]:[],key==='rogue'?[10]:[]);
      if (asi.includes(next)) { addField('asiChoice','BenefÃ­cio do Aumento de Atributo','select',[{value:'ability',label:'Aumentar atributo'},{value:'feat',label:'Escolher talento'}]).required=true;addField('feat', 'Talento escolhido'); addField('ability', 'Atributo aumentado', 'select', [['strength','ForÃ§a'],['dexterity','Destreza'],['constitution','ConstituiÃ§Ã£o'],['intelligence','InteligÃªncia'],['wisdom','Sabedoria'],['charisma','Carisma']].map(([value,label])=>({value,label}))); addField('abilityIncrease', 'Aumento (1 ou 2)', 'number'); }
      if(spellAllowance>0){const spellInput=addField('spells','Magias novas neste nÃ­vel Â· '+spellAllowance,'multiselect',spellOptions,'Escolha exatamente '+spellAllowance+'; cÃ­rculo mÃ¡ximo '+maxCircle+'.');spellInput.dataset.maxSelected=spellAllowance;spellInput.dataset.minSelected=spellAllowance;}
      if(hasCircleData&&cantripAllowance>0){const cantripInput=addField('cantrips','Truques novos neste nÃ­vel Â· '+cantripAllowance,'multiselect',cantripOptions,'Escolha exatamente '+cantripAllowance+' truque(s).');cantripInput.dataset.maxSelected=cantripAllowance;cantripInput.dataset.minSelected=cantripAllowance;}
      if(spellAllowance===0&&cantripAllowance===0)addField('replaceSpell','Magia substituÃ­da (opcional)','select',(sheet.spellsKnown||[]).map(item=>({value:typeof item==='string'?item:item.name,label:typeof item==='string'?item:item.name})));
      addField('notes', 'Outras escolhas do nÃ­vel', 'textarea');
    } else if (system === 'vampire-masquerade') {
      addField('xpEarned', 'XP recebido desde a Ãºltima evoluÃ§Ã£o', 'number');
      addField('traitType', 'Tipo de evoluÃ§Ã£o', 'select', [{value:'attribute',label:'Atributo Â· novo nÃ­vel Ã— 5 XP'},{value:'skill',label:'Habilidade Â· novo nÃ­vel Ã— 3 XP'},{value:'clan',label:'Disciplina de clÃ£ Â· novo nÃ­vel Ã— 5 XP'},{value:'other',label:'Outra Disciplina Â· novo nÃ­vel Ã— 7 XP'},{value:'advantage',label:'Antecedente/Vantagem Â· 3 XP por ponto'},{value:'blood',label:'PotÃªncia de Sangue Â· novo nÃ­vel Ã— 10 XP'}]).required = true;
      addField('trait', 'Nome do traÃ§o a evoluir').required=true;const rating=addField('rating', 'PrÃ³ximo nÃ­vel do traÃ§o', 'number');rating.required=true;rating.max=10;addField('notes', 'Requisitos e notas da crÃ´nica', 'textarea');
    } else { dialog.remove(); return; }
    const actions = document.createElement('div'); actions.className = 'character-advancement-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancelar'; cancel.addEventListener('click',()=>dialog.close());
    const submit = document.createElement('button'); submit.type = 'submit'; submit.className = 'btn btn-primary'; submit.textContent = 'Salvar evoluÃ§Ã£o';
    actions.append(cancel,submit); form.append(actions); dialog.append(form); document.body.append(dialog);
    form.addEventListener('submit', event => {
      event.preventDefault(); const data=Object.fromEntries(new FormData(form));const selected=name=>[...form.querySelectorAll('input[name="'+name+'[]"]:checked')].map(input=>input.value);data.spells=selected('spells');data.cantrips=selected('cantrips');for(const name of ['spells','cantrips']){const control=form.querySelector('.character-advancement-options input[name="'+name+'[]"]')?.closest('.character-advancement-options');if(control){const count=selected(name).length,min=Number(control.dataset.minSelected),max=Number(control.dataset.maxSelected);if(count<min||count>max){alert('Selecione exatamente '+min+' opcoes em '+name+'.');control.querySelector('input')?.focus();return;}}}
      const stamp = new Date().toISOString(); sheet.advancementHistory ||= [];
      if (system === 'dnd5e') {
        const next=level+1,classKey=({bardo:'bard',clerigo:'cleric',cleriga:'cleric',druida:'druid',paladino:'paladin',paladina:'paladin',patrulheiro:'ranger',patrulheira:'ranger',feiticeiro:'sorcerer',feiticeira:'sorcerer',bruxo:'warlock',bruxa:'warlock',mago:'wizard',maga:'wizard',guerreiro:'fighter',ladino:'rogue'}[normalized(sheet.identity?.characterClass||sheet.className).replace(/\s*\([^)]*\)/g,'').trim()]||normalized(sheet.identity?.characterClass||sheet.className)),asiLevels=[4,8,12,16,19,...(classKey==='fighter'?[6,14]:[]),...(classKey==='rogue'?[10]:[])];if(asiLevels.includes(next)&&((data.asiChoice==='feat'&&!data.feat)||(data.asiChoice==='ability'&&(!data.ability||![1,2].includes(Number(data.abilityIncrease)))))){alert('Escolha um talento ou aumente um atributo em 1 ou 2 pontos.');return;}
        if(data.replaceSpell){sheet.spellsKnown=(sheet.spellsKnown||[]).filter(item=>(typeof item==='string'?item:item.name)!==data.replaceSpell);sheet.spellsPrepared=(sheet.spellsPrepared||[]).filter(item=>(typeof item==='string'?item:item.name)!==data.replaceSpell);}
        sheet.identity ||= {};sheet.identity.level=next;sheet.level=next;sheet.combat ||= {};sheet.combat.proficiencyBonus=2+Math.floor((next-1)/4);sheet.proficiencyBonus=sheet.combat.proficiencyBonus;sheet.combat.hpMax=(Number(sheet.combat.hpMax ?? sheet.hpMax)||0)+Math.max(1,Number(data.hpGain)||1);sheet.hpMax=sheet.combat.hpMax;
        if(data.subclass)sheet.identity.subclass=data.subclass;if(data.asiChoice==='feat'&&data.feat){sheet.feats ||= [];sheet.feats.push(data.feat);}if(data.asiChoice==='ability'&&data.ability){sheet.stats ||= {};sheet.stats[data.ability]=(Number(sheet.stats[data.ability])||10)+Math.min(2,Number(data.abilityIncrease));}
        sheet.spellsKnown ||= [];sheet.spellsPrepared ||= [];for(const [list,names,details] of [['spellsKnown',data.spells,'Magia adicionada no nÃ­vel '+next],['spellsKnown',data.cantrips,'Truque adicionado no nÃ­vel '+next],['spellsPrepared',data.spells,'Preparada desde o nÃ­vel '+next]])for(const name of names||[])if(!sheet[list].some(item=>(typeof item==='string'?item:item.name)===name))sheet[list].push({name,details});
        if(data.features){sheet.classFeatures=String(sheet.classFeatures||'');sheet.classFeatures+=(sheet.classFeatures?'\\n':'')+'NÃ­vel '+next+': '+data.features;}sheet.advancementHistory.push({level:next,at:stamp,features:data.features||'',feat:data.feat||'',spells:data.spells,cantrips:data.cantrips,notes:data.notes||''});
      } else {
        const rank=Number(data.rating),factor={attribute:5,skill:3,clan:5,other:7,advantage:3,blood:10}[data.traitType]||0,trait=String(data.trait||'').trim();let currentRating=0;
        if(data.traitType==='attribute'){for(const group of Object.values(sheet.attributes||{}))if(Object.hasOwn(group,trait))currentRating=Number(group[trait])||0;}else if(data.traitType==='skill')currentRating=Number(sheet.abilities?.[trait])||0;else if(['clan','other'].includes(data.traitType))currentRating=Number(sheet.disciplines?.find(item=>item.name===trait)?.rating)||0;else if(data.traitType==='advantage')currentRating=Number(sheet.backgrounds?.find(item=>item.name===trait)?.rating)||0;else currentRating=Number(sheet.stats?.bloodPotency)||0;
        if(!trait||!Number.isInteger(rank)||rank<1||rank>(data.traitType==="blood"?10:5)||rank!==currentRating+1){alert('O novo nÃ­vel deve ser exatamente o prÃ³ximo ponto do traÃ§o (atual '+currentRating+', prÃ³ximo '+(currentRating+1)+').');return;}
        const totalExperience=(Number(sheet.experience)||0)+Math.max(0,Number(data.xpEarned)||0),cost=rank*factor;if(totalExperience<cost){alert('XP insuficiente. A evoluÃ§Ã£o custa '+cost+' XP e o personagem tem '+totalExperience+' XP.');return;}sheet.experience=totalExperience-cost;
        if(data.traitType==='attribute'){for(const group of Object.values(sheet.attributes||{}))if(Object.hasOwn(group,trait))group[trait]=rank;}else if(['clan','other'].includes(data.traitType)){sheet.disciplines ||= [];const item=sheet.disciplines.find(entry=>entry.name===trait);if(item)item.rating=rank;else sheet.disciplines.push({name:trait,rating:rank,details:''});}else if(data.traitType==='skill'){sheet.abilities ||= {};sheet.abilities[trait]=rank;}else if(data.traitType==='advantage'){sheet.backgrounds ||= [];const item=sheet.backgrounds.find(entry=>entry.name===trait);if(item)item.rating=rank;else sheet.backgrounds.push({name:trait,rating:rank,details:''});}else sheet.stats.bloodPotency=rank;
        sheet.advancementHistory.push({at:stamp,type:data.traitType,trait,rating:rank,cost,notes:data.notes||''});
      }
      const lastAdvancement=sheet.advancementHistory?.at(-1);
      if(lastAdvancement){
        const changes=[];
        const compare=(before,after,path=[])=>{
          if(path.length===1&&path[0]==='advancementHistory')return;
          const beforeObject=before&&typeof before==='object'&&!Array.isArray(before),afterObject=after&&typeof after==='object'&&!Array.isArray(after);
          if(beforeObject&&afterObject){for(const key of new Set([...Object.keys(before),...Object.keys(after)]))compare(before[key],after[key],[...path,key]);return;}
          if(JSON.stringify(before)!==JSON.stringify(after))changes.push({path,beforeExists:before!==undefined,before:structuredClone(before),afterExists:after!==undefined,after:structuredClone(after)});
        };
        compare(sheetBeforeEvolution,sheet);
        const progress=value=>system==='vampire-masquerade'?String(value.experience??'')+' XP Â· '+(value.advancementHistory?.length||0):String(value.identity?.level||value.level||'');
        lastAdvancement.shareDelta={type:'scryba-character-evolution',version:1,id:crypto.randomUUID(),systemId:system,characterName:character.name,fromProgress:progress(sheetBeforeEvolution),toProgress:progress(sheet),advancement:structuredClone(lastAdvancement),changes};
      }
      character.updatedAt=stamp;window.appState.updateActiveProject({characters:project.characters});dialog.close();dialog.remove();this.renderGallery();
    });
    dialog.addEventListener('close',()=>{dialog.querySelectorAll('.sheet-help-button').forEach(button=>{const tip=button._sheetHelpTooltip;if(tip?.matches(':popover-open'))tip.hidePopover();tip?.remove();});dialog.remove();},{once:true});dialog.showModal();
  }

  advancementLimit(character, project = window.appState.getActiveProject()) {
    const system = project?.type === 'rpg' ? project.systemId : character.systemId;
    const sheet = character.sheets?.[system] || character.sheet || {};
    if (system === 'dnd5e') return Number(sheet.identity?.level ?? sheet.level) >= 20;
    ;
    ;
    return false;
  }

  renderGallery() {
    if (!this.galleryEl) return;
    const proj = window.appState.getActiveProject();
    if (this.btnRandomNpc) this.btnRandomNpc.hidden = proj?.type !== 'rpg';
    this.updateGalleryMenuState();
    this.updateSortingMenuState();

    if (!proj || !proj.characters || proj.characters.length === 0) {
      this.galleryEl.innerHTML = `
        <div class="chars-empty-state">
          <div class="empty-icon">${iconSvg('users')}</div>
          <h3>Nenhum personagem cadastrado</h3>
          <p>Clique em "+ Novo Personagem" para criar sua primeira ficha.</p>
        </div>
      `;
      return;
    }

    if (this.ensureCharacterCreationOrder(proj)) {
      window.appState.updateActiveProject({ characters: proj.characters });
    }

    let chars = proj.characters.slice();
    if (this.currentFilter === 'pj') {
      chars = chars.filter(c => c.subType === 'pj');
    } else if (this.currentFilter === 'npc') {
      chars = chars.filter(c => c.subType === 'npc');
    }
    chars.sort((a, b) => {
      let comparison;
      if (this.sortMode === 'name') {
        comparison = String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR', {
          sensitivity: 'base',
          numeric: true
        });
      } else {
        comparison = a.createdOrder - b.createdOrder;
      }
      return comparison * this.sortDirection;
    });

    if (chars.length === 0) {
      this.galleryEl.innerHTML = `
        <div class="chars-empty-state">
          <div class="empty-icon">${iconSvg('search')}</div>
          <p>Nenhum personagem nesta categoria.</p>
        </div>
      `;
      return;
    }

    this.galleryEl.innerHTML = chars.map(char => {
      // Capa: imagem ou placeholder vetorial
      const coverHtml = char.imageSrc
        ? `<img src="${escapeHtml(char.imageSrc)}" alt="${escapeHtml(char.name)}"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'">
           <div class="char-portrait-placeholder" style="display:none;">
             ${iconSvg('user', 'emoji-fallback')}
           </div>`
        : `<div class="char-portrait-placeholder">
             ${iconSvg('user', 'emoji-fallback')}
           </div>`;

      // Badge de tipo
      let badge = '';
      if (char.type === 'rpg') {
        badge = char.subType === 'pj'
          ? `<span class="char-portrait-badge badge-pj">PJ</span>`
          : `<span class="char-portrait-badge badge-npc">NPC</span>`;
      } else {
        badge = `<span class="char-portrait-badge badge-narrative">Narrativa</span>`;
      }
      const evolutionLimited = proj.type === 'rpg' && this.advancementLimit(char, proj);

      return `
        <div class="char-portrait-card" data-id="${escapeHtml(char.id)}" title="${escapeHtml(char.name)}">
          <div class="char-card-menu-anchor">
            <button type="button" class="char-menu-trigger char-card-menu-trigger" aria-label="OpÃ§Ãµes de ${escapeHtml(char.name)}" aria-haspopup="true" aria-expanded="false">â‹®</button>
            <div class="char-context-menu char-card-context-menu" role="menu" hidden>
              <button type="button" class="char-menu-item" data-action="edit" role="menuitem">Editar</button>
              <button type="button" class="char-menu-item" data-action="duplicate" role="menuitem">Duplicar</button>
              <button type="button" class="char-menu-item" data-action="copy" role="menuitem">Copiar</button>
              <button type="button" class="char-menu-item char-menu-item-danger" data-action="delete" role="menuitem">Deletar</button>
            </div>
          </div>
          <div class="char-portrait-cover">
            ${coverHtml}
            ${badge}
            ${proj.type === 'rpg' ? `<button type="button" class="char-level-up-button" data-level-up="${escapeHtml(char.id)}" ${evolutionLimited ? 'disabled title="Limite de evoluÃ§Ã£o atingido" aria-label="Limite de evoluÃ§Ã£o atingido"' : `title="Evoluir personagem" aria-label="Evoluir personagem ${escapeHtml(char.name)}"`}><span class="char-level-up-icon" aria-hidden="true"></span></button>` : ""}
          </div>
          <div class="char-portrait-info">
            <div class="char-portrait-name">${escapeHtml(char.name)}</div>
            ${char.role ? `<div class="char-portrait-role">${escapeHtml(char.role)}</div>` : ''}
            ${proj.type === 'rpg' && char.sheets?.[proj.systemId]?.advancementHistory?.at(-1)?.shareDelta ? `<button type="button" class="btn btn-ghost char-share-evolution-button" data-share-evolution="${escapeHtml(char.id)}">Compartilhar evolucao</button>` : ''}
          </div>
        </div>
      `;
    }).join('');


    this.galleryEl.querySelectorAll('.char-portrait-card').forEach(card => {
      card.tabIndex = 0;
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', `Ficha de ${card.title}. Pressione Enter para abrir.`);
    });
  }
}

function escapeHtml(str) {
  if (str === undefined || str === null) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

window.CharactersModule = CharactersModule;
