(() => {
  let pdfjsPromise;
  async function createPdfCover(file) {
    pdfjsPromise ||= import(new URL('assets/pdfjs/pdf.mjs', location.href).href);
    const pdfjs = await pdfjsPromise;
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('assets/pdfjs/pdf.worker.mjs', location.href).href;
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
    try {
      const page = await pdf.getPage(1), base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 360 / base.width }), canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Não foi possível gerar a capa do PDF.')), 'image/jpeg', 0.82));
    } finally { await pdf.destroy(); }
  }
  async function createEpubCover(file) {
    const zip = window.zip;
    if (!zip?.ZipReader) return null;
    const reader = new zip.ZipReader(new zip.BlobReader(file), { useWebWorkers: false });
    try {
      const entries = await reader.getEntries(), byName = new Map(entries.map(entry => [entry.filename.replace(/^\//, ''), entry]));
      const readText = async entry => entry ? entry.getData(new zip.TextWriter()) : '';
      const container = new DOMParser().parseFromString(await readText(byName.get('META-INF/container.xml')), 'application/xml');
      const opfPath = container.querySelector('rootfile')?.getAttribute('full-path');
      if (!opfPath) return null;
      const opf = new DOMParser().parseFromString(await readText(byName.get(opfPath)), 'application/xml');
      let coverId = opf.querySelector('meta[name="cover"]')?.getAttribute('content');
      let item = coverId ? [...opf.querySelectorAll('manifest item')].find(node => node.id === coverId) : null;
      item ||= [...opf.querySelectorAll('manifest item')].find(node => node.getAttribute('properties')?.split(/\s+/).includes('cover-image'));
      if (!item?.getAttribute('href')) return null;
      const directory = opfPath.split('/').slice(0, -1).join('/'), href = decodeURIComponent(item.getAttribute('href').split('#')[0]);
      const segments = `${directory}/${href}`.split('/'), normalized = [];
      for (const segment of segments) { if (!segment || segment === '.') continue; if (segment === '..') normalized.pop(); else normalized.push(segment); }
      const coverEntry = byName.get(normalized.join('/'));
      return coverEntry ? await coverEntry.getData(new zip.BlobWriter()) : null;
    } finally { await reader.close(); }
  }
  window.SCRYBA_BOOK_COVERS = { createPdfCover, createEpubCover };
})();
