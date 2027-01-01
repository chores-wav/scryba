/**
 * APP.JS - CONTROLADOR MESTRE E ROTEADOR DE INTERFACE DO SCRYBA
 */

class AppRouter {
  constructor() {
    this.currentView = 'dashboard';
    this.workspaceTabs = [{ id:'workspace-tab-1', view:'editor' }];
    this.activeWorkspaceTabId = 'workspace-tab-1';
    this.workspaceTabSequence = 2;
    this.sidePaneView = null;
    this.sidePaneTabId = null;
    this.splitPopoverOpen = false;
    this.splitSelection = [];
    this.workspaceTabbar = document.getElementById('workspace-tabbar');
    this.appRoot = document.querySelector('.app-root');
    this.sidebar = document.getElementById('sidebar');
    this.btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
    this.brandHome = document.getElementById('brand-home');
    this.headerTitle = document.getElementById('header-view-title');
    this.settingsModal = document.getElementById('modal-settings');
    this.settingsTheme = document.getElementById('settings-app-theme');
    this.settingsFont = document.getElementById('settings-editor-font');
    this.settingsCollapse = document.getElementById('settings-collapse-sidebar');
    this.storageOverlay = document.getElementById('storage-setup-overlay');
    this.storageSetupButton = document.getElementById('btn-select-initial-storage');
    this.storageSetupStatus = document.getElementById('storage-setup-status');
    this.storagePathLabel = document.getElementById('settings-storage-path');
    this.storageSettingsStatus = document.getElementById('settings-storage-status');
    this.changeStorageButton = document.getElementById('btn-change-storage-location');
    this.saveStatusElement = document.getElementById('editor-save-status');
    this.appStarted = false;
    this.workspaceModalPaneContext = null;

    window.appState.subscribeSaveStatus(status => this.renderSaveStatus(status));

    this.navItems = document.querySelectorAll('.nav-item');
    this.viewSections = document.querySelectorAll('.view-section');

    this.bindNavigation();
    this.bindSettings();
    this.bindKeyboardShortcuts();
    this.bindWorkspaceModalScopes();
  }

  bindWorkspaceModalScopes() {
    const rememberPane = event => {
      const modal = event.target.closest?.('.modal-overlay[data-workspace-pane-scope]');
      if (modal) {
        this.workspaceModalPaneContext = { pane: modal.dataset.workspacePaneScope };
        return;
      }
      const section = event.target.closest?.('.view-section.active');
      const pane = section?.dataset.workspacePane;
      if (section && (pane === 'left' || pane === 'right')) this.workspaceModalPaneContext = { pane };
    };
    document.addEventListener('pointerdown', rememberPane, true);
    document.addEventListener('click', rememberPane, true);

    this.workspaceModalObserver = new MutationObserver(records => {
      if (records.some(record => record.target instanceof Element && record.target.matches('.modal-overlay'))) this.syncWorkspaceModalScopes();
    });
    this.workspaceModalObserver.observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    window.addEventListener('resize', () => this.syncWorkspaceModalScopes());
  }

  syncWorkspaceModalScopes() {
    const overlays = [...document.querySelectorAll('.modal-overlay')];
    const active = overlays.filter(overlay => overlay.classList.contains('active'));
    const split = Boolean(this.sidePaneView);
    for (const overlay of overlays) {
      if (!split || !overlay.classList.contains('active')) {
        delete overlay.dataset.workspacePaneScope;
        ['left', 'top', 'width', 'height'].forEach(key => overlay.style.removeProperty(`--workspace-pane-${key}`));
        continue;
      }
      if (!overlay.dataset.workspacePaneScope) overlay.dataset.workspacePaneScope = this.workspaceModalPaneContext?.pane || 'left';
      const pane = overlay.dataset.workspacePaneScope;
      const section = [...this.viewSections].find(item => item.dataset.workspacePane === pane);
      if (!section) continue;
      const bounds = section.getBoundingClientRect();
      overlay.style.setProperty('--workspace-pane-left', `${bounds.left}px`);
      overlay.style.setProperty('--workspace-pane-top', `${bounds.top}px`);
      overlay.style.setProperty('--workspace-pane-width', `${bounds.width}px`);
      overlay.style.setProperty('--workspace-pane-height', `${bounds.height}px`);
    }
    if (active.length) this.workspaceModalPaneContext = { pane: active.at(-1).dataset.workspacePaneScope || this.workspaceModalPaneContext?.pane || 'left' };
    window.diceRoller?.updateVisibility();
  }

  renderSaveStatus({ status, savedAt, localOnly, error }) {
    const element = this.saveStatusElement;
    if (!element) return;
    element.classList.remove('is-saving', 'is-saved', 'is-pending', 'has-error');
    element.classList.add(status === 'error' ? 'has-error' : `is-${status}`);
    if (status === 'saving') {
      element.textContent = 'Salvando…';
      element.title = 'Gravando as alterações no disco';
    } else if (status === 'pending') {
      element.textContent = 'Alterações pendentes…';
      element.title = 'As alterações serão salvas em instantes';
    } else if (status === 'error') {
      element.textContent = 'Falha ao salvar';
      element.title = error || 'Não foi possível gravar as alterações';
    } else if (savedAt) {
      const formatted = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(savedAt));
      element.textContent = `Salvo (${formatted})`;
      element.title = `${localOnly ? 'Salvo neste dispositivo' : 'Salvo no disco'} em ${formatted}`;
    } else {
      element.textContent = 'Ainda não salvo';
      element.title = 'Este projeto ainda não tem um salvamento confirmado';
    }
  }

  bindKeyboardShortcuts() {
    document.addEventListener('keydown', async event => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 's') return;
      event.preventDefault();

      let result;
      if (this.currentView === 'editor' && window.editorModule) {
        clearTimeout(window.editorModule.saveTimeout);
        result = await window.editorModule.saveCurrentChapterDirectly();
      }
      if (!result) result = await window.appState.saveActiveProject();
      if (result && !result.success) console.error('Falha ao salvar pelo atalho:', result.error);
    });
  }

  bindNavigation() {
    // Recolher / Expandir Sidebar no Workspace
    if (this.btnToggleSidebar) {
      this.btnToggleSidebar.addEventListener('click', () => {
        this.sidebar.classList.toggle('collapsed');
        const collapsed = this.sidebar.classList.contains('collapsed');
        localStorage.setItem('scryba_collapse_sidebar', String(collapsed));
        if (this.settingsCollapse) this.settingsCollapse.checked = collapsed;
      });
    }

    // Clique na Logo na Sidebar retorna para a Tela Inicial (Dashboard)
    if (this.brandHome) {
      this.brandHome.addEventListener('click', () => {
        this.navigate('dashboard');
      });
    }

    document.getElementById('btn-sidebar-gm')?.addEventListener('click', () => this.navigate('gm'));
    document.getElementById('project-home-root')?.addEventListener('click', event => {
      const button = event.target.closest('[data-project-home-view]');
      if (button) this.navigate(button.dataset.projectHomeView);
    });

    // Itens de Navegação na Sidebar
    this.navItems.forEach(item => {
      item.addEventListener('click', () => {
        const targetView = item.dataset.view;
        if (targetView) this.navigate(targetView);
      });
    });

    document.querySelectorAll('[data-open-library]').forEach(button => {
      button.addEventListener('click', () => this.navigate('library'));
    });
    this.workspaceTabbar?.addEventListener('click', event => {
      const close = event.target.closest('[data-workspace-close]');
      if (close) { event.stopPropagation(); this.closeWorkspaceTab(close.dataset.workspaceClose); return; }
      if (event.target.closest('[data-workspace-new-tab]')) { this.createWorkspaceTab(this.currentView); return; }
      if (event.target.closest('[data-workspace-split]')) { this.openSplitPopover(); return; }
      if (event.target.closest('[data-workspace-split-backdrop]')) { this.splitPopoverOpen = false; this.renderWorkspaceTabs(); return; }
      if (event.target.closest('[data-workspace-split-cancel]')) { this.splitPopoverOpen = false; this.renderWorkspaceTabs(); return; }
      if (event.target.closest('[data-workspace-split-apply]')) { this.applySplitSelection(); return; }
      const tab = event.target.closest('[data-workspace-tab]');
      if (tab) this.selectWorkspaceTab(tab.dataset.workspaceTab);
    });
    this.workspaceTabbar?.addEventListener('change', event => {
      if (event.target.matches('[data-workspace-split-choice]')) {
        const id = event.target.value;
        if (event.target.checked) this.splitSelection = Array.from(new Set([...this.splitSelection, id]));
        else this.splitSelection = this.splitSelection.filter(item => item !== id);
        const apply = this.workspaceTabbar.querySelector('[data-workspace-split-apply]');
        const checked = [...this.workspaceTabbar.querySelectorAll('[data-workspace-split-choice]:checked')];
        const valid = this.workspaceTabs.length === 1 ? checked.length === 1 : checked.length === 2 && checked[0].dataset.view !== checked[1].dataset.view;
        if (apply) apply.disabled = !valid;
        const note = this.workspaceTabbar.querySelector('[data-workspace-split-note]');
        if (note) note.textContent = this.workspaceTabs.length > 1 && checked.length === 2 && !valid ? 'Escolha duas guias com telas diferentes.' : '';
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.splitPopoverOpen) {
        this.splitPopoverOpen = false;
        this.renderWorkspaceTabs();
      }
    });
    // Inscrição no estado para atualizar título e badges
    window.appState.subscribe(() => {
      this.updateProjectHeader();
      if (this.currentView === 'project-home') this.renderProjectHome();
    });
  }

  bindSettings() {
    const openButtons = [
      document.getElementById('btn-open-settings'),
      document.getElementById('btn-home-settings')
    ];
    const closeButton = document.getElementById('btn-close-settings');
    const resetButton = document.getElementById('btn-reset-settings');
    const openAboutButton = document.getElementById('btn-open-about');
    const openTutorialButton = document.getElementById('btn-open-tutorial');
    const backTutorialButton = document.getElementById('btn-back-tutorial');
    const settingsMainContent = document.getElementById('settings-main-content');
    const settingsAboutView = document.getElementById('settings-about-view');
    const settingsTutorialView = document.getElementById('settings-tutorial-view');
    const settingsDialog = this.settingsModal?.querySelector('[role="dialog"]');
    const aboutRepositoryLink = document.getElementById('settings-about-repository');
    const availableThemes = ['dark', 'light', 'cyberpunk', 'medieval', 'witchcraft', 'vampire', 'steampunk'];
    const storedTheme = localStorage.getItem('scryba_app_theme') || 'dark';
    const savedTheme = availableThemes.includes(storedTheme) ? storedTheme : 'dark';
    const savedFont = localStorage.getItem('scryba_editor_font') || 'lora';
    const collapseSidebar = localStorage.getItem('scryba_collapse_sidebar') === 'true';

    this.storageSetupButton?.addEventListener('click', () => this.chooseStorageLocation(true));
    this.changeStorageButton?.addEventListener('click', () => this.chooseStorageLocation(false));

    document.documentElement.dataset.appTheme = savedTheme;
    if (this.settingsTheme) this.settingsTheme.value = savedTheme;
    if (this.settingsFont) this.settingsFont.value = savedFont;
    if (this.settingsCollapse) this.settingsCollapse.checked = collapseSidebar;
    if (collapseSidebar) this.sidebar?.classList.add('collapsed');

    const openSettings = () => {
      if (!this.settingsModal) return;
      this.settingsModal.classList.remove('is-showing-tutorial');
      settingsDialog?.classList.remove('is-showing-about');
      settingsDialog?.setAttribute('aria-labelledby', 'settings-title');
      if (settingsMainContent) settingsMainContent.hidden = false;
      if (settingsAboutView) settingsAboutView.hidden = true;
      if (settingsTutorialView) settingsTutorialView.hidden = true;
      this.settingsModal.classList.add('active');
      this.settingsModal.setAttribute('aria-hidden', 'false');
      this.settingsTheme?.focus();
    };
    openButtons.forEach(button => button?.addEventListener('click', openSettings));
    openAboutButton?.addEventListener('click', () => {
      this.settingsModal?.classList.remove('is-showing-tutorial');
      settingsDialog?.classList.add('is-showing-about');
      settingsDialog?.setAttribute('aria-labelledby', 'settings-about-title');
      if (settingsMainContent) settingsMainContent.hidden = true;
      if (settingsAboutView) settingsAboutView.hidden = false;
      if (settingsTutorialView) settingsTutorialView.hidden = true;
      closeButton?.focus();
    });
    openTutorialButton?.addEventListener('click', () => {
      this.settingsModal?.classList.add('is-showing-tutorial');
      settingsDialog?.classList.remove('is-showing-about');
      settingsDialog?.setAttribute('aria-labelledby', 'settings-title');
      if (settingsMainContent) settingsMainContent.hidden = true;
      if (settingsAboutView) settingsAboutView.hidden = true;
      if (settingsTutorialView) settingsTutorialView.hidden = false;
      settingsTutorialView?.querySelector('summary')?.focus();
    });
    backTutorialButton?.addEventListener('click', () => {
      this.settingsModal?.classList.remove('is-showing-tutorial');
      if (settingsTutorialView) settingsTutorialView.hidden = true;
      if (settingsMainContent) settingsMainContent.hidden = false;
      openTutorialButton?.focus();
    });
    settingsTutorialView?.querySelectorAll('[data-tutorial-action]').forEach(button => {
      button.addEventListener('click', () => {
        const expand = button.dataset.tutorialAction === 'expand';
        settingsTutorialView.querySelectorAll('details').forEach(section => { section.open = expand; });
      });
    });
    const closeSettings = () => {
      this.settingsModal?.classList.remove('is-showing-tutorial');
      this.settingsModal?.classList.remove('active');
      settingsDialog?.classList.remove('is-showing-about');
      settingsDialog?.setAttribute('aria-labelledby', 'settings-title');
      this.settingsModal?.setAttribute('aria-hidden', 'true');
      if (settingsAboutView) settingsAboutView.hidden = true;
      if (settingsTutorialView) settingsTutorialView.hidden = true;
      if (settingsMainContent) settingsMainContent.hidden = false;
    };
    aboutRepositoryLink?.addEventListener('click', event => {
      event.preventDefault();
      if (window.scrybaPlatform?.openExternal) window.scrybaPlatform.openExternal(aboutRepositoryLink.href);
      else window.open(aboutRepositoryLink.href, '_blank', 'noopener,noreferrer');
    });
    closeButton?.addEventListener('click', closeSettings);
    this.settingsModal?.addEventListener('click', event => {
      if (event.target === this.settingsModal) closeSettings();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.settingsModal?.classList.contains('active')) closeSettings();
    });

    this.settingsTheme?.addEventListener('change', () => {
      const theme = availableThemes.includes(this.settingsTheme.value) ? this.settingsTheme.value : 'dark';
      document.documentElement.dataset.appTheme = theme;
      localStorage.setItem('scryba_app_theme', theme);
    });
    this.settingsFont?.addEventListener('change', () => {
      localStorage.setItem('scryba_editor_font', this.settingsFont.value);
      window.editorModule?.applyFont(this.settingsFont.value);
    });
    this.settingsCollapse?.addEventListener('change', () => {
      const collapsed = this.settingsCollapse.checked;
      this.sidebar?.classList.toggle('collapsed', collapsed);
      localStorage.setItem('scryba_collapse_sidebar', String(collapsed));
    });
    resetButton?.addEventListener('click', () => {
      localStorage.removeItem('scryba_app_theme');
      localStorage.removeItem('scryba_editor_font');
      localStorage.removeItem('scryba_collapse_sidebar');
      document.documentElement.dataset.appTheme = 'dark';
      if (this.settingsTheme) this.settingsTheme.value = 'dark';
      if (this.settingsFont) this.settingsFont.value = 'lora';
      if (this.settingsCollapse) this.settingsCollapse.checked = false;
      this.sidebar?.classList.remove('collapsed');
      window.editorModule?.applyFont('lora');
    });
  }

  getManagedProjectFolder(storagePath, project, projects = window.appState?.projects || []) {
    return managedProjectFolder(storagePath, project.title, project.id, projects);
  }

  async chooseStorageLocation(isInitialSetup) {
    const button = isInitialSetup ? this.storageSetupButton : this.changeStorageButton;
    const status = isInitialSetup ? this.storageSetupStatus : this.storageSettingsStatus;
    if (!window.scrybaPlatform?.selectStorageLocation) {
      if (status) status.textContent = 'A escolha de pasta está disponível na versão desktop do Scryba.';
      else alert('A escolha de pasta está disponível na versão desktop do Scryba.');
      return;
    }
    if (button) button.disabled = true;
    if (status) status.textContent = 'Escolha uma pasta de armazenamento…';
    try {
      const selection = await window.scrybaPlatform.selectStorageLocation();
      if (!selection?.success || !selection.path) {
        if (status && !selection?.canceled) status.textContent = selection?.error || 'Não foi possível validar essa pasta. Escolha outra.';
        return;
      }
      if (isInitialSetup) await this.restoreProjectsFromStorage(selection.path);
      const applied = await this.applyStorageLocation(selection.path, status);
      if (applied) {
        if (this.storagePathLabel) this.storagePathLabel.textContent = selection.path;
        this.storageOverlay.hidden = true;
        this.appRoot?.removeAttribute('inert');
        this.finishStartup();
      }
    } catch (error) {
      const message = 'Falha ao configurar o armazenamento: ' + error.message;
      if (status) status.textContent = message;
      else alert(message);
    } finally {
      if (button) button.disabled = false;
      if (status && status.textContent === 'Escolha uma pasta de armazenamento…') {
        status.textContent = isInitialSetup ? 'Selecione uma pasta para continuar.' : '';
      }
    }
  }

  async applyStorageLocation(storagePath, status = this.storageSetupStatus) {
    const projects = window.appState?.projects || [];
    const previousPaths = projects.map(project => project.folderPath || '');
    try {
      for (let index = 0; index < projects.length; index += 1) {
        const project = projects[index];
        const oldFolderPath = project.folderPath;
        project.folderPath = this.getManagedProjectFolder(storagePath, project);
        if (status) status.textContent = `Salvando projeto ${index + 1} de ${projects.length}…`;
        const saved = window.scrybaPlatform.renameProjectFolder
          ? await window.scrybaPlatform.renameProjectFolder({ storagePath, oldFolderPath, projectData: project })
          : await window.scrybaPlatform.saveProject({ folderPath: project.folderPath, projectData: project });
        if (!saved?.success) throw new Error(saved?.error || `Não foi possível salvar “${project.title}”.`);
        if (saved.folderPath) project.folderPath = saved.folderPath;
      }
      const entries = projects.map(project => ({ id: project.id, title: project.title, type: project.type, folderPath: project.folderPath }));
      const indexSaved = await window.scrybaPlatform.saveStorageIndex(storagePath, entries);
      if (!indexSaved?.success) throw new Error(indexSaved?.error || 'Não foi possível criar o índice de projetos.');
      const configured = await window.scrybaPlatform.setStorageLocation(storagePath);
      if (!configured?.success) throw new Error(configured?.error || 'Não foi possível definir a pasta padrão.');
      window.appStorageLocation = storagePath;
      window.appState?.saveProjectsList();
      if (status) status.textContent = '';
      return true;
    } catch (error) {
      projects.forEach((project, index) => { project.folderPath = previousPaths[index]; });
      if (status) status.textContent = 'Não foi possível concluir a configuração. ' + error.message;
      else alert('Não foi possível trocar a pasta de armazenamento. ' + error.message);
      return false;
    }
  }

  async initializeStorage() {
    if (!window.scrybaPlatform?.getStorageLocation) {
      if (this.storageSetupStatus) this.storageSetupStatus.textContent = 'O armazenamento obrigatório exige a versão desktop do Scryba.';
      return false;
    }
    try {
      const configured = await window.scrybaPlatform.getStorageLocation();
      if (configured?.path) {
        window.appStorageLocation = configured.path;
        if (this.storagePathLabel) this.storagePathLabel.textContent = configured.path;
        await this.restoreProjectsFromStorage(configured.path);
        this.storageOverlay.hidden = true;
        this.appRoot?.removeAttribute('inert');
        this.finishStartup();
        return true;
      }
      if (this.storageSetupStatus && configured?.error) this.storageSetupStatus.textContent = configured.error + ' Escolha uma nova pasta para continuar.';
    } catch (error) {
      if (this.storageSetupStatus) this.storageSetupStatus.textContent = 'Não foi possível verificar a pasta de armazenamento. ' + error.message;
    }
    this.storageOverlay.hidden = false;
    return false;
  }

  async restoreProjectsFromStorage(storagePath) {
    const indexResult = await window.scrybaPlatform.loadStorageIndex(storagePath);
    if (!indexResult?.success) throw new Error(indexResult?.error || 'Não foi possível ler o índice da pasta selecionada.');
    const entries = Array.isArray(indexResult.projects) ? indexResult.projects : [];
    const restored = [];
    for (const entry of entries) {
      if (!entry?.folderPath) continue;
      const resolvedFolderPath = entry.folderPath.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(entry.folderPath) || entry.folderPath.startsWith('\\\\')
        ? entry.folderPath
        : `${String(storagePath).replace(/[\\/]+$/, '')}/${entry.folderPath}`;
      const result = await window.scrybaPlatform.loadProject(resolvedFolderPath);
      if (result?.success && result.data?.id === entry.id) {
        const project = result.data;
        const indexedRelativePath = String(entry.folderPath).replace(/\\/g, '/');
        const safeIndexedRelativePath = !indexedRelativePath.startsWith('/') && !/^[a-zA-Z]:/.test(indexedRelativePath) && !indexedRelativePath.split('/').includes('..');
        const importedCollisionFolder = safeIndexedRelativePath && / \(\d+\)$/.test(indexedRelativePath.split('/').pop() || '') && project.id === entry.id;
        if (importedCollisionFolder) {
          // Imported projects may intentionally use a suffixed folder while retaining their original title.
          // Keep the indexed path so startup does not merge it into an older same-ID folder.
          project.folderPath = resolvedFolderPath;
          restored.push(project);
          continue;
        }
        project.folderPath = this.getManagedProjectFolder(storagePath, project, restored);
        const saved = window.scrybaPlatform.renameProjectFolder
          ? await window.scrybaPlatform.renameProjectFolder({ storagePath, oldFolderPath: resolvedFolderPath, projectData: project })
          : await window.scrybaPlatform.saveProject({ folderPath: project.folderPath, projectData: project });
        if (saved?.success) {
          if (saved.folderPath) project.folderPath = saved.folderPath;
          restored.push(project);
        } else {
          console.error(`Não foi possível copiar o projeto "${project.title}" para o armazenamento selecionado:`, saved?.error);
        }
      } else {
        console.warn(`Projeto ignorado porque o arquivo não existe ou o ID não corresponde: ${entry.folderPath}`);
      }
    }

    // Os exemplos são fornecidos pelo aplicativo; projetos do usuário vêm da pasta selecionada.
    for (const template of window.appState.exampleTemplates.values()) {
      if (restored.some(project => project.id === template.id)) continue;
      const project = structuredClone(template);
      project.folderPath = this.getManagedProjectFolder(storagePath, project, restored);
      const saved = await window.scrybaPlatform.saveProject({ folderPath: project.folderPath, projectData: project });
      if (saved?.success) restored.push(project);
      else console.error(`Não foi possível preparar o exemplo "${project.title}":`, saved?.error);
    }

    await window.appState.restoreProjectsFromDisk(restored);
  }

  finishStartup() {
    if (this.appStarted) return;
    this.appStarted = true;
    this.navigate('dashboard');
    window.appState.notify();
  }

  workspaceViewTitles() {
    const titles = { 'project-home':'Visão geral', editor:'Escrita', notes:'Anotações', planner:'Planejador', characters:'Personagens', world:'Mundo', magic:'Magia', bestiary:'Bestiário', library:'Biblioteca', sessions:'Sessões', moodboard:'Mural', gallery:'Galeria', audio:'Áudio', canvas:'Mapa mental', 'family-tree':'Árvore genealógica', timeline:'Linha do tempo' };
    if (window.appState.getActiveProject()?.type !== 'rpg') { delete titles.audio; delete titles.gallery; delete titles.bestiary; }
    return titles;
  }

  renderWorkspaceTabs() {
    if (!this.workspaceTabbar) return;
    const titles = this.workspaceViewTitles();
    const tabs = this.workspaceTabs.map(tab => {
      const label = titles[tab.view] || tab.view;
      const selected = tab.id === this.activeWorkspaceTabId;
      const split = tab.id === this.sidePaneTabId;
      return `<button type="button" class="workspace-tab${selected ? ' is-active' : ''}${split ? ' is-split-active' : ''}" data-workspace-tab="${tab.id}" title="${label}" role="tab" aria-selected="${selected}"><span class="workspace-tab-label">${label}</span><span class="workspace-tab-close" data-workspace-close="${tab.id}" aria-label="Fechar guia ${label}">×</span></button>`;
    }).join('');
    const splitOptions = this.workspaceTabs.length > 1
      ? this.workspaceTabs.map(tab => {
          const label = titles[tab.view] || tab.view;
          const checked = this.splitSelection.includes(tab.id);
          return `<label class="workspace-split-choice"><input type="checkbox" data-workspace-split-choice data-view="${tab.view}" value="${tab.id}" ${checked ? 'checked' : ''}><span>${label}</span></label>`;
        }).join('')
      : Object.entries(titles).filter(([view]) => view !== this.currentView).map(([view,label]) => `<label class="workspace-split-choice"><input type="radio" name="workspace-new-pane" data-workspace-split-choice data-view="${view}" value="${view}" ${this.splitSelection[0] === view ? 'checked' : ''}><span>${label}</span></label>`).join('');
    const splitPanel = this.splitPopoverOpen ? `<div class="workspace-split-overlay"><button type="button" class="workspace-split-backdrop" data-workspace-split-backdrop aria-label="Fechar seleção de divisão"></button><section class="workspace-split-popover" role="dialog" aria-modal="true" aria-label="Configurar tela dividida"><header><strong>Dividir tela</strong><button type="button" data-workspace-split-cancel aria-label="Fechar">×</button></header><p>${this.workspaceTabs.length > 1 ? 'Selecione duas guias para exibir lado a lado.' : 'Escolha uma tela para abrir em uma nova guia ao lado.'}</p><div class="workspace-split-options">${splitOptions}</div><small data-workspace-split-note></small><footer><button type="button" data-workspace-split-cancel>Cancelar</button><button type="button" data-workspace-split-apply ${this.splitSelection.length !== (this.workspaceTabs.length > 1 ? 2 : 1) ? 'disabled' : ''}>Dividir</button></footer></section></div>` : '';
    this.workspaceTabbar.innerHTML = `<div class="workspace-tabs" role="tablist"><button type="button" class="workspace-split-button" data-workspace-split aria-label="Dividir tela" title="Dividir tela">◧</button>${tabs}<button type="button" class="workspace-tab-add" data-workspace-new-tab aria-label="Nova guia da tela atual" title="Nova guia da tela atual">+</button></div>${splitPanel}`;
    this.workspaceTabbar.classList.toggle('is-split-open', this.splitPopoverOpen);
    this.workspaceTabbar.hidden = this.currentView === 'dashboard' || this.currentView === 'gm';
  }

  closeWorkspaceTab(viewId) {
    if (this.workspaceTabs.length <= 1) return;
    const index = this.workspaceTabs.findIndex(tab => tab.id === viewId);
    const wasActive = this.activeWorkspaceTabId === viewId;
    this.workspaceTabs = this.workspaceTabs.filter(tab => tab.id !== viewId);
    if (this.sidePaneTabId === viewId) { this.sidePaneTabId = null; this.sidePaneView = null; }
    if (wasActive) {
      const next = this.workspaceTabs[Math.max(0, index - 1)] || this.workspaceTabs[0];
      this.activeWorkspaceTabId = next.id;
      if (this.sidePaneTabId === next.id) { this.sidePaneTabId = null; this.sidePaneView = null; }
      this.navigate(next.view);
    } else this.renderWorkspaceTabs();
  }

  createWorkspaceTab(viewId = this.currentView) {
    if (!this.workspaceViewTitles()[viewId]) viewId = 'editor';
    const tab = { id:`workspace-tab-${this.workspaceTabSequence++}`, view:viewId };
    this.workspaceTabs.push(tab);
    this.activeWorkspaceTabId = tab.id;
    this.navigate(tab.view);
  }

  selectWorkspaceTab(tabId) {
    const tab = this.workspaceTabs.find(item => item.id === tabId);
    if (!tab) return;
    if (this.sidePaneTabId === tabId) {
      this.sidePaneTabId = this.activeWorkspaceTabId;
    }
    this.activeWorkspaceTabId = tabId;
    this.navigate(tab.view);
  }

  openSplitPopover() {
    this.splitPopoverOpen = !this.splitPopoverOpen;
    if (this.splitPopoverOpen) {
      this.splitSelection = this.workspaceTabs.length > 1
        ? [this.activeWorkspaceTabId, this.workspaceTabs.find(tab => tab.id !== this.activeWorkspaceTabId && tab.view !== this.currentView)?.id].filter(Boolean)
        : [];
    }
    this.renderWorkspaceTabs();
  }

  applySplitSelection() {
    const checked = [...this.workspaceTabbar.querySelectorAll('[data-workspace-split-choice]:checked')];
    if (this.workspaceTabs.length > 1) {
      if (checked.length !== 2 || checked[0].dataset.view === checked[1].dataset.view) return;
      this.activeWorkspaceTabId = checked[0].value;
      this.sidePaneTabId = checked[1].value;
      const left = this.workspaceTabs.find(tab => tab.id === this.activeWorkspaceTabId);
      if (!left) return;
      this.splitPopoverOpen = false;
      this.splitSelection = [];
      this.navigate(left.view);
      return;
    }
    const selectedView = checked[0]?.value;
    if (!selectedView || !this.workspaceViewTitles()[selectedView]) return;
    const tab = { id:`workspace-tab-${this.workspaceTabSequence++}`, view:selectedView };
    this.workspaceTabs.push(tab);
    this.sidePaneTabId = tab.id;
    this.splitPopoverOpen = false;
    this.splitSelection = [];
    this.navigate(this.currentView);
    this.navigate(tab.view, 'right');
  }

  navigate(viewId, pane = 'left') {
    if (viewId === 'project-home' && !window.appState.getActiveProject()) viewId = 'dashboard';
    if (viewId === 'gm' && window.appState.getActiveProject()?.type !== 'rpg') viewId = window.appState.getActiveProject() ? 'project-home' : 'dashboard';
    if (viewId === 'audio' && window.appState.getActiveProject()?.type !== 'rpg') viewId = 'editor';
    if (viewId === 'bestiary' && window.appState.getActiveProject()?.type !== 'rpg') viewId = 'editor';
    if (pane !== 'right' && this.currentView === 'bestiary' && viewId !== 'bestiary') { window.bestiaryController?.dispose(); window.bestiaryController = null; }
    if (pane !== 'right' && this.currentView === 'gm' && viewId !== 'gm') { window.gmPanel?.restoreAudioView(); window.gmPanel?.restoreMagicView(); window.gmPanel?.restoreBestiaryView(); }
    if (pane === 'right') {
      if (viewId === this.currentView) return;
      this.sidePaneView = viewId;
      const sideTab = this.workspaceTabs.find(tab => tab.id === this.sidePaneTabId);
      if (sideTab) sideTab.view = viewId;
    } else {
      this.currentView = viewId;
      if (viewId === 'dashboard' || viewId === 'gm' || viewId === 'project-home') { this.sidePaneView = null; this.sidePaneTabId = null; this.splitPopoverOpen = false; }
      if (this.workspaceViewTitles()[viewId]) {
        let activeTab = this.workspaceTabs.find(tab => tab.id === this.activeWorkspaceTabId);
        if (!activeTab) {
          activeTab = { id:`workspace-tab-${this.workspaceTabSequence++}`, view:viewId };
          this.workspaceTabs.push(activeTab);
          this.activeWorkspaceTabId = activeTab.id;
        }
        activeTab.view = viewId;
        const sideTab = this.workspaceTabs.find(tab => tab.id === this.sidePaneTabId);
        if (sideTab && (sideTab.id === activeTab.id || sideTab.view === activeTab.view)) {
          this.sidePaneTabId = null;
          this.sidePaneView = null;
        }
      }
    }
    this.sidePaneView = this.workspaceTabs.find(tab => tab.id === this.sidePaneTabId)?.view || null;
    const activeView = pane === 'right' ? this.currentView : viewId;
    const gmButton = document.getElementById('btn-sidebar-gm');
    if (gmButton) gmButton.hidden = activeView === 'dashboard' || activeView === 'gm' || window.appState.getActiveProject()?.type !== 'rpg';


    // Alternância de modo: Tela Inicial (Home) vs Espaço de Trabalho (Workspace)
    if (activeView === 'dashboard') {
      this.appRoot.classList.add('in-home');
      this.appRoot.classList.remove('in-workspace');
      this.appRoot.classList.remove('in-gm');
    } else if (activeView === 'gm') {
      this.appRoot.classList.remove('in-home', 'in-workspace');
      this.appRoot.classList.add('in-gm');
    } else {
      this.appRoot.classList.remove('in-home');
      this.appRoot.classList.remove('in-gm');
      this.appRoot.classList.add('in-workspace');
    }
    window.diceRoller?.updateVisibility();
    window.audioPad?.updateVisibility();

    // Atualiza classes ativas na Sidebar
    this.navItems.forEach(item => {
      item.classList.toggle('active', item.dataset.view === activeView);
    });

    // Alterna a View visível
    this.viewSections.forEach(section => {
      const sectionView = section.id.replace(/^view-/, '');
      const sectionPane = sectionView === activeView ? 'left' : sectionView === this.sidePaneView && activeView !== 'dashboard' && activeView !== 'gm' ? 'right' : '';
      section.classList.toggle('active', Boolean(sectionPane));
      section.dataset.workspacePane = sectionPane;
      section.classList.toggle('has-split-pane', Boolean(this.sidePaneView));
    });
    this.renderWorkspaceTabs();
    this.syncWorkspaceModalScopes();

    // Atualiza cabeçalho do Workspace
    const titles = {
      dashboard: 'Início',
      'project-home': 'Visão Geral',
      library: 'Biblioteca de Livros',
      gm: 'Mestrar',
      sessions: 'Sessões Realizadas',
      editor: 'Editor de Escrita',
      notes: 'Anotações Rápidas & Ideias',
      planner: 'Planejador de Metas & Atos',
      characters: 'Galeria de Personagens',
      world: 'Worldbuilding',
      magic: 'Magia',
      bestiary: 'Bestiário',
      moodboard: 'Mural Visual de Estética',
      gallery: 'Galeria de RPG',
      audio: 'Pad de Áudio',
      canvas: 'Mapa Mental',
      'family-tree': 'Árvore Genealógica',
      timeline: 'Linha do Tempo'
    };

    if (this.headerTitle && pane !== 'right') {
      this.headerTitle.textContent = titles[viewId] || 'Scryba';
    }

    // Trigger render específico se necessário
    if (viewId === 'canvas' && window.diagramModule) {
      setTimeout(() => window.diagramModule.render(), 50);
    }
    if (viewId === 'moodboard' && window.moodboardModule) {
      setTimeout(() => window.moodboardModule.renderGrid(), 50);
    }
    if (viewId === 'gallery' && window.galleryModule) window.galleryModule.render();
    if (viewId === 'audio' && window.audioPad) {
      setTimeout(() => window.audioPad.render(), 50);
    }
    if (viewId === 'family-tree' && window.familyTreeModule) {
      setTimeout(() => window.familyTreeModule.render(), 50);
    }
    if (viewId === 'timeline' && window.timelineModule) {
      setTimeout(() => window.timelineModule.render(), 50);
    }
    if (viewId === 'magic' && window.worldbuildingModule) {
      window.worldbuildingModule.renderSpells();
    }
    if (viewId === 'bestiary' && window.ScrybaBestiary) {
      const project = window.appState.getActiveProject(), root = document.getElementById('bestiary-root');
      window.bestiaryController?.dispose();
      window.bestiaryController = window.ScrybaBestiary.mount(root, { project, scenes: project?.gmPanel?.session?.scenes || [], onAddToScene: (entry, sceneId) => window.gmPanel?.addBestiaryMonster(entry, sceneId) });
    }
    if (viewId === 'library' && window.bookLibrary) {
      window.bookLibrary.render(document.getElementById('book-library')).catch(error => {
        window.alert(`Não foi possível abrir a biblioteca: ${error.message}`);
      });
    }
    if (viewId === 'gm' && window.gmPanel) {
      window.gmPanel.render(document.getElementById('gm-panel'));
    }
    if (viewId === 'sessions' && window.sessionHistory) {
      const activeProject = window.appState.getActiveProject();
      window.sessionHistory.render(document.getElementById('sessions-history'), activeProject?.type === 'rpg' ? activeProject.id : null);
    }
    if (viewId === 'project-home') this.renderProjectHome();
  }

  updateProjectHeader() {
    const proj = window.appState.getActiveProject();
    if (!proj) return;

    const audioNavItem = document.querySelector('.nav-item[data-view="audio"]');
    if (audioNavItem) audioNavItem.hidden = proj.type !== 'rpg';
    const galleryNavItem = document.querySelector('.nav-item[data-view="gallery"]');
    if (galleryNavItem) galleryNavItem.hidden = proj.type !== 'rpg';
    const bestiaryNavItem = document.querySelector('.nav-item[data-view="bestiary"]');
    if (bestiaryNavItem) bestiaryNavItem.hidden = proj.type !== 'rpg';
    const libraryNavItem = document.querySelector('.nav-item[data-view="library"]');
    if (libraryNavItem) libraryNavItem.hidden = proj.type !== 'rpg';
    const sessionsNavItem = document.querySelector('.nav-item[data-view="sessions"]');
    if (sessionsNavItem) sessionsNavItem.hidden = proj.type !== 'rpg';
    const gmButton = document.getElementById('btn-sidebar-gm');
    const showGm = this.currentView !== 'dashboard' && this.currentView !== 'gm' && proj.type === 'rpg';
    if (gmButton) gmButton.hidden = !showGm;
    if (proj.type !== 'rpg' && ['audio','gallery','bestiary','library','sessions'].includes(this.currentView)) this.navigate('editor');
  }

  renderProjectHome() {
    const root = document.getElementById('project-home-root');
    const project = window.appState.getActiveProject();
    if (!root || !project) return;
    const safe = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]);
    const chapters = Array.isArray(project.chapters) ? project.chapters : [];
    const planner = project.planner || {};
    const planned = Array.isArray(planner.plannedChapters) ? planner.plannedChapters : [];
    const characters = Array.isArray(project.characters) ? project.characters : [];
    const world = project.world || {};
    const locations = Array.isArray(world.locations) ? world.locations : [];
    const chapterWords = chapters.reduce((total, chapter) => {
      const stored = Number(chapter?.wordCount);
      if (Number.isFinite(stored) && stored > 0) return total + stored;
      const plain = String(chapter?.content || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ');
      return total + (plain.trim().match(/\S+/g) || []).length;
    }, 0);
    const isBook = project.type === 'book';
    const updatedAt = project.updatedAt || project.createdAt;
    const updatedDate = updatedAt ? new Date(updatedAt) : null;
    const editedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
      ? new Intl.DateTimeFormat('pt-BR', { dateStyle:'long' }).format(updatedDate)
      : 'Ainda não registrado';
    const worldStarted = locations.length > 0 || Object.entries(world).some(([key, value]) => key !== 'locations' && typeof value === 'string' && value.trim());
    const setup = [
      ['Premissa', Boolean(String(project.description || '').trim()), 'Descrição do projeto'],
      ['Planejamento', planned.length > 0 || (Array.isArray(planner.acts) && planner.acts.length > 0), 'Sessões e atos planejados'],
      ['Elenco', characters.length > 0, `${characters.length} personagem${characters.length === 1 ? '' : 's'}`],
      ['Cenário', worldStarted, locations.length === 1 ? '1 localização registrada' : `${locations.length} localizações registradas`]
    ];
    const completedSetup = setup.filter(([, done]) => done).length;
    const goal = Math.max(0, Number(planner.wordGoal) || 0);
    const wordProgress = goal ? Math.min(100, Math.round(chapterWords / goal * 100)) : 0;
    const progress = isBook ? wordProgress : Math.round(completedSetup / setup.length * 100);
    const systemLabel = ({ dnd5e:'D&D 5e', 'vampire-masquerade':'Vampiro: A Máscara', 'zombicide-chronicles':'Zombicide: Chronicles', 'mutants-masterminds':'Mutantes & Malfeitores 3e' })[project.systemId] || project.systemId || 'RPG';
    const metric = (label, value, hint) => `<article class="project-home-metric"><span>${safe(label)}</span><strong>${safe(value)}</strong><small>${safe(hint)}</small></article>`;
    const shortcut = (view, eyebrow, title, detail) => `<button type="button" class="project-home-shortcut" data-project-home-view="${view}"><span>${safe(eyebrow)}</span><strong>${safe(title)}</strong><small>${safe(detail)}</small><b aria-hidden="true">→</b></button>`;
    const metrics = isBook
      ? metric('Capítulos', chapters.length, `${chapters.filter(chapter => chapter.status === 'done').length} concluídos`) + metric('Palavras', chapterWords.toLocaleString('pt-BR'), goal ? `Meta de ${goal.toLocaleString('pt-BR')}` : 'Sem meta definida') + metric('Planejados', planned.length, 'Capítulos no planejamento') + metric('Anotações', Array.isArray(project.notes) ? project.notes.length : 0, 'Ideias guardadas')
      : metric('Personagens', characters.length, `${characters.filter(character => character.subType !== 'npc' && character.characterType !== 'npc').length} jogadores`) + metric('Sessões escritas', chapters.length, `${chapters.filter(chapter => chapter.status === 'done').length} concluídas`) + metric('Sessões planejadas', planned.length, 'No Planejador') + metric('Localizações', locations.length, 'No cenário');
    const actions = isBook
      ? shortcut('editor', 'ESCRITA', 'Continuar escrevendo', 'Abra o capítulo ou crie o próximo') + shortcut('planner', 'ORGANIZAÇÃO', 'Planejar capítulos', 'Metas, atos e estrutura') + shortcut('characters', 'ELENCO', 'Personagens', `${characters.length} registrados`) + shortcut('world', 'CENÁRIO', 'Construir o mundo', 'Locais, história e detalhes') + shortcut('notes', 'IDEIAS', 'Anotações rápidas', 'Consulte e registre ideias')
      : shortcut('gm', 'SESSÃO', 'Mestrar', 'Abrir painel da campanha') + shortcut('characters', 'ELENCO', 'Personagens', `${characters.length} registrados`) + shortcut('planner', 'ORGANIZAÇÃO', 'Planejar sessões', `${planned.length} planejadas`) + shortcut('editor', 'REGISTROS', 'Sessões e textos', `${chapters.length} documentos`) + shortcut('world', 'CENÁRIO', 'Construir o mundo', `${locations.length} localizações`);
    root.innerHTML = `<div class="project-home-screen"><header class="project-home-hero"><div><span class="project-home-kicker">${isBook ? 'PROJETO DE LIVRO' : `CAMPANHA · ${safe(systemLabel)}`}</span><h1>${safe(project.title || 'Projeto sem nome')}</h1><p>${safe(project.description || (isBook ? 'Acompanhe a escrita e continue desenvolvendo este livro.' : 'Organize a preparação da campanha e abra rapidamente as ferramentas da mesa.'))}</p></div><span class="project-home-updated">Atualizado em ${safe(editedLabel)}</span></header><section class="project-home-progress"><div class="project-home-section-heading"><div><span>DESENVOLVIMENTO</span><h2>${isBook ? 'Progresso da escrita' : 'Preparação da campanha'}</h2></div><strong>${progress}%</strong></div><div class="project-home-meter" role="progressbar" aria-label="Progresso do projeto" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span style="width:${progress}%"></span></div>${isBook ? `<p>${goal ? `${chapterWords.toLocaleString('pt-BR')} de ${goal.toLocaleString('pt-BR')} palavras na meta do projeto.` : `${chapterWords.toLocaleString('pt-BR')} palavras escritas. Defina uma meta no Planejador para acompanhar o progresso.`}</p>` : `<div class="project-home-checklist">${setup.map(([label, done, detail]) => `<div class="project-home-check ${done ? 'is-done' : ''}"><span aria-hidden="true">${done ? '✓' : '○'}</span><div><strong>${safe(label)}</strong><small>${safe(detail)}</small></div></div>`).join('')}</div>`}</section><section class="project-home-metrics">${metrics}</section><section class="project-home-actions"><div class="project-home-section-heading"><div><span>ACESSO RÁPIDO</span><h2>O que você quer fazer?</h2></div></div><div class="project-home-shortcuts">${actions}</div></section></div>`;
  }
}

// Inicialização da Aplicação após carregamento do DOM
document.addEventListener('DOMContentLoaded', async () => {
  const launchScreen = document.getElementById('app-launch-screen');
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const launchDuration = prefersReducedMotion ? 60 : 1480;
  window.setTimeout(() => {
    launchScreen?.classList.add('is-leaving');
    launchScreen?.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => launchScreen?.remove(), prefersReducedMotion ? 80 : 560);
  }, launchDuration);

  window.appRouter = new AppRouter();

  // Inicializa os módulos organizados
  window.projectManager = new window.ProjectManager();
  window.editorModule = new window.EditorModule();
  window.notesModule = new window.NotesModule();
  window.charactersModule = new window.CharactersModule();
  window.worldbuildingModule = new window.WorldbuildingModule();
  window.moodboardModule = new window.MoodboardModule();
  window.diagramModule = new window.DiagramModule();
  window.plannerModule = new window.PlannerModule();
  window.familyTreeModule = new window.FamilyTreeModule();
  window.timelineModule = new window.TimelineModule();
  window.diceRoller = new window.DiceRollerModule();
  window.audioPad = new window.AudioPadModule();

  // Carrega e atualiza a versão atual na interface
  if (window.scrybaPlatform && window.scrybaPlatform.getAppVersion) {
    window.scrybaPlatform.getAppVersion().then(version => {
      if (version) {
        document.querySelectorAll('.app-version-tag').forEach(el => {
          el.textContent = `v${version}`;
        });
        const aboutVersion = document.getElementById('settings-about-version');
        if (aboutVersion) aboutVersion.textContent = version;
      }
    });
  }

  // A interface permanece bloqueada até confirmar o armazenamento obrigatório.
  await window.appRouter.initializeStorage();
});
