(() => {
  const root = document.getElementById('transmission-root');
  const title = document.getElementById('campaign-title');
  const grid = document.getElementById('scene-grid');
  const modeLabel = document.getElementById('transmission-mode-label');
  const fallback = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="17" r="8"/><path d="M8 43c1-10 7-15 16-15s15 5 16 15"/></svg>';

  function renderGalleryImage(payload) {
    if (!payload.imageSrc) {
      renderUnavailable('A imagem não está disponível.');
      return;
    }
    const figure = document.createElement('figure');
    figure.className = 'transmission-image-viewer';
    const image = document.createElement('img');
    image.src = payload.imageSrc;
    image.alt = payload.imageTitle || '';
    image.addEventListener('error', () => renderUnavailable('O arquivo da imagem não pôde ser carregado.'));
    figure.append(image);
    grid.append(figure);
  }

  function characterCard(character) {
    const card = document.createElement('article');
    card.className = 'character-card';
    const portrait = document.createElement('div');
    portrait.className = 'character-portrait';
    portrait.innerHTML = fallback;
    if (character.imageSrc) {
      const image = document.createElement('img');
      image.src = character.imageSrc;
      image.alt = '';
      image.addEventListener('load', () => { portrait.replaceChildren(image); });
    }
    const badge = document.createElement('span');
    badge.className = `character-type ${character.type === 'npc' ? 'is-npc' : ''}`;
    badge.textContent = character.type === 'npc' ? 'NPC' : 'PJ';
    const meta = document.createElement('div');
    meta.className = 'character-meta';
    const name = document.createElement('strong');
    name.textContent = character.name || 'Personagem';
    meta.append(name);
    if (character.role) {
      const role = document.createElement('span');
      role.textContent = character.role;
      meta.append(role);
    }
    card.append(portrait, badge, meta);
    return card;
  }

  function renderSceneBoard(payload) {
    const scenes = Array.isArray(payload.scenes) ? payload.scenes : [];
    if (!scenes.length) {
      const empty = document.createElement('section');
      empty.className = 'empty-state';
      empty.innerHTML = '<span class="empty-glyph" aria-hidden="true">✦</span><h2>Aguardando cenas</h2><p>Quando uma cena for marcada como <strong>Em andamento</strong>, ela aparecerá aqui.</p>';
      grid.append(empty);
      return;
    }
    scenes.forEach((scene, index) => {
      const panel = document.createElement('section');
      panel.className = 'scene-panel';
      const heading = document.createElement('header');
      heading.className = 'scene-heading';
      const number = document.createElement('span');
      number.className = 'scene-number';
      number.textContent = `CENA ${String(index + 1).padStart(2, '0')}`;
      const name = document.createElement('h2');
      name.textContent = scene.name || `Cena ${index + 1}`;
      const location = document.createElement('div');
      location.className = 'scene-location';
      location.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
      const place = document.createElement('span');
      place.textContent = scene.location || 'Local não informado';
      location.append(place);
      heading.append(number, name, location);
      const characters = document.createElement('div');
      characters.className = 'character-grid';
      const people = Array.isArray(scene.characters) ? scene.characters : [];
      if (people.length) people.forEach(person => characters.append(characterCard(person)));
      else {
        const none = document.createElement('p');
        none.className = 'no-characters';
        none.textContent = 'Nenhum personagem marcado como presente.';
        characters.append(none);
      }
      panel.append(heading, characters);
      grid.append(panel);
    });
  }

  function renderCombatBoard(payload) {
    const summary = document.createElement('section'); summary.className = 'combat-summary';
    const round = document.createElement('div'); round.className = 'combat-round'; round.innerHTML = '<span>RODADA</span>';
    const roundValue = document.createElement('strong'); roundValue.textContent = String(Number(payload.round) || 1); round.append(roundValue);
    const turn = document.createElement('div'); turn.className = 'combat-turn'; turn.innerHTML = '<span>NA VEZ</span>';
    const current = document.createElement('strong'); current.textContent = payload.currentName || 'Aguardando início do combate'; turn.append(current);
    const count = document.createElement('div'); count.className = 'combat-count';
    const countValue = document.createElement('strong'); countValue.textContent = String((payload.combatants || []).length);
    const countLabel = document.createElement('span'); countLabel.textContent = 'combatentes'; count.append(countValue, countLabel);
    summary.append(round, turn, count); grid.append(summary);
    const list = Array.isArray(payload.combatants) ? payload.combatants : [];
    if (!list.length) { const empty = document.createElement('section'); empty.className = 'empty-state'; empty.innerHTML = '<span class="empty-glyph" aria-hidden="true">⚔</span><h2>Combate preparado</h2><p>Adicione personagens ou criaturas na tela Combate para exibir a ordem aqui.</p>'; grid.append(empty); return; }
    const cards = document.createElement('div'); cards.className = 'combatant-board';
    list.forEach(item => {
      const card = document.createElement('article'); card.className = `combatant-board-card${item.current ? ' is-current' : ''}`;
      const header = document.createElement('header');
      const order = document.createElement('span'); order.className = 'combatant-turn'; order.textContent = String(item.turn).padStart(2, '0');
      const identity = document.createElement('div'); identity.className = 'combatant-identity';
      const name = document.createElement('strong'); name.textContent = item.name || 'Combatente';
      const role = document.createElement('span'); role.textContent = [item.kind, item.role].filter(Boolean).join(' · '); identity.append(name, role);
      const initiative = document.createElement('div'); initiative.className = 'combatant-initiative'; initiative.innerHTML = '<span>INICIATIVA</span>';
      const initiativeValue = document.createElement('strong'); initiativeValue.textContent = String(item.initiative ?? 0); initiative.append(initiativeValue);
      header.append(order, identity, initiative);
      const vitals = document.createElement('div'); vitals.className = 'combatant-vitals';
      const hp = document.createElement('div'); hp.className = 'combatant-hp';
      const hpLabel = document.createElement('div'); hpLabel.className = 'combatant-hp-label';
      const hpName = document.createElement('span'); hpName.textContent = item.hpLabel || 'PV';
      const hpValue = document.createElement('strong'); hpValue.textContent = `${item.currentHp} / ${item.maxHp}`; hpLabel.append(hpName, hpValue);
      const track = document.createElement('div'); track.className = 'combatant-hp-track';
      const fill = document.createElement('i'); fill.style.width = `${item.maxHp ? Math.max(0, Math.min(100, item.currentHp / item.maxHp * 100)) : 0}%`; track.append(fill);
      hp.append(hpLabel, track);
      const defense = document.createElement('div'); defense.className = 'combatant-defense'; defense.innerHTML = '<span>DEFESA</span>';
      const defenseValue = document.createElement('strong'); defenseValue.textContent = item.defense || '—'; defense.append(defenseValue); vitals.append(hp, defense); card.append(header, vitals);
      if (item.tempHp > 0 || item.conditions || item.resources?.length) {
        const meta = document.createElement('div'); meta.className = 'combatant-meta';
        if (item.tempHp > 0) { const temp = document.createElement('span'); temp.textContent = `Temporários ${item.tempHp}`; meta.append(temp); }
        if (item.conditions) { const conditions = document.createElement('span'); conditions.textContent = item.conditions; meta.append(conditions); }
        for (const resource of item.resources || []) { const entry = document.createElement('span'); entry.textContent = `${resource.label} ${resource.current}/${resource.max}`; meta.append(entry); }
        card.append(meta);
      }
      cards.append(card);
    });
    grid.append(cards);
  }

  function renderUnavailable(message) {
    grid.replaceChildren();
    const empty = document.createElement('section');
    empty.className = 'empty-state';
    const heading = document.createElement('h2');
    heading.textContent = 'Conteúdo indisponível';
    const detail = document.createElement('p');
    detail.textContent = message;
    empty.append(heading, detail);
    grid.append(empty);
  }

  const contentRenderers = new Map([
    ['scene-board', renderSceneBoard],
    ['gallery-image', renderGalleryImage],
    ['combat-board', renderCombatBoard]
  ]);

  function render(request = {}) {
    const payload = request.payload && typeof request.payload === 'object' ? request.payload : {};
    const renderer = contentRenderers.get(request.type);
    const isImage = request.type === 'gallery-image';
    const isCombat = request.type === 'combat-board';
    document.documentElement.style.setProperty('--transmit-accent', payload.accent || '#d6bd74');
    title.textContent = isImage ? (payload.imageTitle || 'Imagem da campanha') : isCombat ? (payload.encounterTitle || 'Combate em andamento') : (payload.projectTitle || 'Sess\u00e3o de RPG');
    modeLabel.textContent = renderer ? (isImage ? 'IMAGEM EM EXIBI\u00c7\u00c3O' : isCombat ? 'COMBATE AO VIVO' : 'CENAS EM ANDAMENTO') : 'CONTE\u00daDO INDISPON\u00cdVEL';
    root.classList.toggle('is-image-mode', isImage);
    root.classList.toggle('is-combat-mode', isCombat);
    grid.replaceChildren();
    root.querySelector('.transmission-notice-region')?.remove();
    if (!renderer) {
      renderUnavailable('Esta categoria de transmissão não está disponível nesta versão.');
      return;
    }
    renderer(payload);
    if (Array.isArray(payload.notice?.messages) && payload.notice.messages.length) {
      const region = document.createElement('div');
      region.className = 'transmission-notice-region';
      region.setAttribute('aria-live', 'polite');
      for (const message of payload.notice.messages) {
        const toast = document.createElement('div');
        toast.className = 'transmission-notice';
        toast.textContent = message;
        region.append(toast);
      }
      root.append(region);
      window.setTimeout(() => region.remove(), 6500);
    }
  }

  window.transmissionAPI?.onUpdate(render);
})();
