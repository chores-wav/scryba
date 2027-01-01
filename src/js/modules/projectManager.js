const RPG_SYSTEM_OPTIONS = [
  ['dnd5e', 'D&D 5e (2024)'],
  ['vampire-masquerade', 'Vampiro: A Máscara'],
  ['zombicide-chronicles', 'Zombicide: Chronicles'],
  ['mutants-masterminds', 'Mutantes & Malfeitores 3e']
];

/**
 * MÓDULO 1: GESTÃO DE PROJETOS E TELA INICIAL (SCRYBA)
 * Controla a tela inicial minimalista, lista interna de projetos e modal de criação.
 */

class ProjectManager {
  constructor() {
    this.libraryFilter = 'all'; // 'all', 'book', 'rpg'
    this.librarySearch = '';
    this.initElements();
    this.bindEvents();
  }

  initElements() {
    // Botões Principais da Tela Inicial (Scryba)
    this.btnHomeNewProject = document.getElementById('btn-home-new-project');
    this.btnHomeProjectsList = document.getElementById('btn-home-projects-list');
    this.recentsContainer = document.getElementById('scryba-recents-list');

    // Modal Novo Projeto
    this.modalNewProject = document.getElementById('modal-new-project');
    this.btnCloseNewModal = document.getElementById('btn-close-project-modal');
    this.btnCancelNewModal = document.getElementById('btn-cancel-project-modal');
    this.formNewProject = document.getElementById('form-new-project');

    // Campos do formulário Novo Projeto
    this.inputName = document.getElementById('proj-name');
    this.typeCards = document.querySelectorAll('.type-option-card');
    this.inputDescription = document.getElementById('proj-desc');
    this.systemGroup = document.getElementById('proj-system-group');
    this.inputSystemId = document.getElementById('proj-system');
    this.selectedType = 'book';

    // Modal Lista de Projetos (Biblioteca Interna)
    this.modalProjectsList = document.getElementById('modal-projects-list');
    this.btnCloseProjectsModal = document.getElementById('btn-close-projects-modal');
    this.btnCancelProjectsModal = document.getElementById('btn-cancel-projects-modal');
    this.btnProjectsModalCreate = document.getElementById('btn-projects-modal-create');
    this.btnValidateScryba = document.getElementById('btn-validate-scryba');
    this.modalValidateScryba = document.getElementById('modal-validate-scryba');
    this.validateProgress = document.getElementById('validate-scryba-progress');
    this.validateResult = document.getElementById('validate-scryba-result');
    this.btnImportScryba = document.getElementById('btn-import-scryba');
    this.btnSyncDevices = document.getElementById('btn-sync-devices');
    this.modalSyncDevices = document.getElementById('modal-sync-devices');
    this.syncStatus = document.getElementById('sync-devices-status');
    this.syncQr = document.getElementById('sync-devices-qr');
    this.syncAddress = document.getElementById('sync-devices-address');
    this.characterShareModal = document.getElementById('modal-character-share');
    this.characterShareStatus = this.characterShareModal?.querySelector('[data-character-share-status]');
    this.characterShareQr = this.characterShareModal?.querySelector('[data-character-share-qr]');
    this.characterShareAddress = this.characterShareModal?.querySelector('[data-character-share-address]');
    this.characterShareReview = this.characterShareModal?.querySelector('[data-character-share-review]');
    this.modalImportScryba = document.getElementById('modal-import-scryba');
    this.importProgress = document.getElementById('import-scryba-progress');
    this.importPreview = document.getElementById('import-scryba-preview');
    this.importActions = document.getElementById('import-scryba-actions');
    this.importToken = null;
    this.importBusy = false;
    this.importPreparing = false;
    this.projectsSearchInput = document.getElementById('projects-search-input');
    this.projectFilterPills = document.querySelectorAll('.project-filter-pill');
    this.modalProjectsEntries = document.getElementById('modal-projects-entries');

    this.modalEditProject = document.getElementById('modal-edit-project');
    this.formEditProject = document.getElementById('form-edit-project');
    this.inputEditProjectName = document.getElementById('edit-project-name');
    this.inputEditProjectDescription = document.getElementById('edit-project-description');
    this.btnCloseEditProject = document.getElementById('btn-close-edit-project');
    this.btnCancelEditProject = document.getElementById('btn-cancel-edit-project');
    this.editingProjectId = null;
  }

  bindEvents() {
    // Ação: + Novo Projeto (Tela Inicial)
    const handleOpenNewModal = () => this.openNewModal();
    if (this.btnHomeNewProject) this.btnHomeNewProject.addEventListener('click', handleOpenNewModal);

    // Ação: Abrir Modal "Lista de Projetos"
    if (this.btnHomeProjectsList) {
      this.btnHomeProjectsList.addEventListener('click', () => {
        this.openProjectsListModal();
      });
    }

    // Fechar Modal Novo Projeto
    if (this.btnCloseNewModal) this.btnCloseNewModal.addEventListener('click', () => this.closeNewModal());
    if (this.btnCancelNewModal) this.btnCancelNewModal.addEventListener('click', () => this.closeNewModal());

    // Fechar Modal Lista de Projetos
    if (this.btnCloseProjectsModal) this.btnCloseProjectsModal.addEventListener('click', () => this.closeProjectsListModal());
    if (this.btnCancelProjectsModal) this.btnCancelProjectsModal.addEventListener('click', () => this.closeProjectsListModal());
    this.btnCloseEditProject?.addEventListener('click', () => this.closeEditProjectModal());
    this.btnCancelEditProject?.addEventListener('click', () => this.closeEditProjectModal());
    const closeValidator = () => {
      this.modalValidateScryba?.classList.remove('active');
      this.modalValidateScryba?.setAttribute('aria-hidden', 'true');
    };
    this.btnValidateScryba?.addEventListener('click', () => this.validatePackage());
    this.btnImportScryba?.addEventListener('click', () => this.startImportPreview());
    this.btnSyncDevices?.addEventListener('click', () => this.startLocalSync());
    document.getElementById('btn-home-receive-character')?.addEventListener('click', () => this.startCharacterReceive());
    this.characterShareModal?.querySelectorAll('[data-close-character-share]').forEach(button => button.addEventListener('click', () => this.stopCharacterReceive()));
    this.characterShareModal?.addEventListener('click', event => {
      if (event.target === this.characterShareModal) this.stopCharacterReceive();
      if (event.target.closest('[data-cancel-character-import]')) void this.resolveIncomingCharacter('');
    });
    window.scrybaPlatform?.onIncomingCharacterShare?.(transfer => this.showIncomingCharacter(transfer));
    const closeSync = () => this.stopLocalSync();
    document.getElementById('btn-close-sync-devices')?.addEventListener('click', closeSync);
    document.getElementById('btn-stop-sync-devices')?.addEventListener('click', closeSync);
    this.modalSyncDevices?.addEventListener('click', event => { if (event.target === this.modalSyncDevices) closeSync(); });
    const closeImport = () => this.closeImportPreview();
    document.getElementById('btn-close-import-scryba')?.addEventListener('click', closeImport);
    this.modalImportScryba?.addEventListener('click', event => { if (event.target === this.modalImportScryba) closeImport(); });
    document.getElementById('btn-close-validate-scryba')?.addEventListener('click', closeValidator);
    document.getElementById('btn-dismiss-validate-scryba')?.addEventListener('click', closeValidator);
    this.modalValidateScryba?.addEventListener('click', event => { if (event.target === this.modalValidateScryba) closeValidator(); });
    this.modalEditProject?.addEventListener('click', event => {
      if (event.target === this.modalEditProject) this.closeEditProjectModal();
    });
    this.formEditProject?.addEventListener('submit', event => {
      event.preventDefault();
      this.handleEditProject();
    });

    // Botão "+ Novo Projeto" de dentro da Lista de Projetos
    if (this.btnProjectsModalCreate) {
      this.btnProjectsModalCreate.addEventListener('click', () => {
        this.closeProjectsListModal();
        this.openNewModal();
      });
    }

    // Busca na Lista de Projetos
    if (this.projectsSearchInput) {
      this.projectsSearchInput.addEventListener('input', (e) => {
        this.librarySearch = e.target.value.toLowerCase().trim();
        this.renderProjectsListModal();
      });
    }

    // Filtros por Categoria (Todos / Livros / RPG)
    this.projectFilterPills.forEach(pill => {
      pill.addEventListener('click', () => {
        this.projectFilterPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        this.libraryFilter = pill.dataset.filter;
        this.renderProjectsListModal();
      });
    });

    // Seleção de Pasta Nativa do Windows via Electron
    // Seleção visual do tipo de projeto (Livro vs RPG)
    this.typeCards.forEach(card => {
      card.addEventListener('click', () => {
        this.typeCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        this.selectedType = card.dataset.type;
        this.updateSystemSelector();
      });
    });

    // Submissão do Formulário de Criação
    if (this.formNewProject) {
      this.formNewProject.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleCreateProject();
      });
    }

    // Atualização reativa de listas
    window.appState.subscribe(() => {
      this.renderRecentProjects();
      this.renderProjectsListModal();
    });
    window.scrybaPlatform?.onSyncedProjectImported?.(project => window.appState.registerImportedProject(project));
  }

  async startLocalSync() {
    if (!window.scrybaPlatform?.startLocalSyncSession) return;
    this.modalSyncDevices.classList.add('active');
    this.modalSyncDevices.setAttribute('aria-hidden', 'false');
    this.syncQr.hidden = true;
    this.syncAddress.hidden = true;
    this.syncStatus.textContent = 'Iniciando uma sessão temporária…';
    this.btnSyncDevices.disabled = true;
    try {
      if (window.editorModule?.saveTimeout) {
        clearTimeout(window.editorModule.saveTimeout);
        await window.editorModule.saveCurrentChapterDirectly?.();
      }
      const projects = structuredClone(window.appState.projects || []);
      const result = await window.scrybaPlatform.startLocalSyncSession(projects);
      if (!result.success) throw new Error(result.error || 'Não foi possível iniciar a sessão.');
      this.syncQr.src = result.qrDataUrl;
      this.syncQr.hidden = false;
      this.syncAddress.textContent = `Endereço local: http://${result.host}:${result.port}`;
      this.syncAddress.hidden = false;
      this.syncStatus.textContent = 'Leia o QR Code no Scryba Mobile. A sessão expira automaticamente em 5 minutos.';
    } catch (error) {
      this.syncStatus.textContent = `Não foi possível iniciar: ${error.message}`;
    } finally {
      this.btnSyncDevices.disabled = false;
    }
  }

  async stopLocalSync() {
    await window.scrybaPlatform?.stopLocalSyncSession?.();
    this.modalSyncDevices?.classList.remove('active');
    this.modalSyncDevices?.setAttribute('aria-hidden', 'true');
    this.syncQr?.removeAttribute('src');
  }

  async startCharacterReceive() {
    if (!window.scrybaPlatform?.startCharacterShareSession) return;
    this.characterShareModal.classList.add('active');
    this.characterShareModal.setAttribute('aria-hidden', 'false');
    this.characterShareQr.hidden = true;
    this.characterShareAddress.hidden = true;
    this.characterShareReview.hidden = true;
    this.characterShareStatus.textContent = 'Iniciando uma sessão temporária…';
    try {
      const result = await window.scrybaPlatform.startCharacterShareSession();
      if (!result.success) throw new Error(result.error || 'Não foi possível iniciar a recepção.');
      this.characterShareQr.src = result.qrDataUrl;
      this.characterShareQr.hidden = false;
      this.characterShareAddress.textContent = `Endereço local: http://${result.host}:${result.port}`;
      this.characterShareAddress.hidden = false;
      this.characterShareStatus.textContent = 'Mostre este QR Code ao jogador. A sessão recebe uma ficha e expira em 5 minutos.';
    } catch (error) { this.characterShareStatus.textContent = `Não foi possível iniciar: ${error.message}`; }
  }

  showIncomingCharacter(transfer) {
    this.pendingCharacterTransfer = transfer;
    this.characterShareQr.hidden = true;
    this.characterShareStatus.textContent = 'Ficha recebida. Escolha a campanha de destino e confirme.';
    const campaigns = (window.appState.projects || []).filter(project => project.type === 'rpg' && project.systemId === transfer.character.systemId);
    this.characterShareReview.hidden = false;
    this.characterShareReview.innerHTML = `<h4>${this.escapeHtml(transfer.character.name)}</h4><p>${this.escapeHtml(transfer.character.systemId)} · ${transfer.character.characterType === 'npc' ? 'NPC' : 'PJ'}</p><label>Salvar na campanha<select data-character-campaign><option value="">Escolha uma campanha</option>${campaigns.map(project => `<option value="${this.escapeHtml(project.id)}">${this.escapeHtml(project.title || project.metadata?.title || 'Campanha')}</option>`).join('')}</select></label><div class="character-share-actions"><button type="button" class="btn btn-ghost" data-cancel-character-import>Recusar</button><button type="button" class="btn btn-primary" data-character-campaign-confirm ${campaigns.length ? '' : 'disabled'}>Salvar personagem</button></div>`;
    this.characterShareReview.querySelector('[data-character-campaign-confirm]')?.addEventListener('click', () => {
      const projectId = this.characterShareReview.querySelector('[data-character-campaign]')?.value;
      if (projectId) void this.resolveIncomingCharacter(projectId);
    });
    if (!campaigns.length) this.characterShareStatus.textContent = 'Não há campanhas do mesmo sistema. Crie ou abra uma campanha compatível e tente novamente.';
  }

  escapeHtml(value) { return String(value || '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]); }

  async resolveIncomingCharacter(projectId) {
    const transfer = this.pendingCharacterTransfer;
    if (!transfer) return;
    try {
      if (projectId) {
        const campaign = window.appState.projects.find(project => project.id === projectId);
        if (!campaign || campaign.systemId !== transfer.character.systemId) throw new Error('Selecione uma campanha compatível com o sistema da ficha.');
        if (!window.confirm(`Salvar “${transfer.character.name}” em “${campaign.title || campaign.metadata?.title}”?`)) return;
        await window.appState.addSharedCharacter(projectId, transfer.character);
        this.characterShareStatus.textContent = 'Personagem salvo na campanha.';
      } else this.characterShareStatus.textContent = 'Transferência recusada.';
      await window.scrybaPlatform.resolveCharacterShare(transfer.transferId);
      this.pendingCharacterTransfer = null;
      setTimeout(() => this.stopCharacterReceive(), 900);
    } catch (error) { this.characterShareStatus.textContent = `Não foi possível salvar: ${error.message}`; }
  }

  async stopCharacterReceive() {
    await window.scrybaPlatform?.stopCharacterShareSession?.();
    this.pendingCharacterTransfer = null;
    this.characterShareModal?.classList.remove('active');
    this.characterShareModal?.setAttribute('aria-hidden', 'true');
    this.characterShareQr?.removeAttribute('src');
  }

  async startImportPreview() {
    if (!window.scrybaPlatform?.prepareScrybaImport) {
      alert('A importação está disponível na versão desktop do Scryba.');
      return;
    }
    this.modalImportScryba.classList.add('active');
    this.modalImportScryba.setAttribute('aria-hidden', 'false');
    this.importPreview.hidden = true;
    this.importActions.hidden = true;
    this.importActions.replaceChildren();
    this.importProgress.textContent = 'Escolha um arquivo .scryba no seletor do sistema.';
    this.importPreparing = true;
    document.getElementById('btn-close-import-scryba').disabled = true;
    const stopProgress = window.scrybaPlatform.onProjectImportProgress?.(progress => {
      this.importProgress.textContent = progress.totalBytes
        ? `Preparando cópia temporária: ${Math.min(100, Math.round(progress.bytes / progress.totalBytes * 100))}%.`
        : progress.totalFiles
        ? `Validando pacote: ${progress.checkedFiles || 0} de ${progress.totalFiles} arquivos (${progress.progress}%).`
        : progress.phase === 'extracting' || progress.phase === 'verifying'
          ? `${progress.phase === 'extracting' ? 'Extraindo' : 'Conferindo arquivos'}: ${progress.completed} de ${progress.total} (${progress.progress}%).`
          : 'Criando uma cópia temporária e validando o pacote…';
    });
    try {
      const response = await window.scrybaPlatform.prepareScrybaImport();
      if (response.canceled) {
        this.importProgress.textContent = 'Importação cancelada.';
        return;
      }
      if (!response.success) {
        const failures = response.validation?.failures?.map(item => item.file ? `${item.file}: ${item.message}` : item.message) || [];
        this.importProgress.textContent = `${response.validation?.status === 'incompatible' ? 'Pacote incompatível.' : 'Pacote não pode ser importado.'} ${[...failures, response.error].filter(Boolean).join(' ')}`;
        return;
      }
      this.importToken = response.token;
      this.renderImportPreview(response.preview, response.conflict, response.storageLabel);
    } catch (error) {
      this.importProgress.textContent = `Falha ao preparar a importação: ${error.message}`;
    } finally {
      stopProgress?.();
      this.importPreparing = false;
      document.getElementById('btn-close-import-scryba').disabled = false;
    }
  }

  renderImportPreview(preview, conflict, storageLabel) {
    const details = document.createElement('section');
    details.className = `project-list-entry scryba-validation-result is-${preview.integrity}`;
    const heading = document.createElement('h4');
    heading.textContent = preview.title;
    details.append(heading);
    const rows = [
      `Tipo: ${preview.type}`, `ID original: ${preview.id}`, `Descrição: ${preview.description || 'Sem descrição'}`,
      `${preview.chapters} capítulo(s)`, `${preview.characters} personagem(ns)`, `${preview.locations} local(is)`,
      `${preview.diagramNodes} nó(s) de diagrama`, `${preview.moodboard} elemento(s) no moodboard`,
      `${preview.media} mídia(s)`, `${preview.audio} áudio(s)`, `${preview.history} snapshot(s) de histórico`,
      `Integridade: ${({ valid: 'Válido', 'valid-with-warnings': 'Válido com avisos', incomplete: 'Incompleto' })[preview.integrity] || preview.integrity}`,
      `Pasta central: ${storageLabel}`
    ];
    const list = document.createElement('ul');
    rows.forEach(text => { const row = document.createElement('li'); row.textContent = text; list.append(row); });
    details.append(list);
    if (preview.warnings?.length) {
      const warningTitle = document.createElement('strong'); warningTitle.textContent = 'Avisos do manifesto'; details.append(warningTitle);
      const warningList = document.createElement('ul');
      preview.warnings.forEach(item => { const row = document.createElement('li'); row.textContent = `${item.file ? `${item.file}: ` : ''}${item.message}`; warningList.append(row); });
      details.append(warningList);
    }
    if (conflict.kind === 'same') {
      const note = document.createElement('p'); note.textContent = `Este projeto já existe com o mesmo conteúdo: “${conflict.project.title}”. Uma cópia não será criada.`; details.append(note);
    } else if (conflict.kind === 'different') {
      const note = document.createElement('p'); note.textContent = `Já existe um projeto com este ID e conteúdo diferente: “${conflict.project.title}”. Escolha uma opção explícita.`; details.append(note);
    } else if (conflict.titleCollision) {
      const note = document.createElement('p'); note.textContent = 'Já existe um projeto com o mesmo nome. Será importado como projeto independente, em uma pasta com nome disponível.'; details.append(note);
    }
    this.importPreview.replaceChildren(details);
    this.importPreview.hidden = false;
    this.importProgress.textContent = 'Pacote validado. Revise a prévia e confirme para importar.';
    this.importActions.replaceChildren();
    const addButton = (label, style, action) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = `btn ${style}`; button.textContent = label;
      button.addEventListener('click', action); this.importActions.append(button);
    };
    if (conflict.kind === 'none') addButton('Importar projeto', 'btn-primary', () => this.commitImport('import'));
    if (conflict.kind === 'different') {
      addButton('Importar como cópia', 'btn-primary', () => this.commitImport('copy'));
      addButton('Substituir com backup…', 'btn-secondary', () => this.commitImport('replace'));
    }
    addButton('Cancelar', 'btn-ghost', () => this.closeImportPreview());
    this.importActions.hidden = false;
  }

  async commitImport(strategy) {
    if (!this.importToken || this.importBusy) return;
    this.importBusy = true;
    const token = this.importToken;
    document.getElementById('btn-close-import-scryba').disabled = true;
    this.importActions.querySelectorAll('button').forEach(button => { button.disabled = true; });
    this.importProgress.textContent = 'Preparando arquivos para importação…';
    const stopProgress = window.scrybaPlatform.onProjectImportProgress?.(progress => {
      this.importProgress.textContent = progress.total
        ? `${progress.phase === 'extracting' ? 'Extraindo' : 'Conferindo arquivos'}: ${progress.completed} de ${progress.total} (${progress.progress}%).`
        : 'Revalidando o pacote antes da extração…';
    });
    try {
      const result = await window.scrybaPlatform.commitScrybaImport({ token, strategy });
      this.importToken = null;
      if (!result.success) throw new Error(result.error || 'A importação não foi concluída.');
      window.appState.registerImportedProject(result.project);
      if (result.integrity === 'incomplete') {
        const missing = (result.warnings || []).map(item => item.message).filter(Boolean);
        this.importProgress.textContent = 'Projeto importado parcialmente; o pacote declara recursos ausentes.';
        alert(`Projeto importado parcialmente. Alguns recursos estão ausentes e não foram restaurados.${missing.length ? `\n\n${missing.join('\n')}` : ''}`);
      } else {
        this.importProgress.textContent = 'Projeto importado e registrado. Abrindo projeto…';
      }
      if (result.cleanupWarning) alert(result.cleanupWarning);
      this.modalImportScryba.classList.remove('active');
      this.modalImportScryba.setAttribute('aria-hidden', 'true');
      this.closeProjectsListModal();
      window.appRouter.navigate('project-home');
    } catch (error) {
      this.importProgress.textContent = `Falha na importação: ${error.message}`;
      this.importActions.querySelectorAll('button').forEach(button => { button.disabled = false; });
    } finally {
      stopProgress?.();
      this.importBusy = false;
      document.getElementById('btn-close-import-scryba').disabled = false;
    }
  }

  async closeImportPreview() {
    if (this.importBusy || this.importPreparing) return;
    if (this.importToken) {
      const token = this.importToken; this.importToken = null;
      await window.scrybaPlatform?.cancelScrybaImport?.(token);
    }
    this.modalImportScryba?.classList.remove('active');
    this.modalImportScryba?.setAttribute('aria-hidden', 'true');
  }

  async validatePackage() {
    if (!window.scrybaPlatform?.validateScrybaPackage) {
      alert('O validador está disponível na versão desktop do Scryba.');
      return;
    }
    this.modalValidateScryba?.classList.add('active');
    this.modalValidateScryba?.setAttribute('aria-hidden', 'false');
    this.validateResult.hidden = true;
    this.validateResult.replaceChildren();
    this.validateProgress.textContent = 'Escolha um arquivo .scryba no seletor do sistema.';
    const stopProgress = window.scrybaPlatform.onProjectValidationProgress?.(progress => {
      this.validateProgress.textContent = `Validando conteúdo: ${progress.checkedFiles} de ${progress.totalFiles} arquivos (${progress.progress}%).`;
    });
    try {
      const response = await window.scrybaPlatform.validateScrybaPackage();
      if (response.canceled) {
        this.validateProgress.textContent = 'Validação cancelada.';
        return;
      }
      if (!response.success) throw new Error(response.error || 'Não foi possível validar o arquivo.');
      this.renderValidationResult(response.result);
      this.validateProgress.textContent = 'Verificação concluída.';
    } catch (error) {
      this.validateProgress.textContent = `Falha ao validar: ${error.message}`;
    } finally {
      stopProgress?.();
    }
  }

  renderValidationResult(result) {
    const labels = {
      valid: 'Válido', 'valid-with-warnings': 'Válido com avisos', incomplete: 'Incompleto',
      invalid: 'Inválido', incompatible: 'Incompatível'
    };
    const section = document.createElement('section');
    section.className = `project-list-entry scryba-validation-result is-${result.status}`;
    const heading = document.createElement('h4');
    heading.textContent = `${labels[result.status] || 'Inválido'} — ${result.fileName}`;
    section.append(heading);
    const summary = document.createElement('p');
    const project = result.project ? `${result.project.title} (ID: ${result.project.id})` : 'Projeto não identificado';
    summary.textContent = `${project} · Formato ${result.formatVersion ?? 'não identificado'} · ${result.checkedFiles} arquivo(s) verificado(s), ${result.intactFiles} íntegro(s) · ${result.warningCount} aviso(s)`;
    section.append(summary);
    const appendList = (title, entries, textForEntry) => {
      if (!entries?.length) return;
      const label = document.createElement('strong'); label.textContent = title; section.append(label);
      const list = document.createElement('ul');
      entries.forEach(item => { const row = document.createElement('li'); row.textContent = textForEntry(item); list.append(row); });
      section.append(list);
    };
    appendList('Falhas', result.failures, item => `${item.file ? `${item.file}: ` : ''}${item.message}`);
    appendList('Avisos', result.warnings, item => `${item.file ? `${item.file}: ` : ''}${item.message}`);
    appendList('Recursos externos', result.externalResources, item => `${item.reference || 'Referência'}: ${item.url || item.resource || ''}`);
    this.validateResult.replaceChildren(section);
    this.validateResult.hidden = false;
  }

  // --- MODAL NOVO PROJETO ---
  openNewModal() {
    if (this.formNewProject) this.formNewProject.reset();
    this.selectedType = 'book';
    if (this.inputSystemId) this.inputSystemId.value = '';
    this.updateSystemSelector();
    this.typeCards.forEach(c => {
      c.classList.toggle('selected', c.dataset.type === 'book');
    });
    this.modalNewProject.classList.add('active');
    setTimeout(() => this.inputName.focus(), 100);
  }

  closeNewModal() {
    this.modalNewProject.classList.remove('active');
  }

  updateSystemSelector() {
    if (this.systemGroup) this.systemGroup.hidden = this.selectedType !== 'rpg';
    if (this.inputSystemId) this.inputSystemId.required = this.selectedType === 'rpg';
  }

  handleCreateProject() {
    const title = this.inputName.value.trim();
    const description = this.inputDescription.value.trim();
    const systemId = this.inputSystemId?.value || '';

    if (!title) {
      alert('Por favor, informe o nome do projeto.');
      return;
    }
    if (this.selectedType === 'rpg' && !RPG_SYSTEM_OPTIONS.some(([id]) => id === systemId)) {
      this.inputSystemId?.reportValidity();
      return;
    }
    if (window.appState.projects.some(project => project.title.toLocaleLowerCase() === title.toLocaleLowerCase())) {
      alert('Já existe um projeto com esse nome. Escolha outro para manter a pasta de cada projeto identificável.');
      return;
    }

    const newProj = window.appState.createProject({
      title,
      type: this.selectedType,
      description,
      systemId: this.selectedType === 'rpg' ? systemId : null
    });

    this.closeNewModal();

    window.appRouter.navigate('project-home');
  }

  // --- MODAL LISTA DE PROJETOS ---
  openProjectsListModal() {
    this.modalProjectsList.classList.add('active');
    if (this.projectsSearchInput) {
      this.projectsSearchInput.value = '';
      this.librarySearch = '';
    }
    this.renderProjectsListModal();
  }

  closeProjectsListModal() {
    this.modalProjectsList.classList.remove('active');
  }

  renderProjectsListModal() {
    if (!this.modalProjectsEntries) return;

    let projects = window.appState.getProjects(this.libraryFilter);

    // Filtra pelo campo de pesquisa
    if (this.librarySearch) {
      projects = projects.filter(p => 
        p.title.toLowerCase().includes(this.librarySearch) ||
        (p.description && p.description.toLowerCase().includes(this.librarySearch))
      );
    }

    if (projects.length === 0) {
      this.modalProjectsEntries.innerHTML = `
        <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
          <div style="font-size: 2.2rem; margin-bottom: 8px;">${iconSvg('library')}</div>
          <p style="font-size: 0.95rem; font-weight: 500;">Nenhum projeto encontrado</p>
          <span style="font-size: 0.8rem; color: var(--text-faint);">Tente outro termo de busca ou crie um novo projeto.</span>
        </div>
      `;
      return;
    }

    this.modalProjectsEntries.innerHTML = projects.map(proj => {
      const isBook = proj.type === 'book';
      const icon = iconSvg(isBook ? 'book' : 'dice');
      const badgeClass = isBook ? 'badge-book' : 'badge-rpg';
      const badgeText = isBook ? 'LIVRO' : 'RPG';
      const chapterCount = proj.chapters ? proj.chapters.length : 0;
      const charCount = proj.characters ? proj.characters.length : 0;

      return `
        <div class="project-list-entry" data-id="${proj.id}">
          <div class="project-list-entry-header">
            <div class="project-list-entry-left">
              <div class="project-list-entry-icon">${icon}</div>
              <div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="project-list-entry-title">${escapeHtml(proj.title)}</span>
                  <span class="badge ${badgeClass}">${badgeText}</span>
                </div>
                <div style="font-size: 0.73rem; color: var(--text-faint); margin-top: 2px;">
                  Atualizado em ${new Date(proj.updatedAt || proj.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>
            <button type="button" class="btn-icon btn-delete-proj" data-id="${proj.id}" title="Excluir projeto" aria-label="Excluir ${escapeHtml(proj.title)}" style="color: var(--text-faint);">
              ${iconSvg('trash')}
            </button>
            <button type="button" class="btn-icon btn-edit-proj" data-id="${proj.id}" title="Editar projeto" aria-label="Editar ${escapeHtml(proj.title)}">${iconSvg('edit')}</button>
          </div>

          <p class="project-list-entry-desc">${escapeHtml(proj.description || 'Sem descrição cadastrada.')}</p>

          <div class="project-list-entry-footer">
            <div style="display: flex; gap: 14px;">
              <span>${iconSvg(isBook ? 'book' : 'note')} ${chapterCount} ${isBook ? 'Capítulos' : 'Anotações'}</span>
              <span>${iconSvg('users')} ${charCount} Personagens</span>
            </div>
            <button class="btn btn-secondary btn-open-project" data-id="${proj.id}" style="padding: 5px 12px; font-size: 0.82rem;">
              Abrir Projeto ${iconSvg('arrow-right')}
            </button>
            <button type="button" class="btn btn-ghost btn-export-scryba" data-id="${proj.id}" title="Criar pacote portátil do projeto" style="padding: 5px 10px; font-size: 0.82rem;">Exportar .scryba</button>
          </div>
        </div>
      `;
    }).join('');

    // Eventos dos botões de abrir
    this.modalProjectsEntries.querySelectorAll('.btn-open-project').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const projId = btn.dataset.id;
        this.openProjectById(projId);
      });
    });

    this.modalProjectsEntries.querySelectorAll('.btn-edit-proj').forEach(btn => {
      btn.addEventListener('click', event => {
        event.stopPropagation();
        this.openEditProjectModal(btn.dataset.id);
      });
    });

    this.modalProjectsEntries.querySelectorAll('.btn-export-scryba').forEach(btn => {
      btn.addEventListener('click', async event => {
        event.stopPropagation();
        const project = window.appState.projects.find(item => item.id === btn.dataset.id);
        if (!project || !window.scrybaPlatform?.prepareProjectExport) {
          alert('A exportação de projetos está disponível na versão desktop do Scryba.');
          return;
        }
        const originalLabel = btn.textContent;
        btn.disabled = true;
        const stopProgress = window.scrybaPlatform.onProjectExportProgress?.(progress => {
          btn.textContent = progress.phase === 'complete' ? 'Finalizando…' : `Exportando ${progress.progress}%`;
        });
        try {
          if (window.appState.activeProject?.id === project.id && window.editorModule?.saveCurrentChapterDirectly) {
            clearTimeout(window.editorModule.saveTimeout);
            const flushed = await window.editorModule.saveCurrentChapterDirectly();
            if (flushed?.success === false) throw new Error(flushed.error || 'Não foi possível salvar as alterações recentes.');
          }
          const latestProject = window.appState.projects.find(item => item.id === project.id) || project;
          const prepared = await window.scrybaPlatform.prepareProjectExport(structuredClone(latestProject));
          if (!prepared.success) throw new Error(prepared.error || 'Não foi possível preparar o projeto.');
          const missing = (prepared.warnings || []).filter(item => item.type.includes('missing') || item.type.includes('unreadable'));
          if (missing.length && !confirm(`Foram encontrados ${missing.length} recurso(s) ausente(s) ou inacessível(is). Eles serão registrados no manifesto e o pacote ficará marcado como incompleto. Deseja continuar para escolher o destino?`)) {
            await window.scrybaPlatform.cancelPreparedProjectExport(prepared.token);
            return;
          }
          const result = await window.scrybaPlatform.savePreparedProjectExport(prepared.token);
          if (result.canceled) return;
          if (!result.success) throw new Error(result.error || 'Não foi possível salvar o pacote.');
          alert(`Projeto exportado com sucesso para:\n${result.filePath}`);
        } catch (error) {
          alert(`Falha ao exportar: ${error.message}`);
        } finally {
          stopProgress?.();
          btn.disabled = false;
          btn.textContent = originalLabel;
        }
      });
    });

    // Clique direto no card também abre
    this.modalProjectsEntries.querySelectorAll('.project-list-entry').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.btn-delete-proj, .btn-edit-proj, .btn-export-scryba')) return;
        const projId = card.dataset.id;
        this.openProjectById(projId);
      });
    });

    // Eventos de exclusão
    this.modalProjectsEntries.querySelectorAll('.btn-delete-proj').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const projId = btn.dataset.id;
        const proj = window.appState.projects.find(p => p.id === projId);
        const name = proj ? proj.title : 'este projeto';
        if (confirm(`Tem certeza que deseja excluir "${name}"? A pasta do projeto, os arquivos e o histórico serão apagados do computador. Não pode ser desfeito.`)) {
          btn.disabled = true;
          try {
            const result = await window.appState.deleteProject(projId);
            if (!result?.success) alert(result?.error || 'Não foi possível excluir o projeto.');
          } catch (error) {
            alert(`Não foi possível excluir o projeto: ${error.message}`);
          } finally {
            btn.disabled = false;
          }
        }
      });
    });
  }

  openEditProjectModal(projectId) {
    const project = window.appState.projects.find(item => item.id === projectId);
    if (!project || !this.modalEditProject) return;
    this.editingProjectId = projectId;
    this.inputEditProjectName.value = project.title || '';
    this.inputEditProjectDescription.value = project.description || '';
    this.modalEditProject.classList.add('active');
    setTimeout(() => this.inputEditProjectName.focus(), 50);
  }

  closeEditProjectModal() {
    this.modalEditProject?.classList.remove('active');
    this.editingProjectId = null;
  }

  async handleEditProject() {
    if (!this.editingProjectId) return;
    const result = await window.appState.updateProjectDetails(this.editingProjectId, {
      title: this.inputEditProjectName.value,
      description: this.inputEditProjectDescription.value
    });
    if (!result.success) {
      alert(result.error);
      return;
    }
    this.closeEditProjectModal();
  }

  openProjectById(projId) {
    window.appState.setActiveProject(projId);
    this.closeProjectsListModal();
    window.appRouter.navigate('project-home');
  }

  // --- PROJETOS RECENTES NO DASHBOARD ---
  renderRecentProjects() {
    if (!this.recentsContainer) return;
    const projects = window.appState.getProjects('all')
      .slice()
      .sort((left, right) => new Date(right.updatedAt || right.createdAt || 0) - new Date(left.updatedAt || left.createdAt || 0))
      .slice(0, 1);

    if (projects.length === 0) {
      this.recentsContainer.innerHTML = `
        <div style="color: var(--text-faint); font-size: 0.82rem; padding: 12px;">
          Nenhum projeto recente. Crie um novo para começar.
        </div>
      `;
      return;
    }

    this.recentsContainer.innerHTML = projects.map(proj => {
      const isBook = proj.type === 'book';
      const icon = iconSvg(isBook ? 'book' : 'dice');
      const badgeClass = isBook ? 'badge-book' : 'badge-rpg';
      const badgeText = isBook ? 'LIVRO' : 'RPG';

      return `
        <div class="scryba-recent-card" data-id="${proj.id}" title="Abrir ${escapeHtml(proj.title)}">
          <div class="scryba-recent-info">
            <div class="scryba-recent-icon">${icon}</div>
            <span class="scryba-recent-title">${escapeHtml(proj.title)}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="scryba-recent-badge ${badgeClass}">${badgeText}</span>
            <span class="scryba-recent-arrow">${iconSvg('arrow-right')}</span>
          </div>
        </div>
      `;
    }).join('');

    this.recentsContainer.querySelectorAll('.scryba-recent-card').forEach(card => {
      card.addEventListener('click', () => {
        const projId = card.dataset.id;
        this.openProjectById(projId);
      });
    });
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

window.ProjectManager = ProjectManager;
