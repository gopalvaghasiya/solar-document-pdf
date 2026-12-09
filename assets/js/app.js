(function () {
  'use strict';

  const CORE_SLOTS_DEF = [
    {
      id: 'light_bill',
      num: '1',
      title: '1. લાઈટ બિલ (Light / Electricity Bill)',
      shortTitle: 'Light Bill',
      subtitle: 'Image, PDF, DOC/DOCX અપલોડ કરો અથવા ટેક્સ્ટ વિગત લખો',
      textPlaceholder: 'દા.ત. ગ્રાહક નંબર, PGVCL/DGVCL બિલ વિગત અથવા અન્ય નોંધ...',
      isContactField: false
    },
    {
      id: 'pan_card',
      num: '2',
      title: '2. પાન કાર્ડ (PAN Card)',
      shortTitle: 'PAN Card',
      subtitle: 'પાન કાર્ડનો ફોટો, PDF, DOC અથવા PAN નંબર લખો',
      textPlaceholder: 'દા.ત. PAN Number: ABCDE1234F અથવા અન્ય વિગત...',
      isContactField: false
    },
    {
      id: 'aadhaar_card',
      num: '3',
      title: '3. આધાર કાર્ડ (Aadhaar Card)',
      shortTitle: 'Aadhaar Card',
      subtitle: 'આગળ-પાછળના ફોટા, e-Aadhaar PDF, DOC અથવા ટેક્સ્ટ ઉમેરો',
      textPlaceholder: 'દા.ત. આધાર કાર્ડની વિગત અથવા સરનામાની નોંધ...',
      isContactField: false
    },
    {
      id: 'cancelled_cheque',
      num: '4',
      title: '4. કેન્સલ ચેક (Cancelled Cheque)',
      shortTitle: 'Cancelled Cheque',
      subtitle: 'ચેકનો ફોટો, PDF, DOC અથવા બેંક/IFSC વિગત લખો',
      textPlaceholder: 'દા.ત. Bank Name, A/C No., IFSC Code...',
      isContactField: false
    },
    {
      id: 'email_id',
      num: '5',
      title: '5. ઈમેલ આઈડી (Email ID)',
      shortTitle: 'Email ID',
      subtitle: 'ઈમેલ એડ્રેસ લખો (અથવા ઈચ્છો તો Image/PDF/DOC જોડો)',
      inputType: 'email',
      textPlaceholder: 'e.g. customer@gmail.com',
      isContactField: true
    },
    {
      id: 'mobile_number',
      num: '6',
      title: '6. મોબાઈલ નંબર (Mobile Number)',
      shortTitle: 'Mobile Number',
      subtitle: '10 અંકનો મોબાઈલ નંબર લખો (અથવા Image/PDF/DOC જોડો)',
      inputType: 'tel',
      textPlaceholder: 'e.g. +91 98765 43210',
      isContactField: true
    }
  ];

  const ACCEPTED_FILES = 'image/*,.pdf,.doc,.docx,.txt,.csv,.md,.rtf';

  const state = {
    slots: CORE_SLOTS_DEF.map((def) => ({
      ...def,
      activeTab: def.isContactField ? 'text' : 'files',
      files: [],
      text: ''
    })),
    extraSlots: [],
    extraCounter: 0,
    lastPdfBlobUrl: null
  };

  let fileIdCounter = 1;

  // DOM References
  const slotsContainer = document.getElementById('slotsContainer');
  const extraSlotsContainer = document.getElementById('extraSlotsContainer');
  const completionText = document.getElementById('completionText');
  const completionBar = document.getElementById('completionBar');
  const statusPills = document.getElementById('statusPills');

  const applicantNameEl = document.getElementById('applicantName');
  const consumerNoEl = document.getElementById('consumerNo');
  const solarCapacityEl = document.getElementById('solarCapacity');
  const applicationDateEl = document.getElementById('applicationDate');

  const qualityPresetEl = document.getElementById('qualityPreset');
  const orientationModeEl = document.getElementById('orientationMode');
  const optCoverPageEl = document.getElementById('optCoverPage');
  const optSectionHeadersEl = document.getElementById('optSectionHeaders');
  const outputFileNameEl = document.getElementById('outputFileName');

  const btnAddExtra = document.getElementById('btnAddExtra');
  const btnResetAll = document.getElementById('btnResetAll');
  const btnGeneratePdf = document.getElementById('btnGeneratePdf');

  const buildProgressBox = document.getElementById('buildProgressBox');
  const buildStatusLabel = document.getElementById('buildStatusLabel');
  const buildPercentLabel = document.getElementById('buildPercentLabel');
  const buildProgressBar = document.getElementById('buildProgressBar');

  const resultBox = document.getElementById('resultBox');
  const resultTitle = document.getElementById('resultTitle');
  const resultMeta = document.getElementById('resultMeta');
  const btnPreviewToggle = document.getElementById('btnPreviewToggle');
  const btnDownloadPdf = document.getElementById('btnDownloadPdf');
  const pdfPreviewWrap = document.getElementById('pdfPreviewWrap');
  const pdfPreviewFrame = document.getElementById('pdfPreviewFrame');
  const toastContainer = document.getElementById('toastContainer');

  // Set default date to today
  applicationDateEl.value = new Date().toISOString().slice(0, 10);

  function showToast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 4200);
  }

  function findSlotById(slotId) {
    return (
      state.slots.find((s) => s.id === slotId) ||
      state.extraSlots.find((s) => s.id === slotId)
    );
  }

  function revokeFilePreviews(fileItem) {
    if (fileItem.previewUrl && fileItem.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(fileItem.previewUrl);
    }
  }

  function updateChecklistProgress() {
    let completed = 0;
    for (const slot of state.slots) {
      const ready = slot.files.length > 0 || slot.text.trim().length > 0;
      if (ready) completed++;
      const pill = statusPills.querySelector(`[data-pill="${slot.id}"]`);
      if (pill) {
        pill.classList.toggle('ready', ready);
      }
    }
    completionText.textContent = `${completed} / ${state.slots.length} પૂર્ણ`;
    completionBar.style.width = `${Math.round((completed / state.slots.length) * 100)}%`;
  }

  function getContactValidation(slot) {
    const val = (slot.text || '').trim();
    if (!val) return { text: '', cls: '' };

    if (slot.id === 'email_id') {
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
      return valid
        ? { text: 'Valid Email ID', cls: 'ok' }
        : { text: 'કૃપા કરીને સાચો Email ID તપાસો (e.g. name@gmail.com)', cls: 'warn' };
    }
    if (slot.id === 'mobile_number') {
      const digits = val.replace(/\D/g, '');
      if (digits.length === 10 || (digits.length === 12 && digits.startsWith('91'))) {
        return { text: 'Valid Mobile Number', cls: 'ok' };
      }
      return { text: '10 અંકનો મોબાઈલ નંબર દાખલ કરો', cls: 'warn' };
    }
    return { text: '', cls: '' };
  }

  async function addFilesToSlot(slotId, fileList) {
    const slot = findSlotById(slotId);
    if (!slot || !fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    for (const file of incoming) {
      const category = window.SolarPdfEngine.getFileCategory(file);
      if (category === 'unknown') {
        showToast(`Unsupported file: ${file.name}. Use Image, PDF, DOC, DOCX, or TXT.`, 'error');
        continue;
      }

      const item = {
        id: `f_${fileIdCounter++}`,
        file,
        category,
        rotation: 0,
        previewUrl: category === 'image' ? URL.createObjectURL(file) : null,
        pdfMeta: null,
        password: ''
      };

      slot.files.push(item);

      if (category === 'pdf') {
        item.pdfMeta = { loading: true };
        renderSlot(slot);
        const info = await window.SolarPdfEngine.inspectPdfFile(file);
        item.pdfMeta = info;
        if (info.thumbUrl) {
          item.previewUrl = info.thumbUrl;
        }
      }
    }

    slot.activeTab = 'files';
    renderSlot(slot);
    updateChecklistProgress();
  }

  async function unlockPdfItem(slotId, fileId, password) {
    const slot = findSlotById(slotId);
    if (!slot) return;
    const item = slot.files.find((f) => f.id === fileId);
    if (!item) return;

    item.password = password;
    const info = await window.SolarPdfEngine.inspectPdfFile(item.file, password);
    item.pdfMeta = info;
    if (info.ok) {
      if (info.thumbUrl) item.previewUrl = info.thumbUrl;
      showToast(`Unlocked "${item.file.name}" (${info.numPages} pages)`, 'success');
    } else if (info.needsPassword) {
      showToast('Incorrect PDF password. Please try again.', 'error');
    }
    renderSlot(slot);
  }

  function createFileRowElement(slot, item, index) {
    const row = document.createElement('div');
    row.className = 'file-item';
    row.dataset.fileId = item.id;

    // Thumbnail
    const thumb = document.createElement('div');
    thumb.className = 'file-thumb';
    if (item.previewUrl) {
      const img = document.createElement('img');
      img.src = item.previewUrl;
      img.alt = item.file.name;
      if (item.category === 'image' && item.rotation) {
        img.style.transform = `rotate(${item.rotation}deg)`;
      }
      thumb.appendChild(img);
    } else {
      thumb.textContent = item.category.toUpperCase();
    }

    // Meta info
    const meta = document.createElement('div');
    meta.className = 'file-meta';

    const nameEl = document.createElement('div');
    nameEl.className = 'file-name';
    nameEl.textContent = item.file.name;
    nameEl.title = item.file.name;

    const infoEl = document.createElement('div');
    infoEl.className = 'file-info';
    let details = `${item.category.toUpperCase()} • ${window.SolarPdfEngine.formatBytes(item.file.size)}`;
    if (item.category === 'image' && item.rotation) {
      details += ` • Rotated ${item.rotation}°`;
    }
    if (item.category === 'pdf' && item.pdfMeta) {
      if (item.pdfMeta.loading) {
        details += ' • Inspecting...';
      } else if (item.pdfMeta.needsPassword) {
        details += ' • Password Protected';
      } else if (item.pdfMeta.numPages) {
        details += ` • ${item.pdfMeta.numPages} page${item.pdfMeta.numPages > 1 ? 's' : ''}`;
      }
    }
    infoEl.textContent = details;

    meta.appendChild(nameEl);
    meta.appendChild(infoEl);

    // Password box if PDF needs password
    if (item.category === 'pdf' && item.pdfMeta && item.pdfMeta.needsPassword) {
      const pwBox = document.createElement('div');
      pwBox.className = 'pdf-password-box';

      const pwInput = document.createElement('input');
      pwInput.type = 'password';
      pwInput.placeholder = item.pdfMeta.wrongPassword ? 'Wrong password, retry...' : 'PDF Password (e.g. e-Aadhaar)';
      pwInput.value = item.password || '';

      const pwBtn = document.createElement('button');
      pwBtn.type = 'button';
      pwBtn.className = 'btn btn-outline btn-sm';
      pwBtn.textContent = 'Unlock';
      pwBtn.addEventListener('click', () => unlockPdfItem(slot.id, item.id, pwInput.value));
      pwInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          unlockPdfItem(slot.id, item.id, pwInput.value);
        }
      });

      pwBox.appendChild(pwInput);
      pwBox.appendChild(pwBtn);
      meta.appendChild(pwBox);
    }

    // Actions
    const actions = document.createElement('div');
    actions.className = 'file-actions';

    if (item.category === 'image') {
      const rotateBtn = document.createElement('button');
      rotateBtn.type = 'button';
      rotateBtn.className = 'icon-btn';
      rotateBtn.title = 'Rotate 90°';
      rotateBtn.innerHTML = '&#8635;';
      rotateBtn.addEventListener('click', () => {
        item.rotation = (item.rotation + 90) % 360;
        renderSlot(slot);
      });
      actions.appendChild(rotateBtn);
    }

    if (slot.files.length > 1 && index > 0) {
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'icon-btn';
      upBtn.title = 'Move Up';
      upBtn.innerHTML = '&#8593;';
      upBtn.addEventListener('click', () => {
        const tmp = slot.files[index - 1];
        slot.files[index - 1] = slot.files[index];
        slot.files[index] = tmp;
        renderSlot(slot);
      });
      actions.appendChild(upBtn);
    }

    if (slot.files.length > 1 && index < slot.files.length - 1) {
      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'icon-btn';
      downBtn.title = 'Move Down';
      downBtn.innerHTML = '&#8595;';
      downBtn.addEventListener('click', () => {
        const tmp = slot.files[index + 1];
        slot.files[index + 1] = slot.files[index];
        slot.files[index] = tmp;
        renderSlot(slot);
      });
      actions.appendChild(downBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'icon-btn danger';
    delBtn.title = 'Remove file';
    delBtn.innerHTML = '&times;';
    delBtn.addEventListener('click', () => {
      revokeFilePreviews(item);
      slot.files.splice(index, 1);
      renderSlot(slot);
      updateChecklistProgress();
    });
    actions.appendChild(delBtn);

    row.appendChild(thumb);
    row.appendChild(meta);
    row.appendChild(actions);
    return row;
  }

  function buildSlotCardElement(slot) {
    const card = document.createElement('article');
    card.className = 'slot-card';
    card.id = `slot-card-${slot.id}`;
    const hasContent = slot.files.length > 0 || slot.text.trim().length > 0;
    if (hasContent) card.classList.add('has-content');

    // Header
    const head = document.createElement('div');
    head.className = 'slot-head';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'slot-title-wrap';

    const numBadge = document.createElement('div');
    numBadge.className = 'slot-num';
    numBadge.textContent = slot.num;

    const titleBox = document.createElement('div');
    if (slot.isExtra) {
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.className = 'extra-title-input';
      titleInput.value = slot.title;
      titleInput.placeholder = 'Document Title (e.g. Roof Photo / Quotation)';
      titleInput.addEventListener('input', () => {
        slot.title = titleInput.value || 'Extra Document';
        slot.shortTitle = slot.title;
      });
      titleBox.appendChild(titleInput);
    } else {
      const h3 = document.createElement('h3');
      h3.className = 'slot-title';
      h3.textContent = slot.title;
      const sub = document.createElement('p');
      sub.className = 'slot-subtitle';
      sub.textContent = slot.subtitle;
      titleBox.appendChild(h3);
      titleBox.appendChild(sub);
    }

    titleWrap.appendChild(numBadge);
    titleWrap.appendChild(titleBox);

    const rightHead = document.createElement('div');
    rightHead.style.display = 'flex';
    rightHead.style.alignItems = 'center';
    rightHead.style.gap = '6px';

    const statusBadge = document.createElement('span');
    statusBadge.className = 'slot-status-badge';
    if (slot.files.length > 0 && slot.text.trim()) {
      statusBadge.textContent = `${slot.files.length} File + Text`;
    } else if (slot.files.length > 0) {
      statusBadge.textContent = `${slot.files.length} File${slot.files.length > 1 ? 's' : ''} Ready`;
    } else if (slot.text.trim()) {
      statusBadge.textContent = 'Text Ready';
    } else {
      statusBadge.textContent = 'Pending';
    }
    rightHead.appendChild(statusBadge);

    if (slot.isExtra) {
      const removeSlotBtn = document.createElement('button');
      removeSlotBtn.type = 'button';
      removeSlotBtn.className = 'icon-btn danger';
      removeSlotBtn.title = 'Remove Extra Document';
      removeSlotBtn.innerHTML = '&times;';
      removeSlotBtn.addEventListener('click', () => {
        slot.files.forEach(revokeFilePreviews);
        state.extraSlots = state.extraSlots.filter((s) => s.id !== slot.id);
        renderAllExtraSlots();
      });
      rightHead.appendChild(removeSlotBtn);
    }

    head.appendChild(titleWrap);
    head.appendChild(rightHead);
    card.appendChild(head);

    // Tabs: Files vs Text (or Text vs Files for Contact fields)
    const tabs = document.createElement('div');
    tabs.className = 'mode-tabs';

    const tabFiles = document.createElement('button');
    tabFiles.type = 'button';
    tabFiles.className = `mode-tab ${slot.activeTab === 'files' ? 'active' : ''}`;
    tabFiles.textContent = `Upload (Image / PDF / DOC)${slot.files.length ? ` (${slot.files.length})` : ''}`;
    tabFiles.addEventListener('click', () => {
      slot.activeTab = 'files';
      renderSlot(slot);
    });

    const tabText = document.createElement('button');
    tabText.type = 'button';
    tabText.className = `mode-tab ${slot.activeTab === 'text' ? 'active' : ''}`;
    tabText.textContent = slot.isContactField
      ? `${slot.shortTitle} (Text)${slot.text.trim() ? ' ✓' : ''}`
      : `Text / Note${slot.text.trim() ? ' ✓' : ''}`;
    tabText.addEventListener('click', () => {
      slot.activeTab = 'text';
      renderSlot(slot);
    });

    if (slot.isContactField) {
      tabs.appendChild(tabText);
      tabs.appendChild(tabFiles);
    } else {
      tabs.appendChild(tabFiles);
      tabs.appendChild(tabText);
    }
    card.appendChild(tabs);

    // Tab Panel: Files
    if (slot.activeTab === 'files') {
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.multiple = true;
      fileInput.accept = ACCEPTED_FILES;
      fileInput.className = 'file-input-hidden';
      fileInput.addEventListener('change', (e) => {
        addFilesToSlot(slot.id, e.target.files);
        fileInput.value = '';
      });

      const dropzone = document.createElement('div');
      dropzone.className = 'dropzone';
      dropzone.tabIndex = 0;
      dropzone.innerHTML = `
        <div class="dropzone-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <div class="dropzone-main">અહીં ક્લિક કરો અથવા ફાઈલ Drag &amp; Drop કરો</div>
        <div class="dropzone-sub">Image (JPG/PNG/WEBP), PDF, DOC, DOCX, TXT (Multiple supported)</div>
      `;
      dropzone.addEventListener('click', () => fileInput.click());
      dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fileInput.click();
        }
      });
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });
      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('drag-over');
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer && e.dataTransfer.files) {
          addFilesToSlot(slot.id, e.dataTransfer.files);
        }
      });

      card.appendChild(fileInput);
      card.appendChild(dropzone);

      if (slot.files.length > 0) {
        const list = document.createElement('div');
        list.className = 'file-list';
        slot.files.forEach((item, idx) => {
          list.appendChild(createFileRowElement(slot, item, idx));
        });
        card.appendChild(list);
      }
    } else {
      // Tab Panel: Text
      if (slot.isContactField) {
        const wrap = document.createElement('div');
        wrap.className = 'contact-input-row';

        const input = document.createElement('input');
        input.type = slot.inputType || 'text';
        input.value = slot.text;
        input.placeholder = slot.textPlaceholder;

        const hint = document.createElement('div');
        hint.className = 'validation-hint';
        const initialVal = getContactValidation(slot);
        hint.textContent = initialVal.text;
        if (initialVal.cls) hint.classList.add(initialVal.cls);

        input.addEventListener('input', () => {
          slot.text = input.value;
          const v = getContactValidation(slot);
          hint.className = `validation-hint ${v.cls}`;
          hint.textContent = v.text;

          const nowHas = slot.files.length > 0 || slot.text.trim().length > 0;
          card.classList.toggle('has-content', nowHas);
          statusBadge.textContent = slot.files.length > 0 && slot.text.trim()
            ? `${slot.files.length} File + Text`
            : slot.text.trim()
              ? 'Text Ready'
              : slot.files.length > 0
                ? `${slot.files.length} Files Ready`
                : 'Pending';
          tabText.textContent = `${slot.shortTitle} (Text)${slot.text.trim() ? ' ✓' : ''}`;
          updateChecklistProgress();
        });

        wrap.appendChild(input);
        wrap.appendChild(hint);
        card.appendChild(wrap);
      } else {
        const ta = document.createElement('textarea');
        ta.value = slot.text;
        ta.placeholder = slot.textPlaceholder;
        ta.addEventListener('input', () => {
          slot.text = ta.value;
          const nowHas = slot.files.length > 0 || slot.text.trim().length > 0;
          card.classList.toggle('has-content', nowHas);
          statusBadge.textContent = slot.files.length > 0 && slot.text.trim()
            ? `${slot.files.length} File + Text`
            : slot.text.trim()
              ? 'Text Ready'
              : slot.files.length > 0
                ? `${slot.files.length} Files Ready`
                : 'Pending';
          tabText.textContent = `Text / Note${slot.text.trim() ? ' ✓' : ''}`;
          updateChecklistProgress();
        });
        card.appendChild(ta);
      }
    }

    return card;
  }

  function renderSlot(slot) {
    const existing = document.getElementById(`slot-card-${slot.id}`);
    const fresh = buildSlotCardElement(slot);
    if (existing && existing.parentNode) {
      existing.parentNode.replaceChild(fresh, existing);
    }
  }

  function renderAllCoreSlots() {
    slotsContainer.innerHTML = '';
    for (const slot of state.slots) {
      slotsContainer.appendChild(buildSlotCardElement(slot));
    }
    updateChecklistProgress();
  }

  function renderAllExtraSlots() {
    extraSlotsContainer.innerHTML = '';
    for (const slot of state.extraSlots) {
      extraSlotsContainer.appendChild(buildSlotCardElement(slot));
    }
  }

  // Add Extra Document Slot
  btnAddExtra.addEventListener('click', () => {
    state.extraCounter++;
    const num = state.slots.length + state.extraSlots.length + 1;
    state.extraSlots.push({
      id: `extra_${state.extraCounter}`,
      num: String(num),
      title: `${num}. વધારાનું ડોક્યુમેન્ટ (Extra Document ${state.extraCounter})`,
      shortTitle: `Extra ${state.extraCounter}`,
      textPlaceholder: 'વધારાની વિગત અથવા નોંધ લખો...',
      isContactField: false,
      isExtra: true,
      activeTab: 'files',
      files: [],
      text: ''
    });
    renderAllExtraSlots();
  });

  // Auto-suggest output filename from Applicant Name
  applicantNameEl.addEventListener('input', () => {
    const cleanName = applicantNameEl.value.trim().replace(/[^A-Za-z0-9\u0A80-\u0AFF_-]+/g, '_').replace(/^_+|_+$/g, '');
    if (cleanName) {
      outputFileNameEl.value = `Solar_Documents_${cleanName}`;
    } else {
      outputFileNameEl.value = 'Solar_Documents_Merged';
    }
  });

  // Reset All
  btnResetAll.addEventListener('click', () => {
    state.slots.forEach((s) => {
      s.files.forEach(revokeFilePreviews);
      s.files = [];
      s.text = '';
      s.activeTab = s.isContactField ? 'text' : 'files';
    });
    state.extraSlots.forEach((s) => s.files.forEach(revokeFilePreviews));
    state.extraSlots = [];
    applicantNameEl.value = '';
    consumerNoEl.value = '';
    solarCapacityEl.value = '';
    outputFileNameEl.value = 'Solar_Documents_Merged';
    resultBox.classList.add('hidden');
    pdfPreviewWrap.classList.add('hidden');
    if (state.lastPdfBlobUrl) {
      URL.revokeObjectURL(state.lastPdfBlobUrl);
      state.lastPdfBlobUrl = null;
    }
    renderAllCoreSlots();
    renderAllExtraSlots();
    showToast('All inputs cleared.', 'info');
  });

  // Toggle Preview
  btnPreviewToggle.addEventListener('click', () => {
    const hidden = pdfPreviewWrap.classList.toggle('hidden');
    btnPreviewToggle.textContent = hidden ? 'Preview PDF' : 'Hide Preview';
  });

  // Generate Final Merged PDF
  btnGeneratePdf.addEventListener('click', async () => {
    const baseName = (outputFileNameEl.value || 'Solar_Documents_Merged')
      .trim()
      .replace(/\.pdf$/i, '')
      .replace(/[<>:"/\\|?*]+/g, '_') || 'Solar_Documents_Merged';
    const finalFileName = `${baseName}.pdf`;

    btnGeneratePdf.disabled = true;
    buildProgressBox.classList.remove('hidden');
    buildProgressBar.style.width = '4%';
    buildPercentLabel.textContent = '4%';
    buildStatusLabel.textContent = 'Preparing documents...';
    resultBox.classList.add('hidden');

    try {
      const payload = {
        applicant: {
          name: applicantNameEl.value.trim(),
          consumerNo: consumerNoEl.value.trim(),
          solarCapacity: solarCapacityEl.value.trim(),
          date: applicationDateEl.value
        },
        slots: state.slots,
        extraSlots: state.extraSlots,
        options: {
          quality: qualityPresetEl.value,
          orientationMode: orientationModeEl.value,
          includeCoverPage: optCoverPageEl.checked,
          showSectionHeaders: optSectionHeadersEl.checked
        }
      };

      const result = await window.SolarPdfEngine.buildFinalSolarPdf(payload, (pct, label) => {
        buildProgressBar.style.width = `${pct}%`;
        buildPercentLabel.textContent = `${pct}%`;
        buildStatusLabel.textContent = label;
      });

      if (state.lastPdfBlobUrl) {
        URL.revokeObjectURL(state.lastPdfBlobUrl);
      }
      const blob = new Blob([result.bytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      state.lastPdfBlobUrl = blobUrl;

      btnDownloadPdf.href = blobUrl;
      btnDownloadPdf.download = finalFileName;
      pdfPreviewFrame.src = blobUrl;

      resultTitle.textContent = finalFileName;
      resultMeta.textContent = `${result.pageCount} Page${result.pageCount > 1 ? 's' : ''} • ${window.SolarPdfEngine.formatBytes(result.sizeBytes)} • High Quality`;

      resultBox.classList.remove('hidden');
      pdfPreviewWrap.classList.remove('hidden');
      btnPreviewToggle.textContent = 'Hide Preview';
      showToast('ફાઈનલ High-Quality Solar PDF તૈયાર થઈ ગઈ છે!', 'success');
    } catch (err) {
      console.error(err);
      if (err && err.name === 'PdfPasswordError') {
        showToast(err.message, 'error');
        // Focus the relevant file's password input if visible
        const row = document.querySelector(`[data-file-id="${err.fileId}"] input[type="password"]`);
        if (row) row.focus();
      } else {
        showToast(err.message || 'Error generating PDF.', 'error');
      }
    } finally {
      btnGeneratePdf.disabled = false;
      setTimeout(() => {
        buildProgressBox.classList.add('hidden');
      }, 900);
    }
  });

  // Initial Render
  renderAllCoreSlots();
})();
