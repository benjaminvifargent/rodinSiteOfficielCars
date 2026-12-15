/* ==========================================================================
   RODIN — Private Press & Media Admin Dashboard
   ========================================================================== */

(() => {
  const state = {
    models: [],
    pressKeys: [],
    selectedModelId: null,
    activeView: 'model', // 'model' | 'keys'
    activeTab: 'info', // 'info' | 'photos' | 'videos' | 'telemetry'
  };

  // DOM refs
  const sidebarModelsList = document.getElementById('sidebar-models-list');
  const keysCountBadge = document.getElementById('keys-count-badge');
  const viewModelEditor = document.getElementById('view-model-editor');
  const viewKeys = document.getElementById('view-keys');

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

  async function loadAll(preserveSelection = true) {
    const data = await api('/api/admin/press');
    state.models = data.models || [];
    state.pressKeys = data.pressKeys || [];
    if (!preserveSelection || !getSelectedModel()) {
      state.selectedModelId = state.models[0]?.id || null;
    }
    render();
  }

  function render() {
    renderSidebar();
    if (state.activeView === 'keys') {
      viewModelEditor.classList.add('hidden');
      viewKeys.classList.remove('hidden');
      renderKeys();
    } else {
      viewKeys.classList.add('hidden');
      const model = getSelectedModel();
      if (model) {
        viewModelEditor.classList.remove('hidden');
        renderModelEditor(model);
      } else {
        viewModelEditor.classList.add('hidden');
      }
    }
  }

  function renderSidebar() {
    keysCountBadge.textContent = String(state.pressKeys.filter((k) => k.active).length);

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

    const navKeysBtn = document.getElementById('btn-nav-keys');
    if (navKeysBtn) {
      navKeysBtn.classList.toggle('border-primary', state.activeView === 'keys');
      navKeysBtn.classList.toggle('bg-surface-high', state.activeView === 'keys');
    }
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
          <div class="flex items-center gap-2">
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

    list.querySelectorAll('.js-delete-key').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement cette clé d’accréditation ?')) return;
        await api(`/api/admin/keys/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Clé supprimée.');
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

  document.getElementById('btn-nav-keys').addEventListener('click', () => {
    state.activeView = 'keys';
    render();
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
