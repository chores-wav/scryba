(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));

  class SessionHistory {
    constructor() { this.target = null; this.projectId = null; this.bound = false; }

    render(target, projectId = null) {
      this.target = target;
      const active = window.appState.getActiveProject();
      this.projectId = projectId || (active?.type === 'rpg' ? active.id : null);
      if (!this.bound) { target.addEventListener('click', event => this.onClick(event)); this.bound = true; }
      if (!this.projectId) { this.renderCampaigns(); return; }
      const project = window.appState.getProjects('rpg').find(item => item.id === this.projectId);
      if (!project) { this.projectId = null; this.renderCampaigns(); return; }
      const sessions = [...(project.gmPanel?.completedSessions || [])].reverse();
      const records = sessions.map(item => this.renderRecord(item, project)).join('');
      this.target.innerHTML = `<section class="sessions-history"><header class="sessions-history-header"><div><span>HISTÓRICO DA CAMPANHA</span><h1>Sessões Realizadas</h1><p>${esc(project.title)} · ${esc(project.systemId || 'RPG')}</p></div><button type="button" data-sessions-campaigns>Trocar campanha</button></header><div class="sessions-history-list">${records || '<p class="sessions-history-empty">Ainda não há sessões finalizadas nesta campanha.</p>'}</div></section>`;
    }

    renderCampaigns() {
      const projects = window.appState.getProjects('rpg');
      this.target.innerHTML = `<section class="sessions-history"><header class="sessions-history-header"><div><span>HISTÓRICO DE RPG</span><h1>Sessões Realizadas</h1><p>Escolha a campanha para consultar seus registros.</p></div></header><div class="sessions-campaign-grid">${projects.map(project => `<button type="button" data-sessions-project="${esc(project.id)}"><strong>${esc(project.title)}</strong><span>${esc(project.systemId || 'RPG')}</span><small>${(project.gmPanel?.completedSessions || []).length} sessões</small></button>`).join('') || '<p class="sessions-history-empty">Crie uma campanha de RPG para guardar sessões realizadas.</p>'}</div></section>`;
    }

    renderRecord(item, project) {
      const session = item.session || {}, scene = session.scene || {};
      const participants = [...(item.activePcs || []), ...(item.activeNpcs || [])].map(id => {
        const character = (project.characters || []).find(entry => entry.id === id);
        const data = item.people?.[id] || item.npcs?.[id] || {};
        if (!character) return '';
        const detail = [character.characterType === 'npc' ? 'NPC' : 'PC', data.conditions && `Condições: ${data.conditions}`, data.resources && `Recursos: ${data.resources}`, data.note && `Nota: ${data.note}`, data.goal && `Objetivo: ${data.goal}`, data.attitude && `Postura: ${data.attitude}`, data.secret && `Segredo: ${data.secret}`].filter(Boolean).join(' · ');
        return `<article><strong>${esc(character.name)}</strong><span>${esc(detail)}</span></article>`;
      }).join('');
      const visuals = (project.moodboard || []).filter(asset => item.handouts?.[asset.id]?.visible).map(asset => `<span>${esc(asset.title || 'Visual da cena')} · ${item.handouts[asset.id]?.visibility === 'players' ? 'Compartilhável' : 'Privado'}</span>`).join('');
      const manual = session.handoutTitle ? `<span>${esc(session.handoutTitle)} · ${session.handoutVisibility === 'players' ? 'Compartilhável' : 'Privado'}${session.handoutReference ? ` · ${esc(session.handoutReference)}` : ''}</span>` : '';
      return `<article class="sessions-record"><header><div><strong>${esc(item.title || scene.title || 'Sessão')}</strong><small>${item.startedAt ? new Date(item.startedAt).toLocaleString('pt-BR') : ''} · Finalizada ${item.endedAt ? new Date(item.endedAt).toLocaleString('pt-BR') : ''}</small></div><div class="sessions-record-actions"><span>Realizada</span><button type="button" data-delete-session="${esc(item.id)}" aria-label="Apagar sess\u00e3o ${esc(item.title || scene.title || '')}">Apagar</button></div></header><p><b>${esc(scene.act || 'Sem ato')}</b>${scene.title ? ` · ${esc(scene.title)}` : ''}</p>${session.plannedSession?.linkedChapter ? `<p>Capítulo relacionado: ${esc(session.plannedSession.linkedChapter.title)}</p>` : ''}${scene.objective ? `<p><b>Objetivo:</b> ${esc(scene.objective)}</p>` : ''}${scene.beats ? `<p><b>Beats:</b> ${esc(scene.beats)}</p>` : ''}${scene.nextHook ? `<p><b>Gancho:</b> ${esc(scene.nextHook)}</p>` : ''}${scene.connections ? `<p><b>Conexões:</b> ${esc(scene.connections)}</p>` : ''}<div class="sessions-record-clocks">${(session.clocks || []).map(clock => `<span>${esc(clock.name)}: ${clock.value}/${clock.max}</span>`).join('')}</div>${participants ? `<details><summary>Personagens e anotações</summary><div class="sessions-record-details">${participants}</div></details>` : ''}${visuals || manual ? `<details><summary>Handouts e visuais</summary><div class="sessions-record-details">${visuals}${manual}</div></details>` : ''}<pre>${esc(item.scratchpad ?? session.scratchpad ?? 'Sem anotações registradas.')}</pre></article>`;
    }

    onClick(event) {
      const deleteButton = event.target.closest('[data-delete-session]');
      if (deleteButton) {
        if (!window.confirm('Apagar esta sess\u00e3o realizada? Esta a\u00e7\u00e3o n\u00e3o pode ser desfeita.')) return;
        const project = window.appState.getProjects('rpg').find(item => item.id === this.projectId);
        if (!project) return;
        const gmPanel = project.gmPanel || {};
        const sessions = Array.isArray(gmPanel.completedSessions) ? gmPanel.completedSessions : [];
        const index = sessions.findIndex(item => String(item.id) === deleteButton.dataset.deleteSession);
        if (index < 0) return;
        sessions.splice(index, 1);
        project.gmPanel = { ...gmPanel, completedSessions: sessions };
        window.appState.setActiveProject(project.id);
        Promise.resolve(window.appState.updateActiveProject({ gmPanel: project.gmPanel })).then(result => {
          if (result?.success === false) throw new Error(result.error || 'N\u00e3o foi poss\u00edvel salvar a altera\u00e7\u00e3o.');
          this.render(this.target, project.id);
        }).catch(error => window.alert(`N\u00e3o foi poss\u00edvel apagar a sess\u00e3o: ${error.message}`));
        return;
      }
      const projectButton = event.target.closest('[data-sessions-project]');
      if (projectButton) { window.appState.setActiveProject(projectButton.dataset.sessionsProject); this.projectId = projectButton.dataset.sessionsProject; this.render(this.target, this.projectId); return; }
      if (event.target.closest('[data-sessions-campaigns]')) { this.projectId = null; this.renderCampaigns(); }
    }
  }

  window.sessionHistory = new SessionHistory();
})();
