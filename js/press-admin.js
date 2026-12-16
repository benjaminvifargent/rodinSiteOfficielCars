/* ==========================================================================
   RODIN — Private Press & Media Admin Dashboard
   ========================================================================== */

(() => {
  const VALID_VIEWS = new Set(['model', 'keys', 'submissions', 'newsletters', 'subscribers']);
  const requestedView = new URLSearchParams(window.location.search).get('view');
  const initialView = VALID_VIEWS.has(requestedView) ? requestedView : 'model';

  const state = {
    models: [],
    pressKeys: [],
    submissions: [],
    subscribers: [],
    newsletters: [],
    mailStatus: null,
    selectedModelId: null,
    selectedNewsletterId: null,
    activeView: initialView, // 'model' | 'keys' | 'submissions' | 'newsletters' | 'subscribers'
    activeTab: 'info', // 'info' | 'photos' | 'videos' | 'telemetry'
    modelsDropdownOpen: initialView === 'model',
    subChannelFilter: 'all',
    subStatusFilter: 'all',
    subSearch: '',
    subscriberStatusFilter: 'all',
    subscriberSearch: '',
    nlViewport: 'desktop',
  };

  // DOM refs
  const sidebarModelsList = document.getElementById('sidebar-models-list');
  const keysCountBadge = document.getElementById('keys-count-badge');
  const submissionsCountBadge = document.getElementById('submissions-count-badge');
  const newslettersCountBadge = document.getElementById('newsletters-count-badge');
  const subscribersCountBadge = document.getElementById('subscribers-count-badge');
  const viewModelEditor = document.getElementById('view-model-editor');
  const viewKeys = document.getElementById('view-keys');
  const viewSubmissions = document.getElementById('view-submissions');
  const viewNewsletters = document.getElementById('view-newsletters');
  const viewSubscribers = document.getElementById('view-subscribers');

  const modalEl = document.getElementById('admin-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');

  function showToast(msg, isError = false) {
    const toast = document.getElementById('admin-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.toggle('border-red-500', isError);
    toast.classList.toggle('border-primary/80', !isError);
    toast.classList.remove('opacity-0', 'translate-y-2');
    toast.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      toast.classList.remove('opacity-100', 'translate-y-0');
    }, 3200);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, options);
    if (res.status === 401) {
      window.location.replace('press-admin-login.html');
      throw new Error('Session expirée');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Erreur serveur (${res.status})`);
    }
    return data;
  }

  async function uploadFile(file, kind) {
    const fd = new FormData();
    fd.append('file', file);
    return api(`/api/admin/upload?kind=${encodeURIComponent(kind)}`, {
      method: 'POST',
      body: fd,
    });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openModal(title, html, onMount) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    modalEl.classList.remove('hidden');
    if (typeof onMount === 'function') onMount(modalBody);
  }

  function closeModal() {
    modalEl.classList.add('hidden');
    modalBody.innerHTML = '';
  }

  modalClose.addEventListener('click', closeModal);
  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) closeModal();
  });

  function getSelectedModel() {
    return state.models.find((m) => m.id === state.selectedModelId) || null;
  }

  function getSelectedNewsletter() {
    return state.newsletters.find((n) => n.id === state.selectedNewsletterId) || null;
  }

  function renderMailStatusPill() {
    const pill = document.getElementById('mail-status-pill');
    if (!pill || !state.mailStatus) return;
    if (state.mailStatus.configured) {
      pill.textContent = `SMTP Actif (${state.mailStatus.host})`;
      pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-emerald-500/50 bg-emerald-950/30 font-mono text-[10px] tracking-[0.12em] uppercase text-emerald-300';
    } else {
      pill.textContent = 'SMTP Simulation';
      pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-amber-500/50 bg-amber-950/30 font-mono text-[10px] tracking-[0.12em] uppercase text-amber-300';
      pill.title = 'Configurez les variables SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS pour activer les envois réels.';
    }
  }

  async function loadAll(preserveSelection = true) {
    const [pressData, subData, subscriberData, nlData, mailStatus] = await Promise.all([
      api('/api/admin/press'),
      api('/api/admin/submissions'),
      api('/api/admin/subscribers'),
      api('/api/admin/newsletters'),
      api('/api/admin/mail-status'),
    ]);

    state.models = pressData.models || [];
    state.pressKeys = pressData.pressKeys || [];
    state.submissions = subData.submissions || [];
    state.subscribers = subscriberData.subscribers || [];
    state.newsletters = nlData.newsletters || [];
    state.mailStatus = mailStatus;

    if (!preserveSelection || !getSelectedModel()) {
      state.selectedModelId = state.models[0]?.id || null;
    }
    if (!preserveSelection || !getSelectedNewsletter()) {
      state.selectedNewsletterId = state.newsletters[0]?.id || null;
    }
    renderMailStatusPill();
    render();
  }

  function render() {
    renderSidebar();
    viewModelEditor.classList.add('hidden');
    viewKeys.classList.add('hidden');
    viewSubmissions?.classList.add('hidden');
    viewNewsletters?.classList.add('hidden');
    viewSubscribers?.classList.add('hidden');

    if (state.activeView === 'keys') {
      viewKeys.classList.remove('hidden');
      renderKeys();
    } else if (state.activeView === 'submissions') {
      viewSubmissions?.classList.remove('hidden');
      renderSubmissions();
    } else if (state.activeView === 'newsletters') {
      viewNewsletters?.classList.remove('hidden');
      renderNewsletterEditor();
    } else if (state.activeView === 'subscribers') {
      viewSubscribers?.classList.remove('hidden');
      renderSubscribers();
    } else {
      const model = getSelectedModel();
      if (model) {
        viewModelEditor.classList.remove('hidden');
        renderModelEditor(model);
      }
    }
  }

  function renderSidebar() {
    const activeKeysCount = state.pressKeys.filter((k) => k.active).length;
    keysCountBadge.textContent = String(activeKeysCount);
    const modelsCountBadge = document.getElementById('models-count-badge');
    if (modelsCountBadge) {
      modelsCountBadge.textContent = String(state.models.length);
    }
    const modelsPanel = document.getElementById('models-dropdown-panel');
    const modelsToggle = document.getElementById('btn-toggle-models-dropdown');
    const modelsChevron = document.getElementById('models-dropdown-chevron');
    if (modelsPanel && modelsToggle && modelsChevron) {
      modelsPanel.classList.toggle('hidden', !state.modelsDropdownOpen);
      modelsToggle.setAttribute('aria-expanded', String(state.modelsDropdownOpen));
      modelsChevron.classList.toggle('rotate-180', state.modelsDropdownOpen);
    }
    if (submissionsCountBadge) {
      const newSubs = state.submissions.filter((s) => s.status === 'new').length;
      submissionsCountBadge.textContent = `${newSubs}/${state.submissions.length}`;
    }
    if (newslettersCountBadge) {
      newslettersCountBadge.textContent = String(state.newsletters.length);
    }
    if (subscribersCountBadge) {
      const activeSubs = state.subscribers.filter((s) => s.status === 'active').length;
      subscribersCountBadge.textContent = String(activeSubs);
    }

    sidebarModelsList.innerHTML = state.models
      .map((m, idx) => {
        const isSelected = state.activeView === 'model' && m.id === state.selectedModelId;
        const isDraft = m.status === 'draft';
        return `
          <div class="group flex items-center gap-1.5 border ${isSelected ? 'border-primary bg-surface-high' : 'border-titanium-slate bg-carbon-dark hover:border-primary/50'} px-2.5 py-2 transition-colors">
            <button type="button" class="flex-1 text-left min-w-0 js-select-model" data-id="${escapeHtml(m.id)}">
              <div class="text-sm font-medium text-white truncate">${escapeHtml(m.name)}</div>
              <div class="flex items-center gap-2 mt-0.5">
                <span class="font-mono text-[10px] uppercase tracking-wider ${isDraft ? 'text-amber-400' : 'text-emerald-400'}">
                  ${isDraft ? 'Brouillon' : 'Publié'}
                </span>
                <span class="font-mono text-[10px] text-muted-silver uppercase">${escapeHtml(m.category)}</span>
              </div>
            </button>
            <div class="flex flex-col gap-0.5">
              <button type="button" class="p-0.5 text-muted-silver hover:text-white disabled:opacity-25 js-move-model" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Monter">
                <span class="material-symbols-outlined text-[14px]">keyboard_arrow_up</span>
              </button>
              <button type="button" class="p-0.5 text-muted-silver hover:text-white disabled:opacity-25 js-move-model" data-idx="${idx}" data-dir="1" ${idx === state.models.length - 1 ? 'disabled' : ''} title="Descendre">
                <span class="material-symbols-outlined text-[14px]">keyboard_arrow_down</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    sidebarModelsList.querySelectorAll('.js-select-model').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeView = 'model';
        state.selectedModelId = btn.dataset.id;
        render();
      });
    });

    sidebarModelsList.querySelectorAll('.js-move-model').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.idx);
        const dir = Number(btn.dataset.dir);
        const target = idx + dir;
        if (target < 0 || target >= state.models.length) return;
        const ids = state.models.map((m) => m.id);
        [ids[idx], ids[target]] = [ids[target], ids[idx]];
        await api('/api/admin/models/reorder', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds: ids }),
        });
        await loadAll();
        showToast('Ordre des modèles mis à jour.');
      });
    });

    const navMap = [
      ['btn-nav-keys', 'keys'],
      ['btn-nav-submissions', 'submissions'],
      ['btn-nav-newsletters', 'newsletters'],
      ['btn-nav-subscribers', 'subscribers'],
    ];
    navMap.forEach(([id, viewName]) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.classList.toggle('border-primary', state.activeView === viewName);
        btn.classList.toggle('bg-surface-high', state.activeView === viewName);
      }
    });
  }

  function renderModelEditor(model) {
    document.getElementById('editor-model-title').textContent = model.name;
    document.getElementById('editor-model-id').textContent = `ID : ${model.id} • Catégorie : ${model.category}`;

    const isDraft = model.status === 'draft';
    const pill = document.getElementById('editor-model-status-pill');
    pill.textContent = isDraft ? 'Brouillon' : 'Publié';
    pill.className = `px-2.5 py-0.5 font-mono text-[10px] tracking-[0.16em] uppercase border ${
      isDraft ? 'border-amber-500/60 text-amber-300 bg-amber-950/30' : 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30'
    }`;

    const toggleBtn = document.getElementById('btn-toggle-model-status');
    toggleBtn.textContent = isDraft ? 'Publier le modèle' : 'Passer en brouillon';

    document.getElementById('btn-preview-model').href = `press-media.html?model=${encodeURIComponent(model.id)}&preview=1`;

    // Tab counts & active tab styles
    document.getElementById('tab-count-photos').textContent = String((model.photos || []).length);
    document.getElementById('tab-count-videos').textContent = String((model.videos || []).length);
    document.getElementById('tab-count-telemetry').textContent = String((model.telemetry || []).length);

    document.querySelectorAll('.admin-tab').forEach((tab) => {
      const active = tab.dataset.tab === state.activeTab;
      tab.className = `admin-tab px-4 py-2 font-mono text-xs uppercase tracking-[0.14em] border transition-colors ${
        active
          ? 'border-primary bg-primary text-black font-semibold'
          : 'border-titanium-slate bg-surface-container text-muted-silver hover:text-white'
      }`;
    });

    document.querySelectorAll('.admin-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `panel-${state.activeTab}`);
    });

    // Populate Info & Press Kit fields
    document.getElementById('field-name').value = model.name || '';
    document.getElementById('field-category').value = model.category || 'route';
    document.getElementById('field-subtitle').value = model.subtitle || '';
    document.getElementById('field-summaryStats').value = model.summaryStats || '';
    document.getElementById('field-badge').value = model.badge || '';
    document.getElementById('field-heading').value = model.heading || '';
    document.getElementById('field-coverImage').value = model.coverImage || '';
    document.getElementById('preview-cover').src = model.coverImage || '';

    const kit = model.pressKit || {};
    document.getElementById('field-kit-tag').value = kit.tag || '';
    document.getElementById('field-kit-meta').value = kit.meta || '';
    document.getElementById('field-kit-title').value = kit.title || '';
    document.getElementById('field-kit-desc').value = kit.desc || '';
    document.getElementById('field-kit-filename').value = kit.filename || '';
    document.getElementById('field-kit-weight').value = kit.weight || '';
    document.getElementById('field-kit-fileUrl').value = kit.fileUrl || '';

    renderPhotosList(model);
    renderVideosList(model);
    renderTelemetryList(model);
  }

  function renderSectionItemControls(section, item, idx, total) {
    const isDraft = item.status === 'draft';
    return `
      <div class="flex items-center gap-1.5 flex-shrink-0">
        <button type="button" class="px-2 py-1 border text-[10px] font-mono uppercase tracking-wider js-toggle-item-status ${
          isDraft ? 'border-amber-500/50 text-amber-300' : 'border-emerald-500/50 text-emerald-300'
        }" data-section="${section}" data-id="${escapeHtml(item.id)}" data-status="${isDraft ? 'published' : 'draft'}">
          ${isDraft ? 'Brouillon' : 'Publié'}
        </button>
        <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-move-item" data-section="${section}" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Monter">
          <span class="material-symbols-outlined text-[15px]">arrow_upward</span>
        </button>
        <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-move-item" data-section="${section}" data-idx="${idx}" data-dir="1" ${idx === total - 1 ? 'disabled' : ''} title="Descendre">
          <span class="material-symbols-outlined text-[15px]">arrow_downward</span>
        </button>
        <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-primary-light js-edit-item" data-section="${section}" data-id="${escapeHtml(item.id)}" title="Modifier">
          <span class="material-symbols-outlined text-[15px]">edit</span>
        </button>
        <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-delete-item" data-section="${section}" data-id="${escapeHtml(item.id)}" title="Supprimer">
          <span class="material-symbols-outlined text-[15px]">delete</span>
        </button>
      </div>
    `;
  }

  function renderPhotosList(model) {
    const container = document.getElementById('list-photos');
    const items = model.photos || [];
    if (!items.length) {
      container.innerHTML = '<div class="bg-surface-container border border-titanium-slate p-6 text-sm text-muted-silver">Aucune photo pour ce modèle.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (photo, idx) => `
        <div class="bg-surface-container border border-titanium-slate p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4 min-w-0">
            <img src="${escapeHtml(photo.src)}" alt="" class="w-24 h-16 object-cover bg-black border border-titanium-slate flex-shrink-0" />
            <div class="min-w-0">
              <div class="text-sm font-medium text-white truncate">${escapeHtml(photo.title)}</div>
              <div class="font-mono text-xs text-primary mt-0.5">${escapeHtml(photo.meta)}</div>
              <div class="font-mono text-[11px] text-muted-silver truncate">${escapeHtml(photo.downloadName)}</div>
            </div>
          </div>
          ${renderSectionItemControls('photos', photo, idx, items.length)}
        </div>
      `
      )
      .join('');
    bindItemListEvents(container, model);
  }

  function renderVideosList(model) {
    const container = document.getElementById('list-videos');
    const items = model.videos || [];
    if (!items.length) {
      container.innerHTML = '<div class="bg-surface-container border border-titanium-slate p-6 text-sm text-muted-silver">Aucune vidéo pour ce modèle.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (vid, idx) => `
        <div class="bg-surface-container border border-titanium-slate p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4 min-w-0">
            <img src="${escapeHtml(vid.poster)}" alt="" class="w-24 h-16 object-cover bg-black border border-titanium-slate flex-shrink-0" />
            <div class="min-w-0">
              <div class="text-sm font-medium text-white truncate">${escapeHtml(vid.title)}</div>
              <div class="font-mono text-xs text-primary mt-0.5">${escapeHtml(vid.duration)} • ${escapeHtml(vid.meta)}</div>
              <div class="font-mono text-[11px] text-muted-silver truncate">${escapeHtml(vid.src)}</div>
            </div>
          </div>
          ${renderSectionItemControls('videos', vid, idx, items.length)}
        </div>
      `
      )
      .join('');
    bindItemListEvents(container, model);
  }

  function renderTelemetryList(model) {
    const container = document.getElementById('list-telemetry');
    const items = model.telemetry || [];
    if (!items.length) {
      container.innerHTML = '<div class="bg-surface-container border border-titanium-slate p-6 text-sm text-muted-silver">Aucune fiche télémétrie pour ce modèle.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (row, idx) => `
        <div class="bg-surface-container border border-titanium-slate p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-10 h-10 bg-carbon-dark border border-titanium-slate flex items-center justify-center text-primary flex-shrink-0">
              <span class="material-symbols-outlined text-[20px]">${escapeHtml(row.icon || 'description')}</span>
            </div>
            <div class="min-w-0">
              <div class="text-sm font-medium text-white truncate">${escapeHtml(row.doc)}</div>
              <div class="font-mono text-xs text-primary mt-0.5">${escapeHtml(row.val)} • ${escapeHtml(row.format)}</div>
              <div class="font-mono text-[11px] text-muted-silver truncate">${escapeHtml(row.file)}</div>
            </div>
          </div>
          ${renderSectionItemControls('telemetry', row, idx, items.length)}
        </div>
      `
      )
      .join('');
    bindItemListEvents(container, model);
  }

  function bindItemListEvents(container, model) {
    container.querySelectorAll('.js-toggle-item-status').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const { section, id, status } = btn.dataset;
        await api(`/api/admin/models/${encodeURIComponent(model.id)}/items/${section}/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        await loadAll();
        showToast(status === 'published' ? 'Élément publié.' : 'Élément passé en brouillon.');
      });
    });

    container.querySelectorAll('.js-move-item').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const { section } = btn.dataset;
        const idx = Number(btn.dataset.idx);
        const dir = Number(btn.dataset.dir);
        const list = model[section] || [];
        const target = idx + dir;
        if (target < 0 || target >= list.length) return;
        const ids = list.map((i) => i.id);
        [ids[idx], ids[target]] = [ids[target], ids[idx]];
        await api(`/api/admin/models/${encodeURIComponent(model.id)}/items/${section}/reorder`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds: ids }),
        });
        await loadAll();
        showToast('Ordre mis à jour.');
      });
    });

    container.querySelectorAll('.js-delete-item').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer cet élément ?')) return;
        const { section, id } = btn.dataset;
        await api(`/api/admin/models/${encodeURIComponent(model.id)}/items/${section}/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        await loadAll();
        showToast('Élément supprimé.');
      });
    });

    container.querySelectorAll('.js-edit-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const { section, id } = btn.dataset;
        const item = (model[section] || []).find((i) => i.id === id);
        if (!item) return;
        if (section === 'photos') openPhotoModal(model, item);
        if (section === 'videos') openVideoModal(model, item);
        if (section === 'telemetry') openTelemetryModal(model, item);
      });
    });
  }

  function openPhotoModal(model, existing = null) {
    const isEdit = Boolean(existing);
    openModal(
      isEdit ? 'Modifier la photo' : 'Ajouter une photo HD',
      `
      <form id="modal-photo-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Fichier Photo (WebP auto + original HD conservé)</label>
          <div class="flex gap-2">
            <input id="mp-src" type="text" required value="${escapeHtml(existing?.src || '')}" placeholder="uploads/previews/..." class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Importer
              <input id="mp-file" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
          <input id="mp-downloadSrc" type="hidden" value="${escapeHtml(existing?.downloadSrc || existing?.src || '')}" />
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Titre</label>
          <input id="mp-title" type="text" required value="${escapeHtml(existing?.title || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Format / Type</label>
            <input id="mp-type" type="text" value="${escapeHtml(existing?.type || 'JPG / RAW')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Poids</label>
            <input id="mp-weight" type="text" value="${escapeHtml(existing?.weight || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Nom de téléchargement</label>
            <input id="mp-downloadName" type="text" value="${escapeHtml(existing?.downloadName || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Statut</label>
            <select id="mp-status" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>Publié</option>
              <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>Brouillon</option>
            </select>
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            ${isEdit ? 'Mettre à jour' : 'Ajouter'}
          </button>
        </div>
      </form>
      `,
      (root) => {
        const fileInput = root.querySelector('#mp-file');
        fileInput.addEventListener('change', async () => {
          const f = fileInput.files[0];
          if (!f) return;
          showToast('Upload et génération WebP en cours...');
          const res = await uploadFile(f, 'photo');
          root.querySelector('#mp-src').value = res.src;
          root.querySelector('#mp-downloadSrc').value = res.downloadSrc;
          root.querySelector('#mp-weight').value = res.weight;
          if (!root.querySelector('#mp-downloadName').value) {
            root.querySelector('#mp-downloadName').value = res.filename;
          }
          if (!root.querySelector('#mp-title').value) {
            root.querySelector('#mp-title').value = res.filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          }
          showToast('Photo optimisée et importée.');
        });

        root.querySelector('#modal-photo-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const type = root.querySelector('#mp-type').value.trim() || 'JPG';
          const weight = root.querySelector('#mp-weight').value.trim() || 'HD';
          const payload = {
            src: root.querySelector('#mp-src').value.trim(),
            downloadSrc: root.querySelector('#mp-downloadSrc').value.trim() || root.querySelector('#mp-src').value.trim(),
            title: root.querySelector('#mp-title').value.trim(),
            alt: root.querySelector('#mp-title').value.trim(),
            type,
            weight,
            meta: `${weight} • ${type}`,
            downloadName: root.querySelector('#mp-downloadName').value.trim() || 'Rodin_Press_Photo.jpg',
            status: root.querySelector('#mp-status').value,
          };
          const url = isEdit
            ? `/api/admin/models/${encodeURIComponent(model.id)}/items/photos/${encodeURIComponent(existing.id)}`
            : `/api/admin/models/${encodeURIComponent(model.id)}/items/photos`;
          await api(url, {
            method: isEdit ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          closeModal();
          await loadAll();
          showToast(isEdit ? 'Photo mise à jour.' : 'Photo ajoutée.');
        });
      }
    );
  }

  function openVideoModal(model, existing = null) {
    const isEdit = Boolean(existing);
    openModal(
      isEdit ? 'Modifier la vidéo' : 'Ajouter une vidéo 4K',
      `
      <form id="modal-video-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Titre</label>
          <input id="mv-title" type="text" required value="${escapeHtml(existing?.title || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Fichier Vidéo (Upload serveur ou URL externe 4K)</label>
          <div class="flex gap-2">
            <input id="mv-src" type="text" required value="${escapeHtml(existing?.src || '')}" placeholder="uploads/files/... ou https://..." class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Importer
              <input id="mv-file" type="file" accept="video/*" class="hidden" />
            </label>
          </div>
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Image Poster (miniature)</label>
          <div class="flex gap-2">
            <input id="mv-poster" type="text" required value="${escapeHtml(existing?.poster || '')}" class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Importer
              <input id="mv-poster-file" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Durée / Résolution</label>
            <input id="mv-duration" type="text" value="${escapeHtml(existing?.duration || '02:00 • 4K 60FPS')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Métadonnées</label>
            <input id="mv-meta" type="text" value="${escapeHtml(existing?.meta || 'ProRes 422 HQ • 4K')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Nom de téléchargement</label>
            <input id="mv-downloadName" type="text" value="${escapeHtml(existing?.downloadName || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Statut</label>
            <select id="mv-status" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>Publié</option>
              <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>Brouillon</option>
            </select>
          </div>
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            ${isEdit ? 'Mettre à jour' : 'Ajouter'}
          </button>
        </div>
      </form>
      `,
      (root) => {
        const videoInput = root.querySelector('#mv-file');
        videoInput.addEventListener('change', async () => {
          const f = videoInput.files[0];
          if (!f) return;
          showToast('Upload vidéo en cours...');
          const res = await uploadFile(f, 'video');
          root.querySelector('#mv-src').value = res.fileUrl;
          if (!root.querySelector('#mv-downloadName').value) {
            root.querySelector('#mv-downloadName').value = res.filename;
          }
          showToast('Vidéo importée.');
        });

        const posterInput = root.querySelector('#mv-poster-file');
        posterInput.addEventListener('change', async () => {
          const f = posterInput.files[0];
          if (!f) return;
          const res = await uploadFile(f, 'poster');
          root.querySelector('#mv-poster').value = res.src;
          showToast('Poster importé.');
        });

        root.querySelector('#modal-video-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            title: root.querySelector('#mv-title').value.trim(),
            src: root.querySelector('#mv-src').value.trim(),
            poster: root.querySelector('#mv-poster').value.trim(),
            duration: root.querySelector('#mv-duration').value.trim(),
            meta: root.querySelector('#mv-meta').value.trim(),
            downloadName: root.querySelector('#mv-downloadName').value.trim() || 'Rodin_Video_4K.mp4',
            status: root.querySelector('#mv-status').value,
          };
          const url = isEdit
            ? `/api/admin/models/${encodeURIComponent(model.id)}/items/videos/${encodeURIComponent(existing.id)}`
            : `/api/admin/models/${encodeURIComponent(model.id)}/items/videos`;
          await api(url, {
            method: isEdit ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          closeModal();
          await loadAll();
          showToast(isEdit ? 'Vidéo mise à jour.' : 'Vidéo ajoutée.');
        });
      }
    );
  }

  function openTelemetryModal(model, existing = null) {
    const isEdit = Boolean(existing);
    openModal(
      isEdit ? 'Modifier la fiche télémétrie' : 'Ajouter une fiche télémétrie',
      `
      <form id="modal-tel-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Document</label>
          <input id="mt-doc" type="text" required value="${escapeHtml(existing?.doc || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Valeur clé</label>
            <input id="mt-val" type="text" required value="${escapeHtml(existing?.val || '')}" placeholder="ex: 2 280 kg @ 240 km/h" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Icône Material</label>
            <select id="mt-icon" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="description" ${existing?.icon === 'description' ? 'selected' : ''}>description (Document)</option>
              <option value="speed" ${existing?.icon === 'speed' ? 'selected' : ''}>speed (Télémétrie)</option>
              <option value="air" ${existing?.icon === 'air' ? 'selected' : ''}>air (Aéro)</option>
              <option value="engineering" ${existing?.icon === 'engineering' ? 'selected' : ''}>engineering (Ingénierie)</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Format &amp; Poids</label>
            <input id="mt-format" type="text" value="${escapeHtml(existing?.format || 'PDF • 5 MB')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Statut</label>
            <select id="mt-status" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>Publié</option>
              <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>Brouillon</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Fichier PDF / CSV</label>
          <div class="flex gap-2">
            <input id="mt-fileUrl" type="text" value="${escapeHtml(existing?.fileUrl || '')}" placeholder="uploads/files/..." class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Importer
              <input id="mt-file-upload" type="file" accept=".pdf,.csv,.xlsx,.zip" class="hidden" />
            </label>
          </div>
          <input id="mt-file" type="hidden" value="${escapeHtml(existing?.file || '')}" />
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            ${isEdit ? 'Mettre à jour' : 'Ajouter'}
          </button>
        </div>
      </form>
      `,
      (root) => {
        const up = root.querySelector('#mt-file-upload');
        up.addEventListener('change', async () => {
          const f = up.files[0];
          if (!f) return;
          const res = await uploadFile(f, 'telemetry');
          root.querySelector('#mt-fileUrl').value = res.fileUrl;
          root.querySelector('#mt-file').value = res.filename;
          root.querySelector('#mt-format').value = `${res.ext} • ${res.weight}`;
          showToast('Fichier télémétrie importé.');
        });

        root.querySelector('#modal-tel-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            doc: root.querySelector('#mt-doc').value.trim(),
            val: root.querySelector('#mt-val').value.trim(),
            icon: root.querySelector('#mt-icon').value,
            format: root.querySelector('#mt-format').value.trim(),
            fileUrl: root.querySelector('#mt-fileUrl').value.trim(),
            file: root.querySelector('#mt-file').value.trim() || 'Rodin_Telemetry.pdf',
            status: root.querySelector('#mt-status').value,
          };
          const url = isEdit
            ? `/api/admin/models/${encodeURIComponent(model.id)}/items/telemetry/${encodeURIComponent(existing.id)}`
            : `/api/admin/models/${encodeURIComponent(model.id)}/items/telemetry`;
          await api(url, {
            method: isEdit ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          closeModal();
          await loadAll();
          showToast(isEdit ? 'Fiche mise à jour.' : 'Fiche ajoutée.');
        });
      }
    );
  }

  function renderKeys() {
    const list = document.getElementById('list-keys');
    list.innerHTML = state.pressKeys
      .map(
        (k) => `
        <div class="bg-surface-container border border-titanium-slate p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="flex items-center gap-3">
              <code class="font-mono text-sm font-semibold text-primary-light">${escapeHtml(k.code)}</code>
              <span class="px-2 py-0.5 font-mono text-[10px] uppercase border ${
                k.active ? 'border-emerald-500/60 text-emerald-300' : 'border-red-500/60 text-red-300'
              }">${k.active ? 'Active' : 'Révoquée'}</span>
            </div>
            <p class="text-sm text-muted-silver mt-1">${escapeHtml(k.label)}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${k.active ? `
            <button type="button" class="inline-flex items-center gap-1 px-3 py-1.5 border border-primary/60 text-primary-light hover:bg-primary hover:text-black font-mono text-xs uppercase transition-colors js-send-key-email" data-code="${escapeHtml(k.code)}" data-label="${escapeHtml(k.label)}">
              <span class="material-symbols-outlined text-[14px]">mail</span>
              Envoyer par email
            </button>` : ''}
            <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-xs uppercase js-toggle-key" data-id="${escapeHtml(k.id)}" data-active="${!k.active}">
              ${k.active ? 'Révoquer' : 'Activer'}
            </button>
            <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-delete-key" data-id="${escapeHtml(k.id)}">
              <span class="material-symbols-outlined text-[16px]">delete</span>
            </button>
          </div>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('.js-toggle-key').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/keys/${encodeURIComponent(btn.dataset.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active: btn.dataset.active === 'true' }),
        });
        await loadAll();
        showToast('Statut de la clé mis à jour.');
      });
    });

    list.querySelectorAll('.js-send-key-email').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPressTokenModal({
          tokenCode: btn.dataset.code,
          scopeLabel: btn.dataset.label || 'Full Master 8K + Dossiers Presse',
        });
      });
    });

    list.querySelectorAll('.js-delete-key').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement cette clé d’accréditation ?')) return;
        await api(`/api/admin/keys/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Clé supprimée.');
      });
    });
  }

  /* ========================================================================
     6e MODÈLE STITCH : ENVOI ACCÈS CONFIDENTIELS & CLÉS TOKEN PRESSE
     ======================================================================== */
  function openPressTokenModal(defaults = {}) {
    const activeKeys = state.pressKeys.filter((k) => k.active);
    const defaultToken = defaults.tokenCode || activeKeys[0]?.code || 'RODIN2025';
    const keyOptions = activeKeys.length > 0
      ? activeKeys
          .map((k) => `<option value="${escapeHtml(k.code)}" ${k.code === defaultToken ? 'selected' : ''}>${escapeHtml(k.code)} — ${escapeHtml(k.label)}</option>`)
          .join('')
      : `<option value="${escapeHtml(defaultToken)}">${escapeHtml(defaultToken)}</option>`;

    openModal(
      'Envoyer les accès confidentiels & clé Token (Modèle Stitch)',
      `
      <form id="modal-press-token-form" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Nom du journaliste / Destinataire</label>
            <input id="pt-name" type="text" required value="${escapeHtml(defaults.recipientName || '')}" placeholder="Ex: M. Julien Courbet" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Email du journaliste *</label>
            <input id="pt-email" type="email" required value="${escapeHtml(defaults.recipientEmail || '')}" placeholder="journalist@media.com" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Clé Token Presse</label>
            <select id="pt-token" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">${keyOptions}</select>
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Périmètre accrédité</label>
            <input id="pt-scope" type="text" value="${escapeHtml(defaults.scopeLabel || 'Full Master 8K + Dossiers Presse')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Validité</label>
            <input id="pt-validity" type="text" value="${escapeHtml(defaults.validity || '72 heures')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button type="button" id="pt-btn-preview" class="px-4 py-2 border border-titanium-slate hover:border-primary text-xs font-mono uppercase text-primary-light">
            Aperçu email Stitch
          </button>
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase tracking-wider">
            Envoyer l'email Token
          </button>
        </div>
        <div id="pt-preview-wrap" class="hidden border border-titanium-slate bg-black">
          <iframe id="pt-preview-frame" title="Aperçu email Token" class="w-full h-[380px] bg-[#050505]"></iframe>
        </div>
      </form>
      `,
      (root) => {
        const readPayload = () => ({
          recipientName: root.querySelector('#pt-name').value.trim(),
          recipientEmail: root.querySelector('#pt-email').value.trim(),
          tokenCode: root.querySelector('#pt-token').value,
          scopeLabel: root.querySelector('#pt-scope').value.trim(),
          validity: root.querySelector('#pt-validity').value.trim(),
          submissionId: defaults.submissionId || null,
        });

        root.querySelector('#pt-btn-preview').addEventListener('click', async () => {
          const res = await api('/api/admin/press-token/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(readPayload()),
          });
          root.querySelector('#pt-preview-wrap').classList.remove('hidden');
          root.querySelector('#pt-preview-frame').srcdoc = res.html;
        });

        root.querySelector('#modal-press-token-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const res = await api('/api/admin/press-token/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(readPayload()),
          });
          closeModal();
          await loadAll();
          const st = res.result?.status;
          showToast(
            st === 'sent'
              ? `Accès Token envoyé à ${res.result.to}.`
              : `Email Token généré (${st || 'simulé'}) pour ${res.result?.to || ''}.`
          );
        });
      }
    );
  }

  /* ========================================================================
     FORMULAIRES REÇUS (SITE, MÉDIA & CARRIÈRES)
     ======================================================================== */
  const STATUS_LABELS = {
    new: { label: 'Nouveau', cls: 'border-primary text-primary-light bg-primary/10' },
    in_progress: { label: 'En cours', cls: 'border-amber-500/60 text-amber-300 bg-amber-950/30' },
    handled: { label: 'Traité', cls: 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30' },
    archived: { label: 'Archivé', cls: 'border-titanium-slate text-muted-silver bg-carbon-dark' },
  };

  const CHANNEL_LABELS = {
    site: { label: 'Site', cls: 'border-sky-500/40 text-sky-300' },
    media: { label: 'Média', cls: 'border-primary/60 text-primary-light' },
    careers: { label: 'Carrières', cls: 'border-purple-500/50 text-purple-300' },
  };

  function formatDateFR(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return iso;
    }
  }

  function renderSubmissions() {
    document.querySelectorAll('.sub-channel-btn').forEach((btn) => {
      const active = btn.dataset.channel === state.subChannelFilter;
      btn.className = `sub-channel-btn px-3 py-1.5 border font-mono text-[11px] uppercase tracking-wider ${
        active
          ? 'border-primary bg-surface-high text-primary-light'
          : 'border-titanium-slate bg-carbon-dark text-muted-silver hover:text-white'
      }`;
    });

    const term = state.subSearch.trim().toLowerCase();
    const filtered = state.submissions.filter((s) => {
      if (state.subChannelFilter !== 'all' && s.channel !== state.subChannelFilter) return false;
      if (state.subStatusFilter !== 'all' && s.status !== state.subStatusFilter) return false;
      if (term) {
        const hay = [
          s.reference,
          s.fullName,
          s.email,
          s.publication,
          s.role,
          s.reason,
          s.message,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });

    const list = document.getElementById('list-submissions');
    if (filtered.length === 0) {
      list.innerHTML = `<div class="bg-surface-container border border-titanium-slate p-8 text-center text-sm text-muted-silver">Aucune demande ne correspond à ces filtres.</div>`;
      return;
    }

    list.innerHTML = filtered
      .map((s) => {
        const st = STATUS_LABELS[s.status] || STATUS_LABELS.new;
        const ch = CHANNEL_LABELS[s.channel] || CHANNEL_LABELS.site;
        const subtitle = s.publication || s.role || s.reason || s.source;
        const mailBadges = [
          s.emails?.client ? `Client: ${s.emails.client.status}` : null,
          s.emails?.admin ? `Admin: ${s.emails.admin.status}` : null,
        ]
          .filter(Boolean)
          .join(' • ');

        return `
          <div class="bg-surface-container border border-titanium-slate hover:border-primary/60 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <code class="font-mono text-xs text-primary-light">${escapeHtml(s.reference)}</code>
                <span class="px-2 py-0.5 border font-mono text-[10px] uppercase ${ch.cls}">${escapeHtml(ch.label)}</span>
                <span class="px-2 py-0.5 border font-mono text-[10px] uppercase ${st.cls}">${escapeHtml(st.label)}</span>
                <span class="font-mono text-[11px] text-muted-silver">${escapeHtml(formatDateFR(s.createdAt))}</span>
              </div>
              <div class="text-white font-medium text-sm truncate">
                ${escapeHtml(s.fullName || 'Sans nom')} <span class="text-muted-silver font-normal">— ${escapeHtml(s.email || 'Pas d’email')}</span>
              </div>
              <div class="text-xs text-muted-silver truncate">
                ${escapeHtml(subtitle)}${mailBadges ? ` • <span class="font-mono text-[10px]">${escapeHtml(mailBadges)}</span>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <button type="button" class="px-3.5 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase tracking-wider transition-colors js-open-sub" data-id="${escapeHtml(s.id)}">
                Ouvrir &amp; Emails
              </button>
              <button type="button" class="p-2 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-del-sub" data-id="${escapeHtml(s.id)}" title="Supprimer">
                <span class="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    list.querySelectorAll('.js-open-sub').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sub = state.submissions.find((x) => x.id === btn.dataset.id);
        if (sub) openSubmissionDetailModal(sub);
      });
    });

    list.querySelectorAll('.js-del-sub').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement cette soumission ?')) return;
        await api(`/api/admin/submissions/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Soumission supprimée.');
      });
    });
  }

  function openSubmissionDetailModal(sub) {
    const phone = sub.phone ? [sub.countryCode, sub.phone].filter(Boolean).join(' ') : '—';
    const attachmentsHtml = Array.isArray(sub.attachments) && sub.attachments.length > 0
      ? `<div>
           <span class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Pièces jointes</span>
           <div class="flex flex-wrap gap-2">
             ${sub.attachments.map((a) => `<a href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 border border-primary/50 text-primary-light text-xs font-mono hover:bg-primary hover:text-black">${escapeHtml(a.filename)} (${escapeHtml(a.weight || '')})</a>`).join('')}
           </div>
         </div>`
      : '';

    openModal(
      `Demande ${sub.reference}`,
      `
      <div class="space-y-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-carbon-dark border border-titanium-slate p-4 text-xs">
          <div><span class="text-muted-silver block uppercase text-[10px]">Demandeur</span><strong class="text-white text-sm">${escapeHtml(sub.fullName)}</strong></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Email</span><a href="mailto:${escapeHtml(sub.email || '')}" class="text-primary-light underline">${escapeHtml(sub.email || '—')}</a></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Téléphone</span><span class="text-white font-mono">${escapeHtml(phone)}</span></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Canal / Source</span><span class="text-white">${escapeHtml(sub.contactMode || '—')} (${escapeHtml(sub.source || '')})</span></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Motif / Département</span><span class="text-primary-light">${escapeHtml(sub.reason || sub.role || '—')}</span></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Média / Circuit</span><span class="text-white">${escapeHtml(sub.publication || sub.circuit || '—')}</span></div>
        </div>

        <div class="bg-carbon-dark border border-titanium-slate p-4">
          <span class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Message</span>
          <p class="text-sm text-white whitespace-pre-wrap leading-relaxed">${escapeHtml(sub.message || 'Aucun message.')}</p>
        </div>

        ${attachmentsHtml}

        <form id="sub-update-form" class="bg-carbon-dark border border-titanium-slate p-4 space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Statut de suivi</label>
              <select id="sub-modal-status" class="w-full bg-surface-container border border-titanium-slate px-3 py-2 text-sm text-white">
                <option value="new" ${sub.status === 'new' ? 'selected' : ''}>Nouveau</option>
                <option value="in_progress" ${sub.status === 'in_progress' ? 'selected' : ''}>En cours</option>
                <option value="handled" ${sub.status === 'handled' ? 'selected' : ''}>Traité</option>
                <option value="archived" ${sub.status === 'archived' ? 'selected' : ''}>Archivé</option>
              </select>
            </div>
            <div class="flex items-end justify-end">
              <button type="submit" class="px-5 py-2 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
                Enregistrer le suivi
              </button>
            </div>
          </div>
          <div>
            <label class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Notes internes</label>
            <textarea id="sub-modal-notes" rows="2" class="w-full bg-surface-container border border-titanium-slate px-3 py-2 text-sm text-white" placeholder="Notes de l'équipe RODIN...">${escapeHtml(sub.notes || '')}</textarea>
          </div>
        </form>

        <div class="border-t border-titanium-slate pt-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono text-[11px] uppercase tracking-wider text-primary">Emails générés (Modèles Stitch)</span>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-[11px] uppercase js-sub-preview" data-kind="client">
                Aperçu email Client
              </button>
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-[11px] uppercase js-sub-preview" data-kind="admin">
                Aperçu email Admin
              </button>
              ${sub.channel === 'media' && sub.email ? `
              <button type="button" id="sub-send-token-btn" class="px-3 py-1.5 bg-primary/20 border border-primary text-primary-light hover:bg-primary hover:text-black font-mono text-[11px] uppercase">
                Envoyer une clé Token
              </button>` : ''}
            </div>
          </div>
          <div id="sub-email-preview-wrap" class="hidden border border-titanium-slate bg-black">
            <iframe id="sub-email-preview-frame" title="Aperçu email Stitch" class="w-full h-[420px] bg-[#080808]"></iframe>
          </div>
        </div>
      </div>
      `,
      (root) => {
        root.querySelector('#sub-update-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          await api(`/api/admin/submissions/${encodeURIComponent(sub.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              status: root.querySelector('#sub-modal-status').value,
              notes: root.querySelector('#sub-modal-notes').value,
            }),
          });
          await loadAll();
          showToast('Suivi mis à jour.');
        });

        root.querySelectorAll('.js-sub-preview').forEach((btn) => {
          btn.addEventListener('click', () => {
            const wrap = root.querySelector('#sub-email-preview-wrap');
            const frame = root.querySelector('#sub-email-preview-frame');
            wrap.classList.remove('hidden');
            frame.src = `/api/admin/submissions/${encodeURIComponent(sub.id)}/email/${encodeURIComponent(btn.dataset.kind)}`;
          });
        });

        const tokenBtn = root.querySelector('#sub-send-token-btn');
        if (tokenBtn) {
          tokenBtn.addEventListener('click', () => {
            openPressTokenModal({
              recipientName: sub.fullName,
              recipientEmail: sub.email,
              submissionId: sub.id,
              scopeLabel: sub.publication ? `${sub.publication} — Full Master 8K + Dossiers Presse` : 'Full Master 8K + Dossiers Presse',
            });
          });
        }
      }
    );
  }

  /* ========================================================================
     ÉDITEUR DE NEWSLETTER (MODÈLE STITCH CHRONICLES)
     ======================================================================== */
  let nlPreviewTimer = null;

  function populateNewsletterFields(nl) {
    const c = nl.content || {};
    const h = c.hero || {};
    const d = c.duality || {};
    const road = d.road || {};
    const track = d.track || {};
    const cr = c.craft || {};
    const inv = c.invitation || {};

    document.getElementById('nl-subject').value = nl.subject || '';
    document.getElementById('nl-editionLabel').value = c.editionLabel || '';
    document.getElementById('nl-brandDescriptor').value = c.brandDescriptor || '';

    document.getElementById('nl-hero-enabled').checked = h.enabled !== false;
    document.getElementById('nl-hero-badge').value = h.badge || '';
    document.getElementById('nl-hero-title').value = h.title || '';
    document.getElementById('nl-hero-image').value = h.image || '';
    document.getElementById('nl-hero-body').value = h.body || '';
    document.getElementById('nl-hero-ctaLabel').value = h.ctaLabel || '';
    document.getElementById('nl-hero-ctaUrl').value = h.ctaUrl || '';

    document.getElementById('nl-duality-enabled').checked = d.enabled !== false;
    document.getElementById('nl-duality-eyebrow').value = d.eyebrow || '';
    document.getElementById('nl-duality-title').value = d.title || '';
    document.getElementById('nl-road-title').value = road.title || '';
    document.getElementById('nl-road-accent').value = road.accent || '';
    document.getElementById('nl-road-subtitle').value = road.subtitle || '';
    document.getElementById('nl-road-image').value = road.image || '';
    document.getElementById('nl-road-body').value = road.body || '';
    document.getElementById('nl-road-specLeft').value = road.specLeft || '';
    document.getElementById('nl-road-specRight').value = road.specRight || '';

    document.getElementById('nl-track-title').value = track.title || '';
    document.getElementById('nl-track-accent').value = track.accent || '';
    document.getElementById('nl-track-subtitle').value = track.subtitle || '';
    document.getElementById('nl-track-image').value = track.image || '';
    document.getElementById('nl-track-body').value = track.body || '';
    document.getElementById('nl-track-specLeft').value = track.specLeft || '';
    document.getElementById('nl-track-specRight').value = track.specRight || '';
    document.getElementById('nl-duality-ctaLabel').value = d.ctaLabel || '';
    document.getElementById('nl-duality-ctaUrl').value = d.ctaUrl || '';

    document.getElementById('nl-craft-enabled').checked = cr.enabled !== false;
    document.getElementById('nl-craft-eyebrow').value = cr.eyebrow || '';
    document.getElementById('nl-craft-title').value = cr.title || '';
    document.getElementById('nl-craft-image').value = cr.image || '';
    document.getElementById('nl-craft-captionLeft').value = cr.captionLeft || '';
    document.getElementById('nl-craft-captionRight').value = cr.captionRight || '';
    document.getElementById('nl-craft-body1').value = cr.body1 || '';
    document.getElementById('nl-craft-body2').value = cr.body2 || '';
    document.getElementById('nl-craft-ctaLabel').value = cr.ctaLabel || '';
    document.getElementById('nl-craft-ctaUrl').value = cr.ctaUrl || '';

    document.getElementById('nl-invitation-enabled').checked = inv.enabled !== false;
    document.getElementById('nl-inv-badge').value = inv.badge || '';
    document.getElementById('nl-inv-title').value = inv.title || '';
    document.getElementById('nl-inv-dates').value = inv.dates || '';
    document.getElementById('nl-inv-location').value = inv.location || '';
    document.getElementById('nl-inv-body').value = inv.body || '';
    document.getElementById('nl-inv-ctaLabel').value = inv.ctaLabel || '';
    document.getElementById('nl-inv-ctaUrl').value = inv.ctaUrl || '';
    document.getElementById('nl-inv-note').value = inv.note || '';

    document.getElementById('nl-footerNote').value = c.footerNote || '';
  }

  function readNewsletterFields() {
    return {
      subject: document.getElementById('nl-subject').value.trim(),
      preheader: document.getElementById('nl-editionLabel').value.trim(),
      content: {
        editionLabel: document.getElementById('nl-editionLabel').value.trim(),
        brandDescriptor: document.getElementById('nl-brandDescriptor').value.trim(),
        hero: {
          enabled: document.getElementById('nl-hero-enabled').checked,
          badge: document.getElementById('nl-hero-badge').value.trim(),
          title: document.getElementById('nl-hero-title').value.trim(),
          image: document.getElementById('nl-hero-image').value.trim(),
          body: document.getElementById('nl-hero-body').value.trim(),
          ctaLabel: document.getElementById('nl-hero-ctaLabel').value.trim(),
          ctaUrl: document.getElementById('nl-hero-ctaUrl').value.trim(),
        },
        duality: {
          enabled: document.getElementById('nl-duality-enabled').checked,
          eyebrow: document.getElementById('nl-duality-eyebrow').value.trim(),
          title: document.getElementById('nl-duality-title').value.trim(),
          road: {
            title: document.getElementById('nl-road-title').value.trim(),
            accent: document.getElementById('nl-road-accent').value.trim(),
            subtitle: document.getElementById('nl-road-subtitle').value.trim(),
            image: document.getElementById('nl-road-image').value.trim(),
            body: document.getElementById('nl-road-body').value.trim(),
            specLeft: document.getElementById('nl-road-specLeft').value.trim(),
            specRight: document.getElementById('nl-road-specRight').value.trim(),
          },
          track: {
            title: document.getElementById('nl-track-title').value.trim(),
            accent: document.getElementById('nl-track-accent').value.trim(),
            subtitle: document.getElementById('nl-track-subtitle').value.trim(),
            image: document.getElementById('nl-track-image').value.trim(),
            body: document.getElementById('nl-track-body').value.trim(),
            specLeft: document.getElementById('nl-track-specLeft').value.trim(),
            specRight: document.getElementById('nl-track-specRight').value.trim(),
          },
          ctaLabel: document.getElementById('nl-duality-ctaLabel').value.trim(),
          ctaUrl: document.getElementById('nl-duality-ctaUrl').value.trim(),
        },
        craft: {
          enabled: document.getElementById('nl-craft-enabled').checked,
          eyebrow: document.getElementById('nl-craft-eyebrow').value.trim(),
          title: document.getElementById('nl-craft-title').value.trim(),
          image: document.getElementById('nl-craft-image').value.trim(),
          captionLeft: document.getElementById('nl-craft-captionLeft').value.trim(),
          captionRight: document.getElementById('nl-craft-captionRight').value.trim(),
          body1: document.getElementById('nl-craft-body1').value.trim(),
          body2: document.getElementById('nl-craft-body2').value.trim(),
          ctaLabel: document.getElementById('nl-craft-ctaLabel').value.trim(),
          ctaUrl: document.getElementById('nl-craft-ctaUrl').value.trim(),
        },
        invitation: {
          enabled: document.getElementById('nl-invitation-enabled').checked,
          badge: document.getElementById('nl-inv-badge').value.trim(),
          title: document.getElementById('nl-inv-title').value.trim(),
          dates: document.getElementById('nl-inv-dates').value.trim(),
          location: document.getElementById('nl-inv-location').value.trim(),
          body: document.getElementById('nl-inv-body').value.trim(),
          ctaLabel: document.getElementById('nl-inv-ctaLabel').value.trim(),
          ctaUrl: document.getElementById('nl-inv-ctaUrl').value.trim(),
          note: document.getElementById('nl-inv-note').value.trim(),
        },
        footerNote: document.getElementById('nl-footerNote').value.trim(),
      },
    };
  }

  async function refreshNewsletterPreview() {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    const res = await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readNewsletterFields()),
    });
    const frame = document.getElementById('nl-preview-frame');
    if (frame) frame.srcdoc = res.html;
  }

  function scheduleNewsletterPreview() {
    clearTimeout(nlPreviewTimer);
    nlPreviewTimer = setTimeout(() => {
      refreshNewsletterPreview().catch(() => {});
    }, 280);
  }

  function renderNewsletterEditor() {
    const select = document.getElementById('nl-select');
    select.innerHTML = state.newsletters
      .map((n) => `<option value="${escapeHtml(n.id)}" ${n.id === state.selectedNewsletterId ? 'selected' : ''}>${escapeHtml(n.subject || n.id)}</option>`)
      .join('');

    const activeSubs = state.subscribers.filter((s) => s.status === 'active').length;
    document.getElementById('nl-active-sub-count').textContent = String(activeSubs);

    const nl = getSelectedNewsletter();
    if (!nl) return;

    const pill = document.getElementById('nl-status-pill');
    const isSent = nl.status === 'sent';
    pill.textContent = isSent ? `Envoyée (${nl.sentCount || 0} / sim ${nl.simulatedCount || 0})` : 'Brouillon';
    pill.className = `px-2.5 py-1 font-mono text-[10px] uppercase border ${
      isSent ? 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30' : 'border-amber-500/60 text-amber-300 bg-amber-950/30'
    }`;

    document.querySelectorAll('.nl-vp-btn').forEach((btn) => {
      const active = btn.dataset.nlViewport === state.nlViewport;
      btn.className = `nl-vp-btn px-2.5 py-1 border font-mono text-[10px] uppercase ${
        active ? 'border-primary text-primary-light' : 'border-titanium-slate text-muted-silver'
      }`;
    });
    const frame = document.getElementById('nl-preview-frame');
    if (frame) {
      frame.style.width = state.nlViewport === 'mobile' ? '375px' : '100%';
    }

    populateNewsletterFields(nl);
    refreshNewsletterPreview().catch(() => {});
  }

  /* ========================================================================
     GESTION DES ABONNÉS NEWSLETTER
     ======================================================================== */
  function renderSubscribers() {
    const term = state.subscriberSearch.trim().toLowerCase();
    const filtered = state.subscribers.filter((s) => {
      if (state.subscriberStatusFilter !== 'all' && s.status !== state.subscriberStatusFilter) return false;
      if (term && !s.email.toLowerCase().includes(term)) return false;
      return true;
    });

    const list = document.getElementById('list-subscribers');
    if (filtered.length === 0) {
      list.innerHTML = `<div class="bg-surface-container border border-titanium-slate p-8 text-center text-sm text-muted-silver">Aucun abonné enregistré pour le moment.</div>`;
      return;
    }

    list.innerHTML = filtered
      .map((s) => {
        const isActive = s.status === 'active';
        return `
          <div class="bg-surface-container border border-titanium-slate p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2.5">
                <span class="text-sm font-medium text-white">${escapeHtml(s.email)}</span>
                <span class="px-2 py-0.5 border font-mono text-[10px] uppercase ${
                  isActive ? 'border-emerald-500/60 text-emerald-300' : 'border-red-500/60 text-red-300'
                }">${isActive ? 'Actif' : 'Désinscrit'}</span>
              </div>
              <div class="text-xs text-muted-silver font-mono mt-1">
                Source : ${escapeHtml(s.source || '/')} • Inscrit le ${escapeHtml(formatDateFR(s.subscribedAt))}
              </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-xs uppercase js-toggle-subnl" data-id="${escapeHtml(s.id)}" data-status="${isActive ? 'unsubscribed' : 'active'}">
                ${isActive ? 'Désinscrire' : 'Réactiver'}
              </button>
              <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-del-subnl" data-id="${escapeHtml(s.id)}">
                <span class="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    list.querySelectorAll('.js-toggle-subnl').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/subscribers/${encodeURIComponent(btn.dataset.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: btn.dataset.status }),
        });
        await loadAll();
        showToast('Statut de l’abonné mis à jour.');
      });
    });

    list.querySelectorAll('.js-del-subnl').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement cet abonné ?')) return;
        await api(`/api/admin/subscribers/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Abonné supprimé.');
      });
    });
  }

  // Global event bindings
  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.activeTab = tab.dataset.tab;
      render();
    });
  });

  document.getElementById('btn-toggle-models-dropdown')?.addEventListener('click', () => {
    state.modelsDropdownOpen = !state.modelsDropdownOpen;
    renderSidebar();
  });

  document.getElementById('btn-nav-keys').addEventListener('click', () => {
    state.activeView = 'keys';
    render();
  });

  document.getElementById('btn-nav-submissions')?.addEventListener('click', () => {
    state.activeView = 'submissions';
    render();
  });

  document.getElementById('btn-nav-newsletters')?.addEventListener('click', () => {
    state.activeView = 'newsletters';
    render();
  });

  document.getElementById('btn-nav-subscribers')?.addEventListener('click', () => {
    state.activeView = 'subscribers';
    render();
  });

  // Submissions filters
  document.querySelectorAll('.sub-channel-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.subChannelFilter = btn.dataset.channel;
      renderSubmissions();
    });
  });

  document.getElementById('sub-status-filter')?.addEventListener('change', (e) => {
    state.subStatusFilter = e.target.value;
    renderSubmissions();
  });

  document.getElementById('sub-search-input')?.addEventListener('input', (e) => {
    state.subSearch = e.target.value;
    renderSubmissions();
  });

  // Subscribers filters & manual add
  document.getElementById('form-add-subscriber')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('sub-add-email');
    const email = input.value.trim();
    try {
      await api('/api/admin/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      input.value = '';
      await loadAll();
      showToast('Abonné ajouté.');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('subscriber-status-filter')?.addEventListener('change', (e) => {
    state.subscriberStatusFilter = e.target.value;
    renderSubscribers();
  });

  document.getElementById('subscriber-search-input')?.addEventListener('input', (e) => {
    state.subscriberSearch = e.target.value;
    renderSubscribers();
  });

  // Newsletter Editor bindings
  document.getElementById('nl-select')?.addEventListener('change', (e) => {
    state.selectedNewsletterId = e.target.value;
    renderNewsletterEditor();
  });

  document.getElementById('form-newsletter-editor')?.addEventListener('input', scheduleNewsletterPreview);
  document.getElementById('form-newsletter-editor')?.addEventListener('change', scheduleNewsletterPreview);

  document.querySelectorAll('.js-nl-upload').forEach((input) => {
    input.addEventListener('change', async () => {
      const f = input.files?.[0];
      if (!f) return;
      showToast('Upload de l’image en cours...');
      const res = await uploadFile(f, 'photo');
      const target = document.getElementById(input.dataset.target);
      if (target) target.value = res.src;
      scheduleNewsletterPreview();
      showToast('Image importée dans le modèle.');
    });
  });

  document.querySelectorAll('.nl-vp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.nlViewport = btn.dataset.nlViewport;
      renderNewsletterEditor();
    });
  });

  document.getElementById('btn-nl-new')?.addEventListener('click', async () => {
    const res = await api('/api/admin/newsletters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    state.selectedNewsletterId = res.newsletter.id;
    await loadAll(true);
    showToast('Nouvelle édition créée depuis le modèle Stitch.');
  });

  document.getElementById('btn-nl-duplicate')?.addEventListener('click', async () => {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    const res = await api('/api/admin/newsletters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceId: nl.id }),
    });
    state.selectedNewsletterId = res.newsletter.id;
    await loadAll(true);
    showToast('Édition dupliquée.');
  });

  document.getElementById('btn-nl-delete')?.addEventListener('click', async () => {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    if (!confirm(`Supprimer l'édition "${nl.subject}" ?`)) return;
    await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}`, { method: 'DELETE' });
    await loadAll(false);
    showToast('Édition supprimée.');
  });

  document.getElementById('btn-nl-save')?.addEventListener('click', async () => {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readNewsletterFields()),
    });
    await loadAll(true);
    showToast('Newsletter enregistrée.');
  });

  document.getElementById('btn-nl-test')?.addEventListener('click', async () => {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    // Save current edits first so the test reflects latest changes
    await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readNewsletterFields()),
    });
    const email = prompt('Adresse email de test :', state.mailStatus?.adminNotifyEmail || '');
    if (!email) return;
    const res = await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}/send-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    showToast(
      res.result?.status === 'sent'
        ? `Email de test envoyé à ${email}.`
        : `Test généré (${res.result?.status || 'simulé'}) pour ${email}.`
    );
  });

  document.getElementById('btn-nl-send')?.addEventListener('click', async () => {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    const activeCount = state.subscribers.filter((s) => s.status === 'active').length;
    if (activeCount === 0) {
      showToast('Aucun abonné actif à qui diffuser cette newsletter.', true);
      return;
    }
    if (!confirm(`Diffuser "${nl.subject}" à ${activeCount} abonné(s) actif(s) ?`)) return;

    await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readNewsletterFields()),
    });
    const res = await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}/send`, {
      method: 'POST',
    });
    await loadAll(true);
    const s = res.summary || {};
    showToast(
      s.sentCount > 0
        ? `Newsletter diffusée : ${s.sentCount}/${s.total} envoyé(s).`
        : `Diffusion simulée : ${s.simulatedCount || 0}/${s.total} (SMTP non configuré).`
    );
  });

  document.getElementById('btn-new-model').addEventListener('click', () => {
    openModal(
      'Nouveau modèle de véhicule',
      `
      <form id="modal-new-model-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Nom du modèle</label>
          <input id="nm-name" type="text" required placeholder="ex: RODIN SC410 LE MANS" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Catégorie</label>
          <select id="nm-category" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
            <option value="route">Route (Road)</option>
            <option value="piste">Piste (Track)</option>
          </select>
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Description courte</label>
          <input id="nm-subtitle" type="text" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            Créer en brouillon
          </button>
        </div>
      </form>
      `,
      (root) => {
        root.querySelector('#modal-new-model-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const res = await api('/api/admin/models', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: root.querySelector('#nm-name').value.trim(),
              category: root.querySelector('#nm-category').value,
              subtitle: root.querySelector('#nm-subtitle').value.trim(),
              status: 'draft',
            }),
          });
          closeModal();
          state.activeView = 'model';
          state.selectedModelId = res.model.id;
          state.activeTab = 'info';
          await loadAll(true);
          showToast('Modèle créé en brouillon.');
        });
      }
    );
  });

  document.getElementById('btn-toggle-model-status').addEventListener('click', async () => {
    const model = getSelectedModel();
    if (!model) return;
    const nextStatus = model.status === 'draft' ? 'published' : 'draft';
    await api(`/api/admin/models/${encodeURIComponent(model.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadAll();
    showToast(nextStatus === 'published' ? 'Modèle publié sur le portail.' : 'Modèle repassé en brouillon.');
  });

  document.getElementById('btn-delete-model').addEventListener('click', async () => {
    const model = getSelectedModel();
    if (!model) return;
    if (!confirm(`Supprimer le modèle "${model.name}" et toutes ses ressources ?`)) return;
    await api(`/api/admin/models/${encodeURIComponent(model.id)}`, { method: 'DELETE' });
    await loadAll(false);
    showToast('Modèle supprimé.');
  });

  document.getElementById('form-model-info').addEventListener('submit', async (e) => {
    e.preventDefault();
    const model = getSelectedModel();
    if (!model) return;
    await api(`/api/admin/models/${encodeURIComponent(model.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('field-name').value.trim(),
        category: document.getElementById('field-category').value,
        subtitle: document.getElementById('field-subtitle').value.trim(),
        summaryStats: document.getElementById('field-summaryStats').value.trim(),
        badge: document.getElementById('field-badge').value.trim(),
        heading: document.getElementById('field-heading').value.trim(),
        coverImage: document.getElementById('field-coverImage').value.trim(),
        pressKit: {
          tag: document.getElementById('field-kit-tag').value.trim(),
          meta: document.getElementById('field-kit-meta').value.trim(),
          title: document.getElementById('field-kit-title').value.trim(),
          desc: document.getElementById('field-kit-desc').value.trim(),
          filename: document.getElementById('field-kit-filename').value.trim(),
          weight: document.getElementById('field-kit-weight').value.trim(),
          fileUrl: document.getElementById('field-kit-fileUrl').value.trim(),
        },
      }),
    });
    await loadAll();
    showToast('Informations du modèle enregistrées.');
  });

  document.getElementById('upload-cover').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const res = await uploadFile(f, 'cover');
    document.getElementById('field-coverImage').value = res.src;
    document.getElementById('preview-cover').src = res.src;
    showToast('Couverture optimisée en WebP.');
  });

  document.getElementById('upload-kit-pdf').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const res = await uploadFile(f, 'pdf');
    document.getElementById('field-kit-fileUrl').value = res.fileUrl;
    document.getElementById('field-kit-filename').value = res.filename;
    document.getElementById('field-kit-weight').value = res.weight;
    showToast('Dossier PDF importé.');
  });

  document.getElementById('btn-add-photo').addEventListener('click', () => {
    const model = getSelectedModel();
    if (model) openPhotoModal(model);
  });

  document.getElementById('btn-add-video').addEventListener('click', () => {
    const model = getSelectedModel();
    if (model) openVideoModal(model);
  });

  document.getElementById('btn-add-telemetry').addEventListener('click', () => {
    const model = getSelectedModel();
    if (model) openTelemetryModal(model);
  });

  document.getElementById('form-add-key').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('key-code-input').value.trim().toUpperCase();
    const label = document.getElementById('key-label-input').value.trim();
    await api('/api/admin/keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, label }),
    });
    e.target.reset();
    await loadAll();
    showToast('Clé d’accréditation créée.');
  });

  document.getElementById('btn-open-password').addEventListener('click', () => {
    openModal(
      'Changer le mot de passe administrateur',
      `
      <form id="modal-pw-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Mot de passe actuel</label>
          <input id="pw-current" type="password" required class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase tracking-wider text-muted-silver mb-1">Nouveau mot de passe (min. 8 caractères)</label>
          <input id="pw-new" type="password" required minlength="8" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            Mettre à jour
          </button>
        </div>
      </form>
      `,
      (root) => {
        root.querySelector('#modal-pw-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await api('/api/admin/password', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                currentPassword: root.querySelector('#pw-current').value,
                newPassword: root.querySelector('#pw-new').value,
              }),
            });
            closeModal();
            showToast('Mot de passe mis à jour.');
          } catch (err) {
            showToast(err.message, true);
          }
        });
      }
    );
  });

  document.getElementById('btn-logout').addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.replace('press-admin-login.html');
  });

  // Boot
  (async () => {
    try {
      await api('/api/admin/me');
      await loadAll(false);
    } catch {
      window.location.replace('press-admin-login.html');
    }
  })();
})();
