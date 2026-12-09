/**
 * Solar Document PDF Converter & Merger Engine
 * 100% client-side (GitHub Pages compatible).
 * Supports Image, PDF (including password-unlocked via PDF.js), DOCX, DOC, TXT, and Gujarati/English Text.
 */
(function (global) {
  'use strict';

  const A4_PORTRAIT = [595.28, 841.89];
  const A4_LANDSCAPE = [841.89, 595.28];

  // Configure PDF.js worker
  if (global.pdfjsLib && global.pdfjsLib.GlobalWorkerOptions) {
    global.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
  }

  class PdfPasswordError extends Error {
    constructor(message, fileId, reason) {
      super(message);
      this.name = 'PdfPasswordError';
      this.fileId = fileId;
      this.reason = reason; // 'need_password' | 'wrong_password'
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let val = bytes;
    while (val >= 1024 && i < units.length - 1) {
      val /= 1024;
      i++;
    }
    return `${val.toFixed(val >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function getFileCategory(file) {
    const name = (file.name || '').toLowerCase();
    const type = (file.type || '').toLowerCase();
    if (type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|svg|avif)$/i.test(name)) {
      return 'image';
    }
    if (type === 'application/pdf' || name.endsWith('.pdf')) {
      return 'pdf';
    }
    if (name.endsWith('.docx')) {
      return 'docx';
    }
    if (name.endsWith('.doc')) {
      return 'doc';
    }
    if (type.startsWith('text/') || /\.(txt|csv|md|rtf|log)$/i.test(name)) {
      return 'text';
    }
    return 'unknown';
  }

  /**
   * Inspect an uploaded PDF: get page count, whether password is needed, and render Page 1 thumbnail.
   */
  async function inspectPdfFile(file, password = '') {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    try {
      const loadingTask = global.pdfjsLib.getDocument({
        data: bytes,
        password: password || undefined
      });
      const pdf = await loadingTask.promise;
      const numPages = pdf.numPages;

      // Render thumbnail of page 1
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 0.45 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport }).promise;
      const thumbUrl = canvas.toDataURL('image/png');
      await pdf.destroy();

      // Check if pdf-lib can load it directly (unencrypted) for lossless merge
      let losslessCapable = true;
      try {
        await global.PDFLib.PDFDocument.load(bytes);
      } catch (_) {
        losslessCapable = false;
      }

      return {
        ok: true,
        numPages,
        thumbUrl,
        needsPassword: false,
        losslessCapable
      };
    } catch (err) {
      if (err && err.name === 'PasswordException') {
        return {
          ok: false,
          needsPassword: true,
          wrongPassword: err.code === 2,
          numPages: 0,
          thumbUrl: null
        };
      }
      // Fallback: try pdf-lib directly in case pdf.js failed on an unusual PDF
      try {
        const doc = await global.PDFLib.PDFDocument.load(bytes);
        return {
          ok: true,
          numPages: doc.getPageCount(),
          thumbUrl: null,
          needsPassword: false,
          losslessCapable: true
        };
      } catch (libErr) {
        return {
          ok: false,
          needsPassword: /encrypt|password/i.test(String(libErr.message || err.message || '')),
          error: err.message || 'Unable to read PDF'
        };
      }
    }
  }

  /**
   * Load an image file with EXIF auto-orientation and apply user rotation.
   */
  async function renderImageToCanvas(file, rotationDeg, maxDimension) {
    let source;
    let width;
    let height;
    let objectUrl = null;

    try {
      if (typeof global.createImageBitmap === 'function') {
        try {
          source = await global.createImageBitmap(file, { imageOrientation: 'from-image' });
          width = source.width;
          height = source.height;
        } catch (_) {
          source = null;
        }
      }

      if (!source) {
        objectUrl = URL.createObjectURL(file);
        source = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error(`Unable to decode image: ${file.name}`));
          img.src = objectUrl;
        });
        width = source.naturalWidth || source.width;
        height = source.naturalHeight || source.height;
      }

      // Scale down only if gigantic (> maxDimension) to protect browser RAM while keeping >300 DPI
      const longest = Math.max(width, height);
      const scale = longest > maxDimension ? maxDimension / longest : 1;
      const scaledW = Math.max(1, Math.round(width * scale));
      const scaledH = Math.max(1, Math.round(height * scale));

      const rot = ((rotationDeg % 360) + 360) % 360;
      const swap = rot === 90 || rot === 270;
      const canvas = document.createElement('canvas');
      canvas.width = swap ? scaledH : scaledW;
      canvas.height = swap ? scaledW : scaledH;

      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, -scaledW / 2, -scaledH / 2, scaledW, scaledH);
      ctx.restore();

      return canvas;
    } finally {
      if (source && typeof source.close === 'function') {
        source.close();
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  /**
   * Render a crisp section header bar as PNG bytes using Canvas2D (native Gujarati text shaping!).
   */
  async function createHeaderBannerPng(mergedPdf, titleText, subText, pageWidthPt, qualityScale) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const dpiFactor = qualityScale >= 3 ? 3 : 2.2;
    const widthPx = Math.round(pageWidthPt * (96 / 72) * dpiFactor);
    const heightPx = Math.round(34 * (96 / 72) * dpiFactor);

    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, widthPx, heightPx);

    // Left solar accent bar
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, Math.round(6 * dpiFactor), heightPx);

    // Bottom divider
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, heightPx - Math.max(1, Math.round(dpiFactor)), widthPx, Math.max(1, Math.round(dpiFactor)));

    const fontStack = `'Plus Jakarta Sans', 'Noto Sans Gujarati', 'Nirmala UI', 'Shruti', 'Kohinoor Gujarati', sans-serif`;
    ctx.fillStyle = '#0f2942';
    ctx.font = `700 ${Math.round(13 * dpiFactor)}px ${fontStack}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText, Math.round(18 * dpiFactor), Math.round(heightPx * 0.5));

    if (subText) {
      ctx.fillStyle = '#475569';
      ctx.font = `500 ${Math.round(10.5 * dpiFactor)}px ${fontStack}`;
      const metrics = ctx.measureText(subText);
      const rightPad = Math.round(16 * dpiFactor);
      if (metrics.width < widthPx * 0.48) {
        ctx.fillText(subText, widthPx - metrics.width - rightPad, Math.round(heightPx * 0.5));
      }
    }

    const dataUrl = canvas.toDataURL('image/png');
    const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
    return mergedPdf.embedPng(pngBytes);
  }

  /**
   * Append an Image file as a high-quality A4 PDF page.
   */
  async function appendImageToPdf(mergedPdf, fileItem, slotTitle, options) {
    const maxDim = options.quality === 'ultra' ? 3600 : 2400;
    const canvas = await renderImageToCanvas(fileItem.file, fileItem.rotation || 0, maxDim);

    const isPngSource = (fileItem.file.type || '').toLowerCase() === 'image/png' ||
      fileItem.file.name.toLowerCase().endsWith('.png');
    const pixelCount = canvas.width * canvas.height;

    let embeddedImg;
    if (isPngSource && pixelCount <= 4500000) {
      const dataUrl = canvas.toDataURL('image/png');
      const bytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      embeddedImg = await mergedPdf.embedPng(bytes);
    } else {
      const jpegQuality = options.quality === 'ultra' ? 0.95 : 0.86;
      const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
      const bytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      embeddedImg = await mergedPdf.embedJpg(bytes);
    }

    const isLandscape = options.orientationMode === 'auto' && canvas.width > canvas.height * 1.08;
    const [pageW, pageH] = isLandscape ? A4_LANDSCAPE : A4_PORTRAIT;
    const page = mergedPdf.addPage([pageW, pageH]);

    const margin = 24;
    let topReserved = margin;

    if (options.showSectionHeaders) {
      const headerHeightPt = 34;
      const bannerImg = await createHeaderBannerPng(
        mergedPdf,
        slotTitle,
        fileItem.file.name,
        pageW - margin * 2,
        options.quality === 'ultra' ? 3 : 2
      );
      page.drawImage(bannerImg, {
        x: margin,
        y: pageH - margin - headerHeightPt,
        width: pageW - margin * 2,
        height: headerHeightPt
      });
      topReserved = margin + headerHeightPt + 12;
    }

    const availW = pageW - margin * 2;
    const availH = pageH - topReserved - margin;
    const scale = Math.min(availW / canvas.width, availH / canvas.height);
    const drawW = canvas.width * scale;
    const drawH = canvas.height * scale;

    const x = (pageW - drawW) / 2;
    const y = margin + (availH - drawH) / 2;

    page.drawImage(embeddedImg, { x, y, width: drawW, height: drawH });
    return 1;
  }

  /**
   * Append a PDF file: lossless copyPages if unencrypted; high-DPI PDF.js render if encrypted & unlocked.
   */
  async function appendPdfToPdf(mergedPdf, fileItem, options) {
    const buffer = await fileItem.file.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    // 1) Try lossless vector copy with pdf-lib first
    try {
      const srcPdf = await global.PDFLib.PDFDocument.load(bytes);
      const indices = srcPdf.getPageIndices();
      const copiedPages = await mergedPdf.copyPages(srcPdf, indices);
      for (const p of copiedPages) {
        mergedPdf.addPage(p);
      }
      return copiedPages.length;
    } catch (libErr) {
      const msg = String(libErr && libErr.message ? libErr.message : libErr);
      if (!/encrypt|password/i.test(msg)) {
        // Might still be readable by PDF.js (e.g. minor xref quirk)
      }
    }

    // 2) Try PDF.js (supports password-protected PDFs like e-Aadhaar)
    try {
      const loadingTask = global.pdfjsLib.getDocument({
        data: bytes,
        password: fileItem.password || undefined
      });
      const pdf = await loadingTask.promise;
      const renderScale = options.quality === 'ultra' ? 3.5 : 2.5;
      const jpegQuality = options.quality === 'ultra' ? 0.95 : 0.87;
      let count = 0;

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;

        const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
        const imgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
        const embedded = await mergedPdf.embedJpg(imgBytes);

        const origVp = page.getViewport({ scale: 1 });
        const pdfPage = mergedPdf.addPage([origVp.width, origVp.height]);
        pdfPage.drawImage(embedded, {
          x: 0,
          y: 0,
          width: origVp.width,
          height: origVp.height
        });
        count++;
      }

      await pdf.destroy();
      return count;
    } catch (err) {
      if (err && err.name === 'PasswordException') {
        const reason = err.code === 2 ? 'wrong_password' : 'need_password';
        throw new PdfPasswordError(
          reason === 'wrong_password'
            ? `Incorrect password for PDF "${fileItem.file.name}".`
            : `PDF "${fileItem.file.name}" is password-protected. Please enter its password.`,
          fileItem.id,
          reason
        );
      }
      throw new Error(`Could not process PDF "${fileItem.file.name}": ${err.message || err}`);
    }
  }

  /**
   * Extract readable text from legacy binary .doc (Word 97-2003) in pure JS.
   */
  function extractTextFromLegacyDoc(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const chunks = [];

    // Extract UTF-16LE runs (supports English + Gujarati Unicode in Word .doc!)
    let current = [];
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      const code = bytes[i] | (bytes[i + 1] << 8);
      const isControl = code === 0x000d || code === 0x000a || code === 0x0009;
      const isPrintableAscii = code >= 0x0020 && code <= 0x007e;
      const isGujarati = code >= 0x0a80 && code <= 0x0aff;
      const isDevanagari = code >= 0x0900 && code <= 0x097f;
      const isLatinExt = code >= 0x00a0 && code <= 0x024f;
      const isPunct = code >= 0x2000 && code <= 0x206f;

      if (isControl || isPrintableAscii || isGujarati || isDevanagari || isLatinExt || isPunct) {
        current.push(code === 0x000d ? '\n' : String.fromCharCode(code));
      } else {
        if (current.length >= 8) {
          chunks.push(current.join(''));
        }
        current = [];
      }
    }
    if (current.length >= 8) {
      chunks.push(current.join(''));
    }

    // Filter out common OLE metadata noise
    const noisePattern = /^(Root Entry|WordDocument|SummaryInformation|DocumentSummaryInformation|1Table|0Table|CompObj|Data|Microsoft Word|Normal|Default Paragraph Font|Table Normal|Times New Roman|Calibri|Cambria|Arial|Heading \d+)$/i;
    const cleaned = chunks
      .map((c) => c.replace(/\r/g, '\n').trim())
      .filter((c) => c.length >= 4 && !noisePattern.test(c) && /[A-Za-z0-9\u0A80-\u0AFF\u0900-\u097F]/.test(c));

    if (cleaned.length > 0) {
      return cleaned.join('\n\n');
    }

    // Fallback ASCII scan if UTF-16LE wasn't found
    let asciiRuns = [];
    let buf = [];
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
        buf.push(String.fromCharCode(b === 13 ? 10 : b));
      } else {
        if (buf.length >= 12) asciiRuns.push(buf.join(''));
        buf = [];
      }
    }
    if (buf.length >= 12) asciiRuns.push(buf.join(''));
    return asciiRuns
      .map((s) => s.trim())
      .filter((s) => s.length >= 6 && !noisePattern.test(s))
      .join('\n\n') || '(No readable text could be extracted from legacy .doc file. Please save as .docx or .pdf for full formatting.)';
  }

  /**
   * Render an array of HTML page elements (794x1123 CSS px) into high-DPI PDF pages via html2canvas.
   */
  async function renderHtmlPagesToPdf(mergedPdf, htmlBlocks, titleText, subText, options) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const host = document.getElementById('pdfRenderHost');
    host.innerHTML = '';

    const scale = options.quality === 'ultra' ? 3 : 2;
    const pageCssW = 794;
    const pageCssH = 1123;
    const headerH = options.showSectionHeaders ? 58 : 0;
    const padX = 48;
    const padTop = 36;
    const padBottom = 42;
    const maxContentH = pageCssH - padTop - padBottom - headerH;

    // Measure blocks inside an offscreen flow container to paginate cleanly
    const measurer = document.createElement('div');
    measurer.style.cssText = `
      width: ${pageCssW - padX * 2}px;
      font-family: 'Plus Jakarta Sans', 'Noto Sans Gujarati', 'Nirmala UI', 'Shruti', 'Kohinoor Gujarati', sans-serif;
      font-size: 14px;
      line-height: 1.65;
      color: #0f172a;
      background: #ffffff;
    `;
    measurer.innerHTML = htmlBlocks;
    host.appendChild(measurer);

    // Wait for any embedded images inside docx HTML
    const imgs = Array.from(measurer.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        img.style.maxWidth = '100%';
        img.style.height = 'auto';
        if (img.complete) return Promise.resolve();
        return new Promise((res) => {
          img.onload = res;
          img.onerror = res;
        });
      })
    );

    // Break into page groups by top-level children
    const children = Array.from(measurer.children);
    const pagesNodes = [];
    let currentNodes = [];
    let currentHeight = 0;

    for (const child of children) {
      const style = window.getComputedStyle(child);
      const marginTop = parseFloat(style.marginTop) || 0;
      const marginBottom = parseFloat(style.marginBottom) || 0;
      const rect = child.getBoundingClientRect();
      const elH = rect.height + marginTop + marginBottom;

      if (currentNodes.length > 0 && currentHeight + elH > maxContentH) {
        pagesNodes.push(currentNodes);
        currentNodes = [child.cloneNode(true)];
        currentHeight = elH;
      } else {
        currentNodes.push(child.cloneNode(true));
        currentHeight += elH;
      }
    }
    if (currentNodes.length > 0) {
      pagesNodes.push(currentNodes);
    }
    if (pagesNodes.length === 0) {
      const emptyP = document.createElement('p');
      emptyP.textContent = '(Empty document)';
      pagesNodes.push([emptyP]);
    }

    host.innerHTML = '';

    let addedCount = 0;
    for (let idx = 0; idx < pagesNodes.length; idx++) {
      const pageEl = document.createElement('div');
      pageEl.style.cssText = `
        width: ${pageCssW}px;
        height: ${pageCssH}px;
        background: #ffffff;
        color: #0f172a;
        font-family: 'Plus Jakarta Sans', 'Noto Sans Gujarati', 'Nirmala UI', 'Shruti', 'Kohinoor Gujarati', sans-serif;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-sizing: border-box;
      `;

      if (options.showSectionHeaders) {
        const hdr = document.createElement('div');
        hdr.style.cssText = `
          padding: 18px ${padX}px 12px;
          background: #f8fafc;
          border-bottom: 2px solid #f59e0b;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        `;
        hdr.innerHTML = `
          <div style="font-size:15px;font-weight:700;color:#0f2942;">${escapeHtml(titleText)}</div>
          <div style="font-size:11px;font-weight:600;color:#475569;">${escapeHtml(subText || '')}${pagesNodes.length > 1 ? ` &bull; Page ${idx + 1}/${pagesNodes.length}` : ''}</div>
        `;
        pageEl.appendChild(hdr);
      }

      const bodyWrap = document.createElement('div');
      bodyWrap.style.cssText = `
        padding: ${padTop}px ${padX}px ${padBottom}px;
        font-size: 14px;
        line-height: 1.65;
        flex: 1;
        overflow: hidden;
        word-break: break-word;
      `;
      for (const node of pagesNodes[idx]) {
        bodyWrap.appendChild(node);
      }
      pageEl.appendChild(bodyWrap);

      host.appendChild(pageEl);

      const canvas = await global.html2canvas(pageEl, {
        scale,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: pageCssW,
        height: pageCssH,
        logging: false
      });

      const dataUrl = canvas.toDataURL('image/png');
      const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      const embedded = await mergedPdf.embedPng(pngBytes);

      const pdfPage = mergedPdf.addPage(A4_PORTRAIT);
      pdfPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: A4_PORTRAIT[0],
        height: A4_PORTRAIT[1]
      });
      addedCount++;
      host.innerHTML = '';
    }

    return addedCount;
  }

  /**
   * Convert DOCX, DOC, or TXT file into clean styled HTML blocks and append as high-DPI PDF pages.
   */
  async function appendDocumentToPdf(mergedPdf, fileItem, category, slotTitle, options) {
    const buffer = await fileItem.file.arrayBuffer();
    let htmlContent = '';

    if (category === 'docx') {
      const result = await global.mammoth.convertToHtml({ arrayBuffer: buffer });
      htmlContent = `
        <style>
          h1,h2,h3,h4 { color:#0f2942; margin: 14px 0 8px; line-height: 1.3; }
          p { margin: 0 0 10px; }
          table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 9px; text-align: left; }
          th { background: #f1f5f9; }
          ul, ol { margin: 6px 0 12px 20px; padding: 0; }
          img { max-width: 100%; height: auto; margin: 8px 0; border-radius: 4px; }
        </style>
        ${result.value || '<p>(Empty DOCX document)</p>'}
      `;
      // Wrap raw HTML in block container if mammoth output has loose elements
      const wrapper = document.createElement('div');
      wrapper.innerHTML = result.value || '<p>(Empty DOCX document)</p>';
      wrapper.querySelectorAll('table').forEach((t) => {
        t.style.width = '100%';
        t.style.borderCollapse = 'collapse';
        t.style.margin = '12px 0';
      });
      wrapper.querySelectorAll('th, td').forEach((cell) => {
        cell.style.border = '1px solid #cbd5e1';
        cell.style.padding = '6px 9px';
      });
      wrapper.querySelectorAll('p').forEach((p) => {
        p.style.margin = '0 0 10px';
      });
      htmlContent = wrapper.innerHTML;
    } else if (category === 'doc') {
      const text = extractTextFromLegacyDoc(buffer);
      htmlContent = text
        .split(/\n{2,}/)
        .map((para) => `<p style="margin:0 0 10px;white-space:pre-wrap;">${escapeHtml(para)}</p>`)
        .join('');
    } else {
      const decoder = new TextDecoder('utf-8');
      const text = decoder.decode(buffer);
      const lines = text.split(/\r?\n/);
      htmlContent = lines
        .map((line) => `<p style="margin:0 0 6px;white-space:pre-wrap;">${escapeHtml(line) || '&nbsp;'}</p>`)
        .join('');
    }

    return renderHtmlPagesToPdf(mergedPdf, htmlContent, slotTitle, fileItem.file.name, options);
  }

  /**
   * Append a user-typed Text-only document page (for items 1-4 when text is entered without files, or standalone text).
   */
  async function appendTextNotePageToPdf(mergedPdf, text, slotTitle, options) {
    const paragraphs = String(text || '')
      .trim()
      .split(/\r?\n/)
      .map((line) => `<p style="margin:0 0 8px;font-size:15px;line-height:1.7;color:#0f172a;white-space:pre-wrap;">${escapeHtml(line) || '&nbsp;'}</p>`)
      .join('');

    const html = `
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #f59e0b;border-radius:10px;padding:18px 20px;margin-bottom:14px;">
        <div style="font-size:12px;font-weight:700;color:#d97706;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:8px;">
          Entered Document Details / Text Input
        </div>
        ${paragraphs}
      </div>
    `;
    return renderHtmlPagesToPdf(mergedPdf, html, slotTitle, 'Text Input', options);
  }

  /**
   * Render Page 1 Cover / Summary Page (Applicant Info + Email ID + Mobile Number + Document Index).
   */
  async function createCoverPage(mergedPdf, payload, indexRows, options) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const host = document.getElementById('pdfRenderHost');
    host.innerHTML = '';

    const scale = options.quality === 'ultra' ? 3 : 2;
    const pageCssW = 794;
    const pageCssH = 1123;

    const flatNumber = (payload.flatNumber || '').trim();
    const todayDate = new Date().toISOString().slice(0, 10);
    const emailSlot = payload.slots.find((s) => s.id === 'email_id');
    const mobileSlot = payload.slots.find((s) => s.id === 'mobile_number');

    const rowsHtml = indexRows
      .map((r) => {
        const badgeBg = r.hasContent ? '#d1fae5' : '#f1f5f9';
        const badgeColor = r.hasContent ? '#065f46' : '#64748b';
        const statusLabel = r.hasContent ? r.formatSummary : 'Not Attached';
        const pagesLabel = r.pageRange ? r.pageRange : '—';
        const noteHtml = r.note
          ? `<div style="font-size:11.5px;color:#475569;margin-top:3px;white-space:pre-wrap;">Note: ${escapeHtml(r.note)}</div>`
          : '';
        return `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#0f2942;vertical-align:top;">
              ${escapeHtml(r.title)}
              ${noteHtml}
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;">
              <span style="display:inline-block;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;background:${badgeBg};color:${badgeColor};">
                ${escapeHtml(statusLabel)}
              </span>
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#0f172a;text-align:right;vertical-align:top;">
              ${escapeHtml(pagesLabel)}
            </td>
          </tr>
        `;
      })
      .join('');

    const pageEl = document.createElement('div');
    pageEl.style.cssText = `
      width: ${pageCssW}px;
      height: ${pageCssH}px;
      background: #ffffff;
      color: #0f172a;
      font-family: 'Plus Jakarta Sans', 'Noto Sans Gujarati', 'Nirmala UI', 'Shruti', 'Kohinoor Gujarati', sans-serif;
      padding: 44px 48px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    `;

    pageEl.innerHTML = `
      <div>
        <!-- Header Banner -->
        <div style="border-bottom:3px solid #f59e0b;padding-bottom:18px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;">
          <div>
            <div style="display:inline-block;background:#fef3c7;color:#b45309;font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;letter-spacing:0.05em;margin-bottom:8px;">
              SARAL GREEN VALLEY &bull; G BUILDING
            </div>
            <h1 style="margin:0;font-size:24px;font-weight:800;color:#0f2942;line-height:1.25;">
              સોલાર અરજી ડોક્યુમેન્ટ સારાંશ
            </h1>
            <div style="font-size:13px;color:#475569;margin-top:4px;">
              સરલ ગ્રીન વેલી (G બિલ્ડિંગ) &mdash; Solar KYC Document Package
            </div>
          </div>
          <div style="text-align:right;font-size:12px;color:#475569;">
            <div style="font-weight:700;color:#0f2942;">Date / તારીખ</div>
            <div>${escapeHtml(todayDate)}</div>
          </div>
        </div>

        <!-- Flat Number Highlight (if provided) -->
        ${flatNumber ? `
          <div style="background:#0f2942;color:#ffffff;border-radius:12px;padding:16px 22px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;gap:16px;">
            <div>
              <div style="font-size:11.5px;font-weight:700;color:#fcd34d;text-transform:uppercase;letter-spacing:0.05em;">
                ફ્લેટ નંબર (FLAT NUMBER)
              </div>
              <div style="font-size:24px;font-weight:800;letter-spacing:0.02em;margin-top:2px;">
                ${escapeHtml(flatNumber)}
              </div>
            </div>
            <div style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.22);border-radius:8px;padding:8px 14px;font-size:12px;font-weight:700;color:#fde68a;">
              Saral Green Valley &bull; G Building
            </div>
          </div>
        ` : ''}

        <!-- Contact Details Highlight: Email ID (5) & Mobile Number (6) -->
        <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:12px;padding:18px 20px;margin-bottom:24px;">
          <div style="font-size:12px;font-weight:800;color:#b45309;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:12px;">
            સંપર્ક વિગતો (Contact Information)
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
            <div style="background:#ffffff;border:1px solid #fde68a;border-radius:9px;padding:12px 14px;">
              <div style="font-size:11.5px;font-weight:700;color:#64748b;margin-bottom:4px;">5. ઈમેલ આઈડી (Email ID)</div>
              <div style="font-size:15px;font-weight:800;color:#0f2942;word-break:break-all;">
                ${escapeHtml(emailSlot && emailSlot.text ? emailSlot.text.trim() : '— Not Provided —')}
              </div>
            </div>
            <div style="background:#ffffff;border:1px solid #fde68a;border-radius:9px;padding:12px 14px;">
              <div style="font-size:11.5px;font-weight:700;color:#64748b;margin-bottom:4px;">6. મોબાઈલ નંબર (Mobile Number)</div>
              <div style="font-size:15px;font-weight:800;color:#0f2942;">
                ${escapeHtml(mobileSlot && mobileSlot.text ? mobileSlot.text.trim() : '— Not Provided —')}
              </div>
            </div>
          </div>
        </div>

        <!-- Document Checklist / Index Table -->
        <div>
          <div style="font-size:13px;font-weight:800;color:#0f2942;margin-bottom:10px;">
            જોડેલા ડોક્યુમેન્ટ્સની યાદી (Attached Documents Index)
          </div>
          <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;font-size:13px;">
            <thead>
              <tr style="background:#0f2942;color:#ffffff;">
                <th style="padding:10px 12px;text-align:left;">ડોક્યુમેન્ટ (Document)</th>
                <th style="padding:10px 12px;text-align:left;">પ્રકાર / સ્થિતિ (Type)</th>
                <th style="padding:10px 12px;text-align:right;">પેજ નં. (Pages)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Footer -->
      <div style="border-top:1px solid #e2e8f0;padding-top:12px;display:flex;justify-content:space-between;font-size:11px;color:#64748b;">
        <span>Saral Green Valley - G Building${flatNumber ? ` &bull; Flat No: ${escapeHtml(flatNumber)}` : ''}</span>
        <span>Page 1 (Summary Cover)</span>
      </div>
    `;

    host.appendChild(pageEl);
    const canvas = await global.html2canvas(pageEl, {
      scale,
      useCORS: true,
      backgroundColor: '#ffffff',
      width: pageCssW,
      height: pageCssH,
      logging: false
    });
    host.innerHTML = '';

    const dataUrl = canvas.toDataURL('image/png');
    const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());

    // Insert at page index 0
    const coverPdfDoc = await global.PDFLib.PDFDocument.create();
    const tempPage = coverPdfDoc.addPage(A4_PORTRAIT);
    const embeddedOnTemp = await coverPdfDoc.embedPng(pngBytes);
    tempPage.drawImage(embeddedOnTemp, {
      x: 0,
      y: 0,
      width: A4_PORTRAIT[0],
      height: A4_PORTRAIT[1]
    });

    const [copiedCover] = await mergedPdf.copyPages(coverPdfDoc, [0]);
    mergedPdf.insertPage(0, copiedCover);
  }

  /**
   * Main orchestrator: converts and merges all slots (Images, PDFs, DOCX, DOC, TXT, Text) into 1 final PDF.
   */
  async function buildFinalSolarPdf(payload, onProgress) {
    const options = payload.options || {};
    const flatNumber = (payload.flatNumber || '').trim();
    const flatPrefix = flatNumber ? `Saral Green Valley (G) • Flat ${flatNumber} • ` : 'Saral Green Valley (G) • ';
    const mergedPdf = await global.PDFLib.PDFDocument.create();
    mergedPdf.setTitle(flatNumber ? `Saral Green Valley G Building - Flat ${flatNumber} - Solar Documents` : 'Saral Green Valley G Building - Solar Documents');
    mergedPdf.setCreator('Solar Document PDF Maker - Saral Green Valley G Building');

    const allSlots = [...payload.slots, ...(payload.extraSlots || [])];

    // Count total work units for smooth progress bar
    let totalUnits = options.includeCoverPage ? 1 : 0;
    for (const slot of allSlots) {
      totalUnits += slot.files.length;
      if (!slot.isContactField && slot.files.length === 0 && slot.text && slot.text.trim()) {
        totalUnits += 1;
      }
      if (slot.isContactField && slot.files.length === 0 && !options.includeCoverPage && slot.text && slot.text.trim()) {
        totalUnits += 1;
      }
    }
    if (totalUnits === 0) {
      throw new Error('ઓછામાં ઓછું એક ડોક્યુમેન્ટ અથવા વિગત ઉમેરો (Please provide at least one document or detail).');
    }

    let completedUnits = 0;
    const tick = (label) => {
      completedUnits++;
      if (typeof onProgress === 'function') {
        const pct = Math.min(95, Math.round((completedUnits / totalUnits) * 95));
        onProgress(pct, label);
      }
    };

    const indexMeta = [];
    const pageOffset = options.includeCoverPage ? 1 : 0;

    for (const slot of allSlots) {
      const startPage = mergedPdf.getPageCount() + 1;
      let addedForSlot = 0;
      const formatTags = new Set();

      // Process uploaded files for this slot
      for (const fileItem of slot.files) {
        const category = getFileCategory(fileItem.file);
        if (typeof onProgress === 'function') {
          onProgress(
            Math.min(92, Math.round((completedUnits / totalUnits) * 95)),
            `Processing ${slot.shortTitle}: ${fileItem.file.name}`
          );
        }

        if (category === 'image') {
          formatTags.add('Image');
          addedForSlot += await appendImageToPdf(mergedPdf, fileItem, `${flatPrefix}${slot.title}`, options);
        } else if (category === 'pdf') {
          formatTags.add('PDF');
          addedForSlot += await appendPdfToPdf(mergedPdf, fileItem, options);
        } else if (category === 'docx' || category === 'doc' || category === 'text') {
          formatTags.add(category.toUpperCase());
          addedForSlot += await appendDocumentToPdf(mergedPdf, fileItem, category, `${flatPrefix}${slot.title}`, options);
        } else {
          throw new Error(`Unsupported file format "${fileItem.file.name}". Supported: Image, PDF, DOC, DOCX, TXT.`);
        }
        tick(`Added ${fileItem.file.name}`);
      }

      // Handle text input on document slots (1-4, extra) OR contact fields if cover page is disabled
      const trimmedText = (slot.text || '').trim();
      if (trimmedText) {
        formatTags.add('Text');
        if (!slot.isContactField && slot.files.length === 0) {
          addedForSlot += await appendTextNotePageToPdf(mergedPdf, trimmedText, `${flatPrefix}${slot.title}`, options);
          tick(`Added text page for ${slot.shortTitle}`);
        } else if (slot.isContactField && !options.includeCoverPage && slot.files.length === 0) {
          addedForSlot += await appendTextNotePageToPdf(mergedPdf, trimmedText, `${flatPrefix}${slot.title}`, options);
          tick(`Added ${slot.shortTitle}`);
        }
      }

      const endPage = startPage + addedForSlot - 1;
      let pageRange = '';
      if (addedForSlot > 0) {
        const p1 = startPage + pageOffset;
        const p2 = endPage + pageOffset;
        pageRange = p1 === p2 ? `Page ${p1}` : `Pages ${p1}–${p2}`;
      } else if (slot.isContactField && trimmedText && options.includeCoverPage) {
        pageRange = 'Page 1';
      }

      indexMeta.push({
        title: slot.title,
        hasContent: slot.files.length > 0 || trimmedText.length > 0,
        formatSummary: Array.from(formatTags).join(' + '),
        pageRange,
        note: !slot.isContactField && slot.files.length > 0 ? trimmedText : ''
      });
    }

    if (options.includeCoverPage) {
      if (typeof onProgress === 'function') {
        onProgress(96, 'Generating Solar Summary Cover Page (Page 1)...');
      }
      await createCoverPage(mergedPdf, payload, indexMeta, options);
    }

    if (mergedPdf.getPageCount() === 0) {
      throw new Error('No pages were generated. Please add files or text.');
    }

    if (typeof onProgress === 'function') {
      onProgress(99, 'Finalizing High-Quality PDF...');
    }

    const pdfBytes = await mergedPdf.save({ useObjectStreams: false });
    if (typeof onProgress === 'function') {
      onProgress(100, 'Complete!');
    }

    return {
      bytes: pdfBytes,
      pageCount: mergedPdf.getPageCount(),
      sizeBytes: pdfBytes.byteLength
    };
  }

  global.SolarPdfEngine = {
    buildFinalSolarPdf,
    inspectPdfFile,
    getFileCategory,
    formatBytes,
    PdfPasswordError
  };
})(window);
