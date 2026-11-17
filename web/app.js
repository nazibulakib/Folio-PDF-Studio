/**
 * Folio — Modern PDF & Image Studio
 * Production Engine powered by PDF-Lib, PDF.js & JSZip (100% Offline & Private)
 */

// Configure PDF.js worker to local vendored worker
if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
}

// Global Application State
const state = {
  activeTool: 'merge',
  theme: localStorage.getItem('folio-theme') || 'light',
  merge: {
    files: [], // Array<{ id, file, name, size, pageCount, arrayBuffer }>
  },
  split: {
    file: null,
    name: '',
    size: 0,
    pageCount: 0,
    arrayBuffer: null,
    selectedPages: new Set(), // 1-indexed Set<number>
    exportMode: 'single', // 'single' | 'separate'
  },
  organize: {
    file: null,
    name: '',
    size: 0,
    pageCount: 0,
    arrayBuffer: null,
    pages: [], // Array<{ id, pageNum, rotation, isDeleted, origIndex }>
  },
  pdf2img: {
    file: null,
    name: '',
    size: 0,
    pageCount: 0,
    arrayBuffer: null,
    format: 'jpeg', // 'jpeg' | 'png'
    dpi: 150, // 150 | 300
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
    images: [], // Array<{ id, file, name, size, dataUrl, width, height, rotation }>
  },
  stamp: {
    file: null,
    name: '',
    size: 0,
    pageCount: 0,
    arrayBuffer: null,
    subtab: 'numbers', // 'numbers' | 'watermark'
    watermarkOrient: 'diagonal', // 'diagonal' | 'horizontal'
  },
  security: {
    file: null,
    name: '',
    size: 0,
    pageCount: 0,
    arrayBuffer: null,
    subtab: 'protect', // 'protect' | 'sanitize'
    metadata: {},
  },
  office2pdf: {
    file: null,
    name: '',
    size: 0,
    ext: '',
    type: '', // 'word' | 'excel' | 'powerpoint' | 'text'
    elementsCount: 0,
    parsedData: null,
    legacyFormat: false,
  },
  deferredPwaPrompt: null,
};

// Tool Header Metadata (9 Production Tools)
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
    hint: 'Click page thumbnails or enter custom page ranges like 1-3, 5',
    title: 'Split & Extract Pages',
    description:
      'Visually inspect every page of your PDF. Select individual pages or custom ranges to extract into a new PDF or separate per-page files.',
  },
  organize: {
    badge: 'Page Studio & Organizer',
    hint: 'Reorder pages, rotate 90° clockwise/counter-clockwise, or delete pages',
    title: 'Organize, Rotate & Delete',
    description:
      'Rearrange page order with drag and drop, rotate orientations per-page or globally, and purge unnecessary pages before saving.',
  },
  pdf2img: {
    badge: 'High-Res Rasterizer',
    hint: 'Convert PDF pages into 150 or 300 DPI JPG / PNG images bundled in a ZIP',
    title: 'PDF to High-Res Images',
    description:
      'Render PDF pages into crystal-clear PNG or JPEG graphics at 150 or 300 DPI for presentations, print, and design workflows.',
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
  stamp: {
    badge: 'Page Stamping Studio',
    hint: 'Add formal page numbers (Page X of Y) or overlay semi-transparent watermarks',
    title: 'Page Numbers & Watermark',
    description:
      'Stamp elegant page numbers at any position or apply diagonal and horizontal security watermarks across all document pages.',
  },
  security: {
    badge: 'Security & Privacy Studio',
    hint: 'Apply password protection or purge hidden author and editing metadata',
    title: 'Protect & Metadata Security',
    description:
      'Secure documents with client-side password protection or completely strip sensitive author, application, and revision metadata.',
  },
  office2pdf: {
    badge: 'Office to PDF Studio',
    hint: 'Convert Word (.docx), PowerPoint (.pptx), Excel (.xlsx) & CSV to PDF on-device',
    title: 'Convert Office Documents to PDF',
    description:
      'Extract supported text and spreadsheet content from Office documents, CSV data, and text files into a clean PDF. Original page layouts are rebuilt on-device.',
  },
};

/* =========================================================================
 * CORE HELPERS & UTILITIES
 * ========================================================================= */

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(i > 0 ? 1 : 0))} ${sizes[i]}`;
}

async function folioFontFetch(url) {
  const isBengali = url.includes('noto-sans-bengali');
  const isBold = url.includes('700Bold');
  const isItalic = url.includes('Italic');
  const fontName = isBengali
    ? (isBold ? 'NotoSansBengali_700Bold.ttf' : 'NotoSansBengali_400Regular.ttf')
    : isBold && isItalic
      ? 'Arimo_700Bold_Italic.ttf'
      : isBold
        ? 'Arimo_700Bold.ttf'
        : isItalic
          ? 'Arimo_400Regular_Italic.ttf'
          : 'Arimo_400Regular.ttf';
  return fetch(new URL(`fonts/${fontName}`, document.baseURI));
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, isError = false) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'alert');

  const dotColor = isError ? 'var(--danger-text)' : 'var(--accent-primary)';
  toast.innerHTML = `
    <span style="color: ${dotColor}; font-size: 14px;" aria-hidden="true">●</span>
    <span style="flex: 1;">${escapeHtml(message)}</span>
    <button class="toast-close-btn" type="button" aria-label="Dismiss toast">✕</button>
  `;

  const closeBtn = toast.querySelector('.toast-close-btn');
  closeBtn.addEventListener('click', () => removeToast(toast));

  container.appendChild(toast);

  const timeoutId = setTimeout(() => removeToast(toast), 4000);
  toast._timeoutId = timeoutId;
}

function removeToast(toast) {
  if (!toast || toast._isRemoving) return;
  toast._isRemoving = true;
  clearTimeout(toast._timeoutId);
  toast.style.opacity = '0';
  toast.style.transform = 'translateY(8px) scale(0.95)';
  toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
  setTimeout(() => toast.remove(), 220);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function getPdfPageCount(arrayBuffer) {
  try {
    if (window.PDFLib && window.PDFLib.PDFDocument) {
      const doc = await window.PDFLib.PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      return doc.getPageCount();
    }
  } catch (e) {
    console.warn('PDF-Lib page count warning:', e);
  }

  try {
    if (window.pdfjsLib) {
      const pdfJsDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
      return pdfJsDoc.numPages;
    }
  } catch (e) {
    console.warn('PDF.js page count warning:', e);
  }

  // Regex fallback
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

// Navigation Tool Switcher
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

// Drag & Drop Wire Helper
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

function parseRangeString(str, maxPage) {
  const result = [];
  if (!str || !str.trim()) {
    for (let i = 1; i <= maxPage; i++) result.push(i);
    return result;
  }

  const set = new Set();
  const parts = str.split(',').map((s) => s.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-').map((s) => s.trim());
      const start = parseInt(aStr, 10);
      const end = parseInt(bStr, 10);
      if (!Number.isNaN(start) && !Number.isNaN(end)) {
        const low = Math.max(1, Math.min(start, end));
        const high = Math.min(maxPage, Math.max(start, end));
        for (let p = low; p <= high; p++) set.add(p);
      }
    } else {
      const num = parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= maxPage) {
        set.add(num);
      }
    }
  }

  return Array.from(set).sort((a, b) => a - b);
}

/* =========================================================================
 * 1. MERGE PDFs LOGIC
 * ========================================================================= */
async function addMergeFiles(fileList) {
  const pdfFiles = fileList.filter(
    (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
  );

  if (pdfFiles.length === 0) {
    showToast('Please select valid PDF documents (.pdf).', true);
    return;
  }

  for (const file of pdfFiles) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pageCount = await getPdfPageCount(arrayBuffer);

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
      showToast(`Could not load "${file.name}". Please ensure it is not corrupt.`, true);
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
        <span class="drag-handle" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
        <span class="file-index-badge">${index + 1}</span>
        <div class="file-info">
          <div class="file-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
          <div class="file-meta">${item.pageCount} page${item.pageCount !== 1 ? 's' : ''} • ${formatBytes(item.size)}</div>
        </div>
      </div>
      <div class="file-actions">
        <button class="mini-btn move-up" type="button" title="Move Up" ${index === 0 ? 'disabled' : ''} aria-label="Move ${escapeHtml(item.name)} up">↑</button>
        <button class="mini-btn move-down" type="button" title="Move Down" ${
          index === state.merge.files.length - 1 ? 'disabled' : ''
        } aria-label="Move ${escapeHtml(item.name)} down">↓</button>
        <button class="mini-btn remove-file danger-text" type="button" title="Remove file" aria-label="Remove ${escapeHtml(item.name)}">✕</button>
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

    // Drag reordering events
    li.addEventListener('dragstart', (e) => {
      li.classList.add('dragging');
      e.dataTransfer.setData('text/plain', String(index));
      e.dataTransfer.effectAllowed = 'move';
    });
    li.addEventListener('dragend', () => li.classList.remove('dragging'));
    li.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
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
    showToast('Add at least 1 PDF document to export.', true);
    return;
  }

  const btn = document.getElementById('merge-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Merging PDFs...</span>';

  try {
    const { PDFDocument } = window.PDFLib;
    const mergedPdf = await PDFDocument.create();

    for (const item of state.merge.files) {
      const srcDoc = await PDFDocument.load(item.arrayBuffer, { ignoreEncryption: true });
      const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
      copiedPages.forEach((p) => mergedPdf.addPage(p));
    }

    const mergedBytes = await mergedPdf.save({ useObjectStreams: true });
    const rawName = document.getElementById('merge-filename').value.trim() || 'merged-document';
    const fileName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([mergedBytes], { type: 'application/pdf' }), fileName);
    showToast(`Merged ${state.merge.files.length} files into "${fileName}" (${formatBytes(mergedBytes.byteLength)})`);
  } catch (err) {
    console.error('Merge error:', err);
    showToast('Failed to merge PDFs. Please verify files are not password-locked.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * 2. SPLIT & EXTRACT PDF LOGIC
 * ========================================================================= */
async function loadSplitFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.', true);
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pageCount = await getPdfPageCount(arrayBuffer);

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
    showToast('Unable to open this PDF file.', true);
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
      console.warn('PDF.js thumbnail loader fallback:', e);
    }
  }

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const card = document.createElement('div');
    card.className = `page-thumb-card ${state.split.selectedPages.has(pageNum) ? 'selected' : ''}`;
    card.dataset.page = pageNum;
    card.tabIndex = 0;
    card.setAttribute('role', 'checkbox');
    card.setAttribute('aria-checked', String(state.split.selectedPages.has(pageNum)));
    card.setAttribute('aria-label', `Page ${pageNum}`);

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

    const toggleSelection = () => {
      if (state.split.selectedPages.has(pageNum)) {
        state.split.selectedPages.delete(pageNum);
        card.classList.remove('selected');
        card.setAttribute('aria-checked', 'false');
      } else {
        state.split.selectedPages.add(pageNum);
        card.classList.add('selected');
        card.setAttribute('aria-checked', 'true');
      }
      syncRangeInputFromSet();
    };

    card.addEventListener('click', toggleSelection);
    card.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        toggleSelection();
      }
    });

    grid.appendChild(card);

    if (pdfJsDoc) {
      pdfJsDoc.getPage(pageNum).then((page) => {
        const dpr = window.devicePixelRatio || 1;
        const scale = 0.4 * dpr;
        const viewport = page.getViewport({ scale });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        page.render({
          canvasContext: canvas.getContext('2d'),
          viewport,
        });
      }).catch((e) => console.warn(`Page ${pageNum} render error:`, e));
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

function syncThumbnailsFromSet() {
  document.querySelectorAll('#split-page-grid .page-thumb-card').forEach((card) => {
    const p = parseInt(card.dataset.page, 10);
    const isSelected = state.split.selectedPages.has(p);
    card.classList.toggle('selected', isSelected);
    card.setAttribute('aria-checked', String(isSelected));
  });
  document.getElementById('split-selection-count').textContent = `${state.split.selectedPages.size} of ${state.split.pageCount} pages selected`;
}

async function executeSplit() {
  const selected = Array.from(state.split.selectedPages).sort((a, b) => a - b);
  if (selected.length === 0) {
    showToast('Select at least 1 page to extract.', true);
    return;
  }

  const btn = document.getElementById('split-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Extracting...</span>';

  try {
    const { PDFDocument } = window.PDFLib;
    const srcDoc = await PDFDocument.load(state.split.arrayBuffer, { ignoreEncryption: true });

    if (state.split.exportMode === 'single') {
      const outDoc = await PDFDocument.create();
      const zeroIndices = selected.map((p) => p - 1);
      const pages = await outDoc.copyPages(srcDoc, zeroIndices);
      pages.forEach((p) => outDoc.addPage(p));
      const bytes = await outDoc.save({ useObjectStreams: true });
      const outName = `${state.split.name}-extracted.pdf`;
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), outName);
      showToast(`Extracted ${selected.length} page(s) to "${outName}"`);
    } else {
      if (window.JSZip) {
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
        showToast(`Exported ${selected.length} separate PDFs in "${zipName}"`);
      }
    }
  } catch (err) {
    console.error('Split error:', err);
    showToast('Error while splitting PDF.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * 3. ORGANIZE, ROTATE & DELETE PAGES LOGIC (NEW)
 * ========================================================================= */
async function loadOrganizeFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.', true);
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pageCount = await getPdfPageCount(arrayBuffer);

    state.organize.file = file;
    state.organize.name = file.name.replace(/\.pdf$/i, '');
    state.organize.size = file.size;
    state.organize.pageCount = pageCount;
    state.organize.arrayBuffer = arrayBuffer;
    state.organize.pages = Array.from({ length: pageCount }, (_, i) => ({
      id: uid(),
      origIndex: i,
      pageNum: i + 1,
      rotation: 0,
      isDeleted: false,
    }));

    document.getElementById('organize-dropzone').classList.add('hidden');
    document.getElementById('organize-workspace').classList.remove('hidden');
    document.getElementById('organize-doc-name').textContent = file.name;

    await renderOrganizeWorkspace();
  } catch (err) {
    console.error('Organize load error:', err);
    showToast('Unable to open this PDF document.', true);
  }
}

async function renderOrganizeWorkspace() {
  const grid = document.getElementById('organize-page-grid');
  const metaEl = document.getElementById('organize-doc-meta');
  grid.innerHTML = '';

  const activePages = state.organize.pages.filter((p) => !p.isDeleted);
  metaEl.textContent = `${activePages.length} active of ${state.organize.pageCount} pages • ${formatBytes(state.organize.size)}`;

  let pdfJsDoc = null;
  if (window.pdfjsLib) {
    try {
      pdfJsDoc = await window.pdfjsLib.getDocument({ data: state.organize.arrayBuffer.slice(0) }).promise;
    } catch (e) {
      console.warn('PDF.js thumbnail fallback:', e);
    }
  }

  state.organize.pages.forEach((pageItem, currentIndex) => {
    if (pageItem.isDeleted) return;

    const card = document.createElement('div');
    card.className = 'organize-card';
    card.draggable = true;
    card.dataset.index = currentIndex;

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'organize-thumb-wrap';

    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 248;
    canvas.style.transform = `rotate(${pageItem.rotation}deg)`;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FAF9F5';
    ctx.fillRect(0, 0, 180, 248);
    ctx.fillStyle = '#D97757';
    ctx.fillRect(20, 24, 30, 4);
    ctx.fillStyle = '#5C5B56';
    ctx.font = '500 16px Georgia, serif';
    ctx.fillText(`Page ${pageItem.pageNum}`, 58, 128);

    thumbWrap.appendChild(canvas);

    // Card Footer with controls
    const footer = document.createElement('div');
    footer.className = 'organize-card-footer';
    footer.innerHTML = `
      <span class="organize-page-badge">${pageItem.pageNum}</span>
      <div style="display: flex; gap: 4px;">
        <button class="mini-btn rotate-ccw" type="button" title="Rotate 90° Left" aria-label="Rotate page ${pageItem.pageNum} left">↺</button>
        <button class="mini-btn rotate-cw" type="button" title="Rotate 90° Right" aria-label="Rotate page ${pageItem.pageNum} right">↻</button>
        <button class="mini-btn delete-page danger-text" type="button" title="Delete Page" aria-label="Delete page ${pageItem.pageNum}">✕</button>
      </div>
    `;

    footer.querySelector('.rotate-ccw').addEventListener('click', (e) => {
      e.stopPropagation();
      pageItem.rotation = (pageItem.rotation - 90 + 360) % 360;
      canvas.style.transform = `rotate(${pageItem.rotation}deg)`;
    });

    footer.querySelector('.rotate-cw').addEventListener('click', (e) => {
      e.stopPropagation();
      pageItem.rotation = (pageItem.rotation + 90) % 360;
      canvas.style.transform = `rotate(${pageItem.rotation}deg)`;
    });

    footer.querySelector('.delete-page').addEventListener('click', (e) => {
      e.stopPropagation();
      pageItem.isDeleted = true;
      renderOrganizeWorkspace();
      showToast(`Removed Page ${pageItem.pageNum}`);
    });

    // Drag and Drop page reordering
    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', String(currentIndex));
      e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
      const toIdx = currentIndex;
      if (!Number.isNaN(fromIdx) && fromIdx !== toIdx) {
        const [moved] = state.organize.pages.splice(fromIdx, 1);
        state.organize.pages.splice(toIdx, 0, moved);
        renderOrganizeWorkspace();
      }
    });

    card.appendChild(thumbWrap);
    card.appendChild(footer);
    grid.appendChild(card);

    // Live Render Thumbnail
    if (pdfJsDoc) {
      pdfJsDoc.getPage(pageItem.origIndex + 1).then((pdfPage) => {
        const dpr = window.devicePixelRatio || 1;
        const viewport = pdfPage.getViewport({ scale: 0.38 * dpr });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport });
      }).catch((e) => console.warn(e));
    }
  });
}

async function executeOrganize() {
  const activePages = state.organize.pages.filter((p) => !p.isDeleted);
  if (activePages.length === 0) {
    showToast('All pages have been deleted. Reset to export.', true);
    return;
  }

  const btn = document.getElementById('organize-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Saving Reorganized PDF...</span>';

  try {
    const { PDFDocument, degrees } = window.PDFLib;
    const srcDoc = await PDFDocument.load(state.organize.arrayBuffer, { ignoreEncryption: true });
    const outDoc = await PDFDocument.create();

    for (const pageItem of activePages) {
      const [copied] = await outDoc.copyPages(srcDoc, [pageItem.origIndex]);
      const currentRot = copied.getRotation().angle || 0;
      copied.setRotation(degrees((currentRot + pageItem.rotation) % 360));
      outDoc.addPage(copied);
    }

    const pdfBytes = await outDoc.save({ useObjectStreams: true });
    const rawName = document.getElementById('organize-filename').value.trim() || 'organized-document';
    const outName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), outName);
    showToast(`Exported ${activePages.length} pages to "${outName}" (${formatBytes(pdfBytes.byteLength)})`);
  } catch (err) {
    console.error('Organize error:', err);
    showToast('Failed to reorganize PDF.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * 4. PDF TO HIGH-RES IMAGES (NEW)
 * ========================================================================= */
async function loadPdf2ImgFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.', true);
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pageCount = await getPdfPageCount(arrayBuffer);

    state.pdf2img.file = file;
    state.pdf2img.name = file.name.replace(/\.pdf$/i, '');
    state.pdf2img.size = file.size;
    state.pdf2img.pageCount = pageCount;
    state.pdf2img.arrayBuffer = arrayBuffer;

    document.getElementById('pdf2img-dropzone').classList.add('hidden');
    document.getElementById('pdf2img-workspace').classList.remove('hidden');
    document.getElementById('pdf2img-doc-name').textContent = file.name;
    document.getElementById('pdf2img-doc-meta').textContent = `${pageCount} pages • ${formatBytes(file.size)}`;
    document.getElementById('pdf2img-range-input').placeholder = `All pages (1-${pageCount})`;
  } catch (err) {
    console.error('PDF to Image load error:', err);
    showToast('Unable to open this PDF document.', true);
  }
}

async function executePdf2Img() {
  if (!state.pdf2img.arrayBuffer) return;
  if (!window.pdfjsLib || !window.JSZip) {
    showToast('Rasterizer libraries are loading. Please try again.', true);
    return;
  }

  const btn = document.getElementById('pdf2img-submit-btn');
  const progressWrap = document.getElementById('pdf2img-progress-wrap');
  const progressBar = document.getElementById('pdf2img-progress-bar');
  const progressLabel = document.getElementById('pdf2img-progress-label');

  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  progressWrap.classList.remove('hidden');
  progressBar.style.width = '10%';

  try {
    const rangeStr = document.getElementById('pdf2img-range-input').value.trim();
    const pagesToRender = parseRangeString(rangeStr, state.pdf2img.pageCount);

    if (pagesToRender.length === 0) {
      showToast('No valid pages found in range.', true);
      return;
    }

    const format = state.pdf2img.format; // 'jpeg' | 'png'
    const dpi = state.pdf2img.dpi; // 150 | 300
    const scale = dpi / 72.0;

    const pdfJsDoc = await window.pdfjsLib.getDocument({
      data: state.pdf2img.arrayBuffer.slice(0),
    }).promise;

    const zip = new window.JSZip();
    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpeg' ? 'jpg' : 'png';

    for (let i = 0; i < pagesToRender.length; i++) {
      const pageNum = pagesToRender[i];
      progressLabel.textContent = `Rendering page ${pageNum} (${i + 1} of ${pagesToRender.length}) at ${dpi} DPI...`;
      progressBar.style.width = `${Math.round(((i + 1) / pagesToRender.length) * 80) + 10}%`;

      const page = await pdfJsDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, mimeType, 0.93));
      zip.file(`${state.pdf2img.name}-page-${pageNum}.${ext}`, blob);
    }

    progressBar.style.width = '95%';
    progressLabel.textContent = 'Packaging ZIP archive...';

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const rawName = document.getElementById('pdf2img-filename').value.trim() || 'pdf-images';
    const zipName = rawName.endsWith('.zip') ? rawName : `${rawName}.zip`;

    progressBar.style.width = '100%';
    downloadBlob(zipBlob, zipName);
    showToast(`Exported ${pagesToRender.length} images inside "${zipName}" (${formatBytes(zipBlob.size)})`);
  } catch (err) {
    console.error('PDF to Image error:', err);
    showToast('Failed to convert PDF to images.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
    setTimeout(() => progressWrap.classList.add('hidden'), 1500);
  }
}

/* =========================================================================
 * 5. COMPRESS PDF LOGIC
 * ========================================================================= */
async function loadCompressFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.', true);
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pageCount = await getPdfPageCount(arrayBuffer);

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

    // Dynamic pre-compression size estimates
    const origSize = file.size;
    const estLossless = Math.max(1024, Math.round(origSize * 0.84));
    const pctLossless = Math.max(5, Math.round(((origSize - estLossless) / origSize) * 100));
    const elLossless = document.getElementById('estimate-lossless');
    if (elLossless) elLossless.textContent = `Est. ~${formatBytes(estLossless)} (-${pctLossless}%)`;

    const pageTargetBalanced = pageCount * 220 * 1024;
    const estBalanced = Math.min(Math.round(origSize * 0.48), Math.max(1024, pageTargetBalanced));
    const pctBalanced = Math.max(10, Math.round(((origSize - estBalanced) / origSize) * 100));
    const elBalanced = document.getElementById('estimate-balanced');
    if (elBalanced) elBalanced.textContent = `Est. ~${formatBytes(estBalanced)} (-${pctBalanced}%)`;

    const pageTargetExtreme = pageCount * 95 * 1024;
    const estExtreme = Math.min(Math.round(origSize * 0.24), Math.max(1024, pageTargetExtreme));
    const pctExtreme = Math.max(25, Math.round(((origSize - estExtreme) / origSize) * 100));
    const elExtreme = document.getElementById('estimate-extreme');
    if (elExtreme) elExtreme.textContent = `Est. ~${formatBytes(estExtreme)} (-${pctExtreme}%)`;
  } catch (err) {
    console.error('Compress load error:', err);
    showToast('Could not read PDF file.', true);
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
    const { PDFDocument } = window.PDFLib;
    let finalBytes;

    if (state.compress.preset === 'lossless' || !window.pdfjsLib) {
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
      finalBytes = await cleanDoc.save({ useObjectStreams: true, addDefaultPage: false });
    } else {
      const isBalanced = state.compress.preset === 'balanced';
      const scale = isBalanced ? 1.5 : 1.05;
      const quality = isBalanced ? 0.75 : 0.52;

      const pdfJsDoc = await window.pdfjsLib.getDocument({
        data: state.compress.arrayBuffer.slice(0),
      }).promise;

      const rasterPdf = await PDFDocument.create();
      const totalPages = pdfJsDoc.numPages;

      for (let i = 1; i <= totalPages; i++) {
        progressLabel.textContent = `Optimizing page ${i} of ${totalPages}...`;
        progressBar.style.width = `${Math.round((i / totalPages) * 75) + 15}%`;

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

      // Anti-Inflation Guard
      const srcDoc = await PDFDocument.load(state.compress.arrayBuffer, { ignoreEncryption: true });
      const losslessDoc = await PDFDocument.create();
      const copied = await losslessDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      copied.forEach((p) => losslessDoc.addPage(p));
      const losslessBytes = await losslessDoc.save({ useObjectStreams: true });

      if (rasterBytes.byteLength < losslessBytes.byteLength && rasterBytes.byteLength < state.compress.size) {
        finalBytes = rasterBytes;
      } else if (losslessBytes.byteLength < state.compress.size) {
        finalBytes = losslessBytes;
      } else {
        finalBytes = new Uint8Array(state.compress.arrayBuffer);
      }
    }

    progressBar.style.width = '100%';
    progressLabel.textContent = 'Optimization complete!';

    const beforeSize = state.compress.size;
    const afterSize = Math.min(beforeSize, finalBytes.byteLength);
    const outputBytes =
      finalBytes.byteLength <= beforeSize ? finalBytes : new Uint8Array(state.compress.arrayBuffer);
    const savedPercent =
      beforeSize > 0 ? Math.max(0, Math.round(((beforeSize - afterSize) / beforeSize) * 100)) : 0;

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
    showToast('Error compressing PDF. File may be encrypted.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
    setTimeout(() => progressWrap.classList.add('hidden'), 1500);
  }
}

/* =========================================================================
 * 6. ANY IMAGE FORMAT TO PDF LOGIC
 * ========================================================================= */
async function addImageFiles(fileList) {
  const imageFiles = fileList.filter(
    (f) =>
      f.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico|tiff?)$/i.test(f.name)
  );

  if (imageFiles.length === 0) {
    showToast('Please select valid image files.', true);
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
      showToast(`Unsupported image: "${file.name}"`, true);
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
          <button class="mini-btn rotate-btn" type="button" title="Rotate 90°" aria-label="Rotate image">⟳</button>
          <button class="mini-btn remove-img danger-text" type="button" title="Remove" aria-label="Remove image">✕</button>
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

async function renderRotatedImageToCanvas(item) {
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
      const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
      resolve({ dataUrl, width: w, height: h });
    };
    img.src = item.dataUrl;
  });
}

async function executeImagesToPdf() {
  if (state.img2pdf.images.length === 0) {
    showToast('Add at least 1 image to convert.', true);
    return;
  }

  const btn = document.getElementById('img-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Building PDF...</span>';

  try {
    const { PDFDocument } = window.PDFLib;
    const pdfDoc = await PDFDocument.create();

    const pageSizeMode = document.getElementById('img-page-size').value;
    const orientationMode = document.getElementById('img-orientation').value;
    const margin = parseFloat(document.getElementById('img-margin').value) || 0;

    for (const item of state.img2pdf.images) {
      const { dataUrl, width: imgW, height: imgH } = await renderRotatedImageToCanvas(item);
      const embeddedImage = await pdfDoc.embedJpg(dataUrl);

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

      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(embeddedImage, {
        x: drawX,
        y: drawY,
        width: drawW,
        height: drawH,
      });
    }

    const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
    const rawName = document.getElementById('img-filename').value.trim() || 'images-portfolio';
    const outName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), outName);
    showToast(`Converted ${state.img2pdf.images.length} image(s) to "${outName}" (${formatBytes(pdfBytes.byteLength)})`);
  } catch (err) {
    console.error('Image to PDF error:', err);
    showToast('Failed to convert images to PDF.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * 7. PAGE NUMBERS & WATERMARK STUDIO (NEW)
 * ========================================================================= */
async function loadStampFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.', true);
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pageCount = await getPdfPageCount(arrayBuffer);

    state.stamp.file = file;
    state.stamp.name = file.name.replace(/\.pdf$/i, '');
    state.stamp.size = file.size;
    state.stamp.pageCount = pageCount;
    state.stamp.arrayBuffer = arrayBuffer;

    document.getElementById('stamp-dropzone').classList.add('hidden');
    document.getElementById('stamp-workspace').classList.remove('hidden');
    document.getElementById('stamp-doc-name').textContent = file.name;
    document.getElementById('stamp-doc-meta').textContent = `${pageCount} pages • ${formatBytes(file.size)}`;
  } catch (err) {
    console.error('Stamp load error:', err);
    showToast('Unable to open this PDF document.', true);
  }
}

async function executeStamp() {
  if (!state.stamp.arrayBuffer) return;

  const btn = document.getElementById('stamp-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Stamping Document...</span>';

  try {
    const { PDFDocument, StandardFonts, rgb, degrees } = window.PDFLib;
    const doc = await PDFDocument.load(state.stamp.arrayBuffer, { ignoreEncryption: true });
    const pages = doc.getPages();
    const totalPages = pages.length;

    if (state.stamp.subtab === 'numbers') {
      // Sub-tab A: Page Numbers
      const formatMode = document.getElementById('stamp-num-format').value;
      const position = document.getElementById('stamp-num-position').value;
      const margin = parseFloat(document.getElementById('stamp-num-margin').value) || 32;
      const startNum = parseInt(document.getElementById('stamp-num-start').value, 10) || 1;
      const fontSize = parseFloat(document.getElementById('stamp-num-size').value) || 11;

      const font = await doc.embedFont(StandardFonts.Helvetica);

      pages.forEach((page, idx) => {
        const { width, height } = page.getSize();
        const currentNum = startNum + idx;

        let label = `${currentNum}`;
        if (formatMode === 'page-x-of-y') label = `Page ${currentNum} of ${totalPages}`;
        else if (formatMode === 'page-x') label = `Page ${currentNum}`;
        else if (formatMode === 'x-of-y') label = `${currentNum} of ${totalPages}`;

        const textWidth = font.widthOfTextAtSize(label, fontSize);
        const textHeight = font.heightAtSize(fontSize);

        let x = margin;
        let y = margin;

        // Horizontal coordinate
        if (position.includes('center')) {
          x = (width - textWidth) / 2;
        } else if (position.includes('right')) {
          x = width - margin - textWidth;
        } else {
          x = margin;
        }

        // Vertical coordinate
        if (position.startsWith('top')) {
          y = height - margin - textHeight;
        } else {
          y = margin;
        }

        page.drawText(label, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(0.25, 0.25, 0.24),
        });
      });
    } else {
      // Sub-tab B: Watermark Overlay
      const text = document.getElementById('stamp-wm-text').value.trim() || 'CONFIDENTIAL';
      const isDiagonal = state.stamp.watermarkOrient === 'diagonal';
      const opacity = parseFloat(document.getElementById('stamp-wm-opacity').value) || 0.25;
      const fontSize = parseFloat(document.getElementById('stamp-wm-size').value) || 54;
      const colorMode = document.getElementById('stamp-wm-color').value;

      let colorRgb = rgb(0.1, 0.1, 0.1);
      if (colorMode === 'terracotta') colorRgb = rgb(0.85, 0.46, 0.34);
      else if (colorMode === 'red') colorRgb = rgb(0.77, 0.19, 0.19);

      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const textWidth = font.widthOfTextAtSize(text, fontSize);
      const textHeight = font.heightAtSize(fontSize);

      pages.forEach((page) => {
        const { width, height } = page.getSize();
        const centerX = width / 2;
        const centerY = height / 2;

        if (isDiagonal) {
          const angle = degrees(45);
          // Center coordinate for rotated text
          const rad = (45 * Math.PI) / 180;
          const cos = Math.cos(rad);
          const sin = Math.sin(rad);
          const drawX = centerX - (textWidth / 2) * cos + (textHeight / 2) * sin;
          const drawY = centerY - (textWidth / 2) * sin - (textHeight / 2) * cos;

          page.drawText(text, {
            x: drawX,
            y: drawY,
            size: fontSize,
            font,
            color: colorRgb,
            opacity,
            rotate: angle,
          });
        } else {
          page.drawText(text, {
            x: centerX - textWidth / 2,
            y: centerY - textHeight / 2,
            size: fontSize,
            font,
            color: colorRgb,
            opacity,
          });
        }
      });
    }

    const pdfBytes = await doc.save({ useObjectStreams: true });
    const rawName = document.getElementById('stamp-filename').value.trim() || 'stamped-document';
    const outName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), outName);
    showToast(`Successfully processed "${outName}" (${formatBytes(pdfBytes.byteLength)})`);
  } catch (err) {
    console.error('Stamp error:', err);
    showToast('Failed to apply watermark or page numbers.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * 8. PROTECT & SECURITY STUDIO (NEW)
 * ========================================================================= */
async function loadSecurityFile(files) {
  const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (!file) {
    showToast('Please select a valid PDF document.', true);
    return;
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const pageCount = await getPdfPageCount(arrayBuffer);

    const { PDFDocument } = window.PDFLib;
    const doc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

    // Inspect metadata
    const metadata = {
      Title: doc.getTitle() || '',
      Author: doc.getAuthor() || '',
      Subject: doc.getSubject() || '',
      Keywords: (doc.getKeywords() || []).join(', '),
      Creator: doc.getCreator() || '',
      Producer: doc.getProducer() || '',
      CreationDate: doc.getCreationDate() ? doc.getCreationDate().toISOString() : '',
      ModificationDate: doc.getModificationDate() ? doc.getModificationDate().toISOString() : '',
    };

    state.security.file = file;
    state.security.name = file.name.replace(/\.pdf$/i, '');
    state.security.size = file.size;
    state.security.pageCount = pageCount;
    state.security.arrayBuffer = arrayBuffer;
    state.security.metadata = metadata;

    document.getElementById('security-dropzone').classList.add('hidden');
    document.getElementById('security-workspace').classList.remove('hidden');
    document.getElementById('security-doc-name').textContent = file.name;
    document.getElementById('security-doc-meta').textContent = `${pageCount} pages • ${formatBytes(file.size)}`;

    renderMetadataTable(metadata);
  } catch (err) {
    console.error('Security load error:', err);
    showToast('Unable to open this PDF document.', true);
  }
}

function renderMetadataTable(meta) {
  const tbody = document.getElementById('metadata-table-body');
  tbody.innerHTML = '';

  const entries = [
    { label: 'Document Title', val: meta.Title },
    { label: 'Author / Owner', val: meta.Author },
    { label: 'Subject', val: meta.Subject },
    { label: 'Keywords / Tags', val: meta.Keywords },
    { label: 'Creator Application', val: meta.Creator },
    { label: 'PDF Producer Library', val: meta.Producer },
    { label: 'Creation Timestamp', val: meta.CreationDate },
    { label: 'Modification Timestamp', val: meta.ModificationDate },
  ];

  entries.forEach((item) => {
    const tr = document.createElement('tr');
    const hasValue = Boolean(item.val && item.val.trim());
    tr.innerHTML = `
      <td><strong>${escapeHtml(item.label)}</strong></td>
      <td style="font-family: var(--font-mono); font-size: 12px; color: ${hasValue ? 'var(--text-primary)' : 'var(--text-muted)'};">
        ${hasValue ? escapeHtml(item.val) : '<em>(Empty)</em>'}
      </td>
      <td>
        <span class="clean-badge">✓ Will be Purged</span>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

async function executeProtect() {
  const password = document.getElementById('sec-user-pass').value;
  const confirmPassword = document.getElementById('sec-confirm-pass').value;
  if (!password) {
    showToast('Enter a password to protect the PDF.', true);
    return;
  }
  if (password !== confirmPassword) {
    showToast('Passwords do not match.', true);
    return;
  }
  if (!window.crypto?.subtle || !window.FolioReam) {
    showToast('AES-256 protection needs a secure browser context. Open Folio over HTTPS or localhost.', true);
    return;
  }

  const btn = document.getElementById('sec-protect-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Encrypting PDF...</span>';
  try {
    const ownerBytes = crypto.getRandomValues(new Uint8Array(32));
    const ownerPassword = Array.from(ownerBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    const sourcePdf = window.FolioReam.parse(new Uint8Array(state.security.arrayBuffer));
    const result = await sourcePdf.convertWithReport('pdf', {
      fontFetch: folioFontFetch,
      encrypt: {
        userPassword: password,
        ownerPassword,
        permissions: {
          printing: document.getElementById('sec-allow-print').checked,
          copying: document.getElementById('sec-allow-copy').checked,
        },
      },
    });
    const outputName = document.getElementById('sec-protect-filename').value.trim() || 'protected-document';
    const filename = outputName.toLowerCase().endsWith('.pdf') ? outputName : `${outputName}.pdf`;
    downloadBlob(new Blob([result.bytes], { type: 'application/pdf' }), filename);
    const lossNote = result.losses.length ? ` (${result.losses.length} formatting item(s) adjusted)` : '';
    showToast(`AES-256 protected PDF ready: "${filename}"${lossNote}`);
  } catch (err) {
    console.error('Protect error:', err);
    showToast('Could not encrypt this PDF. It may be damaged or use unsupported content.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

async function executeSanitize() {
  const btn = document.getElementById('sec-sanitize-submit-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span>Purging Metadata...</span>';

  try {
    const { PDFDocument } = window.PDFLib;
    const srcDoc = await PDFDocument.load(state.security.arrayBuffer, { ignoreEncryption: true });
    const cleanDoc = await PDFDocument.create();

    const copied = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    copied.forEach((p) => cleanDoc.addPage(p));

    // Strip all identifying fields
    cleanDoc.setTitle('');
    cleanDoc.setAuthor('');
    cleanDoc.setSubject('');
    cleanDoc.setKeywords([]);
    cleanDoc.setProducer('');
    cleanDoc.setCreator('');

    const pdfBytes = await cleanDoc.save({ useObjectStreams: true, addDefaultPage: false });
    const rawName = document.getElementById('sec-sanitize-filename').value.trim() || 'sanitized-document';
    const outName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), outName);
    showToast(`Metadata purged successfully! Exported "${outName}" (${formatBytes(pdfBytes.byteLength)})`);
  } catch (err) {
    console.error('Sanitize error:', err);
    showToast('Failed to sanitize metadata.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * TOOL 9: OFFICE TO PDF CONVERTER (Word, Excel, PowerPoint, Text)
 * ========================================================================= */

// Ensure all text passed to PDF-lib StandardFonts is 100% encodable and safe
function makeTextFontSafe(str, font) {
  if (!str) return '';
  const sanitized = String(str)
    .replace(/\t/g, '    ')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ');

  let out = '';
  for (let i = 0; i < sanitized.length; i++) {
    const ch = sanitized[i];
    try {
      font.widthOfTextAtSize(ch, 10);
      out += ch;
    } catch (_) {
      out += ' ';
    }
  }
  return out;
}

async function loadOfficeFile(files) {
  const allowed = ['.docx', '.doc', '.pptx', '.ppt', '.xlsx', '.xls', '.csv', '.tsv', '.txt', '.md'];
  const file = files.find((f) => {
    const name = f.name.toLowerCase();
    return allowed.some((ext) => name.endsWith(ext));
  });

  if (!file) {
    showToast('Select a supported Word, Excel, PowerPoint, CSV, TSV or text file.', true);
    return;
  }

  try {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    const arrayBuffer = await file.arrayBuffer();

    state.office2pdf.file = file;
    state.office2pdf.name = file.name.replace(/\.[^/.]+$/, '');
    state.office2pdf.size = file.size;
    state.office2pdf.ext = ext;
    state.office2pdf.arrayBuffer = arrayBuffer;

    let docType = 'word';
    let typeLabel = 'Microsoft Word Document';
    let iconLetter = 'W';
    let iconClass = '';
    let structureInfo = 'Ready to convert to PDF';
    let parsedData = null;
    let legacyDocument = null;

    const legacyTypes = { '.doc': 'word', '.xls': 'excel', '.ppt': 'powerpoint' };
    if (legacyTypes[ext]) {
      if (!window.FolioReam) throw new Error('Local Office converter is unavailable.');
      docType = legacyTypes[ext];
      typeLabel = docType === 'word'
        ? 'Legacy Microsoft Word Document'
        : docType === 'excel'
          ? 'Legacy Microsoft Excel Workbook'
          : 'Legacy Microsoft PowerPoint Presentation';
      iconLetter = docType === 'word' ? 'W' : docType === 'excel' ? 'X' : 'P';
      iconClass = docType;
      legacyDocument = window.FolioReam.parse(new Uint8Array(arrayBuffer));
      structureInfo = `Legacy ${ext.slice(1).toUpperCase()} file parsed on-device; original layout will be rebuilt`;
      parsedData = legacyDocument;
    } else if (ext === '.docx') {
      docType = 'word';
      typeLabel = 'Microsoft Word Document';
      iconLetter = 'W';
      iconClass = '';

      if (ext === '.docx' && window.JSZip) {
        try {
          const zip = await window.JSZip.loadAsync(arrayBuffer);
          const docXmlFile = zip.file('word/document.xml');
          if (docXmlFile) {
            const xmlStr = await docXmlFile.async('string');
            // Fast regex parser immune to XML DOM namespace issues
            const pMatches = xmlStr.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [];
            const paragraphs = [];
            for (const pXml of pMatches) {
              const isHeading = /<w:pStyle[^>]*val="[^"]*Heading/i.test(pXml);
              const tMatches = pXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
              const text = tMatches.map((t) => t.replace(/<[^>]+>/g, '')).join('');
              if (text.trim().length > 0) {
                paragraphs.push({ text: text.trim(), isHeading });
              }
            }

            // Tables
            const tblMatches = xmlStr.match(/<w:tbl[\s>][\s\S]*?<\/w:tbl>/g) || [];
            const tables = [];
            for (const tblXml of tblMatches) {
              const trMatches = tblXml.match(/<w:tr[\s>][\s\S]*?<\/w:tr>/g) || [];
              const rows = [];
              for (const trXml of trMatches) {
                const tcMatches = trXml.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/g) || [];
                const row = tcMatches.map((tcXml) => {
                  const tMatches = tcXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
                  return tMatches.map((t) => t.replace(/<[^>]+>/g, '')).join(' ').trim();
                });
                if (row.some((c) => c.length > 0)) rows.push(row);
              }
              if (rows.length > 0) tables.push(rows);
            }

            structureInfo = `${paragraphs.length} paragraphs, ${tables.length} tables extracted`;
            parsedData = { type: 'word', paragraphs, tables };
          }
        } catch (e) {
          console.warn('Word zip parse error:', e);
        }
      }

      // Robust fallback for legacy .doc binary or unzipped word files
      if (!parsedData || !parsedData.paragraphs || parsedData.paragraphs.length === 0) {
        const uint8 = new Uint8Array(arrayBuffer);
        let extracted = '';
        for (let i = 0; i < uint8.length - 1; i++) {
          const code = uint8[i];
          if ((code >= 32 && code <= 126) || code === 10 || code === 13) {
            extracted += String.fromCharCode(code);
          } else if (code === 0 && extracted.length > 0 && extracted[extracted.length - 1] !== ' ') {
            extracted += ' ';
          }
        }
        const lines = extracted
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length > 3);
        const paragraphs = lines.map((l, idx) => ({ text: l, isHeading: idx === 0 }));
        structureInfo = `${paragraphs.length} text sections extracted`;
        parsedData = { type: 'word', paragraphs, tables: [] };
      }
    } else if (ext === '.xlsx' || ext === '.xls' || ext === '.csv' || ext === '.tsv') {
      docType = 'excel';
      typeLabel = ext.includes('csv') ? 'CSV Data Spreadsheet' : 'Microsoft Excel Workbook';
      iconLetter = 'X';
      iconClass = 'excel';

      if (ext === '.csv' || ext === '.tsv') {
        const text = new TextDecoder().decode(arrayBuffer);
        const sep = ext === '.tsv' ? '\t' : ',';
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        const rows = lines.map((l) => l.split(sep).map((c) => c.replace(/^["']|["']$/g, '').trim()));
        structureInfo = `${rows.length} rows, ${rows[0] ? rows[0].length : 0} columns detected`;
        parsedData = { type: 'excel', rows };
      } else if (window.JSZip && ext === '.xlsx') {
        try {
          const zip = await window.JSZip.loadAsync(arrayBuffer);
          let sharedStrings = [];
          const sstFile = zip.file('xl/sharedStrings.xml');
          if (sstFile) {
            const sstXml = await sstFile.async('string');
            const tMatches = sstXml.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
            sharedStrings = tMatches.map((t) => t.replace(/<[^>]+>/g, ''));
          }

          let sheetFile = zip.file('xl/worksheets/sheet1.xml');
          if (!sheetFile) {
            const sheetKey = Object.keys(zip.files).find((k) => k.match(/^xl\/worksheets\/sheet.*\.xml$/i));
            if (sheetKey) sheetFile = zip.file(sheetKey);
          }

          if (sheetFile) {
            const sheetXml = await sheetFile.async('string');
            const rowMatches = sheetXml.match(/<row[\s>][\s\S]*?<\/row>/g) || [];
            const rows = [];
            for (const rXml of rowMatches) {
              const cMatches = rXml.match(/<c[\s>][\s\S]*?<\/c>|<c[^\/>]*\/>/g) || [];
              const row = cMatches.map((cXml) => {
                const isString = /t="s"/i.test(cXml);
                const vMatch = cXml.match(/<v>([\s\S]*?)<\/v>/);
                const isMatch = cXml.match(/<is><t[^>]*>([\s\S]*?)<\/t><\/is>/);
                if (isMatch) return isMatch[1].replace(/<[^>]+>/g, '').trim();
                if (vMatch) {
                  const val = vMatch[1].trim();
                  if (isString && sharedStrings[parseInt(val, 10)] !== undefined) {
                    return sharedStrings[parseInt(val, 10)];
                  }
                  return val;
                }
                return '';
              });
              if (row.some((c) => c.length > 0)) rows.push(row);
            }
            structureInfo = `${rows.length} rows, ${rows[0] ? rows[0].length : 0} columns detected`;
            parsedData = { type: 'excel', rows };
          }
        } catch (e) {
          console.warn('Excel parse error:', e);
        }
      }

      // Fallback for .xls or unparsed spreadsheets
      if (!parsedData || !parsedData.rows || parsedData.rows.length === 0) {
        const text = new TextDecoder().decode(arrayBuffer);
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        const rows = lines.map((l) => [l.trim()]);
        structureInfo = `${rows.length} entries extracted`;
        parsedData = { type: 'excel', rows };
      }
    } else if (ext === '.pptx' || ext === '.ppt') {
      docType = 'powerpoint';
      typeLabel = 'Microsoft PowerPoint Presentation';
      iconLetter = 'P';
      iconClass = 'powerpoint';

      if (window.JSZip && ext === '.pptx') {
        try {
          const zip = await window.JSZip.loadAsync(arrayBuffer);
          const slideKeys = Object.keys(zip.files).filter((k) => k.match(/^ppt\/slides\/slide\d+\.xml$/i));
          slideKeys.sort((a, b) => {
            const numA = parseInt(a.match(/\d+/)[0], 10);
            const numB = parseInt(b.match(/\d+/)[0], 10);
            return numA - numB;
          });

          const slides = [];
          for (const sKey of slideKeys) {
            const sXml = await zip.file(sKey).async('string');
            const pMatches = sXml.match(/<a:p[\s>][\s\S]*?<\/a:p>/g) || [];
            const paragraphs = [];
            for (const pXml of pMatches) {
              const tMatches = pXml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) || [];
              const text = tMatches.map((t) => t.replace(/<[^>]+>/g, '')).join('').trim();
              if (text.length > 0) paragraphs.push(text);
            }
            if (paragraphs.length > 0) {
              slides.push({
                title: paragraphs[0],
                body: paragraphs.slice(1),
              });
            }
          }
          structureInfo = `${slides.length} slides extracted`;
          parsedData = { type: 'powerpoint', slides };
        } catch (e) {
          console.warn('PowerPoint zip parse error:', e);
        }
      }

      if (!parsedData || !parsedData.slides || parsedData.slides.length === 0) {
        parsedData = {
          type: 'powerpoint',
          slides: [{ title: state.office2pdf.name, body: ['Presentation document ready for PDF export.'] }],
        };
        structureInfo = '1 presentation slide';
      }
    } else {
      docType = 'text';
      typeLabel = 'Plain Text / Markdown Document';
      iconLetter = 'T';
      iconClass = 'text';
      const text = new TextDecoder().decode(arrayBuffer);
      const lines = text.split(/\r?\n/);
      structureInfo = `${lines.length} lines of text`;
      parsedData = { type: 'text', lines };
    }

    state.office2pdf.type = docType;
    state.office2pdf.parsedData = parsedData;
    state.office2pdf.legacyFormat = Boolean(legacyDocument);

    // Update UI
    document.getElementById('office-dropzone').classList.add('hidden');
    document.getElementById('office-workspace').classList.remove('hidden');
    document.getElementById('office-doc-name').textContent = file.name;
    document.getElementById('office-doc-meta').textContent = `${typeLabel} • ${formatBytes(file.size)}`;

    const iconEl = document.getElementById('office-type-icon');
    iconEl.textContent = iconLetter;
    iconEl.className = `type-icon ${iconClass}`;

    document.getElementById('office-type-label').textContent = typeLabel;
    document.getElementById('office-structure-label').textContent = structureInfo;

    document.getElementById('office-output-filename').value = `${state.office2pdf.name}-folio`;
  } catch (err) {
    console.error('Office load error:', err);
    showToast('Could not parse office file.', true);
  }
}

async function executeOfficeToPdf() {
  if (!state.office2pdf.file) return;

  const btn = document.getElementById('office-convert-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span>Converting Document...</span>`;

  try {
    const { PDFDocument, rgb, StandardFonts } = window.PDFLib;
    const pdfDoc = await PDFDocument.create();

    const orientation = document.getElementById('office-orientation').value;
    const pageSize = document.getElementById('office-pagesize').value;
    const fontStyle = document.getElementById('office-font').value;

    const fontRegular = await pdfDoc.embedFont(
      fontStyle === 'serif' ? StandardFonts.TimesRoman : StandardFonts.Helvetica
    );
    const fontBold = await pdfDoc.embedFont(
      fontStyle === 'serif' ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold
    );
    const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

    let pageW = pageSize === 'letter' ? 612.0 : 595.28;
    let pageH = pageSize === 'letter' ? 792.0 : 841.89;

    const isExcelOrPpt = state.office2pdf.type === 'excel' || state.office2pdf.type === 'powerpoint';
    const useLandscape = orientation === 'landscape' || (orientation === 'auto' && isExcelOrPpt);

    if (useLandscape) {
      const temp = pageW;
      pageW = pageH;
      pageH = temp;
    }

    const margin = 48.0;
    const contentW = pageW - margin * 2;

    const wrapLines = (rawText, maxWidth, font, size) => {
      const safeText = makeTextFontSafe(rawText, font);
      const words = safeText.split(/\s+/).filter(Boolean);
      if (words.length === 0) return [''];
      const lines = [];
      let currentLine = '';

      for (const w of words) {
        const test = currentLine ? `${currentLine} ${w}` : w;
        let testWidth = 0;
        try {
          testWidth = font.widthOfTextAtSize(test, size);
        } catch (_) {
          testWidth = test.length * size * 0.6;
        }

        if (testWidth <= maxWidth) {
          currentLine = test;
        } else {
          if (currentLine) lines.push(currentLine);
          currentLine = w;
        }
      }
      if (currentLine) lines.push(currentLine);
      return lines.length > 0 ? lines : [''];
    };

    if (state.office2pdf.type === 'word' && state.office2pdf.parsedData?.paragraphs?.length) {
      const { paragraphs, tables } = state.office2pdf.parsedData;
      let curPage = pdfDoc.addPage([pageW, pageH]);
      let curY = pageH - margin;

      const safeTitle = makeTextFontSafe(state.office2pdf.name, fontBold);
      curPage.drawText(safeTitle, {
        x: margin,
        y: curY,
        size: 16,
        font: fontBold,
        color: rgb(0.08, 0.08, 0.07),
      });
      curY -= 26;

      curPage.drawLine({
        start: { x: margin, y: curY },
        end: { x: pageW - margin, y: curY },
        thickness: 1,
        color: rgb(0.85, 0.83, 0.78),
      });
      curY -= 20;

      for (const p of paragraphs) {
        const fontSize = p.isHeading ? 14 : 10.5;
        const font = p.isHeading ? fontBold : fontRegular;
        const textColor = p.isHeading ? rgb(0.85, 0.47, 0.34) : rgb(0.12, 0.12, 0.11);
        const lines = wrapLines(p.text, contentW, font, fontSize);

        if (p.isHeading && curY < pageH - margin - 50) {
          curY -= 8;
        }

        for (const line of lines) {
          if (curY < margin + 30) {
            curPage = pdfDoc.addPage([pageW, pageH]);
            curY = pageH - margin;
          }
          const cleanLine = makeTextFontSafe(line, font);
          curPage.drawText(cleanLine, {
            x: margin,
            y: curY,
            size: fontSize,
            font,
            color: textColor,
          });
          curY -= fontSize * 1.45;
        }
        curY -= p.isHeading ? 6 : 4;
      }

      if (tables && tables.length > 0) {
        for (const tbl of tables) {
          if (curY < margin + 100) {
            curPage = pdfDoc.addPage([pageW, pageH]);
            curY = pageH - margin;
          }
          curY -= 12;

          const numCols = Math.max(...tbl.map((r) => r.length), 1);
          const colW = contentW / numCols;
          const rowH = 22;

          for (let rIdx = 0; rIdx < tbl.length; rIdx++) {
            const row = tbl[rIdx];
            if (curY < margin + 40) {
              curPage = pdfDoc.addPage([pageW, pageH]);
              curY = pageH - margin;
            }

            const isHeaderRow = rIdx === 0;
            if (isHeaderRow) {
              curPage.drawRectangle({
                x: margin,
                y: curY - 4,
                width: contentW,
                height: rowH,
                color: rgb(0.95, 0.94, 0.91),
              });
            }

            for (let cIdx = 0; cIdx < row.length; cIdx++) {
              const font = isHeaderRow ? fontBold : fontRegular;
              const cellText = makeTextFontSafe(row[cIdx] || '', font);
              const maxC = Math.max(6, Math.floor(colW / 7));
              const truncated = cellText.length > maxC ? cellText.slice(0, maxC - 2) + '..' : cellText;

              curPage.drawText(truncated, {
                x: margin + cIdx * colW + 4,
                y: curY + 2,
                size: 9,
                font,
                color: rgb(0.1, 0.1, 0.1),
              });
            }

            curPage.drawLine({
              start: { x: margin, y: curY - 4 },
              end: { x: margin + contentW, y: curY - 4 },
              thickness: 0.5,
              color: rgb(0.85, 0.83, 0.78),
            });
            curY -= rowH;
          }
          curY -= 16;
        }
      }
    } else if (state.office2pdf.type === 'excel' && state.office2pdf.parsedData?.rows?.length) {
      const { rows } = state.office2pdf.parsedData;
      let curPage = pdfDoc.addPage([pageW, pageH]);
      let curY = pageH - margin;

      const safeTitle = makeTextFontSafe(state.office2pdf.name, fontBold);
      curPage.drawText(safeTitle, {
        x: margin,
        y: curY,
        size: 15,
        font: fontBold,
        color: rgb(0.13, 0.45, 0.27),
      });
      curY -= 24;

      const numCols = Math.min(Math.max(...rows.map((r) => r.length), 1), 10);
      const colW = contentW / numCols;
      const rowH = 20;

      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const row = rows[rIdx];
        if (curY < margin + 30) {
          curPage = pdfDoc.addPage([pageW, pageH]);
          curY = pageH - margin;
        }

        const isHeader = rIdx === 0;
        if (isHeader) {
          curPage.drawRectangle({
            x: margin,
            y: curY - 3,
            width: contentW,
            height: rowH,
            color: rgb(0.13, 0.45, 0.27),
          });
        } else if (rIdx % 2 === 1) {
          curPage.drawRectangle({
            x: margin,
            y: curY - 3,
            width: contentW,
            height: rowH,
            color: rgb(0.98, 0.98, 0.96),
          });
        }

        for (let cIdx = 0; cIdx < numCols; cIdx++) {
          const rawVal = String(row[cIdx] || '');
          const isNum = !isNaN(Number(rawVal.trim())) && rawVal.trim().length > 0;
          const font = isHeader ? fontBold : isNum ? fontMono : fontRegular;
          const val = makeTextFontSafe(rawVal, font);
          const maxChars = Math.max(6, Math.floor(colW / 7));
          const text = val.length > maxChars ? val.slice(0, maxChars - 2) + '..' : val;

          curPage.drawText(text, {
            x: margin + cIdx * colW + 4,
            y: curY + 2,
            size: 8.5,
            font,
            color: isHeader ? rgb(1, 1, 1) : rgb(0.1, 0.1, 0.1),
          });
        }

        curPage.drawLine({
          start: { x: margin, y: curY - 3 },
          end: { x: margin + contentW, y: curY - 3 },
          thickness: 0.5,
          color: rgb(0.88, 0.86, 0.82),
        });

        curY -= rowH;
      }
    } else if (state.office2pdf.type === 'powerpoint' && state.office2pdf.parsedData?.slides?.length) {
      const { slides } = state.office2pdf.parsedData;
      const slideW = 841.89;
      const slideH = 473.56;

      for (let sIdx = 0; sIdx < slides.length; sIdx++) {
        const slide = slides[sIdx];
        const page = pdfDoc.addPage([slideW, slideH]);

        page.drawRectangle({
          x: 0,
          y: 0,
          width: slideW,
          height: slideH,
          color: rgb(0.98, 0.976, 0.96),
        });

        page.drawRectangle({
          x: 40,
          y: 35,
          width: slideW - 80,
          height: slideH - 70,
          color: rgb(1, 1, 1),
          borderColor: rgb(0.9, 0.88, 0.84),
          borderWidth: 1.2,
        });

        page.drawText(`SLIDE ${sIdx + 1} OF ${slides.length}`, {
          x: 64,
          y: slideH - 70,
          size: 9,
          font: fontBold,
          color: rgb(0.85, 0.47, 0.34),
        });

        const safeSlideTitle = makeTextFontSafe(slide.title, fontBold);
        page.drawText(safeSlideTitle, {
          x: 64,
          y: slideH - 105,
          size: 22,
          font: fontBold,
          color: rgb(0.08, 0.08, 0.07),
        });

        page.drawLine({
          start: { x: 64, y: slideH - 120 },
          end: { x: slideW - 64, y: slideH - 120 },
          thickness: 1,
          color: rgb(0.9, 0.88, 0.84),
        });

        let bY = slideH - 155;
        for (const item of (slide.body || []).slice(0, 8)) {
          const itemLines = wrapLines(item, slideW - 160, fontRegular, 12);
          for (let li = 0; li < itemLines.length; li++) {
            if (bY > 60) {
              if (li === 0) {
                // Vector circle bullet instead of font glyph
                page.drawCircle({
                  x: 72,
                  y: bY + 4,
                  size: 2.5,
                  color: rgb(0.85, 0.47, 0.34),
                });
              }
              const cleanItem = makeTextFontSafe(itemLines[li], fontRegular);
              page.drawText(cleanItem, {
                x: 88,
                y: bY,
                size: 12,
                font: fontRegular,
                color: rgb(0.2, 0.2, 0.2),
              });
              bY -= 20;
            }
          }
          bY -= 6;
        }

        const safeFooter = makeTextFontSafe(`${state.office2pdf.name} • Folio Presentation Studio`, fontRegular);
        page.drawText(safeFooter, {
          x: 64,
          y: 48,
          size: 9,
          font: fontRegular,
          color: rgb(0.5, 0.5, 0.5),
        });
      }
    } else {
      // Plain text or fallback
      let rawText = '';
      try {
        rawText = new TextDecoder('utf-8', { fatal: false }).decode(state.office2pdf.arrayBuffer);
      } catch (_) {
        rawText = String(state.office2pdf.name);
      }
      const lines = rawText.split(/\r?\n/);
      let curPage = pdfDoc.addPage([pageW, pageH]);
      let curY = pageH - margin;

      const safeTitle = makeTextFontSafe(state.office2pdf.name, fontBold);
      curPage.drawText(safeTitle, {
        x: margin,
        y: curY,
        size: 14,
        font: fontBold,
        color: rgb(0.08, 0.08, 0.07),
      });
      curY -= 24;

      for (const line of lines) {
        const wrapped = wrapLines(line || ' ', contentW, fontRegular, 10);
        for (const wl of wrapped) {
          if (curY < margin + 20) {
            curPage = pdfDoc.addPage([pageW, pageH]);
            curY = pageH - margin;
          }
          const cleanLine = makeTextFontSafe(wl, fontRegular);
          curPage.drawText(cleanLine, {
            x: margin,
            y: curY,
            size: 10,
            font: fontRegular,
            color: rgb(0.12, 0.12, 0.11),
          });
          curY -= 14;
        }
      }
    }

    const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
    const rawName = document.getElementById('office-output-filename').value.trim() || 'converted-document';
    const outName = rawName.endsWith('.pdf') ? rawName : `${rawName}.pdf`;

    downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), outName);
    showToast(`Converted ${state.office2pdf.file.name} to PDF (${formatBytes(pdfBytes.byteLength)})!`);
  } catch (err) {
    console.error('Office conversion error:', err);
    showToast('Failed to convert office document to PDF.', true);
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

/* =========================================================================
 * REALISTIC SAMPLE FILE GENERATOR FOR ALL 8 TOOLS (1-CLICK TEST)
 * ========================================================================= */
async function generateSamplePdf(title, pagesCount, accentHex, author = 'Editorial Board') {
  const { PDFDocument, rgb, StandardFonts } = window.PDFLib;
  const pdfDoc = await PDFDocument.create();
  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);

  pdfDoc.setTitle(title);
  pdfDoc.setAuthor(author);
  pdfDoc.setSubject('Official Folio Studio Test Publication');
  pdfDoc.setKeywords(['Sample', 'Report', 'Folio', 'Design']);
  pdfDoc.setCreator('Folio Desktop Engine v2.0');
  pdfDoc.setProducer('Folio PDF Studio');

  const r = parseInt(accentHex.slice(1, 3), 16) / 255;
  const g = parseInt(accentHex.slice(3, 5), 16) / 255;
  const b = parseInt(accentHex.slice(5, 7), 16) / 255;

  for (let i = 1; i <= pagesCount; i++) {
    const page = pdfDoc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();

    // Warm parchment background
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: rgb(0.98, 0.976, 0.96),
    });

    // Accent bar
    page.drawRectangle({
      x: 48,
      y: height - 60,
      width: 80,
      height: 6,
      color: rgb(r, g, b),
    });

    // Document Title
    page.drawText(title, {
      x: 48,
      y: height - 100,
      size: 26,
      font: fontSerif,
      color: rgb(0.08, 0.08, 0.07),
    });

    page.drawText(`Page ${i} of ${pagesCount} — Published by ${author}`, {
      x: 48,
      y: height - 124,
      size: 13,
      font: fontSans,
      color: rgb(0.36, 0.35, 0.33),
    });

    // Elegant card container
    page.drawRectangle({
      x: 48,
      y: 100,
      width: width - 96,
      height: height - 250,
      color: rgb(1, 1, 1),
      borderColor: rgb(0.90, 0.88, 0.84),
      borderWidth: 1.5,
    });

    page.drawText(`Section ${i}: Editorial Overview & Records`, {
      x: 80,
      y: height - 200,
      size: 18,
      font: fontSerif,
      color: rgb(r, g, b),
    });

    page.drawText('This sample document is rendered with pure vector typography and on-device privacy.', {
      x: 80,
      y: height - 235,
      size: 11,
      font: fontSans,
      color: rgb(0.2, 0.2, 0.2),
    });
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  return new File([pdfBytes], `${title.toLowerCase().replace(/\s+/g, '-')}.pdf`, {
    type: 'application/pdf',
  });
}

async function generateSampleFilesForActiveTool() {
  try {
    if (state.activeTool === 'merge') {
      const f1 = await generateSamplePdf('Architecture Brief', 2, '#D97757');
      const f2 = await generateSamplePdf('Financial Appendix', 3, '#276749');
      await addMergeFiles([f1, f2]);
      showToast('Loaded 2 sample PDFs (5 pages total) for merging.');
    } else if (state.activeTool === 'split') {
      const f = await generateSamplePdf('Quarterly Review Deck', 6, '#D97757');
      await loadSplitFile([f]);
      showToast('Loaded a 6-page sample PDF for splitting.');
    } else if (state.activeTool === 'organize') {
      const f = await generateSamplePdf('Operations Dossier', 5, '#D97757');
      await loadOrganizeFile([f]);
      showToast('Loaded 5-page sample PDF for reordering and rotation.');
    } else if (state.activeTool === 'pdf2img') {
      const f = await generateSamplePdf('Annual Art Portfolio', 4, '#276749');
      await loadPdf2ImgFile([f]);
      showToast('Loaded a 4-page sample PDF to convert into high-res images.');
    } else if (state.activeTool === 'compress') {
      const f = await generateSamplePdf('Research Monograph', 4, '#D97757');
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
    } else if (state.activeTool === 'stamp') {
      const f = await generateSamplePdf('Legal Policy Brief', 5, '#D97757');
      await loadStampFile([f]);
      showToast('Loaded 5-page sample PDF for page numbering and watermark.');
    } else if (state.activeTool === 'security') {
      const f = await generateSamplePdf('Confidential Corporate Audit', 4, '#C53030', 'Dr. Eleanor Vance (Senior Auditor)');
      await loadSecurityFile([f]);
      showToast('Loaded sample PDF with metadata tags ready for security testing.');
    } else if (state.activeTool === 'office2pdf') {
      const sampleCsv = `Department,Metric Q1,Metric Q2,Target,Status
Design Systems,94.2%,98.5%,95.0%,Exceeded
Core Engineering,88.4%,91.2%,90.0%,On Track
Security & Privacy,100%,100%,100%,Optimal
Mobile Platforms,85.0%,89.5%,88.0%,On Track
Cloud Operations,99.9%,99.99%,99.9%,Exceeded`;
      const blob = new Blob([sampleCsv], { type: 'text/csv' });
      const f = new File([blob], 'quarterly-executive-metrics.csv', { type: 'text/csv' });
      await loadOfficeFile([f]);
      showToast('Loaded sample executive spreadsheet ready for PDF conversion.');
    }
  } catch (err) {
    console.error('Sample generation error:', err);
    showToast('Failed to generate sample files.', true);
  }
}

/* =========================================================================
 * INITIALIZATION & EVENT LISTENERS
 * ========================================================================= */
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(state.theme);

  // Navigation tabs (All 8 tools)
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTool(btn.dataset.tool));
  });

  // Theme toggle
  document.getElementById('theme-toggle').addEventListener('click', () => {
    applyTheme(state.theme === 'light' ? 'dark' : 'light');
  });

  // Sample loader button
  document.getElementById('sample-pdf-btn').addEventListener('click', generateSampleFilesForActiveTool);

  // Tool 1: Merge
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

  // Tool 2: Split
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
    const max = state.split.pageCount;
    const pages = parseRangeString(e.target.value, max);
    state.split.selectedPages = new Set(pages);
    syncThumbnailsFromSet();
  });
  document.querySelectorAll('#split-mode-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#split-mode-group .seg-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-checked', 'true');
      state.split.exportMode = btn.dataset.mode;
      document.getElementById('split-mode-hint').textContent =
        state.split.exportMode === 'single'
          ? 'Combines all selected pages into a single new PDF document.'
          : 'Creates a separate PDF file for each selected page, bundled in a ZIP archive.';
    });
  });
  document.getElementById('split-submit-btn').addEventListener('click', executeSplit);

  // Tool 3: Organize (NEW)
  const organizeInput = document.getElementById('organize-input');
  wireDropzone(document.getElementById('organize-dropzone'), organizeInput, loadOrganizeFile);
  document.getElementById('organize-change-file').addEventListener('click', () => {
    document.getElementById('organize-workspace').classList.add('hidden');
    document.getElementById('organize-dropzone').classList.remove('hidden');
    organizeInput.click();
  });
  document.getElementById('organize-rotate-all').addEventListener('click', () => {
    state.organize.pages.forEach((p) => {
      p.rotation = (p.rotation + 90) % 360;
    });
    renderOrganizeWorkspace();
  });
  document.getElementById('organize-reset').addEventListener('click', () => {
    state.organize.pages = Array.from({ length: state.organize.pageCount }, (_, i) => ({
      id: uid(),
      origIndex: i,
      pageNum: i + 1,
      rotation: 0,
      isDeleted: false,
    }));
    renderOrganizeWorkspace();
  });
  document.getElementById('organize-submit-btn').addEventListener('click', executeOrganize);

  // Tool 4: PDF to Images (NEW)
  const pdf2imgInput = document.getElementById('pdf2img-input');
  wireDropzone(document.getElementById('pdf2img-dropzone'), pdf2imgInput, loadPdf2ImgFile);
  document.getElementById('pdf2img-change-file').addEventListener('click', () => {
    document.getElementById('pdf2img-workspace').classList.add('hidden');
    document.getElementById('pdf2img-dropzone').classList.remove('hidden');
    pdf2imgInput.click();
  });
  document.querySelectorAll('#pdf2img-format-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#pdf2img-format-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.pdf2img.format = btn.dataset.format;
    });
  });
  document.querySelectorAll('#pdf2img-dpi-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#pdf2img-dpi-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.pdf2img.dpi = parseInt(btn.dataset.dpi, 10);
    });
  });
  document.getElementById('pdf2img-submit-btn').addEventListener('click', executePdf2Img);

  // Tool 5: Compress
  const compressInput = document.getElementById('compress-input');
  wireDropzone(document.getElementById('compress-dropzone'), compressInput, loadCompressFile);
  document.getElementById('compress-change-file').addEventListener('click', () => {
    document.getElementById('compress-workspace').classList.add('hidden');
    document.getElementById('compress-dropzone').classList.remove('hidden');
    compressInput.click();
  });
  document.querySelectorAll('.preset-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.preset-card').forEach((c) => {
        c.classList.remove('active');
        c.setAttribute('aria-checked', 'false');
      });
      card.classList.add('active');
      card.setAttribute('aria-checked', 'true');
      state.compress.preset = card.dataset.preset;
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        card.click();
      }
    });
  });
  document.getElementById('compress-submit-btn').addEventListener('click', executeCompress);
  document.getElementById('compress-download-again').addEventListener('click', () => {
    if (state.compress.lastOutputBlob) {
      downloadBlob(state.compress.lastOutputBlob, state.compress.lastOutputName);
    }
  });

  // Tool 6: Images to PDF
  const imgInput = document.getElementById('img-input');
  wireDropzone(document.getElementById('img-dropzone'), imgInput, addImageFiles);
  document.getElementById('img-add-more').addEventListener('click', () => imgInput.click());
  document.getElementById('img-clear').addEventListener('click', () => {
    state.img2pdf.images = [];
    renderImageWorkspace();
  });
  document.getElementById('img-submit-btn').addEventListener('click', executeImagesToPdf);

  // Tool 7: Stamp & Watermark (NEW)
  const stampInput = document.getElementById('stamp-input');
  wireDropzone(document.getElementById('stamp-dropzone'), stampInput, loadStampFile);
  document.getElementById('stamp-change-file').addEventListener('click', () => {
    document.getElementById('stamp-workspace').classList.add('hidden');
    document.getElementById('stamp-dropzone').classList.remove('hidden');
    stampInput.click();
  });
  document.getElementById('subtab-btn-numbers').addEventListener('click', () => {
    document.getElementById('subtab-btn-numbers').classList.add('active');
    document.getElementById('subtab-btn-watermark').classList.remove('active');
    document.getElementById('subtab-pane-numbers').classList.add('active');
    document.getElementById('subtab-pane-watermark').classList.remove('active');
    state.stamp.subtab = 'numbers';
  });
  document.getElementById('subtab-btn-watermark').addEventListener('click', () => {
    document.getElementById('subtab-btn-watermark').classList.add('active');
    document.getElementById('subtab-btn-numbers').classList.remove('active');
    document.getElementById('subtab-pane-watermark').classList.add('active');
    document.getElementById('subtab-pane-numbers').classList.remove('active');
    state.stamp.subtab = 'watermark';
  });
  document.querySelectorAll('#stamp-wm-orient-group .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#stamp-wm-orient-group .seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.stamp.watermarkOrient = btn.dataset.orient;
    });
  });
  document.getElementById('stamp-submit-btn').addEventListener('click', executeStamp);

  // Tool 8: Protect & Security (NEW)
  const securityInput = document.getElementById('security-input');
  wireDropzone(document.getElementById('security-dropzone'), securityInput, loadSecurityFile);
  document.getElementById('security-change-file').addEventListener('click', () => {
    document.getElementById('security-workspace').classList.add('hidden');
    document.getElementById('security-dropzone').classList.remove('hidden');
    securityInput.click();
  });
  document.getElementById('subtab-btn-protect').addEventListener('click', () => {
    document.getElementById('subtab-btn-protect').classList.add('active');
    document.getElementById('subtab-btn-sanitize').classList.remove('active');
    document.getElementById('subtab-pane-protect').classList.add('active');
    document.getElementById('subtab-pane-sanitize').classList.remove('active');
    state.security.subtab = 'protect';
  });
  document.getElementById('subtab-btn-sanitize').addEventListener('click', () => {
    document.getElementById('subtab-btn-sanitize').classList.add('active');
    document.getElementById('subtab-btn-protect').classList.remove('active');
    document.getElementById('subtab-pane-sanitize').classList.add('active');
    document.getElementById('subtab-pane-protect').classList.remove('active');
    state.security.subtab = 'sanitize';
  });
  document.getElementById('sec-protect-submit-btn').addEventListener('click', executeProtect);
  document.getElementById('sec-sanitize-submit-btn').addEventListener('click', executeSanitize);

  // Tool 9: Office to PDF (Word, Excel, PowerPoint, Text)
  const officeInput = document.getElementById('office-input');
  wireDropzone(document.getElementById('office-dropzone'), officeInput, loadOfficeFile);
  document.getElementById('office-change-file').addEventListener('click', () => {
    document.getElementById('office-workspace').classList.add('hidden');
    document.getElementById('office-dropzone').classList.remove('hidden');
    officeInput.click();
  });
  document.getElementById('office-convert-btn').addEventListener('click', executeOfficeToPdf);

  // Accessible Modal Dialog
  const modalDialog = document.getElementById('android-modal');
  const openModalBtn = document.getElementById('open-android-modal');
  const closeModalBtn = document.getElementById('close-android-modal');

  if (modalDialog && openModalBtn) {
    openModalBtn.addEventListener('click', () => {
      if (typeof modalDialog.showModal === 'function') {
        modalDialog.showModal();
      } else {
        modalDialog.setAttribute('open', '');
      }
    });
  }

  if (modalDialog && closeModalBtn) {
    closeModalBtn.addEventListener('click', () => {
      if (typeof modalDialog.close === 'function') {
        modalDialog.close();
      } else {
        modalDialog.removeAttribute('open');
      }
    });
  }

  if (modalDialog) {
    modalDialog.addEventListener('click', (e) => {
      const rect = modalDialog.getBoundingClientRect();
      const isInDialog =
        rect.top <= e.clientY &&
        e.clientY <= rect.top + rect.height &&
        rect.left <= e.clientX &&
        e.clientX <= rect.left + rect.width;

      if (!isInDialog || e.target === modalDialog) {
        modalDialog.close();
      }
    });
  }

  // PWA Install Handling
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPwaPrompt = e;
  });

  const pwaBtn = document.getElementById('pwa-install-btn');
  if (pwaBtn) {
    pwaBtn.addEventListener('click', async () => {
      if (state.deferredPwaPrompt) {
        state.deferredPwaPrompt.prompt();
        await state.deferredPwaPrompt.userChoice;
        state.deferredPwaPrompt = null;
      } else {
        showToast('In your browser menu, tap "Install App" or "Add to Home Screen".');
      }
    });
  }

  // Register offline Service Worker
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
