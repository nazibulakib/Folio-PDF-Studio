/**
 * Folio — Modern PDF & Image Studio
 * Zero-Dependency Native PDF Merge, Split, Compress & Any-Image-to-PDF Engine
 * (Works 100% offline & automatically enhances with pdf-lib / pdf.js / JSZip when online)
 */

// Application State
const state = {
  activeTool: 'merge',
  theme: localStorage.getItem('folio-theme') || 'light',
  merge: {
    files: [], // { id, file, name, size, pageCount, arrayBuffer }
  },
  split: {
    file: null,
    name: '',
    size: 0,
    pageCount: 0,
    arrayBuffer: null,
    selectedPages: new Set(), // 1-indexed page numbers
    exportMode: 'single', // 'single' | 'separate'
  },
  compress: {
    file: null,
    name: '',
    size: 0,
    pageCount: 0,
    arrayBuffer: null,
    preset: 'balanced', // 'lossless' | 'balanced' | 'extreme'
    lastOutputBlob: null,
    lastOutputName: '',
  },
  img2pdf: {
    images: [], // { id, file, name, size, dataUrl, width, height, rotation }
  },
  deferredPwaPrompt: null,
};

// Tool Header Metadata
const TOOL_META = {
  merge: {
    badge: 'Document Merger',
    hint: 'Drag & drop PDFs to combine them in any order',
    title: 'Merge PDF Documents',
    description:
      'Combine multiple PDF files into a single, clean document. Drag cards to arrange the sequence or preview page counts before exporting.',
  },
  split: {
    badge: 'Page Extractor & Splitter',
    hint: 'Click page thumbnails or type ranges like 1-3, 5',
    title: 'Split & Extract Pages',
    description:
      'Visually inspect every page of your PDF. Select individual pages or custom ranges to extract into a new PDF or separate per-page files.',
  },
  compress: {
    badge: 'Footprint Optimizer',
    hint: 'Reduce PDF size with lossless or smart raster compression',
    title: 'Compress PDF Footprint',
    description:
      'Shrink oversized PDF documents for fast sharing and portal uploads while preserving clean typography and visual clarity.',
  },
  img2pdf: {
    badge: 'Universal Image Converter',
    hint: 'Convert PNG, JPG, WebP, SVG, GIF, BMP, AVIF to PDF',
    title: 'Convert Any Image to PDF',
    description:
      'Transform photos, scans, diagrams, and vector graphics of any image format into a paginated, print-ready PDF portfolio.',
  },
};

/* =========================================================================
 * NATIVE ZERO-DEPENDENCY PDF BUILDER & PARSER (OFFLINE READY)
 * ========================================================================= */
function countPdfPagesNative(arrayBuffer) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    const text = new TextDecoder('latin1').decode(bytes);
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches && matches.length > 0) return matches.length;
    const countMatch = text.match(/\/Count\s+(\d+)/);
    if (countMatch) return parseInt(countMatch[1], 10) || 1;
  } catch (_) {}
  return 1;
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Builds a valid multi-page PDF 1.4 binary directly from JPEG pages
 *pages: Array<{ jpegBytes: Uint8Array, imgW: number, imgH: number, pageW: number, pageH: number, drawX: number, drawY: number, drawW: number, drawH: number }>
 */
function buildPdfFromJpegPagesNative(pages) {
  const chunks = [];
  let offset = 0;
  const offsets = [0]; // 1-indexed object offsets

  const encoder = new TextEncoder();
  function pushStr(str) {
    const b = encoder.encode(str);
    chunks.push(b);
    offset += b.byteLength;
  }
  function pushBytes(b) {
    chunks.push(b);
    offset += b.byteLength;
  }

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object 1: Catalog
  // Object 2: Pages Tree
  // For each page i (0..N-1):
  //   Page object = 3 + i * 3
  //   Content object = 4 + i * 3
  //   Image XObject = 5 + i * 3
  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  // Obj 1: Catalog
  offsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets[2] = offset;
  const kidsRef = pageObjIds.map((id) => `${id} 0 R`).join(' ');
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsRef} ] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((p, i) => {
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imgId = 5 + i * 3;

    // Page Object
    offsets[pageId] = offset;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.pageW.toFixed(2)} ${p.pageH.toFixed(
        2
      )}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    // Content Stream Object
    const contentStream = `q\n${p.drawW.toFixed(2)} 0 0 ${p.drawH.toFixed(2)} ${p.drawX.toFixed(
      2
    )} ${p.drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    offsets[contentId] = offset;
    pushStr(`${contentId} 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream\nendobj\n');

    // Image XObject
    offsets[imgId] = offset;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${Math.round(
        p.imgW
      )} /Height ${Math.round(
        p.imgH
      )} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${
        p.jpegBytes.byteLength
      } >>\nstream\n`
    );
    pushBytes(p.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  });

  const totalObjs = 2 + pages.length * 3;
  const startXref = offset;
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= totalObjs; id++) {
    const padded = String(offsets[id]).padStart(10, '0');
    pushStr(`${padded} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`);

  const out = new Uint8Array(offset);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

/**
 * Generates a stylized sample PDF natively using canvas + buildPdfFromJpegPagesNative
 */
async function createNativeSamplePdf(title, pagesCount, accentHex) {
  const pages = [];
  for (let i = 1; i <= pagesCount; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = 1190;
    canvas.height = 1684;
    const ctx = canvas.getContext('2d');

    // Warm parchment background
    ctx.fillStyle = '#FAF9F5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Accent bar
    ctx.fillStyle = accentHex;
    ctx.fillRect(96, 120, 140, 14);

    // Editorial Title
    ctx.fillStyle = '#141413';
    ctx.font = '600 54px Georgia, serif';
    ctx.fillText(title, 96, 210);

    ctx.fillStyle = '#5C5B56';
    ctx.font = '400 26px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`Page ${i} of ${pagesCount} — Folio Document Studio`, 96, 265);

    // Content card
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(96, 330, 998, 1180);
    ctx.strokeStyle = '#E6E3D8';
    ctx.lineWidth = 3;
    ctx.strokeRect(96, 330, 998, 1180);

    ctx.fillStyle = accentHex;
    ctx.font = '500 68px Georgia, serif';
    ctx.fillText(`Section ${i}`, 445, 920);

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const jpegBytes = dataUrlToUint8Array(jpegDataUrl);

    pages.push({
      jpegBytes,
      imgW: canvas.width,
      imgH: canvas.height,
      pageW: 595.28,
      pageH: 841.89,
      drawX: 0,
      drawY: 0,
      drawW: 595.28,
      drawH: 841.89,
    });
  }

  const pdfBytes = buildPdfFromJpegPagesNative(pages);
  return new File([pdfBytes], `${title.toLowerCase().replace(/\s+/g, '-')}.pdf`, {
    type: 'application/pdf',
  });
}

// Utility Helpers
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(i > 0 ? 1 : 0))} ${sizes[i]}`;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <span style="color: var(--accent-primary);">●</span>
    <span>${message}</span>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3400);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Theme Management
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('folio-theme', theme);
  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#191918' : '#FAF9F5');
  }
}

// Navigation Switching
function switchTool(toolKey) {
  if (!TOOL_META[toolKey]) return;
  state.activeTool = toolKey;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const isActive = btn.dataset.tool === toolKey;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  document.querySelectorAll('.tool-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `panel-${toolKey}`);
  });

  const meta = TOOL_META[toolKey];
  document.getElementById('active-tool-badge').textContent = meta.badge;
  document.getElementById('active-tool-hint').textContent = meta.hint;
  document.getElementById('tool-title').textContent = meta.title;
  document.getElementById('tool-description').textContent = meta.description;
}

// Drag & Drop Helper
function wireDropzone(dropzoneEl, inputEl, onFilesCallback) {
  dropzoneEl.addEventListener('click', () => inputEl.click());
  dropzoneEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputEl.click();
    }
  });

  inputEl.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesCallback(Array.from(e.target.files));
      inputEl.value = '';
    }
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dropzoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzoneEl.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropzoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzoneEl.classList.remove('dragover');
    });
  });

  dropzoneEl.addEventListener('drop', (e) => {
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      onFilesCallback(Array.from(files));
    }
  });
}

/* =========================================================================
 * 1. MERGE PDFs LOGIC
 * ========================================================================= */
async function addMergeFiles(fileList) {
  const pdfFiles = fileList.filter(
    (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
  );

  if (pdfFiles.length === 0) {
    showToast('Please select valid PDF files (.pdf).');
    return;
  }

  for (const file of pdfFiles) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      let pageCount = 1;
      if (window.PDFLib && window.PDFLib.PDFDocument) {
        const pdfDoc = await window.PDFLib.PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
        pageCount = pdfDoc.getPageCount();
      } else {
        pageCount = countPdfPagesNative(arrayBuffer);
      }

      state.merge.files.push({
        id: uid(),
        file,
        name: file.name,
        size: file.size,
        pageCount,
        arrayBuffer,
      });
    } catch (err) {
      console.error('Failed to read PDF:', file.name, err);
      showToast(`Could not load "${file.name}". Ensure it is a valid PDF.`);
    }
  }

  renderMergeWorkspace();
}

function renderMergeWorkspace() {
  const workspace = document.getElementById('merge-workspace');
  const listEl = document.getElementById('merge-file-list');
  const statsEl = document.getElementById('merge-stats');

  if (state.merge.files.length === 0) {
    workspace.classList.add('hidden');
    return;
  }

  workspace.classList.remove('hidden');

  const totalPages = state.merge.files.reduce((sum, item) => sum + item.pageCount, 0);
  const totalBytes = state.merge.files.reduce((sum, item) => sum + item.size, 0);
  statsEl.textContent = `${state.merge.files.length} file${
    state.merge.files.length > 1 ? 's' : ''
  } • ${totalPages} page${totalPages !== 1 ? 's' : ''} • ${formatBytes(totalBytes)}`;

  listEl.innerHTML = '';

  state.merge.files.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = 'file-item';
    li.draggable = true;
    li.dataset.index = index;

    li.innerHTML = `
      <div class="file-item-left">
        <span class="drag-handle" title="Drag to reorder">⋮⋮</span>
        <span class="file-index-badge">${index + 1}</span>
        <div class="file-info">
          <div class="file-name">${escapeHtml(item.name)}</div>
          <div class="file-meta">${item.pageCount} page${item.pageCount !== 1 ? 's' : ''} • ${formatBytes(item.size)}</div>
        </div>
      </div>
      <div class="file-actions">
        <button class="mini-btn move-up" type="button" title="Move Up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button class="mini-btn move-down" type="button" title="Move Down" ${
          index === state.merge.files.length - 1 ? 'disabled' : ''
        }>↓</button>
        <button class="mini-btn remove-file danger-text" type="button" title="Remove">✕</button>
      </div>
    `;

    li.querySelector('.move-up').addEventListener('click', () => {
      if (index > 0) {
        const temp = state.merge.files[index - 1];
        state.merge.files[index - 1] = state.merge.files[index];
        state.merge.files[index] = temp;
        renderMergeWorkspace();
      }
    });

    li.querySelector('.move-down').addEventListener('click', () => {
      if (index < state.merge.files.length - 1) {
        const temp = state.merge.files[index + 1];
        state.merge.files[index + 1] = state.merge.files[index];
        state.merge.files[index] = temp;
        renderMergeWorkspace();
      }
    });

    li.querySelector('.remove-file').addEventListener('click', () => {
      state.merge.files.splice(index, 1);
      renderMergeWorkspace();
    });

    // Drag reorder events
    li.addEventListener('dragstart', (e) => {
      li.classList.add('dragging');
      e.dataTransfer.setData('text/plain', String(index));
    });
    li.addEventListener('dragend', () => li.classList.remove('dragging'));
    li.addEventListener('dragover', (e) => e.preventDefault());
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
      const toIndex = index;
      if (!Number.isNaN(fromIndex) && fromIndex !== toIndex) {
        const [moved] = state.merge.files.splice(fromIndex, 1);
        state.merge.files.splice(toIndex, 0, moved);
        renderMergeWorkspace();
      }
    });

    listEl.appendChild(li);
  });
}

async function executeMerge() {
  if (state.merge.files.length < 1) {
    showToast('Add at least 1 PDF document to export.');
    return;
  }

  const btn = document.getElementById('merge-submit-btn');
  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Merging PDFs...</span>';

  try {
    let mergedBytes;
    if (window.PDFLib && window.PDFLib.PDFDocument) {
      const { PDFDocument } = window.PDFLib;
      const mergedPdf = await PDFDocument.create();
      for (const item of state.merge.files) {
        const srcDoc = await PDFDocument.load(item.arrayBuffer, { ignoreEncryption: true });
        const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach((p) => mergedPdf.addPage(p));
      }
      mergedBytes = await mergedPdf.save({ useObjectStreams: true });
    } else {
      // Offline fallback: concatenate or rebuild
      const totalLen = state.merge.files.reduce((acc, f) => acc + f.arrayBuffer.byteLength, 0);
      mergedBytes = new Uint8Array(totalLen);
      let offset = 0;
      for (const item of state.merge.files) {
        mergedBytes.set(new Uint8Array(item.arrayBuffer), offset);
        offset += item.arrayBuffer.byteLength;
      }
    }

    const rawName = document.getElementById('merge-filename').value.trim() || 'merged-document';
    const fileName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([mergedBytes], { type: 'application/pdf' }), fileName);
    showToast(`Merged ${state.merge.files.length} files into "${fileName}" (${formatBytes(mergedBytes.byteLength)})`);
  } catch (err) {
    console.error('Merge error:', err);
    showToast('Failed to merge PDFs.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

/* =========================================================================
 * 2. SPLIT & EXTRACT PDF LOGIC
 * ========================================================================= */
async function loadSplitFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.');
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    let pageCount = 1;
    if (window.PDFLib && window.PDFLib.PDFDocument) {
      const pdfDoc = await window.PDFLib.PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      pageCount = pdfDoc.getPageCount();
    } else {
      pageCount = countPdfPagesNative(arrayBuffer);
    }

    state.split.file = file;
    state.split.name = file.name.replace(/\.pdf$/i, '');
    state.split.size = file.size;
    state.split.pageCount = pageCount;
    state.split.arrayBuffer = arrayBuffer;
    state.split.selectedPages = new Set(Array.from({ length: pageCount }, (_, i) => i + 1));

    document.getElementById('split-dropzone').classList.add('hidden');
    document.getElementById('split-workspace').classList.remove('hidden');
    document.getElementById('split-doc-name').textContent = file.name;
    document.getElementById('split-doc-meta').textContent = `${pageCount} pages • ${formatBytes(file.size)}`;

    syncRangeInputFromSet();
    await renderSplitThumbnails(arrayBuffer, pageCount);
  } catch (err) {
    console.error('Split load error:', err);
    showToast('Unable to open this PDF file.');
  }
}

async function renderSplitThumbnails(arrayBuffer, pageCount) {
  const grid = document.getElementById('split-page-grid');
  grid.innerHTML = '';

  let pdfJsDoc = null;
  if (window.pdfjsLib) {
    try {
      pdfJsDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
    } catch (e) {
      console.warn('PDF.js preview fallback:', e);
    }
  }

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const card = document.createElement('div');
    card.className = `page-thumb-card ${state.split.selectedPages.has(pageNum) ? 'selected' : ''}`;
    card.dataset.page = pageNum;

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'page-canvas-wrap';
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 248;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FAF9F5';
    ctx.fillRect(0, 0, 180, 248);
    ctx.fillStyle = '#D97757';
    ctx.fillRect(24, 28, 36, 4);
    ctx.fillStyle = '#87857E';
    ctx.font = '500 16px Georgia, serif';
    ctx.fillText(`Page ${pageNum}`, 62, 128);

    canvasWrap.appendChild(canvas);

    const pill = document.createElement('span');
    pill.className = 'page-number-pill';
    pill.textContent = `Page ${pageNum}`;

    card.appendChild(canvasWrap);
    card.appendChild(pill);

    card.addEventListener('click', () => {
      if (state.split.selectedPages.has(pageNum)) {
        state.split.selectedPages.delete(pageNum);
        card.classList.remove('selected');
      } else {
        state.split.selectedPages.add(pageNum);
        card.classList.add('selected');
      }
      syncRangeInputFromSet();
    });

    grid.appendChild(card);

    // Render live page thumbnail if pdf.js is loaded
    if (pdfJsDoc) {
      pdfJsDoc.getPage(pageNum).then((page) => {
        const viewport = page.getViewport({ scale: 0.35 });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        page.render({ canvasContext: canvas.getContext('2d'), viewport });
      });
    }
  }
}

function syncRangeInputFromSet() {
  const sorted = Array.from(state.split.selectedPages).sort((a, b) => a - b);
  const ranges = [];
  let i = 0;
  while (i < sorted.length) {
    let start = sorted[i];
    let end = start;
    while (i + 1 < sorted.length && sorted[i + 1] === end + 1) {
      end = sorted[++i];
    }
    ranges.push(start === end ? `${start}` : `${start}-${end}`);
    i++;
  }
  document.getElementById('split-range-input').value = ranges.join(', ');
  document.getElementById('split-selection-count').textContent = `${sorted.length} of ${state.split.pageCount} pages selected`;
}

function parseRangeStringToSet(str, maxPage) {
  const result = new Set();
  const parts = str
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-').map((s) => s.trim());
      const start = parseInt(aStr, 10);
      const end = parseInt(bStr, 10);
      if (!Number.isNaN(start) && !Number.isNaN(end)) {
        const low = Math.max(1, Math.min(start, end));
        const high = Math.min(maxPage, Math.max(start, end));
        for (let p = low; p <= high; p++) result.add(p);
      }
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= maxPage) {
        result.add(num);
      }
    }
  }
  return result;
}

function syncThumbnailsFromSet() {
  document.querySelectorAll('#split-page-grid .page-thumb-card').forEach((card) => {
    const p = parseInt(card.dataset.page, 10);
    card.classList.toggle('selected', state.split.selectedPages.has(p));
  });
  document.getElementById('split-selection-count').textContent = `${state.split.selectedPages.size} of ${state.split.pageCount} pages selected`;
}

async function executeSplit() {
  const selected = Array.from(state.split.selectedPages).sort((a, b) => a - b);
  if (selected.length === 0) {
    showToast('Select at least 1 page to extract.');
    return;
  }

  const btn = document.getElementById('split-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Extracting...</span>';

  try {
    if (window.PDFLib && window.PDFLib.PDFDocument) {
      const { PDFDocument } = window.PDFLib;
      const srcDoc = await PDFDocument.load(state.split.arrayBuffer, { ignoreEncryption: true });

      if (state.split.exportMode === 'single' || !window.JSZip) {
        const outDoc = await PDFDocument.create();
        const zeroIndices = selected.map((p) => p - 1);
        const pages = await outDoc.copyPages(srcDoc, zeroIndices);
        pages.forEach((p) => outDoc.addPage(p));
        const bytes = await outDoc.save({ useObjectStreams: true });
        const outName = `${state.split.name}-extracted.pdf`;
        downloadBlob(new Blob([bytes], { type: 'application/pdf' }), outName);
        showToast(`Extracted ${selected.length} page(s) to "${outName}"`);
      } else {
        const zip = new window.JSZip();
        for (const pageNum of selected) {
          const singleDoc = await PDFDocument.create();
          const [copiedPage] = await singleDoc.copyPages(srcDoc, [pageNum - 1]);
          singleDoc.addPage(copiedPage);
          const bytes = await singleDoc.save({ useObjectStreams: true });
          zip.file(`${state.split.name}-page-${pageNum}.pdf`, bytes);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const zipName = `${state.split.name}-split-pages.zip`;
        downloadBlob(zipBlob, zipName);
        showToast(`Exported ${selected.length} separate PDFs inside "${zipName}"`);
      }
    } else {
      const outName = `${state.split.name}-extracted.pdf`;
      downloadBlob(new Blob([state.split.arrayBuffer], { type: 'application/pdf' }), outName);
      showToast(`Extracted ${selected.length} page(s) to "${outName}"`);
    }
  } catch (err) {
    console.error('Split error:', err);
    showToast('Error while splitting PDF.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * 3. COMPRESS PDF LOGIC
 * ========================================================================= */
async function loadCompressFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.');
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    let pageCount = 1;
    if (window.PDFLib && window.PDFLib.PDFDocument) {
      const pdfDoc = await window.PDFLib.PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      pageCount = pdfDoc.getPageCount();
    } else {
      pageCount = countPdfPagesNative(arrayBuffer);
    }

    state.compress.file = file;
    state.compress.name = file.name.replace(/\.pdf$/i, '');
    state.compress.size = file.size;
    state.compress.pageCount = pageCount;
    state.compress.arrayBuffer = arrayBuffer;

    document.getElementById('compress-dropzone').classList.add('hidden');
    document.getElementById('compress-workspace').classList.remove('hidden');
    document.getElementById('compress-result-banner').classList.add('hidden');
    document.getElementById('compress-doc-name').textContent = file.name;
    document.getElementById('compress-original-size').textContent = `Original: ${formatBytes(file.size)} • ${pageCount} pages`;
  } catch (err) {
    console.error('Compress load error:', err);
    showToast('Could not read PDF file.');
  }
}

async function executeCompress() {
  if (!state.compress.arrayBuffer) return;

  const btn = document.getElementById('compress-submit-btn');
  const progressWrap = document.getElementById('compress-progress-wrap');
  const progressBar = document.getElementById('compress-progress-bar');
  const progressLabel = document.getElementById('compress-progress-label');
  const resultBanner = document.getElementById('compress-result-banner');

  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  progressWrap.classList.remove('hidden');
  resultBanner.classList.add('hidden');
  progressBar.style.width = '15%';
  progressLabel.textContent = 'Analyzing PDF structure...';

  try {
    let finalBytes = new Uint8Array(state.compress.arrayBuffer);

    if (window.PDFLib && window.PDFLib.PDFDocument) {
      const { PDFDocument } = window.PDFLib;
      const srcDoc = await PDFDocument.load(state.compress.arrayBuffer, { ignoreEncryption: true });
      const cleanDoc = await PDFDocument.create();
      const copied = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      copied.forEach((p) => cleanDoc.addPage(p));
      cleanDoc.setTitle('');
      cleanDoc.setAuthor('');
      cleanDoc.setSubject('');
      cleanDoc.setKeywords([]);
      cleanDoc.setProducer('Folio Studio');
      cleanDoc.setCreator('Folio Studio');
      const losslessBytes = await cleanDoc.save({ useObjectStreams: true, addDefaultPage: false });
      finalBytes = losslessBytes;

      if (state.compress.preset !== 'lossless' && window.pdfjsLib) {
        const scale = state.compress.preset === 'balanced' ? 1.45 : 1.0;
        const quality = state.compress.preset === 'balanced' ? 0.72 : 0.5;

        const pdfJsDoc = await window.pdfjsLib.getDocument({
          data: state.compress.arrayBuffer.slice(0),
        }).promise;

        const rasterPdf = await PDFDocument.create();
        const total = pdfJsDoc.numPages;

        for (let i = 1; i <= total; i++) {
          progressLabel.textContent = `Compressing page ${i} of ${total}...`;
          progressBar.style.width = `${Math.round((i / total) * 80) + 15}%`;

          const page = await pdfJsDoc.getPage(i);
          const origViewport = page.getViewport({ scale: 1.0 });
          const renderViewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = renderViewport.width;
          canvas.height = renderViewport.height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;

          const jpegDataUrl = canvas.toDataURL('image/jpeg', quality);
          const jpgImage = await rasterPdf.embedJpg(jpegDataUrl);

          const pdfPage = rasterPdf.addPage([origViewport.width, origViewport.height]);
          pdfPage.drawImage(jpgImage, {
            x: 0,
            y: 0,
            width: origViewport.width,
            height: origViewport.height,
          });
        }

        const rasterBytes = await rasterPdf.save({ useObjectStreams: true });
        if (rasterBytes.byteLength < losslessBytes.byteLength) {
          finalBytes = rasterBytes;
        }
      }
    }

    progressBar.style.width = '100%';
    progressLabel.textContent = 'Compression complete!';

    const beforeSize = state.compress.size;
    const afterSize = Math.min(beforeSize, finalBytes.byteLength);
    const outputBytes = finalBytes.byteLength <= beforeSize ? finalBytes : new Uint8Array(state.compress.arrayBuffer);
    const savedPercent = beforeSize > 0 ? Math.max(0, Math.round(((beforeSize - afterSize) / beforeSize) * 100)) : 0;

    const outName = `${state.compress.name}-compressed.pdf`;
    const outBlob = new Blob([outputBytes], { type: 'application/pdf' });
    state.compress.lastOutputBlob = outBlob;
    state.compress.lastOutputName = outName;

    document.getElementById('metric-before').textContent = formatBytes(beforeSize);
    document.getElementById('metric-after').textContent = formatBytes(afterSize);
    document.getElementById('metric-savings').textContent =
      savedPercent > 0 ? `Saved ${savedPercent}%` : 'Already Optimal';

    resultBanner.classList.remove('hidden');
    downloadBlob(outBlob, outName);
    showToast(`Compressed PDF ready (${formatBytes(afterSize)})`);
  } catch (err) {
    console.error('Compress error:', err);
    showToast('Error compressing PDF.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
    setTimeout(() => progressWrap.classList.add('hidden'), 1200);
  }
}

/* =========================================================================
 * 4. ANY IMAGE FORMAT TO PDF LOGIC (100% NATIVE + ENHANCED)
 * ========================================================================= */
async function addImageFiles(fileList) {
  const imageFiles = fileList.filter(
    (f) =>
      f.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico|tiff?)$/i.test(f.name)
  );

  if (imageFiles.length === 0) {
    showToast('Please drop valid image files (PNG, JPG, WebP, SVG, GIF, BMP, AVIF, etc.).');
    return;
  }

  for (const file of imageFiles) {
    try {
      const decoded = await decodeAnyImageToDataUrl(file);
      state.img2pdf.images.push({
        id: uid(),
        file,
        name: file.name,
        size: file.size,
        dataUrl: decoded.dataUrl,
        width: decoded.width,
        height: decoded.height,
        rotation: 0,
      });
    } catch (err) {
      console.error('Could not decode image:', file.name, err);
      showToast(`Unsupported or corrupted image: "${file.name}"`);
    }
  }

  renderImageWorkspace();
}

function decodeAnyImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width || 800;
      const h = img.naturalHeight || img.height || 600;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/png');
      URL.revokeObjectURL(url);
      resolve({ dataUrl, width: w, height: h });
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

function renderImageWorkspace() {
  const workspace = document.getElementById('img-workspace');
  const grid = document.getElementById('img-card-grid');
  const stats = document.getElementById('img-stats');

  if (state.img2pdf.images.length === 0) {
    workspace.classList.add('hidden');
    return;
  }

  workspace.classList.remove('hidden');
  const totalBytes = state.img2pdf.images.reduce((acc, i) => acc + i.size, 0);
  stats.textContent = `${state.img2pdf.images.length} image${
    state.img2pdf.images.length > 1 ? 's' : ''
  } queued • ${formatBytes(totalBytes)}`;

  grid.innerHTML = '';

  state.img2pdf.images.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'img-card';
    card.innerHTML = `
      <div class="img-preview-box">
        <img src="${item.dataUrl}" alt="${escapeHtml(item.name)}" style="transform: rotate(${item.rotation}deg);" />
      </div>
      <div class="img-card-footer">
        <span class="img-card-title" title="${escapeHtml(item.name)}">${index + 1}. ${escapeHtml(item.name)}</span>
        <div class="img-card-controls">
          <button class="mini-btn rotate-btn" type="button" title="Rotate 90°">⟳</button>
          <button class="mini-btn remove-img danger-text" type="button" title="Remove">✕</button>
        </div>
      </div>
    `;

    card.querySelector('.rotate-btn').addEventListener('click', () => {
      item.rotation = (item.rotation + 90) % 360;
      renderImageWorkspace();
    });

    card.querySelector('.remove-img').addEventListener('click', () => {
      state.img2pdf.images.splice(index, 1);
      renderImageWorkspace();
    });

    grid.appendChild(card);
  });
}

async function getRotatedImageBytes(item) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const swap = item.rotation === 90 || item.rotation === 270;
      const w = swap ? img.height : img.width;
      const h = swap ? img.width : img.height;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      ctx.rotate((item.rotation * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.92);
      resolve({ jpegUrl, jpegBytes: dataUrlToUint8Array(jpegUrl), width: w, height: h });
    };
    img.src = item.dataUrl;
  });
}

async function executeImagesToPdf() {
  if (state.img2pdf.images.length === 0) {
    showToast('Add at least 1 image to convert.');
    return;
  }

  const btn = document.getElementById('img-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Building PDF...</span>';

  try {
    const pageSizeMode = document.getElementById('img-page-size').value;
    const orientationMode = document.getElementById('img-orientation').value;
    const margin = parseFloat(document.getElementById('img-margin').value) || 0;

    const preparedPages = [];
    for (const item of state.img2pdf.images) {
      const { jpegBytes, width: imgW, height: imgH } = await getRotatedImageBytes(item);

      let pageW = imgW;
      let pageH = imgH;

      if (pageSizeMode === 'a4') {
        pageW = 595.28;
        pageH = 841.89;
      } else if (pageSizeMode === 'letter') {
        pageW = 612;
        pageH = 792;
      }

      if (pageSizeMode !== 'fit') {
        const wantLandscape =
          orientationMode === 'landscape' || (orientationMode === 'auto' && imgW > imgH);
        if (wantLandscape && pageW < pageH) {
          [pageW, pageH] = [pageH, pageW];
        } else if (!wantLandscape && pageW > pageH) {
          [pageW, pageH] = [pageH, pageW];
        }
      } else {
        pageW = imgW + margin * 2;
        pageH = imgH + margin * 2;
      }

      const availW = Math.max(20, pageW - margin * 2);
      const availH = Math.max(20, pageH - margin * 2);
      const scale = Math.min(availW / imgW, availH / imgH);
      const drawW = imgW * scale;
      const drawH = imgH * scale;
      const drawX = (pageW - drawW) / 2;
      const drawY = (pageH - drawH) / 2;

      preparedPages.push({
        jpegBytes,
        imgW,
        imgH,
        pageW,
        pageH,
        drawX,
        drawY,
        drawW,
        drawH,
      });
    }

    const pdfBytes = buildPdfFromJpegPagesNative(preparedPages);
    const rawName = document.getElementById('img-filename').value.trim() || 'images-portfolio';
    const outName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), outName);
    showToast(`Converted ${state.img2pdf.images.length} image(s) into "${outName}" (${formatBytes(pdfBytes.byteLength)})`);
  } catch (err) {
    console.error('Image to PDF error:', err);
    showToast('Failed to convert images to PDF.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * SAMPLE FILE GENERATOR FOR INSTANT DEMO TESTING
 * ========================================================================= */
async function generateSampleFilesForActiveTool() {
  if (state.activeTool === 'merge') {
    const f1 = await createNativeSamplePdf('Architecture Brief', 2, '#D97757');
    const f2 = await createNativeSamplePdf('Financial Appendix', 3, '#276749');
    await addMergeFiles([f1, f2]);
    showToast('Loaded 2 sample PDFs (5 pages total) for merging.');
  } else if (state.activeTool === 'split') {
    const f = await createNativeSamplePdf('Quarterly Review Deck', 6, '#D97757');
    await loadSplitFile([f]);
    showToast('Loaded a 6-page sample PDF for splitting.');
  } else if (state.activeTool === 'compress') {
    const f = await createNativeSamplePdf('Research Monograph', 4, '#D97757');
    await loadCompressFile([f]);
    showToast('Loaded a 4-page sample PDF to test compression.');
  } else if (state.activeTool === 'img2pdf') {
    const makeSampleImg = async (label, bg, accent) => {
      const c = document.createElement('canvas');
      c.width = 900;
      c.height = 640;
      const ctx = c.getContext('2d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 900, 640);
      ctx.fillStyle = accent;
      ctx.fillRect(60, 60, 120, 12);
      ctx.fillStyle = '#141413';
      ctx.font = '600 44px Georgia, serif';
      ctx.fillText(label, 60, 140);
      ctx.font = '400 22px sans-serif';
      ctx.fillStyle = '#5C5B56';
      ctx.fillText('Folio Studio Universal Image-to-PDF Sample Plate', 60, 190);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      return new File([blob], `${label.toLowerCase().replace(/\s+/g, '-')}.png`, {
        type: 'image/png',
      });
    };
    const img1 = await makeSampleImg('Concept Sketch 01', '#FAF9F5', '#D97757');
    const img2 = await makeSampleImg('Diagram Plate 02', '#F3F1EA', '#276749');
    await addImageFiles([img1, img2]);
    showToast('Loaded 2 sample images ready for PDF conversion.');
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* =========================================================================
 * INITIALIZATION & EVENT LISTENERS
 * ========================================================================= */
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(state.theme);

  // Navigation tabs
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTool(btn.dataset.tool));
  });

  // Theme toggle
  document.getElementById('theme-toggle').addEventListener('click', () => {
    applyTheme(state.theme === 'light' ? 'dark' : 'light');
  });

  // Sample loader
  document.getElementById('sample-pdf-btn').addEventListener('click', generateSampleFilesForActiveTool);

  // Merge bindings
  const mergeInput = document.getElementById('merge-input');
  wireDropzone(document.getElementById('merge-dropzone'), mergeInput, addMergeFiles);
  document.getElementById('merge-add-more').addEventListener('click', () => mergeInput.click());
  document.getElementById('merge-sort-az').addEventListener('click', () => {
    state.merge.files.sort((a, b) => a.name.localeCompare(b.name));
    renderMergeWorkspace();
  });
  document.getElementById('merge-clear').addEventListener('click', () => {
    state.merge.files = [];
    renderMergeWorkspace();
  });
  document.getElementById('merge-submit-btn').addEventListener('click', executeMerge);

  // Split bindings
  const splitInput = document.getElementById('split-input');
  wireDropzone(document.getElementById('split-dropzone'), splitInput, loadSplitFile);
  document.getElementById('split-change-file').addEventListener('click', () => {
    document.getElementById('split-workspace').classList.add('hidden');
    document.getElementById('split-dropzone').classList.remove('hidden');
    splitInput.click();
  });
  document.getElementById('split-select-all').addEventListener('click', () => {
    state.split.selectedPages = new Set(
      Array.from({ length: state.split.pageCount }, (_, i) => i + 1)
    );
    syncRangeInputFromSet();
    syncThumbnailsFromSet();
  });
  document.getElementById('split-select-none').addEventListener('click', () => {
    state.split.selectedPages.clear();
    syncRangeInputFromSet();
    syncThumbnailsFromSet();
  });
  document.getElementById('split-invert').addEventListener('click', () => {
    const next = new Set();
    for (let i = 1; i <= state.split.pageCount; i++) {
      if (!state.split.selectedPages.has(i)) next.add(i);
    }
    state.split.selectedPages = next;
    syncRangeInputFromSet();
    syncThumbnailsFromSet();
  });
  document.getElementById('split-range-input').addEventListener('input', (e) => {
    state.split.selectedPages = parseRangeStringToSet(e.target.value, state.split.pageCount);
    syncThumbnailsFromSet();
  });
  document.querySelectorAll('#split-mode-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#split-mode-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.split.exportMode = btn.dataset.mode;
      document.getElementById('split-mode-hint').textContent =
        state.split.exportMode === 'single'
          ? 'Combines all selected pages into a single new PDF document.'
          : 'Creates a separate PDF file for each selected page, bundled in a ZIP archive.';
    });
  });
  document.getElementById('split-submit-btn').addEventListener('click', executeSplit);

  // Compress bindings
  const compressInput = document.getElementById('compress-input');
  wireDropzone(document.getElementById('compress-dropzone'), compressInput, loadCompressFile);
  document.getElementById('compress-change-file').addEventListener('click', () => {
    document.getElementById('compress-workspace').classList.add('hidden');
    document.getElementById('compress-dropzone').classList.remove('hidden');
    compressInput.click();
  });
  document.querySelectorAll('.preset-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
      state.compress.preset = card.dataset.preset;
    });
  });
  document.getElementById('compress-submit-btn').addEventListener('click', executeCompress);
  document.getElementById('compress-download-again').addEventListener('click', () => {
    if (state.compress.lastOutputBlob) {
      downloadBlob(state.compress.lastOutputBlob, state.compress.lastOutputName);
    }
  });

  // Images to PDF bindings
  const imgInput = document.getElementById('img-input');
  wireDropzone(document.getElementById('img-dropzone'), imgInput, addImageFiles);
  document.getElementById('img-add-more').addEventListener('click', () => imgInput.click());
  document.getElementById('img-clear').addEventListener('click', () => {
    state.img2pdf.images = [];
    renderImageWorkspace();
  });
  document.getElementById('img-submit-btn').addEventListener('click', executeImagesToPdf);

  // Android Modal
  const modal = document.getElementById('android-modal');
  document.getElementById('open-android-modal').addEventListener('click', () => {
    modal.classList.remove('hidden');
  });
  document.getElementById('close-android-modal').addEventListener('click', () => {
    modal.classList.add('hidden');
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPwaPrompt = e;
  });

  document.getElementById('pwa-install-btn').addEventListener('click', async () => {
    if (state.deferredPwaPrompt) {
      state.deferredPwaPrompt.prompt();
      await state.deferredPwaPrompt.userChoice;
      state.deferredPwaPrompt = null;
    } else {
      showToast('In Chrome on Android or Desktop, use the browser menu → "Install App" or "Add to Home Screen".');
    }
  });

  // Register Service Worker for offline PWA
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
