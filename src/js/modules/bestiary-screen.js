(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  const catalog = () => Array.isArray(window.SCRYBA_BESTIARY_DATA) ? window.SCRYBA_BESTIARY_DATA : [];
  const number = value => Number.isFinite(Number(value)) ? Number(value) : null;
  const cr = value => value == null ? '—' : Number(value) === 0 ? '0' : Number(value) < 1 ? `1/${Math.round(1 / Number(value))}` : String(value);
  const glyph = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 43 14.5v19L24 44 5 33.5v-19L24 4Z"/><path d="m24 4 5.5 15.5L43 14.5M5 14.5l13.5 5L24 4m0 40V28m0 0 19-13.5M24 28 5 14.5m13.5 5L24 28l5.5-8.5"/></svg>`;
  const textList = value => Array.isArray(value) ? value.filter(Boolean).join(' · ') : value && typeof value === 'object' ? Object.entries(value).map(([key,item]) => `${({darkvision:'visão no escuro',blindsight:'percepção às cegas',tremorsense:'percepção sísmica',truesight:'visão verdadeira',passive_perception:'percepção passiva'})[key] || key}: ${item}`).join(' · ') : String(value || '—');
  const section = (title, rows, className = '') => {
    if (!Array.isArray(rows) || !rows.length) return '';
    return `<section class="be-section ${className}"><h3>${esc(title)}</h3><div>${rows.map(row => `<article><strong>${esc(row.name || '')}</strong><p>${esc(row.desc || row.description || '')}</p></article>`).join('')}</div></section>`;
  };
  const abilityAbbr = ['FOR','DES','CON','INT','SAB','CAR'];
  const stat = (label, value, detail = '') => `<div class="be-stat"><span>${esc(label)}</span><strong>${esc(value ?? '—')}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`;
  const map = (data, prefix = '') => Object.entries(data || {}).map(([key,value]) => `${prefix}${key} ${Number(value) >= 0 ? '+' : ''}${value}`).join(' · ') || '—';

  function card(entry) {
    const type = entry.creatureType || 'Criatura';
    const action = entry.actions?.[0];
    return `<article class="be-card"><button class="be-art" type="button" data-bestiary-open="${esc(entry.id)}" aria-label="Abrir ficha de ${esc(entry.name)}">${glyph}<span class="be-art-glow"></span><span class="be-art-type">${esc(type)}</span><span class="be-art-cr">ND <b>${esc(cr(entry.challengeRating))}</b></span></button><div class="be-card-body"><div class="be-card-heading"><div><span class="be-eyebrow">${esc(entry.size)} · ${esc(entry.alignment || 'alinhamento não especificado')}</span><h2>${esc(entry.name)}</h2>${normalize(entry.nameEn)!==normalize(entry.name)?`<small>${esc(entry.nameEn)}</small>`:''}</div><span class="be-source-mark" title="System Reference Document 5.2.1">5.2</span></div><div class="be-key-stats">${stat('Classe de Armadura',entry.armorClass)}${stat('Pontos de Vida',entry.hitPoints,entry.hitDice)}${stat('Iniciativa',entry.initiative >= 0 ? `+${entry.initiative}` : entry.initiative)}${stat('Experiência',entry.experience?.toLocaleString('pt-BR'))}</div><div class="be-card-meta"><span>${esc(entry.speed || 'Deslocamento não especificado')}</span><span>${esc(entry.languages || 'Sem idiomas')}</span></div>${action?`<p class="be-action-preview"><b>${esc(action.name)}.</b> ${esc(action.desc.slice(0,185))}${action.desc.length>185?'…':''}</p>`:''}<div class="be-card-actions"><button type="button" class="button button-secondary" data-bestiary-open="${esc(entry.id)}">Ficha completa</button><button type="button" class="button button-primary" data-bestiary-add="${esc(entry.id)}">Adicionar à cena</button></div></div></article>`;
  }

  function mount(target, { project, scenes = [], onAddToScene } = {}) {
    if (!target) return { dispose() {} };
    const controller = new AbortController();
    const projectSystem = String(project?.systemId || project?.metadata?.systemId || project?.system || project?.metadata?.system || '');
    if (!/dnd5e|d&d/i.test(projectSystem)) {
      target.innerHTML = '<section class="bestiary-screen"><div class="be-empty"><strong>Bestiário D&D 2024</strong><span>Abra uma campanha D&D para consultar e incluir criaturas.</span></div></section>';
      return { dispose() { controller.abort(); target.replaceChildren(); } };
    }
    const rows = catalog().filter(entry => entry.sourceId === 'srd-5.2.1');
    const types = [...new Set(rows.map(entry => entry.creatureType).filter(Boolean))].sort((a,b) => a.localeCompare(b,'pt-BR'));
    const typeOptions = types.map(type => `<option value="${esc(type)}">${esc(type)}</option>`).join('');
    const challengeOptions = [...new Set(rows.map(entry => Number(entry.challengeRating)).filter(Number.isFinite))].sort((a,b)=>a-b).map(value=>`<option value="${value}">ND ${esc(cr(value))}</option>`).join('');
    const sceneOptions = scenes.map(scene => `<option value="${esc(scene.id)}">${esc(scene.name || 'Cena')} · ${scene.status === 'completed' ? 'Finalizada' : 'Em andamento'}</option>`).join('');
    let visibleLimit = 48;
    target.innerHTML = `<section class="bestiary-screen"><header class="be-header"><div><span class="be-eyebrow">BESTIÁRIO TÁTICO · D&D 2024</span><h1>Bestiário</h1><p>Fichas completas, prontas para consulta ou entrada na cena.</p></div><div class="be-total"><strong>${rows.length}</strong><span>criaturas<br>SRD 5.2.1</span></div></header><div class="be-toolbar"><label class="be-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 5 5"/></svg><input type="search" data-bestiary-query placeholder="Buscar por nome, tipo, habilidade ou idioma" aria-label="Buscar criaturas"></label><label class="be-filter"><span>Tipo</span><select data-bestiary-type><option value="">Todos os tipos</option>${typeOptions}</select></label><label class="be-filter"><span>Nível de Desafio</span><select data-bestiary-cr><option value="">Todos os níveis</option>${challengeOptions}</select></label><label class="be-filter"><span>Ordenar</span><select data-bestiary-sort><option value="name">Nome (A–Z)</option><option value="cr-up">ND crescente</option><option value="cr-down">ND decrescente</option></select></label></div><div class="be-results"><span data-bestiary-results></span><span>Conteúdo disponível offline · atribuição SRD 5.2.1 / CC BY 4.0</span></div><div class="be-grid" data-bestiary-grid></div><footer class="be-attribution">Este produto contém material do <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer">System Reference Document 5.2.1</a> da Wizards of the Coast LLC, disponibilizado sob a licença <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">Creative Commons Attribution 4.0 International</a>. Dados estruturados via <a href="https://www.dnd5eapi.co/" target="_blank" rel="noreferrer">D&D 5e SRD API</a>. Os nomes e textos em português brasileiro são traduções comunitárias.</footer><dialog class="be-dialog" data-bestiary-dialog><button class="be-close" type="button" data-bestiary-close aria-label="Fechar ficha">×</button><div data-bestiary-detail></div></dialog></section>`;
    const grid = target.querySelector('[data-bestiary-grid]');
    const results = target.querySelector('[data-bestiary-results]');
    const render = () => {
      const query = normalize(target.querySelector('[data-bestiary-query]')?.value);
      const type = target.querySelector('[data-bestiary-type]')?.value || '';
      const challenge = target.querySelector('[data-bestiary-cr]')?.value || '';
      const sort = target.querySelector('[data-bestiary-sort]')?.value || 'name';
      const searchable = entry => [entry.name, entry.nameEn, entry.creatureType, entry.size, entry.alignment, entry.actionsText, entry.languages, textList(entry.senses), textList(entry.savingThrows), textList(entry.skills), textList(entry.damageResistances), textList(entry.damageImmunities), textList(entry.conditionImmunities), ...(entry.specialAbilities || []).map(item => `${item.name} ${item.desc}`)].join(' ');
      const filtered = rows.filter(entry => (!type || entry.creatureType === type) && (!challenge || Number(entry.challengeRating) === Number(challenge)) && (!query || normalize(searchable(entry)).includes(query)));
      filtered.sort((a,b) => sort === 'cr-up' ? (Number(a.challengeRating) - Number(b.challengeRating)) || a.name.localeCompare(b.name,'pt-BR') : sort === 'cr-down' ? (Number(b.challengeRating) - Number(a.challengeRating)) || a.name.localeCompare(b.name,'pt-BR') : a.name.localeCompare(b.name,'pt-BR'));
      grid.innerHTML = filtered.slice(0,visibleLimit).map(card).join('') || '<div class="be-empty"><strong>Nenhuma criatura encontrada</strong><span>Experimente outro nome, tipo ou termo de busca.</span></div>';
      if (filtered.length > visibleLimit) grid.insertAdjacentHTML('beforeend',`<button type="button" class="be-load-more" data-bestiary-more>Mostrar mais ${Math.min(48,filtered.length-visibleLimit)} · ${filtered.length-visibleLimit} restantes</button>`);
      results.textContent = `Exibindo ${Math.min(visibleLimit,filtered.length)} de ${filtered.length} ${filtered.length === 1 ? 'criatura' : 'criaturas'}`;
    };
    const showDetails = entry => {
      const dialog = target.querySelector('[data-bestiary-dialog]');
      const abilityCards = abilityAbbr.map(key => stat(key,entry.abilityScores?.[key])).join('');
      const coreStats = [stat('Classe de Armadura',entry.armorClass,entry.armorClassNote),stat('Pontos de Vida',entry.hitPoints,entry.hitDice),stat('Iniciativa',entry.initiative >= 0 ? `+${entry.initiative}` : entry.initiative),stat('Nível de Desafio',cr(entry.challengeRating),`${Number(entry.experience || 0).toLocaleString('pt-BR')} XP`)].join('');
      const saves = map(entry.savingThrows);
      const skills = map(entry.skills);
      const defenses = [entry.damageVulnerabilities?.length && `Vulnerabilidades: ${entry.damageVulnerabilities.join(', ')}`,entry.damageResistances?.length && `Resistências: ${entry.damageResistances.join(', ')}`,entry.damageImmunities?.length && `Imunidades a dano: ${entry.damageImmunities.join(', ')}`,entry.conditionImmunities?.length && `Imunidades a condições: ${entry.conditionImmunities.join(', ')}`].filter(Boolean);
      const sceneControl = scenes.length ? `<label class="be-scene"><span>Cena de destino</span><select data-bestiary-scene>${sceneOptions}</select></label>` : '<p class="be-no-scenes">Ainda não há cenas. Uma será criada ao adicionar esta criatura.</p>';
      const panels = [section('Traços especiais',entry.specialAbilities),section('Ações',entry.actions),section('Ações bônus',entry.bonusActions),section('Reações',entry.reactions),section('Ações lendárias',entry.legendaryActions),section('Formas',entry.forms) ].join('');
      dialog.querySelector('[data-bestiary-detail]').innerHTML = `<article class="be-detail"><header class="be-detail-header"><div><span class="be-eyebrow">SRD 5.2.1 · D&D 2024</span><h2>${esc(entry.name)}</h2><p>${esc(`${entry.size} ${entry.creatureType} · ${entry.alignment}`)}</p></div><span class="be-detail-cr"><small>NÍVEL DE DESAFIO</small><strong>${esc(cr(entry.challengeRating))}</strong><small>${Number(entry.experience || 0).toLocaleString('pt-BR')} XP</small></span></header><div class="be-core-grid">${coreStats}</div><div class="be-ability-grid">${abilityCards}</div><div class="be-detail-columns"><section class="be-facts"><h3>Movimento e sentidos</h3><p><b>Deslocamento</b><span>${esc(entry.speed || '—')}</span></p><p><b>Sentidos</b><span>${esc(textList(entry.senses))}</span></p><p><b>Idiomas</b><span>${esc(entry.languages || '—')}</span></p><p><b>Bônus de proficiência</b><span>${esc(entry.proficiencyBonus ?? '—')}</span></p></section><section class="be-facts"><h3>Proficiências e defesas</h3><p><b>Salvaguardas</b><span>${esc(saves)}</span></p><p><b>Perícias</b><span>${esc(skills)}</span></p><p><b>Defesas especiais</b><span>${esc(defenses.join(' · ') || 'Nenhuma registrada')}</span></p></section></div>${panels}<footer class="be-detail-footer">${sceneControl}<label class="be-quantity"><span>Quantidade</span><input type="number" min="1" max="20" value="1" data-bestiary-quantity></label><button type="button" class="button button-primary" data-bestiary-confirm-add="${esc(entry.id)}">Adicionar à cena</button></footer><p class="be-detail-source">Fonte: System Reference Document 5.2.1 (2024), CC BY 4.0 · <a href="${esc(entry.sourceUrl)}" target="_blank" rel="noreferrer">Ver fonte do bloco</a></p></article>`;
      dialog.showModal();
    };
    target.addEventListener('input', event => { if (event.target.matches('[data-bestiary-query]')) { visibleLimit=48; render(); } }, { signal: controller.signal });
    target.addEventListener('change', event => { if (event.target.matches('[data-bestiary-type],[data-bestiary-cr],[data-bestiary-sort]')) { visibleLimit=48; render(); } }, { signal: controller.signal });
    target.addEventListener('click', event => {
      if (event.target.closest('[data-bestiary-more]')) { visibleLimit+=48; render(); return; }
      const open = event.target.closest('[data-bestiary-open]');
      if (open) { const entry = rows.find(row => row.id === open.dataset.bestiaryOpen); if (entry) showDetails(entry); return; }
      if (event.target.closest('[data-bestiary-close]') || event.target === target.querySelector('[data-bestiary-dialog]')) { target.querySelector('[data-bestiary-dialog]')?.close(); return; }
      const add = event.target.closest('[data-bestiary-add],[data-bestiary-confirm-add]');
      if (!add) return;
      const entry = rows.find(row => row.id === (add.dataset.bestiaryAdd || add.dataset.bestiaryConfirmAdd));
      if (!entry || typeof onAddToScene !== 'function') return;
      if (add.hasAttribute('data-bestiary-add')) { showDetails(entry); return; }
      if (add.disabled) return;
      const resolved = { ...entry, quantity: Math.max(1,Math.min(20,Number(target.querySelector('[data-bestiary-quantity]')?.value)||1)) };
      const sceneId = target.querySelector('[data-bestiary-scene]')?.value || scenes[0]?.id || null;
      add.disabled = true;
      Promise.resolve(onAddToScene(resolved,sceneId)).then(() => target.querySelector('[data-bestiary-dialog]')?.close()).catch(error => { const detail = target.querySelector('[data-bestiary-detail]'); if (detail) detail.insertAdjacentHTML('beforeend',`<p class="be-error">${esc(error?.message || 'Não foi possível adicionar esta criatura.')}</p>`); }).finally(() => { add.disabled = false; });
    }, { signal: controller.signal });
    render();
    return { dispose() { controller.abort(); target.replaceChildren(); } };
  }
  window.ScrybaBestiary = { mount };
})();
