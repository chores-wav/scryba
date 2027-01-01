(() => {
  const DB_NAME = 'scryba-book-library';
  const STORE = 'books';
  const MAX_FILE_SIZE = 250 * 1024 * 1024;
  const SYSTEMS = window.SCRYBA_RPG_SYSTEMS || [];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  let databasePromise;
  const coverUrls = new Set();

  function database() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => { databasePromise = null; reject(request.error); };
    });
    return databasePromise;
  }

  async function allBooks() {
    const db = await database();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')));
      request.onerror = () => reject(request.error);
    });
  }

  async function writeBook(book) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(book);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function removeBook(id) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).delete(id);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function legacySystemId(book) {
    if (SYSTEMS.some(system => system.id === book.systemId)) return book.systemId;
    const legacyName = String(book.system || '').trim().toLocaleLowerCase('pt-BR');
    if (['d&d 5e (2024)', 'd&d 5.5e', 'dnd 5e'].includes(legacyName)) return 'dnd5e';
    return SYSTEMS.find(system => system.name.toLocaleLowerCase('pt-BR') === legacyName)?.id || 'general';
  }

  function bookCard(book, builtin = false) {
    const openButton = builtin ? `data-library-open-url="${esc(book.file)}"` : `data-library-open="${esc(book.id)}"`;
    const detail = book.description || (builtin ? 'Livro incluído na instalação.' : book.fileName);
    const cover = typeof book.cover === 'string' ? `<img src="${esc(book.cover)}" alt="Capa: ${esc(book.title)}" loading="lazy">` : '<span aria-hidden="true">▤</span>';
    return `<article class="library-book-card"><div class="library-book-cover" data-library-cover="${esc(book.id)}">${cover}</div><div class="library-book-copy"><span class="library-book-system">${esc(book.system || 'Sistema não informado')}</span><h3>${esc(book.title)}</h3><p>${esc(detail)}</p><div class="library-book-actions"><button class="btn btn-secondary" type="button" ${openButton}>Abrir livro</button><button class="btn btn-ghost" type="button" data-library-cover-edit="${esc(book.id)}">Editar capa</button>${builtin ? '<span class="library-book-badge">Incluído</span>' : `<button class="btn btn-ghost" type="button" data-library-delete="${esc(book.id)}">Remover</button>`}</div></div></article>`;
  }

  async function hydrateCovers(target, books) {
    for (const url of coverUrls) URL.revokeObjectURL(url);
    coverUrls.clear();
    for (const book of books) {
      if (!(book.cover instanceof Blob)) continue;
      const container = [...target.querySelectorAll('[data-library-cover]')].find(node => node.dataset.libraryCover === book.id);
      if (!container) continue;
      const url = URL.createObjectURL(book.cover); coverUrls.add(url);
      container.innerHTML = `<img src="${url}" alt="Capa: ${esc(book.title)}" loading="lazy">`;
    }
  }
  function groupMarkup(title, books, emptyText, builtin = false) {
    return `<section class="library-group"><div class="library-group-heading"><div><span class="library-eyebrow">BIBLIOTECA DO SISTEMA</span><h2>${title}</h2></div><span>${books.length}</span></div><div class="library-book-grid">${books.length ? books.map(book => bookCard(book, builtin)).join('') : `<div class="library-empty"><strong>${emptyText}</strong></div>`}</div></section>`;
  }

  async function render(target, options = {}) {
    if (!target) return;
    const savedBooks = await allBooks();
    const builtins = window.SCRYBA_BUILTIN_BOOKS || [];
    const storedSystemId = localStorage.getItem('scryba-library-system');
    const selectedSystemId = SYSTEMS.some(system => system.id === options.systemId) ? options.systemId : SYSTEMS.some(system => system.id === storedSystemId) ? storedSystemId : (SYSTEMS[0]?.id || '');
    const selectedSystem = SYSTEMS.find(system => system.id === selectedSystemId);
    const coverOverrides = new Map(savedBooks.filter(book => book.coverOverride).map(book => [book.bookId, book.cover]));
    const systemBooks = builtins.filter(book => book.systemId === selectedSystemId).map(book => coverOverrides.has(book.id) ? { ...book, cover: coverOverrides.get(book.id) } : book);
    const personalBooks = savedBooks.filter(book => !book.coverOverride && legacySystemId(book) === selectedSystemId);
    const essentials = systemBooks.filter(book => book.category === 'essential');
    const optionals = systemBooks.filter(book => book.category === 'optional' || !book.category);

    target.innerHTML = `<div class="book-library"><header class="library-header"><div><span class="library-eyebrow">BIBLIOTECA DE RPG</span><h1>Biblioteca</h1><p>Consulte os livros organizados pelo sistema selecionado.</p></div><div class="library-header-actions"><label class="library-system-picker"><span>Sistema</span><select class="form-select" data-library-system aria-label="Sistema da biblioteca">${SYSTEMS.map(system => `<option value="${esc(system.id)}" ${system.id === selectedSystemId ? 'selected' : ''}>${esc(system.name)}</option>`).join('')}</select></label><button type="button" class="btn btn-primary" data-library-upload>＋ Adicionar livro</button><input class="library-file-input" type="file" accept=".pdf,.epub,application/pdf,application/epub+zip" multiple hidden><input class="library-cover-input" type="file" accept="image/*" hidden></div></header>${groupMarkup('Essenciais', essentials, 'Ainda não há livros essenciais cadastrados para este sistema.', true)}${groupMarkup('Opcionais', optionals, 'Nenhum livro opcional foi adicionado ainda.', true)}${groupMarkup('Livros do usuário', personalBooks, `Nenhum livro pessoal associado a ${esc(selectedSystem?.name || 'este sistema')}.`)}</div>`;
    await hydrateCovers(target, [...systemBooks, ...personalBooks]);
    if (target.dataset.libraryBound) return;
    target.dataset.libraryBound = 'true';
    target.addEventListener('change', async event => {
      if (event.target.matches('[data-library-system]')) {
        localStorage.setItem('scryba-library-system', event.target.value);
        if (options.systemId) options.systemId = event.target.value;
        await render(target, options);
        return;
      }
      if (event.target.matches('.library-cover-input')) {
        const file = event.target.files?.[0], bookId = event.target.dataset.bookId;
        if (!file || !bookId) return;
        try {
          if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.');
          const builtIn = (window.SCRYBA_BUILTIN_BOOKS || []).find(book => book.id === bookId);
          const savedBooks = await allBooks();
          if (builtIn) await writeBook({ id: `cover-override:${bookId}`, bookId, coverOverride: true, title: builtIn.title, systemId: builtIn.systemId, system: builtIn.system, cover: file, updatedAt: new Date().toISOString() });
          else {
            const savedBook = savedBooks.find(book => book.id === bookId && !book.coverOverride);
            if (!savedBook) throw new Error('Este livro não está mais na biblioteca.');
            savedBook.cover = file;
            await writeBook(savedBook);
          }
          await render(target, options);
        } catch (error) { window.alert(`Não foi possível salvar a capa: ${error.message}`); }
        finally { event.target.value = ''; delete event.target.dataset.bookId; }
        return;
      }
      if (!event.target.matches('.library-file-input')) return;
      const files = [...event.target.files || []];
      if (!files.length) return;
      const systemId = target.querySelector('[data-library-system]')?.value || SYSTEMS[0]?.id || '';
      const system = SYSTEMS.find(item => item.id === systemId);
      try {
        for (const file of files) {
          const extension = file.name.split('.').pop().toLowerCase();
          if (!['pdf', 'epub'].includes(extension)) throw new Error('Use arquivos PDF ou EPUB.');
          if (file.size > MAX_FILE_SIZE) throw new Error(`${file.name} excede o limite de 250 MB.`);
          let cover = null; try { cover = extension === 'pdf' ? await window.SCRYBA_BOOK_COVERS.createPdfCover(file) : await window.SCRYBA_BOOK_COVERS.createEpubCover(file); } catch { /* Mantém o livro mesmo se a capa não puder ser extraída. */ }
          await writeBook({ id: crypto.randomUUID(), title: file.name.replace(/\.(pdf|epub)$/i, ''), fileName: file.name, systemId, system: system?.name || 'Geral', mimeType: file.type || (extension === 'pdf' ? 'application/pdf' : 'application/epub+zip'), blob: file, cover, addedAt: new Date().toISOString() });
        }
        await render(target, options);
      } catch (error) { window.alert(`Não foi possível adicionar o livro: ${error.message}`); }
      finally { event.target.value = ''; }
    });
    target.addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button) return;
      try {
        if (button.matches('[data-library-upload]')) target.querySelector('.library-file-input').click();
        else if (button.matches('[data-library-cover-edit]')) {
          const input = target.querySelector('.library-cover-input');
          input.dataset.bookId = button.dataset.libraryCoverEdit;
          input.click();
        }
        else if (button.matches('[data-library-open]')) {
          const book = (await allBooks()).find(item => item.id === button.dataset.libraryOpen);
          if (book) openFile(book.blob, book.fileName, book.mimeType);
        } else if (button.matches('[data-library-open-url]')) {
          window.open(new URL(button.dataset.libraryOpenUrl, window.location.href).href, '_blank', 'noopener');
        } else if (button.matches('[data-library-delete]')) {
          await removeBook(button.dataset.libraryDelete);
          await render(target, options);
        }
      } catch (error) { window.alert(`Não foi possível acessar a biblioteca: ${error.message}`); }
    });
  }

  function openFile(blob, name) {
    const url = URL.createObjectURL(blob);
    if (name.toLowerCase().endsWith('.pdf')) window.open(url, '_blank', 'noopener');
    else { const link = document.createElement('a'); link.href = url; link.download = name; link.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function listForSystem(systemId) {
    const builtins = (window.SCRYBA_BUILTIN_BOOKS || []).filter(book => book.systemId === systemId).map(book => ({ ...book, builtin:true }));
    const personal = (await allBooks()).filter(book => !book.coverOverride && legacySystemId(book) === systemId).map(book => ({ ...book, builtin:false }));
    return [...builtins, ...personal].sort((left,right) => (left.category === 'essential' ? -1 : 0) - (right.category === 'essential' ? -1 : 0) || left.title.localeCompare(right.title,'pt-BR'));
  }
  async function openEntry(id) {
    const builtin=(window.SCRYBA_BUILTIN_BOOKS||[]).find(book=>book.id===id);
    if(builtin){window.open(new URL(builtin.file,window.location.href).href,'_blank','noopener');return;}
    const book=(await allBooks()).find(item=>item.id===id);if(book)openFile(book.blob,book.fileName,book.mimeType);
  }

  window.bookLibrary = { render, listForSystem, openEntry };
})();
