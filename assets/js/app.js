(function () {
  'use strict';

  const CORE_SLOTS_DEF = [
    {
      id: 'light_bill',
      num: '1',
      title: '1. લાઈટ બિલ (Light Bill)',
      shortTitle: 'Light Bill',
      subtitle: 'લાઈટ બિલનો ફોટો, PDF, Word ફાઈલ અથવા લખાણ મૂકો',
      textPlaceholder: 'અહીં લાઈટ બિલની વિગત (જેમ કે ગ્રાહક નંબર / નોંધ) લખો...',
      isContactField: false
    },
    {
      id: 'pan_card',
      num: '2',
      title: '2. પાન કાર્ડ (PAN Card)',
      shortTitle: 'PAN Card',
      subtitle: 'પાન કાર્ડનો ફોટો, PDF, Word ફાઈલ અથવા PAN નંબર મૂકો',
      textPlaceholder: 'અહીં પાન કાર્ડ નંબર (દા.ત. ABCDE1234F) અથવા વિગત લખો...',
      isContactField: false
    },
    {
      id: 'aadhaar_card',
      num: '3',
      title: '3. આધાર કાર્ડ (Aadhaar Card)',
      shortTitle: 'Aadhaar Card',
      subtitle: 'આગળ-પાછળના ફોટા, e-Aadhaar PDF, Word અથવા લખાણ મૂકો',
      textPlaceholder: 'અહીં આધાર કાર્ડની વિગત અથવા સરનામું લખો...',
      isContactField: false
    },
    {
      id: 'cancelled_cheque',
      num: '4',
      title: '4. કેન્સલ ચેક (Cancelled Cheque)',
      shortTitle: 'Cancelled Cheque',
      subtitle: 'કેન્સલ ચેકનો ફોટો, PDF, Word ફાઈલ અથવા બેંક વિગત મૂકો',
      textPlaceholder: 'અહીં બેંકનું નામ, ખાતા નંબર અને IFSC Code લખો...',
      isContactField: false
    },
    {
      id: 'email_id',
      num: '5',
      title: '5. ઈમેલ આઈડી (Email ID)',
      shortTitle: 'Email ID',
      subtitle: 'તમારું Email ID લખો (અથવા ફોટો/ફાઈલ જોડો)',
      inputType: 'email',
      textPlaceholder: 'દા.ત. name@gmail.com',
      isContactField: true
    },
    {
      id: 'mobile_number',
      num: '6',
      title: '6. મોબાઈલ નંબર (Mobile Number)',
      shortTitle: 'Mobile Number',
      subtitle: 'તમારો 10 અંકનો મોબાઈલ નંબર લખો (અથવા ફોટો/ફાઈલ જોડો)',
      inputType: 'tel',
      textPlaceholder: 'દા.ત. 9876543210',
      isContactField: true
    }
  ];

  const ACCEPTED_FILES = 'image/*,.pdf,.doc,.docx,.txt,.csv,.md,.rtf';

  const state = {
    slots: CORE_SLOTS_DEF.map((def) => ({
      ...def,
      activeTab: def.isContactField ? 'text' : 'files',
      files: [],
      text: '',
      hasError: false,
      errorMessage: ''
    })),
    extraSlots: [],
    extraCounter: 0,
    lastPdfBlobUrl: null,
    customFilenameEdited: false
  };

  let fileIdCounter = 1;

  // DOM References
  const slotsContainer = document.getElementById('slotsContainer');
  const extraSlotsContainer = document.getElementById('extraSlotsContainer');
  const completionText = document.getElementById('completionText');
  const completionBar = document.getElementById('completionBar');
  const statusPills = document.getElementById('statusPills');

  const flatNumberEl = document.getElementById('flatNumber');
  const flatCardEl = document.querySelector('.flat-card');
  const flatNumberErrorEl = document.getElementById('flatNumberError');
  const filenamePreviewText = document.getElementById('filenamePreviewText');
  const validationErrorBox = document.getElementById('validationErrorBox');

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
  const btnOpenPdfTab = document.getElementById('btnOpenPdfTab');
  const pdfPreviewWrap = document.getElementById('pdfPreviewWrap');
  const pdfPreviewFrame = document.getElementById('pdfPreviewFrame');
  const toastContainer = document.getElementById('toastContainer');

  function buildSuggestedBaseName(rawFlat) {
    const cleanFlat = (rawFlat || '')
      .trim()
      .replace(/[^A-Za-z0-9\u0A80-\u0AFF_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!cleanFlat) return 'Saral_Green_Valley_G_Solar';
    if (/^flat[_-]?/i.test(cleanFlat)) {
      return `${cleanFlat}_Saral_Green_Valley_G_Solar`;
    }
    return `Flat_${cleanFlat}_Saral_Green_Valley_G_Solar`;
  }

  function syncFilenameFromFlat() {
    if (!state.customFilenameEdited) {
      const base = buildSuggestedBaseName(flatNumberEl.value);
      outputFileNameEl.value = base;
    }
    const displayBase = (outputFileNameEl.value || 'Saral_Green_Valley_G_Solar')
      .trim()
      .replace(/\.pdf$/i, '') || 'Saral_Green_Valley_G_Solar';
    filenamePreviewText.textContent = `${displayBase}.pdf`;
  }

  flatNumberEl.addEventListener('input', () => {
    syncFilenameFromFlat();
    if (flatNumberEl.value.trim()) {
      flatCardEl.classList.remove('has-error');
      flatNumberErrorEl.classList.add('hidden');
      refreshValidationBannerIfVisible();
    }
  });
  outputFileNameEl.addEventListener('input', () => {
    state.customFilenameEdited = outputFileNameEl.value.trim().length > 0;
    syncFilenameFromFlat();
  });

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
        ? { text: 'Email બરાબર છે ✓', cls: 'ok' }
        : { text: 'સાચું Email લખો (દા.ત. name@gmail.com)', cls: 'warn' };
    }
    if (slot.id === 'mobile_number') {
      const digits = val.replace(/\D/g, '');
      if (digits.length === 10 || (digits.length === 12 && digits.startsWith('91'))) {
        return { text: 'મોબાઈલ નંબર બરાબર છે ✓', cls: 'ok' };
      }
      return { text: '10 અંકનો મોબાઈલ નંબર લખો', cls: 'warn' };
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
        showToast(`આ ફાઈલ સપોર્ટ નથી (${file.name}). ફોટો, PDF, DOC અથવા DOCX મૂકો.`, 'error');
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

    slot.hasError = false;
    slot.errorMessage = '';
    slot.activeTab = 'files';
    renderSlot(slot);
    updateChecklistProgress();
    refreshValidationBannerIfVisible();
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
      slot.hasError = false;
      slot.errorMessage = '';
      refreshValidationBannerIfVisible();
      showToast(`PDF ખુલી ગઈ (${info.numPages} પેજ)`, 'success');
    } else if (info.needsPassword) {
      showToast('ખોટો પાસવર્ડ છે, ફરી પ્રયત્ન કરો.', 'error');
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
      details += ` • ${item.rotation}° ફેરવેલ`;
    }
    if (item.category === 'pdf' && item.pdfMeta) {
      if (item.pdfMeta.loading) {
        details += ' • તપાસી રહ્યું છે...';
      } else if (item.pdfMeta.needsPassword) {
        details += ' • પાસવર્ડ જોઈએ છે';
      } else if (item.pdfMeta.numPages) {
        details += ` • ${item.pdfMeta.numPages} પેજ`;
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
      pwInput.placeholder = item.pdfMeta.wrongPassword ? 'ખોટો પાસવર્ડ, ફરી લખો' : 'PDF પાસવર્ડ લખો';
      pwInput.value = item.password || '';

      const pwBtn = document.createElement('button');
      pwBtn.type = 'button';
      pwBtn.className = 'btn btn-outline btn-sm';
      pwBtn.textContent = 'ખોલો';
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
      rotateBtn.title = 'ફોટો સીધો કરો (Rotate 90°)';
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
      upBtn.title = 'ઉપર લઈ જાઓ';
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
      downBtn.title = 'નીચે લઈ જાઓ';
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
    delBtn.title = 'દૂર કરો';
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

  function getStatusLabel(slot) {
    if (slot.files.length > 0 && slot.text.trim()) {
      return `${slot.files.length} ફાઈલ + લખાણ`;
    }
    if (slot.files.length > 0) {
      return `${slot.files.length} ફાઈલ જોડેલ ✓`;
    }
    if (slot.text.trim()) {
      return 'લખાણ તૈયાર ✓';
    }
    return slot.isExtra ? 'વૈકલ્પિક' : 'ફરજિયાત • બાકી';
  }

  function buildSlotCardElement(slot) {
    const card = document.createElement('article');
    card.className = 'slot-card';
    card.id = `slot-card-${slot.id}`;
    const hasContent = slot.files.length > 0 || slot.text.trim().length > 0;
    if (hasContent) card.classList.add('has-content');
    if (slot.hasError) card.classList.add('has-error');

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
      titleInput.placeholder = 'ડોક્યુમેન્ટનું નામ લખો (દા.ત. છતનો ફોટો)';
      titleInput.addEventListener('input', () => {
        slot.title = titleInput.value || 'Extra Document';
        slot.shortTitle = slot.title;
      });
      titleBox.appendChild(titleInput);
    } else {
      const h3 = document.createElement('h3');
      h3.className = 'slot-title';
      h3.innerHTML = `${slot.title} <span class="req-star" aria-label="Required">*</span>`;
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
    statusBadge.textContent = getStatusLabel(slot);
    rightHead.appendChild(statusBadge);

    if (slot.isExtra) {
      const removeSlotBtn = document.createElement('button');
      removeSlotBtn.type = 'button';
      removeSlotBtn.className = 'icon-btn danger';
      removeSlotBtn.title = 'દૂર કરો';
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

    // Simple 2-Button Switcher (Files vs Text)
    const tabs = document.createElement('div');
    tabs.className = 'mode-tabs';

    const tabFiles = document.createElement('button');
    tabFiles.type = 'button';
    tabFiles.className = `mode-tab ${slot.activeTab === 'files' ? 'active' : ''}`;
    tabFiles.textContent = `ફોટો / PDF / DOC${slot.files.length ? ` (${slot.files.length})` : ''}`;
    tabFiles.addEventListener('click', () => {
      slot.activeTab = 'files';
      renderSlot(slot);
    });

    const tabText = document.createElement('button');
    tabText.type = 'button';
    tabText.className = `mode-tab ${slot.activeTab === 'text' ? 'active' : ''}`;
    tabText.textContent = slot.isContactField
      ? `${slot.id === 'email_id' ? 'ઈમેલ લખો' : 'નંબર લખો'}${slot.text.trim() ? ' ✓' : ''}`
      : `લખાણ લખો (Text)${slot.text.trim() ? ' ✓' : ''}`;
    tabText.addEventListener('click', () => {
      slot.activeTab = 'text';
      renderSlot(slot);
    });

    const orPill = document.createElement('span');
    orPill.className = 'mode-or-pill';
    orPill.textContent = 'અથવા';
    orPill.setAttribute('aria-hidden', 'true');

    if (slot.isContactField) {
      tabs.appendChild(tabText);
      tabs.appendChild(orPill);
      tabs.appendChild(tabFiles);
    } else {
      tabs.appendChild(tabFiles);
      tabs.appendChild(orPill);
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
        <span class="dropzone-cta">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          ફોટો અથવા ફાઈલ પસંદ કરો
        </span>
        <div class="dropzone-sub">ફોટો (JPG/PNG), PDF અથવા Word (DOC/DOCX) — 1 થી વધુ મૂકી શકો છો</div>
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
          if (nowHas && v.cls === 'ok') {
            slot.hasError = false;
            slot.errorMessage = '';
            card.classList.remove('has-error');
            const errEl = card.querySelector('.field-error-msg');
            if (errEl) errEl.remove();
            refreshValidationBannerIfVisible();
          } else if (nowHas && slot.hasError && slot.files.length > 0) {
            slot.hasError = false;
            slot.errorMessage = '';
            card.classList.remove('has-error');
          }
          card.classList.toggle('has-content', nowHas);
          statusBadge.textContent = getStatusLabel(slot);
          tabText.textContent = `${slot.id === 'email_id' ? 'ઈમેલ લખો' : 'નંબર લખો'}${slot.text.trim() ? ' ✓' : ''}`;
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
          if (nowHas && slot.hasError) {
            slot.hasError = false;
            slot.errorMessage = '';
            card.classList.remove('has-error');
            const errEl = card.querySelector('.field-error-msg');
            if (errEl) errEl.remove();
            refreshValidationBannerIfVisible();
          }
          card.classList.toggle('has-content', nowHas);
          statusBadge.textContent = getStatusLabel(slot);
          tabText.textContent = `લખાણ લખો (Text)${slot.text.trim() ? ' ✓' : ''}`;
          updateChecklistProgress();
        });
        card.appendChild(ta);
      }
    }

    if (slot.hasError && slot.errorMessage) {
      const errDiv = document.createElement('div');
      errDiv.className = 'field-error-msg';
      errDiv.textContent = slot.errorMessage;
      card.appendChild(errDiv);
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
      title: `${num}. વધારાનું ડોક્યુમેન્ટ`,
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

  function collectValidationIssues() {
    const issues = [];

    if (!flatNumberEl.value.trim()) {
      issues.push({
        type: 'flat',
        label: 'ફ્લેટ નંબર (Flat Number)',
        message: 'કૃપા કરીને ફ્લેટ નંબર લખો (દા.ત. A-101)',
        element: flatCardEl
      });
    }

    for (const slot of state.slots) {
      const hasFiles = slot.files.length > 0;
      const trimmed = slot.text.trim();
      const lockedPdf = slot.files.find((f) => f.category === 'pdf' && f.pdfMeta && f.pdfMeta.needsPassword);

      if (lockedPdf) {
        issues.push({
          type: 'slot',
          slot,
          label: slot.title,
          message: `"${lockedPdf.file.name}" પાસવર્ડથી લોક છે — પહેલા પાસવર્ડ નાખી ખોલો.`,
          element: document.getElementById(`slot-card-${slot.id}`)
        });
      } else if (!hasFiles && !trimmed) {
        issues.push({
          type: 'slot',
          slot,
          label: slot.title,
          message: 'આ વિગત ફરજિયાત છે — ફોટો/PDF/DOC અથવા લખાણ ઉમેરો.',
          element: document.getElementById(`slot-card-${slot.id}`)
        });
      } else if (slot.id === 'email_id' && trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
        issues.push({
          type: 'slot',
          slot,
          label: slot.title,
          message: 'કૃપા કરીને સાચો Email ID લખો (દા.ત. name@gmail.com).',
          element: document.getElementById(`slot-card-${slot.id}`)
        });
      } else if (slot.id === 'mobile_number' && trimmed) {
        const digits = trimmed.replace(/\D/g, '');
        if (!(digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))) {
          issues.push({
            type: 'slot',
            slot,
            label: slot.title,
            message: 'કૃપા કરીને 10 અંકનો સાચો મોબાઈલ નંબર લખો.',
            element: document.getElementById(`slot-card-${slot.id}`)
          });
        }
      }
    }

    for (const extra of state.extraSlots) {
      const lockedPdf = extra.files.find((f) => f.category === 'pdf' && f.pdfMeta && f.pdfMeta.needsPassword);
      if (lockedPdf) {
        issues.push({
          type: 'slot',
          slot: extra,
          label: extra.title,
          message: `"${lockedPdf.file.name}" પાસવર્ડથી લોક છે — પહેલા પાસવર્ડ નાખી ખોલો.`,
          element: document.getElementById(`slot-card-${extra.id}`)
        });
      }
    }

    return issues;
  }

  function refreshValidationBannerIfVisible() {
    if (validationErrorBox.classList.contains('hidden')) return;
    const remaining = collectValidationIssues();
    if (remaining.length === 0) {
      validationErrorBox.classList.add('hidden');
      validationErrorBox.innerHTML = '';
    } else {
      renderValidationBanner(remaining);
    }
  }

  function renderValidationBanner(issues) {
    validationErrorBox.innerHTML = '';
    const title = document.createElement('div');
    title.textContent = 'બધી વિગતો ફરજિયાત છે. PDF બનાવતા પહેલા નીચેની બાકી વિગતો પૂર્ણ કરો:';
    const ul = document.createElement('ul');
    for (const iss of issues) {
      const li = document.createElement('li');
      li.textContent = `${iss.label} — ${iss.message}`;
      ul.appendChild(li);
    }
    validationErrorBox.appendChild(title);
    validationErrorBox.appendChild(ul);
    validationErrorBox.classList.remove('hidden');
  }

  function validateAllMandatoryFields() {
    // Clear previous error markers
    flatCardEl.classList.remove('has-error');
    flatNumberErrorEl.classList.add('hidden');
    state.slots.forEach((s) => { s.hasError = false; s.errorMessage = ''; });
    state.extraSlots.forEach((s) => { s.hasError = false; s.errorMessage = ''; });

    const issues = collectValidationIssues();
    if (issues.length === 0) {
      validationErrorBox.classList.add('hidden');
      validationErrorBox.innerHTML = '';
      renderAllCoreSlots();
      renderAllExtraSlots();
      return true;
    }

    for (const iss of issues) {
      if (iss.type === 'flat') {
        flatCardEl.classList.add('has-error');
        flatNumberErrorEl.classList.remove('hidden');
      } else if (iss.slot) {
        iss.slot.hasError = true;
        iss.slot.errorMessage = iss.message;
      }
    }

    renderAllCoreSlots();
    renderAllExtraSlots();
    renderValidationBanner(issues);
    showToast('કૃપા કરીને બધી ફરજિયાત વિગતો પૂર્ણ કરો!', 'error');

    // Scroll to the first missing field
    const first = issues[0];
    const targetEl = first.type === 'flat'
      ? flatCardEl
      : document.getElementById(`slot-card-${first.slot.id}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (first.type === 'flat') {
      flatNumberEl.focus();
    }
    return false;
  }

  // Reset All
  btnResetAll.addEventListener('click', () => {
    state.slots.forEach((s) => {
      s.files.forEach(revokeFilePreviews);
      s.files = [];
      s.text = '';
      s.hasError = false;
      s.errorMessage = '';
      s.activeTab = s.isContactField ? 'text' : 'files';
    });
    state.extraSlots.forEach((s) => s.files.forEach(revokeFilePreviews));
    state.extraSlots = [];
    flatNumberEl.value = '';
    flatCardEl.classList.remove('has-error');
    flatNumberErrorEl.classList.add('hidden');
    validationErrorBox.classList.add('hidden');
    validationErrorBox.innerHTML = '';
    state.customFilenameEdited = false;
    syncFilenameFromFlat();
    resultBox.classList.add('hidden');
    pdfPreviewWrap.classList.add('hidden');
    if (state.lastPdfBlobUrl) {
      URL.revokeObjectURL(state.lastPdfBlobUrl);
      state.lastPdfBlobUrl = null;
    }
    renderAllCoreSlots();
    renderAllExtraSlots();
    showToast('બધી વિગતો સાફ થઈ ગઈ છે.', 'info');
  });

  // Toggle Preview
  btnPreviewToggle.addEventListener('click', () => {
    const hidden = pdfPreviewWrap.classList.toggle('hidden');
    btnPreviewToggle.textContent = hidden ? 'Preview બતાવો' : 'Preview બંધ કરો';
  });

  // Generate Final Merged PDF
  btnGeneratePdf.addEventListener('click', async () => {
    if (!validateAllMandatoryFields()) {
      return;
    }

    const baseName = (outputFileNameEl.value || buildSuggestedBaseName(flatNumberEl.value))
      .trim()
      .replace(/\.pdf$/i, '')
      .replace(/[<>:"/\\|?*]+/g, '_') || 'Solar_Documents';
    const finalFileName = `${baseName}.pdf`;

    btnGeneratePdf.disabled = true;
    buildProgressBox.classList.remove('hidden');
    buildProgressBar.style.width = '5%';
    buildPercentLabel.textContent = '5%';
    buildStatusLabel.textContent = 'ડોક્યુમેન્ટ્સ તૈયાર થઈ રહ્યા છે...';
    resultBox.classList.add('hidden');

    try {
      const payload = {
        flatNumber: flatNumberEl.value.trim(),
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
      btnOpenPdfTab.href = blobUrl;
      pdfPreviewFrame.src = blobUrl;

      resultTitle.textContent = finalFileName;
      resultMeta.textContent = `${result.pageCount} પેજ • ${window.SolarPdfEngine.formatBytes(result.sizeBytes)} • High Quality`;

      resultBox.classList.remove('hidden');
      // On narrow mobile phones, iframe PDF previews often don't scroll well; keep Download & Open buttons prominent
      if (window.innerWidth > 768) {
        pdfPreviewWrap.classList.remove('hidden');
        btnPreviewToggle.textContent = 'Preview બંધ કરો';
      } else {
        pdfPreviewWrap.classList.add('hidden');
        btnPreviewToggle.textContent = 'Preview બતાવો';
      }
      resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      showToast('તમારી High-Quality Solar PDF તૈયાર છે!', 'success');
    } catch (err) {
      console.error(err);
      if (err && err.name === 'PdfPasswordError') {
        showToast(err.message, 'error');
        const row = document.querySelector(`[data-file-id="${err.fileId}"] input[type="password"]`);
        if (row) row.focus();
      } else {
        showToast(err.message || 'PDF બનાવવામાં ભૂલ આવી.', 'error');
      }
    } finally {
      btnGeneratePdf.disabled = false;
      setTimeout(() => {
        buildProgressBox.classList.add('hidden');
      }, 900);
    }
  });

  // Initial Render
  syncFilenameFromFlat();
  renderAllCoreSlots();
})();
