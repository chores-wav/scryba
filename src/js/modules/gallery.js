(() => {
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));

  class GalleryModule {
    constructor() {
      this.root = document.getElementById('gallery-root');
      this.draftImage = null;
      this.bindEvents();
      window.appState.subscribe(() => this.render());
      this.render();
    }

    project() { return window.appState.getActiveProject(); }
    images() {
      const project = this.project();
      if (!project) return [];
      if (!Array.isArray(project.galleryImages)) project.galleryImages = [];
      return project.galleryImages;
    }

    bindEvents() {
      this.root?.addEventListener('click', event => this.onClick(event));
      this.root?.addEventListener('submit', event => {
        if (!event.target.matches('[data-gallery-add-form]')) return;
        event.preventDefault();
        this.saveImage(event.target);
      });
      this.root?.addEventListener('keydown', event => {
        if (event.key === 'Escape' && event.target.matches('[data-gallery-search]')) event.target.blur();
      });
      this.root?.addEventListener('input', event => {
        if (!event.target.matches('[data-gallery-search]')) return;
        const query = event.target.value.trim().toLocaleLowerCase('pt-BR');
        this.root.querySelectorAll('[data-gallery-card]').forEach(card => { card.hidden = !card.dataset.search.includes(query); });
      });
      this.root?.addEventListener('click', event => {
        if (event.target.matches('[data-gallery-preview]')) event.target.close();
      });
    }

    render() {
      if (!this.root) return;
      const project = this.project();
      if (!project || project.type !== 'rpg') {
        this.root.innerHTML = '<section class="gallery-empty-page"><span>◈</span><h1>Galeria</h1><p>Abra um projeto de RPG para organizar as imagens usadas durante a campanha.</p></section>';
        return;
      }
      const images = this.images();
      this.root.innerHTML = `<header class="gallery-header"><div><span class="gallery-kicker">RECURSOS VISUAIS DA CAMPANHA</span><h1>Galeria</h1><p>Imagens de personagens, lugares, criaturas e cenas para usar durante o RPG.</p></div><button type="button" class="btn btn-primary" data-gallery-add>＋ Adicionar imagem</button></header><div class="gallery-toolbar"><span>${images.length} ${images.length === 1 ? 'imagem' : 'imagens'}</span><label class="gallery-search"><span class="scryba-icon" aria-hidden="true">⌕</span><input type="search" data-gallery-search placeholder="Buscar na galeria"></label></div><div class="gallery-grid" data-gallery-grid>${images.map(image => `<article class="gallery-card" data-gallery-card data-search="${escapeHtml(`${image.title} ${image.notes||''}`.toLocaleLowerCase('pt-BR'))}"><button type="button" class="gallery-card-open" data-gallery-open="${escapeHtml(image.id)}" aria-label="Abrir ${escapeHtml(image.title)}"><img src="${escapeHtml(image.src)}" alt="" loading="lazy"><span class="gallery-card-open-indicator" aria-hidden="true">↗</span></button><footer><div><strong>${escapeHtml(image.title||'Imagem sem título')}</strong>${image.notes?`<small>${escapeHtml(image.notes)}</small>`:''}</div><button type="button" class="gallery-delete" data-gallery-delete="${escapeHtml(image.id)}" aria-label="Remover ${escapeHtml(image.title)}" title="Remover imagem">×</button></footer></article>`).join('') || '<div class="gallery-empty"><span>◈</span><h2>Sua galeria está vazia</h2><p>Adicione imagens que você pretende mostrar ou usar durante a campanha.</p><button type="button" class="btn btn-primary" data-gallery-add>Adicionar primeira imagem</button></div>'}</div><dialog class="gallery-add-dialog" data-gallery-add-dialog><form data-gallery-add-form><header><div><span class="gallery-kicker">NOVA IMAGEM</span><h2>Adicionar à Galeria</h2></div><button type="button" data-gallery-cancel aria-label="Fechar">×</button></header><label>Imagem<button type="button" class="gallery-file-choice" data-gallery-choose>${this.draftImage ? `<img src="${escapeHtml(this.draftImage.src)}" alt=""><span>${escapeHtml(this.draftImage.fileName)}</span>` : '<span class="gallery-file-placeholder">＋</span><span>Escolher imagem do dispositivo</span>'}</button></label><label>Nome<input name="title" required maxlength="120" placeholder="Ex.: A praça central de Lucerna"></label><label>Observações <span>(opcional)</span><textarea name="notes" rows="3" maxlength="500" placeholder="Contexto ou detalhe útil para a cena"></textarea></label><p class="gallery-form-error" data-gallery-error></p><footer><button type="button" class="btn btn-ghost" data-gallery-cancel>Cancelar</button><button type="submit" class="btn btn-primary" ${this.draftImage?'':'disabled'}>Adicionar à Galeria</button></footer></form></dialog><dialog class="gallery-preview-dialog" data-gallery-preview><button type="button" class="gallery-preview-close" data-gallery-preview-close aria-label="Fechar imagem">×</button><img data-gallery-preview-image alt=""><footer><strong data-gallery-preview-title></strong><span data-gallery-preview-notes></span></footer></dialog>`;
    }

    async onClick(event) {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-gallery-add')) {
        this.draftImage = null;
        this.render();
        this.root.querySelector('[data-gallery-add-dialog]')?.showModal();
        return;
      }
      if (button.hasAttribute('data-gallery-cancel')) {
        button.closest('dialog')?.close();
        this.draftImage = null;
        return;
      }
      if (button.hasAttribute('data-gallery-choose')) {
        const selected = await window.scrybaPlatform?.selectImage?.();
        if (!selected?.success || !selected.filePath) return;
        const currentDialog = this.root.querySelector('[data-gallery-add-dialog]');
        const previousTitle = currentDialog?.querySelector('[name="title"]')?.value || '';
        const previousNotes = currentDialog?.querySelector('[name="notes"]')?.value || '';
        const src = selected.fileUrl || `file:///${selected.filePath.replace(/\\/g, '/')}`;
        this.draftImage = { src, fileName: selected.filePath.split(/[\\/]/).pop() };
        const dialog = this.root.querySelector('[data-gallery-add-dialog]');
        const wasOpen = dialog?.open;
        this.render();
        const nextDialog = this.root.querySelector('[data-gallery-add-dialog]');
        if (wasOpen) nextDialog?.showModal();
        const title = nextDialog?.querySelector('[name="title"]');
        if (title) title.value = previousTitle || this.draftImage.fileName.replace(/\.[^.]+$/, '');
        const notes = nextDialog?.querySelector('[name="notes"]');
        if (notes) notes.value = previousNotes;
        return;
      }
      if (button.dataset.galleryOpen) {
        const item = this.images().find(image => image.id === button.dataset.galleryOpen);
        if (!item) return;
        const preview = this.root.querySelector('[data-gallery-preview]');
        preview.querySelector('[data-gallery-preview-image]').src = item.src;
        preview.querySelector('[data-gallery-preview-image]').alt = item.title || '';
        preview.querySelector('[data-gallery-preview-title]').textContent = item.title || '';
        preview.querySelector('[data-gallery-preview-notes]').textContent = item.notes || '';
        preview.showModal();
        return;
      }
      if (button.hasAttribute('data-gallery-preview-close')) { button.closest('dialog')?.close(); return; }
      if (button.dataset.galleryDelete) {
        const item = this.images().find(image => image.id === button.dataset.galleryDelete);
        if (!item || !confirm(`Remover “${item.title}” da Galeria?`)) return;
        const project = this.project();
        project.galleryImages = this.images().filter(image => image.id !== item.id);
        await window.appState.updateActiveProject({ galleryImages: project.galleryImages });
      }
    }

    async saveImage(form) {
      if (!this.draftImage) return;
      const project = this.project();
      const title = form.elements.title.value.trim();
      if (!project || !title) return;
      const image = { id:`gallery-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, title, notes:form.elements.notes.value.trim(), src:this.draftImage.src, createdAt:new Date().toISOString() };
      project.galleryImages = [...this.images(), image];
      this.draftImage = null;
      await window.appState.updateActiveProject({ galleryImages:project.galleryImages });
    }
  }

  window.galleryModule = new GalleryModule();
})();
