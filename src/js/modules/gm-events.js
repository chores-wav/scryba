(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const uid = () => globalThis.crypto?.randomUUID?.() || `event-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const pools = {
    combat: {
      titles:['Emboscada no caminho','Invasores no perímetro','A presa encurralada','Uma patrulha inesperada','O guardião desperta'],
      openings:['Um sinal combinado anuncia a chegada de hostis.','Os adversários tentam separar o grupo antes do primeiro golpe.','A ameaça surge quando o grupo atravessa um ponto estreito.'],
      triggers:['Um personagem cruza a linha de visão.','O grupo toca no objeto protegido.','Um adversário percebe que foi descoberto.'],
      twists:['O terreno começa a ceder durante o confronto.','Um terceiro grupo se aproxima, atraído pelo barulho.','Um dos adversários prefere negociar quando fica ferido.'],
      stakes:['Impedir que a ameaça alcance alguém vulnerável.','Proteger uma passagem ou objeto importante.','Descobrir por que o grupo foi escolhido como alvo.'],
      rewards:['Equipamento recuperável e uma pista sobre quem organizou o ataque.','Um caminho seguro, caso os personagens controlem o local.','A confiança de alguém que observava o confronto.']
    },
    exploration: {
      titles:['Rastro fora da trilha','Passagem recém-aberta','Vestígios no local','O marco esquecido','Sinais de uma rota perigosa'],
      openings:['Há sinais recentes que não aparecem nos mapas do grupo.','Uma mudança no ambiente revela uma passagem oculta.','O percurso apresenta marcas de uma expedição anterior.'],
      triggers:['A trilha se divide em dois caminhos.','Uma alteração súbita torna o caminho de volta difícil.','Um detalhe no cenário combina com uma pista anterior.'],
      twists:['O caminho mais rápido exige abandonar parte do equipamento.','Os sinais foram deixados para atrair curiosos.','Uma criatura ou viajante acompanha o grupo à distância.'],
      stakes:['Escolher entre rapidez e segurança.','Encontrar quem deixou os vestígios antes que o rastro desapareça.','Evitar que a expedição fique sem uma rota de retorno.'],
      rewards:['Um atalho, um recurso útil ou uma nova pista.','Um ponto protegido para descansar e planejar.','Um mapa incompleto com locais ainda desconhecidos.']
    },
    social: {
      titles:['A proposta com ressalvas','Uma audiência tensa','O favor cobrado','A conversa interrompida','O acordo em terreno neutro'],
      openings:['Uma pessoa influente oferece ajuda com condições pouco claras.','Duas partes esperam que os personagens escolham um lado.','Um pedido urgente chega acompanhado de uma versão conveniente dos fatos.'],
      triggers:['Alguém exige uma resposta antes do fim da conversa.','Uma testemunha contradiz publicamente a versão apresentada.','Um personagem reconhece um símbolo ou nome da situação.'],
      twists:['A pessoa que parece antagonista está protegendo alguém.','O acordo é legítimo, mas um intermediário esconde uma cláusula.','As partes têm o mesmo objetivo e discordam sobre o custo.'],
      stakes:['Ganhar a cooperação sem assumir uma dívida perigosa.','Descobrir quem está omitindo uma informação decisiva.','Evitar que o impasse se transforme em confronto.'],
      rewards:['Acesso, informação ou apoio de uma facção.','Um contato disposto a ajudar em outra ocasião.','Um acordo que muda a posição de alguém importante.']
    },
    hazard: {
      titles:['O ambiente reage','Perigo em movimento','O chão não é seguro','Uma ameaça à distância','A estrutura cede'],
      openings:['O local muda de forma e ameaça bloquear a rota do grupo.','Um perigo ambiental começa a avançar sem dar tempo para descanso.','O espaço parece seguro até o grupo depender dele.'],
      triggers:['Uma superfície ou estrutura recebe peso demais.','O grupo demora para atravessar o local.','Uma fonte de energia ou magia é perturbada.'],
      twists:['A rota mais segura exige que alguém fique para trás por alguns instantes.','O perigo também pode ser usado contra os perseguidores.','O obstáculo esconde algo que o grupo veio procurar.'],
      stakes:['Atravessar sem perder recursos ou separar o grupo.','Evitar ferimentos e proteger itens frágeis.','Decidir se vale a pena explorar o perigo em vez de contorná-lo.'],
      rewards:['Um recurso preservado ou uma rota alternativa.','Acesso a uma área antes bloqueada.','Uma vantagem concreta para o próximo desafio.']
    },
    mystery: {
      titles:['A pista que não deveria existir','Depoimentos incompatíveis','O detalhe deslocado','Uma mensagem incompleta','O desaparecimento recente'],
      openings:['Um detalhe pequeno contradiz tudo que o grupo acreditava.','Uma pessoa desaparece deixando para trás algo cuidadosamente escondido.','Duas pistas confiáveis apontam para conclusões diferentes.'],
      triggers:['O grupo compara objetos encontrados em momentos distintos.','Uma testemunha reconhece algo que deveria ser secreto.','Uma busca revela uma marca recente sob algo antigo.'],
      twists:['A pista foi plantada por alguém que também tenta ajudar.','A resposta está correta, mas a ordem dos acontecimentos foi invertida.','O responsável quer ser encontrado, porém escolheu um mensageiro perigoso.'],
      stakes:['Resolver o enigma antes que a evidência seja removida.','Descobrir quem se beneficia da versão mais convincente.','Proteger uma testemunha sem comprometer a investigação.'],
      rewards:['Uma ligação entre duas tramas ou pessoas.','Uma evidência verificável e uma nova direção.','Informação que muda a interpretação de um acontecimento anterior.']
    }
  };
  const environments = {
    any:['um lugar de passagem','um assentamento movimentado','um local abandonado','uma região isolada'],
    road:['uma estrada antiga','uma ponte de passagem','um posto de descanso'],
    forest:['uma clareira fechada','uma trilha coberta por raízes','a margem de um riacho'],
    ruins:['as ruínas de uma construção','um salão parcialmente soterrado','um corredor com inscrições'],
    underground:['uma galeria subterrânea','um túnel estreito','uma câmara sem saída aparente'],
    urban:['um mercado cheio','um beco entre oficinas','uma praça após o anoitecer'],
    coast:['um cais sob neblina','uma praia rochosa','um barco ancorado'],
    mountain:['uma passagem elevada','um abrigo de montanha','uma encosta instável']
  };
  const environmentLabels = {any:'Qualquer ambiente',road:'Estrada',forest:'Floresta',ruins:'Ruínas',underground:'Subterrâneo',urban:'Urbano',coast:'Costa',mountain:'Montanha'};
  const categories = {random:'Aleatório',combat:'Combate',exploration:'Exploração',social:'Interação',hazard:'Perigo',mystery:'Mistério'};
  const label = (key, map) => map[key] || key;
  const partyLevel = project => {
    const levels = (project.characters || []).filter(character => character.characterType !== 'npc').map(character => Number(character.sheets?.dnd5e?.identity?.level || character.sheets?.[character.sheetSystem]?.identity?.level)).filter(value => value > 0);
    return levels.length ? Math.max(1, Math.round(levels.reduce((a,b)=>a+b,0) / levels.length)) : 3;
  };
  const create = (options, project) => {
    let category = options.category || 'random';
    if (category === 'random') category = pick(['combat','exploration','social','hazard','mystery']);
    const template = pools[category] || pools.exploration;
    const environment = pick(environments[options.environment] || environments.any);
    const intensity = options.intensity || 'moderate';
    const event = {
      id: uid(), createdAt: new Date().toISOString(), category, categoryLabel: label(category, categories),
      environment: label(options.environment || 'any', environmentLabels),
      intensity: ({low:'Leve',moderate:'Moderada',high:'Intensa'})[intensity] || 'Moderada',
      title: pick(template.titles), location: environment,
      opening: pick(template.openings), trigger: pick(template.triggers), complication: pick(template.twists),
      stakes: pick(template.stakes), reward: pick(template.rewards),
      prompt: String(options.prompt || '').trim(), monsterIds: []
    };
    if (category === 'combat' && (project?.systemId || project?.metadata?.systemId) === 'dnd5e') {
      const catalog = globalThis.SCRYBA_BESTIARY_DATA || [];
      const level = partyLevel(project), multiplier = intensity === 'low' ? 0.5 : intensity === 'high' ? 1.5 : 1;
      const count = intensity === 'high' ? 2 + Math.floor(Math.random()*2) : intensity === 'low' ? 1 : 1 + Math.floor(Math.random()*2);
      const maxCr = Math.max(0.125, level * multiplier / count);
      let options = catalog.filter(creature => Number(creature.challengeRating) <= maxCr && (creature.actions?.length || creature.specialAbilities?.length));
      if (!options.length) options = catalog.filter(creature => Number(creature.challengeRating) <= Math.max(0.25, level) && (creature.actions?.length || creature.specialAbilities?.length));
      const selected = [];
      for (let index = 0; index < count && options.length; index++) selected.push(pick(options));
      event.monsterIds = selected.map(creature => creature.id);
      event.partyLevel = level;
      event.challengeNote = `Seleção inicial para nível médio ${level}; ND total aproximado ${selected.reduce((sum, creature) => sum + (Number(creature.challengeRating)||0), 0).toLocaleString('pt-BR')}. Ajuste à composição e aos recursos do grupo.`;
    }
    return event;
  };
  const creatureFor = id => (globalThis.SCRYBA_BESTIARY_DATA || []).find(item => item.id === id);
  const render = (events = [], scenes = [], project = {}) => {
    const recent = [...events].reverse();
    const eventCards = recent.map(event => {
      const creatures = (event.monsterIds || []).map(creatureFor).filter(Boolean);
      const sceneOptions = scenes.map(scene => `<option value="${esc(scene.id)}">${esc(scene.name || 'Cena')}</option>`).join('');
      return `<article class="gm-event-card" data-event-card="${esc(event.id)}"><header><div><span class="gm-event-kicker">${esc(event.categoryLabel)} · ${esc(event.intensity)}${event.environment ? ` · ${esc(event.environment)}` : ''}</span><input class="gm-event-title" data-event-field="${esc(event.id)}.title" value="${esc(event.title)}" aria-label="Nome do evento"></div><button type="button" data-event-delete="${esc(event.id)}" aria-label="Remover evento">×</button></header><label class="gm-event-field">Local sugerido<input data-event-field="${esc(event.id)}.location" value="${esc(event.location)}"></label><div class="gm-event-beats"><p><b>Situação</b>${esc(event.opening)}</p><p><b>Gatilho</b>${esc(event.trigger)}</p><p><b>Complicação</b>${esc(event.complication)}</p><p><b>O que está em jogo</b>${esc(event.stakes)}</p><p><b>Possível consequência</b>${esc(event.reward)}</p>${event.prompt ? `<p><b>Seu tema</b>${esc(event.prompt)}</p>` : ''}</div>${creatures.length ? `<section class="gm-event-creatures"><h3>Ameaças sugeridas · D&D 2024</h3><div>${creatures.map(creature => `<span>${esc(creature.name)} <small>ND ${esc(creature.challengeRating)} · ${esc(creature.hitPoints)} PV · CA ${esc(creature.armorClass)}</small></span>`).join('')}</div><p>${esc(event.challengeNote || '')}</p></section>` : ''}<footer>${scenes.length ? `<label>Cena<select data-event-scene="${esc(event.id)}">${sceneOptions}</select></label>` : '<span>Uma cena será criada ao adicionar.</span>'}<button type="button" class="gm-subtle-button" data-event-add="${esc(event.id)}">Adicionar à cena</button>${creatures.length ? `<button type="button" class="gm-event-primary" data-event-combat="${esc(event.id)}">Adicionar à cena e combate</button>` : ''}</footer></article>`;
    }).join('');
    const system = project.systemId || project.metadata?.systemId || 'RPG';
    return `<section class="gm-event-builder"><section class="gm-event-controls gm-card"><div class="gm-section-heading"><div><h2>Construtor de eventos</h2><p>Gere situações com ganchos, complicações e consequências para improvisar na mesa.</p></div></div><div class="gm-event-options"><label>Tipo de evento<select data-event-option="category">${Object.entries(categories).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label><label>Ambiente<select data-event-option="environment">${Object.entries(environmentLabels).map(([key,name])=>`<option value="${key}">${name}</option>`).join('')}</select></label><label>Intensidade<select data-event-option="intensity"><option value="low">Leve</option><option value="moderate" selected>Moderada</option><option value="high">Intensa</option></select></label><label class="gm-event-prompt">Tema opcional<input data-event-option="prompt" placeholder="Ex.: uma dívida antiga, festival, ruínas élficas"></label><button type="button" class="gm-event-primary" data-event-generate>Gerar evento</button></div>${system === 'dnd5e' ? '<p class="gm-event-note">Em eventos de combate, as criaturas vêm do bestiário D&D 2024 instalado. A dificuldade é uma estimativa inicial baseada no nível médio das fichas da campanha.</p>' : '<p class="gm-event-note">Os eventos são narrativos e independentes do sistema; adapte testes, custos e consequências às regras da campanha.</p>'}</section><section class="gm-event-results"><div class="gm-section-heading"><div><h2>Eventos gerados</h2><p>Edite o título ou local e adicione o resultado à cena atual.</p></div><span>${events.length} ${events.length === 1 ? 'evento' : 'eventos'}</span></div>${eventCards || '<p class="gm-empty">Ainda não há eventos. Escolha os parâmetros e gere o primeiro encontro.</p>'}</section></section>`;
  };
  globalThis.ScrybaEventBuilder = { create, render, creatureFor, categories, toNpc(entry, name = entry.name) {
    return { id: uid(), name, characterType: 'npc', role: `${entry.source} · ND ${entry.challengeRating ?? '—'}`, sheetSystem: 'dnd5e', imageSrc: null, bestiaryEntryId: entry.id, bestiaryReference: structuredClone(entry), sheets: { dnd5e: { identity: { name, characterClass: entry.creatureType || 'Monstro', level: entry.challengeRating ?? '—' }, stats: { speed: entry.speed, abilityScores: structuredClone(entry.abilityScores), senses: structuredClone(entry.senses) }, combat: { armorClass: entry.armorClass, hpCurrent: entry.hitPoints, hpMax: entry.hitPoints, hpTemp: 0, initiative: entry.initiative ?? 0 }, savingThrows: structuredClone(entry.savingThrows), skills: structuredClone(entry.skills), resistances: structuredClone(entry.damageResistances), immunities: structuredClone(entry.damageImmunities), conditionImmunities: structuredClone(entry.conditionImmunities), languages: entry.languages, features: structuredClone(entry.specialAbilities), actions: structuredClone(entry.actions), bonusActions: structuredClone(entry.bonusActions), reactions: structuredClone(entry.reactions), legendaryActions: structuredClone(entry.legendaryActions), attacks: entry.actionsText } } };
  } };
})();
