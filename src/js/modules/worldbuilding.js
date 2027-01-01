/**
 * MÓDULO 3: WORLDBUILDING & SISTEMA DE MAGIAS COM SUPORTE A MÚLTIPLAS LOCALIZAÇÕES
 */

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const iconSvg = (name, className = '') => (window.iconSvg ? window.iconSvg(name, className) : '');

class WorldbuildingModule {
  constructor() {
    this.topics = [
      { id: 'politica', icon: 'building', title: 'Política', description: 'Governantes, disputas de poder e formas de governo.' },
      { id: 'leis', icon: 'scales', title: 'Lei', description: 'Leis, costumes, crimes e sistemas de justiça.' },
      { id: 'bioma', icon: 'mountain', title: 'Bioma', description: 'Vegetação, ecossistemas, criaturas e monstros.' },
      { id: 'clima', icon: 'snowflake', title: 'Clima', description: 'Estações, fenômenos naturais e condições climáticas.' },
      { id: 'economia', icon: 'coin', title: 'Economia', description: 'Moedas, rotas mercantis, recursos e ofícios.' },
      { id: 'religiao', icon: 'sparkles', title: 'Religião', description: 'Cultos, panteões, tradições, profecias e heresias.' },
      { id: 'organizacoes', icon: 'users', title: 'Organizações', description: 'Guildas, ordens, facções e grupos que atuam no mundo.' },
      { id: 'locais_importantes', icon: 'map', title: 'Locais importantes', description: 'Marcos, pontos de interesse e lugares relevantes para o cenário.' }
    ];
    this.selectedLocationId = null;
    this.editingLocationId = null;
    this.activeTopicId = null;
    this.editingEntryId = null;
    this.editingSpellId = null;

    this.initElements();
    this.bindEvents();
    this.loadWorldData();
  }

  initElements() {
    // Galeria de Localizações e Detalhe da Localização
    this.locationsView = document.getElementById('world-locations-view');
    this.detailView = document.getElementById('world-detail-view');
    this.locationsGallery = document.getElementById('world-locations-gallery');
    this.btnCreateLocation = document.getElementById('btn-create-world-location');
    this.btnBackLocations = document.getElementById('btn-back-world-locations');
    this.locationTitle = document.getElementById('world-location-title');
    this.locationTypeBadge = document.getElementById('world-location-type-badge');
    this.locationDesc = document.getElementById('world-location-description');
    this.btnEditLocation = document.getElementById('btn-edit-world-location');
    this.btnDeleteLocation = document.getElementById('btn-delete-world-location');

    // Modal de Criar / Editar Localização
    this.modalLocation = document.getElementById('modal-world-location');
    this.formLocation = document.getElementById('form-world-location');
    this.btnCloseLocationModal = document.getElementById('btn-close-world-location');
    this.btnCancelLocationModal = document.getElementById('btn-cancel-world-location');
    this.locationModalTitle = document.getElementById('world-location-modal-title');
    this.locationIdInput = document.getElementById('world-location-id');
    this.locationNameInput = document.getElementById('world-location-name');
    this.locationTypeInput = document.getElementById('world-location-type');
    this.locationDescInput = document.getElementById('world-location-description-input');
    this.locationSubmitBtn = document.getElementById('btn-submit-world-location');

    // Tópicos da localização e grimório na tela Magia
    this.worldContainer = document.getElementById('world-lore-container');
    this.spellsGrid = document.getElementById('spells-grid');
    this.spellCatalogControls = document.getElementById('spell-catalog-controls');
    this.spellCatalogSearch = document.getElementById('spell-catalog-search');
    this.spellCatalogLevel = document.getElementById('spell-catalog-level');
    this.spellCatalogSchool = document.getElementById('spell-catalog-school');
    this.spellCatalogClass = document.getElementById('spell-catalog-class');
    this.spellCatalogAttribution = document.getElementById('spell-catalog-attribution');
    this.spellSearch = '';
    this.spellLevelFilter = '';
    this.spellSchoolFilter = '';
    this.spellClassFilter = '';
    this.spellSortOrder = 'name-asc';
    this.btnNewSpell = document.getElementById('btn-new-spell');
    this.modalSpell = document.getElementById('modal-spell');
    this.formSpell = document.getElementById('form-spell');
    this.btnCloseSpellModal = document.getElementById('btn-close-spell-modal');
    this.btnCancelSpellModal = document.getElementById('btn-cancel-spell-modal');
    this.spellModalTitle = document.getElementById('spell-modal-title');
    this.spellId = document.getElementById('spell-id');
    this.spellType = document.getElementById('spell-type');
    this.btnSaveSpell = document.getElementById('btn-save-spell');
    this.spellDetailModal = document.getElementById('modal-spell-detail');

    // Modal de Tópico de Worldbuilding
    this.topicModal = document.getElementById('modal-world-topic');
    this.topicModalTitle = document.getElementById('world-topic-modal-title');
    this.topicModalDescription = document.getElementById('world-topic-modal-description');
    this.topicEntryId = document.getElementById('world-topic-entry-id');
    this.topicEntryTitle = document.getElementById('world-topic-entry-title');
    this.topicEntryNotes = document.getElementById('world-topic-entry-notes');
    this.topicEntryList = document.getElementById('world-topic-entry-list');
    this.topicGalleryView = document.getElementById('world-topic-gallery-view');
    this.topicEditorView = document.getElementById('world-topic-editor-view');
    this.btnNewTopicEntry = document.getElementById('btn-new-world-topic-entry');
    this.btnBackTopicGallery = document.getElementById('btn-back-world-topic-gallery');
    this.btnSaveTopicEntry = document.getElementById('btn-save-world-topic-entry');
    this.btnCancelTopicEntry = document.getElementById('btn-cancel-world-topic-entry');
  }

  bindEvents() {
    // Navegação entre Galeria e Detalhe da Localização
    this.btnCreateLocation?.addEventListener('click', () => this.openLocationModal());
    this.btnBackLocations?.addEventListener('click', () => this.closeLocation());
    this.btnEditLocation?.addEventListener('click', () => this.openLocationModal(this.selectedLocationId));
    this.btnDeleteLocation?.addEventListener('click', () => this.deleteLocation(this.selectedLocationId));

    // Ações na Galeria de Localizações
    this.locationsGallery?.addEventListener('click', event => {
      const deleteBtn = event.target.closest('[data-location-action="delete"]');
      if (deleteBtn) {
        event.stopPropagation();
        this.deleteLocation(deleteBtn.dataset.locationId);
        return;
      }
      const editBtn = event.target.closest('[data-location-action="edit"]');
      if (editBtn) {
        event.stopPropagation();
        this.openLocationModal(editBtn.dataset.locationId);
        return;
      }
      const createFirstBtn = event.target.closest('#btn-create-first-location');
      if (createFirstBtn) {
        this.openLocationModal();
        return;
      }
      const card = event.target.closest('[data-location-id]');
      if (card) {
        this.openLocation(card.dataset.locationId);
      }
    });

    this.locationsGallery?.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        const card = event.target.closest('[data-location-id]');
        if (card && event.target === card) {
          event.preventDefault();
          this.openLocation(card.dataset.locationId);
        }
      }
    });

    // Modal de Localização
    this.btnCloseLocationModal?.addEventListener('click', () => this.closeLocationModal());
    this.btnCancelLocationModal?.addEventListener('click', () => this.closeLocationModal());
    this.modalLocation?.addEventListener('click', event => {
      if (event.target === this.modalLocation) this.closeLocationModal();
    });
    this.formLocation?.addEventListener('submit', event => {
      event.preventDefault();
      this.saveLocation();
    });

    // Tópicos de Worldbuilding dentro da Localização
    this.worldContainer?.addEventListener('click', event => {
      const card = event.target.closest('[data-world-topic]');
      if (card) this.openTopic(card.dataset.worldTopic);
    });

    document.getElementById('btn-close-world-topic')?.addEventListener('click', () => this.closeTopic());
    this.topicModal?.addEventListener('click', event => {
      if (event.target === this.topicModal) this.closeTopic();
      const button = event.target.closest('[data-topic-entry-action]');
      if (!button) return;
      const { topicEntryAction: action, entryId } = button.dataset;
      if (action === 'open') this.editTopicEntry(entryId);
      if (action === 'delete') this.deleteTopicEntry(entryId);
    });
    this.topicEntryList?.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-topic-entry-action="open"]')) {
        event.preventDefault();
        this.editTopicEntry(event.target.dataset.entryId);
      }
    });
    this.btnSaveTopicEntry?.addEventListener('click', () => this.saveTopicEntry());
    this.btnCancelTopicEntry?.addEventListener('click', () => this.showTopicGallery());
    this.btnNewTopicEntry?.addEventListener('click', () => this.showTopicEditor());
    this.btnBackTopicGallery?.addEventListener('click', () => this.showTopicGallery());
    this.topicEntryTitle?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.saveTopicEntry();
      }
    });

    // Modais e Registros de Magias
    this.spellCatalogSearch?.addEventListener('input', () => { this.spellSearch = this.spellCatalogSearch.value; this.renderSpells(); });
    this.spellCatalogLevel?.addEventListener('change', () => { this.spellLevelFilter = this.spellCatalogLevel.value; this.renderSpells(); });
    this.spellCatalogSchool?.addEventListener('change', () => { this.spellSchoolFilter = this.spellCatalogSchool.value; this.renderSpells(); });
    this.spellCatalogClass?.addEventListener('change', () => { this.spellClassFilter = this.spellCatalogClass.value; this.renderSpells(); });
    this.spellCatalogControls?.addEventListener('click', event => {
      const option = event.target.closest('[data-spell-sort-option]');
      if (!option) return;
      this.spellSortOrder = option.dataset.spellSortOption;
      option.closest('details')?.removeAttribute('open');
      this.renderSpells();
    });
    this.btnNewSpell?.addEventListener('click', () => this.openSpellForm());
    this.btnCloseSpellModal?.addEventListener('click', () => this.modalSpell?.classList.remove('active'));
    this.btnCancelSpellModal?.addEventListener('click', () => this.modalSpell?.classList.remove('active'));
    this.modalSpell?.addEventListener('click', event => {
      if (event.target === this.modalSpell) this.modalSpell.classList.remove('active');
    });
    document.getElementById('btn-close-spell-detail')?.addEventListener('click', () => this.closeSpellDetail());
    this.spellDetailModal?.addEventListener('click', event => {
      if (event.target === this.spellDetailModal) this.closeSpellDetail();
    });
    this.formSpell?.addEventListener('submit', event => {
      event.preventDefault();
      this.handleSaveSpell();
    });
    this.spellsGrid?.addEventListener('click', event => {
      const button = event.target.closest('[data-spell-action]');
      if (button) {
        if (button.dataset.spellAction === 'edit') this.openSpellForm(button.dataset.spellId);
        if (button.dataset.spellAction === 'delete') this.deleteSpell(button.dataset.spellId);
        return;
      }
      const card = event.target.closest('[data-spell-id]');
      if (card) this.openSpellDetail(card.dataset.spellId);
    });
    this.spellsGrid?.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-spell-id][role="button"]')) {
        event.preventDefault();
        this.openSpellDetail(event.target.dataset.spellId);
      }
    });

    // Tecla Escape para modais
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        if (this.modalLocation?.classList.contains('active')) this.closeLocationModal();
        if (this.topicModal?.classList.contains('active')) this.closeTopic();
        if (this.modalSpell?.classList.contains('active')) this.modalSpell.classList.remove('active');
        if (this.spellDetailModal?.classList.contains('active')) this.closeSpellDetail();
      }
    });

    // Reatividade do Estado
    window.appState.subscribe(() => {
      this.loadWorldData();
    });
  }

  getLocations(proj = null) {
    if (!proj) proj = window.appState.getActiveProject();
    if (!proj) return [];
    if (!proj.world || typeof proj.world !== 'object') {
      proj.world = {};
    }
    if (!Array.isArray(proj.world.locations)) {
      const legacyEntries = (proj.world.topicEntries && typeof proj.world.topicEntries === 'object') ? proj.world.topicEntries : {};
      this.topics.forEach(t => {
        if (!legacyEntries[t.id] && typeof proj.world[t.id] === 'string' && proj.world[t.id].trim()) {
          legacyEntries[t.id] = [{
            id: `legacy-${t.id}`,
            title: 'Anotação existente',
            description: proj.world[t.id].trim()
          }];
        }
      });
      const hasLegacyData = Object.values(legacyEntries).some(arr => Array.isArray(arr) && arr.length > 0);
      if (hasLegacyData) {
        proj.world.locations = [{
          id: 'loc-default',
          name: proj.title ? `${proj.title} (Mundo Principal)` : 'Mundo Principal',
          type: 'Território Principal',
          description: 'Localização contendo os registros estruturados do projeto.',
          topicEntries: legacyEntries
        }];
      } else {
        proj.world.locations = [];
      }
      window.appState.updateActiveProject({ world: proj.world });
    }
    return proj.world.locations;
  }

  getSelectedLocation() {
    return this.getLocations().find(loc => loc.id === this.selectedLocationId) || null;
  }

  loadWorldData() {
    const proj = window.appState.getActiveProject();
    if (!proj) {
      this.selectedLocationId = null;
      if (this.detailView) this.detailView.hidden = true;
      if (this.locationsView) this.locationsView.hidden = false;
      if (this.locationsGallery) this.locationsGallery.innerHTML = '';
      return;
    }
    const locations = this.getLocations(proj);
    if (this.selectedLocationId) {
      const selectedLoc = locations.find(loc => loc.id === this.selectedLocationId);
      if (selectedLoc) {
        if (this.locationsView) this.locationsView.hidden = true;
        if (this.detailView) this.detailView.hidden = false;
        if (this.locationTitle) this.locationTitle.textContent = selectedLoc.name;
        if (this.locationTypeBadge) this.locationTypeBadge.textContent = selectedLoc.type || 'Localização';
        if (this.locationDesc) {
          this.locationDesc.textContent = selectedLoc.description || '';
          this.locationDesc.hidden = !selectedLoc.description;
        }
        this.renderWorldTopics(selectedLoc);
        if (this.activeTopicId) this.renderTopicEntries();
        return;
      }
      this.selectedLocationId = null;
    }
    if (this.detailView) this.detailView.hidden = true;
    if (this.locationsView) this.locationsView.hidden = false;
    this.renderLocations();
  }

  renderLocations() {
    if (!this.locationsGallery) return;
    const proj = window.appState.getActiveProject();
    const locations = this.getLocations(proj);
    if (!locations.length) {
      this.locationsGallery.innerHTML = `
        <div class="world-locations-empty">
          <span class="world-locations-empty-icon">${iconSvg('map')}</span>
          <h3>Nenhuma localização criada ainda</h3>
          <p>Crie sua primeira localização para organizar reinos, cidades, biomas, política e outros tópicos do seu universo.</p>
          <button type="button" class="btn btn-primary" id="btn-create-first-location">+ Criar localização</button>
        </div>`;
      return;
    }

    this.locationsGallery.innerHTML = locations.map(loc => {
      const typeLabel = escapeHtml(loc.type || 'Localização');
      const name = escapeHtml(loc.name || 'Localização sem nome');
      const desc = escapeHtml(loc.description || 'Sem descrição cadastrada.');
      const entriesMap = loc.topicEntries || {};
      let totalEntries = 0;
      const activeTopics = [];
      this.topics.forEach(t => {
        const count = Array.isArray(entriesMap[t.id]) ? entriesMap[t.id].length : 0;
        if (count > 0) {
          totalEntries += count;
          activeTopics.push(t.title.split('&')[0].trim());
        }
      });

      const statsBadges = activeTopics.slice(0, 3).map(title =>
        `<span class="world-location-stat-badge">${escapeHtml(title)}</span>`
      ).join('');

      const countBadge = `<span class="world-location-stat-badge"><strong>${totalEntries}</strong> ${totalEntries === 1 ? 'item' : 'itens'}</span>`;

      return `
        <article class="world-location-card" data-location-id="${escapeHtml(loc.id)}" tabindex="0" role="button" aria-label="Abrir ${name}">
          <div class="world-location-card-art">
            <span class="world-location-card-icon">${iconSvg('map')}</span>
            <div class="world-location-card-actions">
              <button type="button" class="world-location-btn-edit" data-location-action="edit" data-location-id="${escapeHtml(loc.id)}" title="Editar localização" aria-label="Editar ${name}">
                ${iconSvg('edit')}
              </button>
              <button type="button" class="world-location-btn-delete" data-location-action="delete" data-location-id="${escapeHtml(loc.id)}" title="Excluir localização" aria-label="Excluir ${name}">
                ✕
              </button>
            </div>
          </div>
          <div class="world-location-card-body">
            <span class="world-location-card-type">${typeLabel}</span>
            <h3 class="world-location-card-title">${name}</h3>
            <p class="world-location-card-desc">${desc}</p>
            <div class="world-location-card-stats">
              ${countBadge}
              ${statsBadges}
            </div>
            <div class="world-location-card-open">
              Abrir localização <span aria-hidden="true">→</span>
            </div>
          </div>
        </article>`;
    }).join('');
  }

  openLocation(locationId) {
    this.selectedLocationId = locationId;
    const loc = this.getSelectedLocation();
    if (!loc) return;
    if (this.locationsView) this.locationsView.hidden = true;
    if (this.detailView) this.detailView.hidden = false;
    if (this.locationTitle) this.locationTitle.textContent = loc.name;
    if (this.locationTypeBadge) this.locationTypeBadge.textContent = loc.type || 'Localização';
    if (this.locationDesc) {
      this.locationDesc.textContent = loc.description || '';
      this.locationDesc.hidden = !loc.description;
    }
    this.renderWorldTopics(loc);
  }

  closeLocation() {
    this.selectedLocationId = null;
    if (this.detailView) this.detailView.hidden = true;
    if (this.locationsView) this.locationsView.hidden = false;
    this.renderLocations();
  }

  openLocationModal(locationId = null) {
    this.editingLocationId = locationId;
    if (locationId) {
      const loc = this.getLocations().find(l => l.id === locationId);
      if (loc) {
        if (this.locationModalTitle) this.locationModalTitle.textContent = 'Editar localização';
        if (this.locationSubmitBtn) this.locationSubmitBtn.textContent = 'Salvar alterações';
        if (this.locationIdInput) this.locationIdInput.value = loc.id;
        if (this.locationNameInput) this.locationNameInput.value = loc.name || '';
        if (this.locationTypeInput) this.locationTypeInput.value = loc.type || '';
        if (this.locationDescInput) this.locationDescInput.value = loc.description || '';
      }
    } else {
      if (this.locationModalTitle) this.locationModalTitle.textContent = 'Criar localização';
      if (this.locationSubmitBtn) this.locationSubmitBtn.textContent = 'Criar localização';
      if (this.locationIdInput) this.locationIdInput.value = '';
      if (this.locationNameInput) this.locationNameInput.value = '';
      if (this.locationTypeInput) this.locationTypeInput.value = '';
      if (this.locationDescInput) this.locationDescInput.value = '';
    }
    if (this.modalLocation) {
      this.modalLocation.classList.add('active');
      this.modalLocation.setAttribute('aria-hidden', 'false');
    }
    this.locationNameInput?.focus();
  }

  closeLocationModal() {
    if (this.modalLocation) {
      this.modalLocation.classList.remove('active');
      this.modalLocation.setAttribute('aria-hidden', 'true');
    }
    this.editingLocationId = null;
    this.formLocation?.reset();
  }

  saveLocation() {
    const name = this.locationNameInput?.value.trim();
    if (!name) {
      this.locationNameInput?.focus();
      return;
    }
    const type = this.locationTypeInput?.value.trim() || 'Localização';
    const description = this.locationDescInput?.value.trim() || '';
    const proj = window.appState.getActiveProject();
    if (!proj) return;
    const locations = this.getLocations(proj);

    let targetToOpen = null;
    if (this.editingLocationId) {
      const loc = locations.find(l => l.id === this.editingLocationId);
      if (loc) {
        Object.assign(loc, { name, type, description });
      }
    } else {
      targetToOpen = `loc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      locations.push({
        id: targetToOpen,
        name,
        type,
        description,
        topicEntries: {}
      });
    }

    window.appState.updateActiveProject({ world: proj.world });
    this.closeLocationModal();

    if (targetToOpen) {
      this.openLocation(targetToOpen);
    } else if (this.selectedLocationId) {
      this.openLocation(this.selectedLocationId);
    } else {
      this.renderLocations();
    }
  }

  deleteLocation(locationId) {
    const proj = window.appState.getActiveProject();
    if (!proj) return;
    const locations = this.getLocations(proj);
    const loc = locations.find(l => l.id === locationId);
    if (!loc) return;
    if (!window.confirm(`Remover a localização "${loc.name}" e todas as suas anotações?`)) return;

    const idx = locations.findIndex(l => l.id === locationId);
    if (idx !== -1) locations.splice(idx, 1);
    window.appState.updateActiveProject({ world: proj.world });

    if (this.selectedLocationId === locationId) {
      this.closeLocation();
    } else {
      this.renderLocations();
    }
  }

  getEntries(topicId) {
    const loc = this.getSelectedLocation();
    if (!loc) return [];
    if (!loc.topicEntries || typeof loc.topicEntries !== 'object' || Array.isArray(loc.topicEntries)) {
      loc.topicEntries = {};
    }
    if (!Array.isArray(loc.topicEntries[topicId])) {
      loc.topicEntries[topicId] = [];
    }
    return loc.topicEntries[topicId];
  }

  renderWorldTopics(location = null) {
    if (!this.worldContainer) return;
    if (!location) location = this.getSelectedLocation();
    if (!location) {
      this.worldContainer.innerHTML = '';
      return;
    }
    this.worldContainer.innerHTML = this.topics.map(topic => {
      const entries = Array.isArray(location.topicEntries?.[topic.id]) ? location.topicEntries[topic.id] : [];
      const preview = entries.length ? escapeHtml(entries[0].title || entries[0].description || 'Item sem título') : 'Clique para adicionar seus primeiros itens.';
      return `
        <button type="button" class="world-topic-card" data-world-topic="${topic.id}" aria-label="Abrir ${escapeHtml(topic.title)}">
          <span class="world-topic-card-top"><span class="world-topic-icon">${iconSvg(topic.icon)}</span><span class="world-topic-entry-count">${entries.length} ${entries.length === 1 ? 'item' : 'itens'}</span></span>
          <span class="world-topic-header">${escapeHtml(topic.title)}</span>
          <span class="world-topic-description">${escapeHtml(topic.description)}</span>
          <span class="world-topic-preview">${preview}</span>
          <span class="world-topic-open-label">Abrir ${escapeHtml(topic.title)} <span aria-hidden="true">→</span></span>
        </button>`;
    }).join('');
  }

  openTopic(topicId) {
    const topic = this.topics.find(item => item.id === topicId);
    const loc = this.getSelectedLocation();
    if (!topic || !loc) return;
    this.activeTopicId = topicId;
    const entries = this.getEntries(topicId);
    if (this.topicModalTitle) this.topicModalTitle.textContent = `${topic.title} · ${loc.name}`;
    if (this.topicModalDescription) this.topicModalDescription.textContent = topic.description;
    this.resetTopicEntryForm();
    this.renderTopicEntries(entries);
    this.topicModal?.classList.add('active');
    this.topicModal?.setAttribute('aria-hidden', 'false');
    this.showTopicGallery();
  }

  closeTopic() {
    this.topicModal?.classList.remove('active');
    this.topicModal?.setAttribute('aria-hidden', 'true');
    this.activeTopicId = null;
  }

  renderTopicEntries(entries) {
    if (!this.activeTopicId || !this.topicEntryList) return;
    if (!entries) {
      entries = this.getEntries(this.activeTopicId);
    }
    this.topicEntryList.innerHTML = entries.length ? entries.map(entry => `
      <article class="world-topic-entry-card" data-topic-entry-action="open" data-entry-id="${escapeHtml(entry.id)}" tabindex="0" role="button" aria-label="Abrir ${escapeHtml(entry.title || 'item sem título')}">
        <span class="world-topic-entry-card-icon">${iconSvg('note')}</span>
        <div class="world-topic-entry-content">
          <h5>${escapeHtml(entry.title || 'Item sem título')}</h5>
          ${entry.description ? `<p>${escapeHtml(entry.description).replace(/\n/g, '<br>')}</p>` : '<p class="world-topic-entry-empty">Sem detalhes adicionais.</p>'}
        </div>
        <div class="world-topic-entry-buttons">
          <button type="button" class="btn btn-ghost world-topic-delete" data-topic-entry-action="delete" data-entry-id="${escapeHtml(entry.id)}">Remover</button>
        </div>
      </article>`).join('') : `<div class="world-topic-empty"><span>${iconSvg('note')}</span><p>Nenhum item cadastrado ainda.</p><small>Use “Criar item” para adicionar o primeiro.</small></div>`;
    this.renderWorldTopics();
  }

  saveTopicEntry() {
    const title = this.topicEntryTitle?.value.trim();
    if (!title) {
      this.topicEntryTitle?.focus();
      return;
    }
    const proj = window.appState.getActiveProject();
    const loc = this.getSelectedLocation();
    if (!proj || !loc || !this.activeTopicId) return;
    const entries = this.getEntries(this.activeTopicId);
    const description = this.topicEntryNotes?.value.trim() || '';
    if (this.editingEntryId) {
      const entry = entries.find(item => item.id === this.editingEntryId);
      if (entry) Object.assign(entry, { title, description });
    } else {
      entries.push({ id: `wb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title, description });
    }
    window.appState.updateActiveProject({ world: proj.world });
    this.resetTopicEntryForm();
    this.renderTopicEntries(entries);
    this.showTopicGallery();
  }

  editTopicEntry(entryId) {
    const loc = this.getSelectedLocation();
    const entry = loc ? this.getEntries(this.activeTopicId).find(item => item.id === entryId) : null;
    if (!entry) return;
    this.showTopicEditor();
    this.editingEntryId = entryId;
    if (this.topicEntryId) this.topicEntryId.value = entryId;
    if (this.topicEntryTitle) this.topicEntryTitle.value = entry.title || '';
    if (this.topicEntryNotes) this.topicEntryNotes.value = entry.description || '';
    if (this.btnSaveTopicEntry) this.btnSaveTopicEntry.textContent = 'Salvar alterações';
    if (this.btnCancelTopicEntry) this.btnCancelTopicEntry.hidden = false;
    this.topicEntryTitle?.focus();
  }

  showTopicEditor() {
    if (!this.editingEntryId) this.resetTopicEntryForm();
    if (this.topicGalleryView) this.topicGalleryView.hidden = true;
    if (this.topicEditorView) this.topicEditorView.hidden = false;
    this.topicEntryTitle?.focus();
  }

  showTopicGallery() {
    this.resetTopicEntryForm();
    if (this.topicEditorView) this.topicEditorView.hidden = true;
    if (this.topicGalleryView) this.topicGalleryView.hidden = false;
  }

  deleteTopicEntry(entryId) {
    const proj = window.appState.getActiveProject();
    const loc = this.getSelectedLocation();
    if (!proj || !loc || !this.activeTopicId) return;
    const entries = this.getEntries(this.activeTopicId);
    const index = entries.findIndex(item => item.id === entryId);
    if (index === -1) return;
    entries.splice(index, 1);
    window.appState.updateActiveProject({ world: proj.world });
    if (this.editingEntryId === entryId) this.resetTopicEntryForm();
    this.renderTopicEntries(entries);
  }

  resetTopicEntryForm() {
    this.editingEntryId = null;
    if (this.topicEntryId) this.topicEntryId.value = '';
    if (this.topicEntryTitle) this.topicEntryTitle.value = '';
    if (this.topicEntryNotes) this.topicEntryNotes.value = '';
    if (this.btnSaveTopicEntry) this.btnSaveTopicEntry.textContent = 'Adicionar item';
    if (this.btnCancelTopicEntry) this.btnCancelTopicEntry.hidden = true;
  }

  handleSaveSpell() {
    const proj = window.appState.getActiveProject();
    if (!proj) return;
    const name = document.getElementById('spell-name')?.value.trim();
    const cost = document.getElementById('spell-cost')?.value.trim();
    const range = document.getElementById('spell-range')?.value.trim();
    const components = document.getElementById('spell-components')?.value.trim();
    const effect = document.getElementById('spell-effect')?.value.trim();
    const lore = document.getElementById('spell-lore')?.value.trim();
    let tables = [];
    try {
      const rawTables = document.getElementById('spell-tables')?.value.trim();
      tables = rawTables ? JSON.parse(rawTables) : [];
      if (!Array.isArray(tables) || tables.some(table => !Array.isArray(table.columns) || !Array.isArray(table.rows) || table.rows.some(row => !Array.isArray(row)))) throw new Error();
    } catch {
      return alert('Informe as tabelas como JSON com title, columns e rows.');
    }
    const type = this.spellType?.value || 'magia';
    const school = document.getElementById('spell-school')?.value.trim();
    const level = document.getElementById('spell-level')?.value.trim();
    const duration = document.getElementById('spell-duration')?.value.trim();
    const castingTime = document.getElementById('spell-casting-time')?.value.trim();
    const concentration = document.getElementById('spell-concentration')?.checked;
    if (!name) return alert('Informe o nome da magia.');
    if (!proj.spells) proj.spells = [];
    const spellData = { name, type, school, level, duration, castingTime, concentration, cost, range, components, effect, lore, tables };
    if (this.editingSpellId) {
      const spell = proj.spells.find(item => item.id === this.editingSpellId);
      if (spell) Object.assign(spell, spellData);
    } else {
      proj.spells.push({ id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...spellData });
    }
    window.appState.updateActiveProject({ spells: proj.spells });
    this.modalSpell?.classList.remove('active');
    this.editingSpellId = null;
    this.renderSpells();
  }

  openSpellForm(spellId = null) {
    this.formSpell?.reset();
    this.editingSpellId = spellId;
    const proj = window.appState.getActiveProject();
    const spell = spellId ? proj?.spells?.find(item => item.id === spellId) : null;
    if (this.spellId) this.spellId.value = spell?.id || '';
    if (this.spellModalTitle) this.spellModalTitle.textContent = spell ? 'Editar registro do Grimório' : 'Novo registro do Grimório';
    if (this.btnSaveSpell) this.btnSaveSpell.textContent = spell ? 'Salvar alterações' : 'Salvar registro';
    if (spell) {
      document.getElementById('spell-name').value = spell.name || '';
      if (this.spellType) this.spellType.value = spell.type === 'ritual' ? 'ritual' : 'magia';
      document.getElementById('spell-school').value = spell.school || '';
      document.getElementById('spell-level').value = spell.level || '';
      document.getElementById('spell-cost').value = spell.cost || '';
      document.getElementById('spell-range').value = spell.range || '';
      document.getElementById('spell-duration').value = spell.duration || '';
      document.getElementById('spell-casting-time').value = spell.castingTime || '';
      document.getElementById('spell-components').value = spell.components || '';
      document.getElementById('spell-effect').value = spell.effect || '';
      document.getElementById('spell-lore').value = spell.lore || '';
      document.getElementById('spell-tables').value = spell.tables?.length ? JSON.stringify(spell.tables, null, 2) : '';
      document.getElementById('spell-concentration').checked = Boolean(spell.concentration);
    }
    this.modalSpell?.classList.add('active');
  }

  deleteSpell(spellId) {
    const proj = window.appState.getActiveProject();
    if (!proj?.spells) return;
    const spell = proj.spells.find(item => item.id === spellId);
    if (!spell || !window.confirm(`Remover "${spell.name}" do Grimório?`)) return;
    proj.spells = proj.spells.filter(s => s.id !== spellId);
    window.appState.updateActiveProject({ spells: proj.spells });
    this.renderSpells();
  }

  openSpellDetail(spellId) {
    const proj = window.appState.getActiveProject();
    const spell = proj?.spells?.find(item => item.id === spellId)
      || (proj?.systemId === 'dnd5e' ? (window.SCRYBA_DND5E_SPELLS || []).find(item => item.id === spellId) : null);
    if (!spell || !this.spellDetailModal) return;
    const isRitual = spell.type === 'ritual';
    document.getElementById('spell-detail-emblem').innerHTML = iconSvg(isRitual ? 'wand' : 'sparkles');
    document.getElementById('spell-detail-type').textContent = isRitual ? 'Ritual' : 'Magia';
    document.getElementById('spell-detail-name').textContent = spell.name || 'Sem nome';
    document.getElementById('spell-detail-school').textContent = spell.school || (isRitual ? 'Ritual arcano' : 'Registro do grimório');
    document.getElementById('spell-detail-level').textContent = spell.level === 0 ? 'Truque' : (spell.level ? `${spell.level}º círculo` : spell.cost || 'Sem círculo');
    const stats = [
      ['Tempo de conjuração', spell.castingTime || '—', 'clock'],
      ['Componentes', spell.components || '—', 'potion'],
      ['Alcance', spell.range || '—', 'compass'],
      ['Duração', spell.duration || '—', 'clock']
    ];
    document.getElementById('spell-detail-stats').innerHTML = stats.map(([label, value, icon]) => `
      <div class="spell-detail-stat"><span class="spell-detail-stat-icon">${iconSvg(icon)}</span><span><small>${label}</small><strong>${escapeHtml(value)}</strong></span></div>`).join('');
    document.getElementById('spell-detail-effect').textContent = spell.fullDescription || spell.effect || 'Nenhum efeito ou regra foi descrito.';
    const lore = document.getElementById('spell-detail-lore');
    if (lore) {
      lore.hidden = !spell.lore;
      lore.textContent = spell.lore || '';
    }
    const tables = document.getElementById('spell-detail-tables');
    if (tables) {
      tables.hidden = !spell.tables?.length;
      tables.innerHTML = (spell.tables || []).map(table => `<section class="spell-detail-table"><h3>${escapeHtml(table.title || 'Tabela')}</h3><div class="spell-detail-table-scroll"><table><thead><tr>${table.columns.map(column => `<th>${escapeHtml(column)}</th>`).join('')}</tr></thead><tbody>${table.rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('');
    }
    document.getElementById('spell-detail-tags').innerHTML = [
      spell.concentration ? `<span class="spell-detail-tag concentration">${iconSvg('target')} Concentração</span>` : '',
      isRitual ? `<span class="spell-detail-tag ritual">${iconSvg('wand')} Ritual</span>` : '',
      spell.cost && spell.level ? `<span class="spell-detail-tag">Custo: ${escapeHtml(spell.cost)}</span>` : '',
      spell.classes?.length ? `<span class="spell-detail-tag">Classes: ${escapeHtml(spell.classes.join(', '))}</span>` : '',
      spell.builtin ? `<span class="spell-detail-tag">Padrão · ${escapeHtml(spell.source || 'D&D 5e (2024)')}</span>` : ''
    ].filter(Boolean).join('');
    this.spellDetailModal.classList.add('active');
    this.spellDetailModal.setAttribute('aria-hidden', 'false');
  }

  closeSpellDetail() {
    this.spellDetailModal?.classList.remove('active');
    this.spellDetailModal?.setAttribute('aria-hidden', 'true');
  }

  renderSpells() {
    if (!this.spellsGrid) return;
    const proj = window.appState.getActiveProject();
    const allSpells = proj?.spells || [];
    const locations = this.getLocations(proj);
    const builtins = proj?.type === 'rpg' && proj.systemId === 'dnd5e' ? (window.SCRYBA_DND5E_SPELLS || []) : [];
    const controlsVisible = builtins.length > 0;
    if (this.spellCatalogControls) this.spellCatalogControls.hidden = !controlsVisible;
    if (this.spellCatalogAttribution) this.spellCatalogAttribution.hidden = !controlsVisible;
    if (!controlsVisible) {
      this.spellSearch = '';
      this.spellLevelFilter = '';
      this.spellSchoolFilter = '';
      this.spellClassFilter = '';
      this.spellSortOrder = 'name-asc';
      if (this.spellCatalogSearch) this.spellCatalogSearch.value = '';
      if (this.spellCatalogLevel) this.spellCatalogLevel.value = '';
      if (this.spellCatalogSchool) this.spellCatalogSchool.value = '';
      if (this.spellCatalogClass) this.spellCatalogClass.value = '';
    }
    const availableClasses = [...new Set(builtins.flatMap(spell => Array.isArray(spell.classes) ? spell.classes : (spell.classes || '').split(/[,;|]/)).map(name => String(name).trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (this.spellCatalogClass) {
      const selectedClass = this.spellClassFilter;
      this.spellCatalogClass.innerHTML = '<option value="">Todas as classes</option>' + availableClasses.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
      this.spellCatalogClass.value = selectedClass;
    }
    const matchesFilters = spell => {
      const classes = Array.isArray(spell.classes) ? spell.classes.join(' ') : (spell.classes || '');
      const searchText = `${spell.name} ${spell.effect} ${spell.fullDescription || ''} ${spell.school} ${classes}`.toLocaleLowerCase();
      const spellClasses = Array.isArray(spell.classes) ? spell.classes : (spell.classes || '').split(/[,;|]/);
      return (!this.spellSearch || searchText.includes(this.spellSearch.toLocaleLowerCase()))
        && (!this.spellLevelFilter || String(spell.level) === this.spellLevelFilter)
        && (!this.spellSchoolFilter || spell.school === this.spellSchoolFilter)
        && (!this.spellClassFilter || spellClasses.some(name => String(name).trim() === this.spellClassFilter));
    };
    const spells = [...builtins.filter(matchesFilters), ...allSpells.filter(matchesFilters)];
    const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
    if (controlsVisible) spells.sort((a, b) => {
      if (this.spellSortOrder === 'name-desc') return collator.compare(b.name, a.name);
      if (this.spellSortOrder === 'level-asc' || this.spellSortOrder === 'level-desc') {
        const delta = (Number(a.level) || 0) - (Number(b.level) || 0);
        return this.spellSortOrder === 'level-asc' ? delta || collator.compare(a.name, b.name) : -delta || collator.compare(a.name, b.name);
      }
      if (this.spellSortOrder === 'school') return collator.compare(a.school || '', b.school || '') || collator.compare(a.name, b.name);
      return collator.compare(a.name, b.name);
    });
    const resultCount = document.getElementById('spell-results-count');
    const filterSummary = this.spellCatalogControls?.querySelector('.spell-filter-menu > summary');
    if (filterSummary) {
      const activeFilters = [this.spellLevelFilter, this.spellSchoolFilter, this.spellClassFilter].filter(Boolean).length;
      filterSummary.textContent = activeFilters ? `Filtrar · ${activeFilters}` : 'Filtrar';
      filterSummary.parentElement.classList.toggle('is-active', activeFilters > 0);
    }
    const sortMenu = this.spellCatalogControls?.querySelector('.spell-sort-menu');
    sortMenu?.classList.toggle('is-active', this.spellSortOrder !== 'name-asc');
    sortMenu?.querySelectorAll('[data-spell-sort-option]').forEach(option => option.setAttribute('aria-pressed', String(option.dataset.spellSortOption === this.spellSortOrder)));
    if (resultCount && controlsVisible) resultCount.textContent = `${spells.length} resultado${spells.length === 1 ? '' : 's'}`;
    if (!spells.length && builtins.length) {
      this.spellsGrid.innerHTML = `<div class="spell-empty-state"><span>${iconSvg('sparkles')}</span><h4>Nenhuma magia encontrada</h4><p>Ajuste a busca ou os filtros para ver outros resultados.</p></div>`;
      return;
    }
    if (!spells.length) {
      this.spellsGrid.innerHTML = `<div class="spell-empty-state"><span>${iconSvg('sparkles')}</span><h4>Seu grimório está vazio</h4><p>Registre magias e rituais para manter as regras e a história do seu mundo reunidas.</p></div>`;
      return;
    }
    this.spellsGrid.innerHTML = spells.map(spell => `
      <article class="spell-card" data-spell-id="${escapeHtml(spell.id)}" data-spell-builtin="${Boolean(spell.builtin)}" tabindex="0" role="button" aria-label="Abrir ${escapeHtml(spell.name)}">
        <div class="spell-card-header"><h4 class="spell-name">${iconSvg(spell.type === 'ritual' ? 'wand' : 'sparkles')} ${escapeHtml(spell.name)}</h4><span class="spell-type-tag">${spell.type === 'ritual' ? 'Ritual' : 'Magia'}</span></div>
        ${spell.builtin ? '<span class="spell-standard-badge">Padrão · D&D 5e (2024)</span>' : ''}
        <div class="spell-meta-tags">
          ${spell.level === 0 ? '<span class="spell-tag">Truque</span>' : spell.level ? `<span class="spell-tag">${escapeHtml(spell.level)}º círculo</span>` : ''}
          ${spell.school ? `<span class="spell-tag">${escapeHtml(spell.school)}</span>` : ''}
          ${spell.locationId && locations.find(loc => loc.id === spell.locationId) ? `<span class="spell-tag">${escapeHtml(locations.find(loc => loc.id === spell.locationId).name)}</span>` : ''}
          ${spell.cost ? `<span class="spell-tag">Custo: ${escapeHtml(spell.cost)}</span>` : ''}
          ${spell.range ? `<span class="spell-tag">Alcance: ${escapeHtml(spell.range)}</span>` : ''}
          ${spell.components ? `<span class="spell-tag">Comp: ${escapeHtml(spell.components)}</span>` : ''}
          ${spell.classes?.length ? `<span class="spell-tag">${escapeHtml(spell.classes.join(', '))}</span>` : ''}
        </div>
        <p class="spell-effect"><strong>Efeito:</strong> ${escapeHtml(spell.effect || 'Não especificado.')}</p>
        ${spell.lore ? `<p class="spell-lore">"${escapeHtml(spell.lore)}"</p>` : ''}
        <div class="spell-card-actions">
          <button type="button" class="btn btn-ghost" data-spell-action="edit" data-spell-id="${escapeHtml(spell.id)}">Editar</button>
          <button type="button" class="btn btn-ghost spell-delete" data-spell-action="delete" data-spell-id="${escapeHtml(spell.id)}">Remover</button>
        </div>
      </article>`).join('');
  }
}

window.WorldbuildingModule = WorldbuildingModule;
