(() => {
  const KEY = 'scryba:dnd-homebrews:v1';
  const TYPES = {
    species: ['Espécie', [['name','Nome'],['creatureType','Tipo de criatura'],['size','Tamanho'],['speed','Deslocamento'],['languages','Idiomas'],['traits','Características e traços (um por linha: nome | descrição)'],['description','Descrição']]],
    class: ['Classe', [['name','Nome'],['hitDie','Dado de Vida'],['primaryAbility','Atributo principal'],['savingThrows','Testes de resistência'],['armorProficiencies','Proficiências em armaduras'],['weaponProficiencies','Proficiências em armas'],['toolProficiencies','Proficiências em ferramentas'],['skillChoices','Perícias disponíveis'],['skillChoiceCount','Quantidade de perícias para escolher'],['startingEquipment','Equipamento inicial e opções'],['features','Características por nível (um por linha: nível | nome | descrição)'],['spellcastingAbility','Atributo de conjuração'],['spellcastingProgression','Progressão de conjuração'],['description','Descrição']]],
    subclass: ['Subclasse', [['name','Nome'],['parentClass','Classe de origem'],['bonusSpells','Magias concedidas'],['features','Características por nível (um por linha: nível | nome | descrição)'],['description','Descrição']]],
    background: ['Antecedente', [['name','Nome'],['abilityChoices','Atributos disponíveis'],['skills','Perícias'],['tools','Ferramentas'],['languages','Idiomas'],['equipment','Equipamento'],['feat','Talento de origem'],['feature','Característica do antecedente'],['description','Descrição']]],
    feat: ['Talento', [['name','Nome'],['category','Categoria'],['prerequisites','Pré-requisitos'],['abilityIncrease','Aumento de atributo'],['effects','Benefícios e escolhas (um por linha: nome | descrição)'],['description','Descrição']]],
    spell: ['Magia', [['name','Nome'],['level','Nível'],['school','Escola'],['castingTime','Tempo de conjuração'],['range','Alcance'],['components','Componentes'],['material','Material'],['duration','Duração'],['concentration','Concentração (sim/não)'],['ritual','Ritual (sim/não)'],['classes','Classes'],['effect','Efeito completo']]],
    item: ['Item', [['name','Nome'],['category','Categoria'],['rarity','Raridade'],['cost','Custo'],['weight','Peso'],['damage','Dano e tipo'],['armorClass','Classe de armadura'],['properties','Propriedades'],['description','Descrição e regras']]]
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const read = () => { try { const value = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(value) ? value.filter(item => item && TYPES[item.type] && item.data && typeof item.data === 'object') : []; } catch { return []; } };
  const write = values => localStorage.setItem(KEY, JSON.stringify(values));
  const list = type => read().filter(item => !type || item.type === type);
  const dialog = document.createElement('dialog'); dialog.className = 'modal homebrew-modal'; dialog.setAttribute('aria-label','Biblioteca global de homebrews D&D');
  document.body.append(dialog);
  const render = (editing = null) => {
    const rows = list().sort((a,b) => a.data.name.localeCompare(b.data.name,'pt-BR'));
    dialog.innerHTML = `<div class="modal-content"><header class="modal-header"><div><span class="audio-page-kicker">D&amp;D 5E · BIBLIOTECA GLOBAL</span><h2>Homebrews</h2></div><button type="button" class="btn-icon" data-hb-close aria-label="Fechar">×</button></header><p>Conteúdo salvo neste dispositivo e disponível em qualquer projeto D&amp;D deste aplicativo.</p><div class="homebrew-library-list">${rows.map(item=>`<article class="homebrew-entry"><div><strong>${esc(item.data.name)}</strong><small>${esc(TYPES[item.type][0])}${item.data.parentClass?` · ${esc(item.data.parentClass)}`:''}</small></div><button type="button" class="btn btn-ghost" data-hb-edit="${esc(item.id)}">Editar</button><button type="button" class="btn btn-ghost" data-hb-delete="${esc(item.id)}">Excluir</button></article>`).join('') || '<p>Nenhum homebrew salvo.</p>'}</div><div class="modal-actions"><button type="button" class="btn btn-primary" data-hb-new>Criar homebrew</button></div><form class="homebrew-editor" ${editing ? '' : 'hidden'}><h3>${editing ? 'Editar homebrew' : 'Novo homebrew'}</h3><label>Tipo<select name="type" required>${Object.entries(TYPES).map(([key,[label]])=>`<option value="${key}" ${editing?.type===key?'selected':''}>${label}</option>`).join('')}</select></label><div class="homebrew-fields"></div><div class="modal-actions"><button class="btn btn-ghost" type="button" data-hb-cancel>Cancelar</button><button class="btn btn-primary" type="submit">Salvar na biblioteca</button></div></form></div>`;
    const form = dialog.querySelector('.homebrew-editor'); const type = form.elements.type; const fields = form.querySelector('.homebrew-fields');
    const paint = () => { const [label, defs] = TYPES[type.value]; fields.innerHTML = `<p>${label}: preencha os campos aplicáveis. Campos de lista aceitam um item por linha; características por nível usam “nível | nome | descrição”.</p>` + defs.map(([key,title])=>`<label>${esc(title)}${['description','traits','features','startingEquipment','effect','effects','equipment','bonusSpells'].includes(key)?`<textarea name="${key}" rows="${key==='description'||key==='effect'?4:3}">${esc(editing?.data?.[key]||'')}</textarea>`:`<input name="${key}" type="${key==='skillChoiceCount'||key==='level'?'number':'text'}" ${key==='skillChoiceCount'||key==='level'?'min="0"':''} value="${esc(editing?.data?.[key]||'')}">`}</label>`).join(''); };
    type.addEventListener('change',()=>{editing=null;paint();});
    if (editing) { form.hidden=false; }
    paint();
    dialog.querySelector('[data-hb-close]').onclick=()=>dialog.close();
    dialog.querySelector('[data-hb-new]').onclick=()=>{ form.hidden=false; form.reset(); editing=null; paint(); form.scrollIntoView({behavior:'smooth',block:'start'}); };
    dialog.querySelector('[data-hb-cancel]').onclick=()=>{form.hidden=true;};
    dialog.querySelectorAll('[data-hb-edit]').forEach(button=>button.onclick=()=>render(read().find(item=>item.id===button.dataset.hbEdit)));
    dialog.querySelectorAll('[data-hb-delete]').forEach(button=>button.onclick=()=>{if(confirm('Excluir este homebrew da biblioteca global?')){write(read().filter(item=>item.id!==button.dataset.hbDelete));render();}});
    form.onsubmit=event=>{event.preventDefault();const data=Object.fromEntries(new FormData(form));data.name=String(data.name||'').trim();if(!data.name){form.elements.name?.focus();return;}const values=read();const record={id:editing?.id||crypto.randomUUID(),type:type.value,data,createdAt:editing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};write([...values.filter(item=>item.id!==record.id),record]);render();form.hidden=true;};
  };
  const open = () => { render(); dialog.showModal(); };
  document.addEventListener('click', event => {if(event.target.closest('#btn-home-homebrew'))open();});
  window.DndHomebrewLibrary = { list, get: id => read().find(item=>item.id===id)||null, open };
})();
