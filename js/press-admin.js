/* ==========================================================================
   RODIN — Private Press & Media Admin Dashboard
   ========================================================================== */

(() => {
  const VALID_VIEWS = new Set(['dashboard', 'models', 'model', 'keys', 'submissions', 'newsletters', 'subscribers', 'careers']);
  const requestedView = new URLSearchParams(window.location.search).get('view');
  const initialView = VALID_VIEWS.has(requestedView) ? requestedView : 'dashboard';

  const state = {
    models: [],
    pressKeys: [],
    submissions: [],
    subscribers: [],
    newsletters: [],
    careerJobs: [],
    configuratorStats: null,
    dashboardPeriod: 'all',
    mailStatus: null,
    selectedModelId: null,
    selectedNewsletterId: null,
    activeView: initialView, // 'dashboard' | 'models' | 'model' | 'keys' | 'submissions' | 'newsletters' | 'subscribers' | 'careers'
    activeTab: 'info', // 'info' | 'photos' | 'videos' | 'telemetry'
    modelTopicFilter: 'all',
    modelCategoryFilter: 'all',
    modelStatusFilter: 'all',
    modelSearch: '',
    subChannelFilter: 'all',
    subStatusFilter: 'all',
    subSearch: '',
    subscriberStatusFilter: 'all',
    subscriberSearch: '',
    careerTypeFilter: 'all',
    careerStatusFilter: 'all',
    careerSearch: '',
    nlViewport: 'desktop',
    editingPressKits: [],
  };

  // DOM refs
  const dashboardFavsBadge = document.getElementById('dashboard-favs-badge');
  const keysCountBadge = document.getElementById('keys-count-badge');
  const submissionsCountBadge = document.getElementById('submissions-count-badge');
  const newslettersCountBadge = document.getElementById('newsletters-count-badge');
  const subscribersCountBadge = document.getElementById('subscribers-count-badge');
  const careersCountBadge = document.getElementById('careers-count-badge');
  const viewDashboard = document.getElementById('view-dashboard');
  const viewModels = document.getElementById('view-models');
  const viewModelEditor = document.getElementById('view-model-editor');
  const viewKeys = document.getElementById('view-keys');
  const viewSubmissions = document.getElementById('view-submissions');
  const viewNewsletters = document.getElementById('view-newsletters');
  const viewSubscribers = document.getElementById('view-subscribers');
  const viewCareers = document.getElementById('view-careers');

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
      throw new Error('Session expired');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Server error (${res.status})`);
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
      pill.textContent = `SMTP Active (${state.mailStatus.host})`;
      pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-emerald-500/50 bg-emerald-950/30 font-mono text-[10px] uppercase text-emerald-300';
    } else {
      pill.textContent = 'SMTP Simulation';
      pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-amber-500/50 bg-amber-950/30 font-mono text-[10px] uppercase text-amber-300';
      pill.title = 'Configure SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS environment variables to enable live email delivery.';
    }
  }

  async function loadAll(preserveSelection = true) {
    const [pressData, subData, subscriberData, nlData, careersData, mailStatus, configuratorStats] = await Promise.all([
      api('/api/admin/press'),
      api('/api/admin/submissions'),
      api('/api/admin/subscribers'),
      api('/api/admin/newsletters'),
      api('/api/admin/careers'),
      api('/api/admin/mail-status'),
      api(`/api/admin/configurator/stats?period=${encodeURIComponent(state.dashboardPeriod)}`),
    ]);

    state.models = pressData.models || [];
    state.pressKeys = pressData.pressKeys || [];
    state.submissions = subData.submissions || [];
    state.subscribers = subscriberData.subscribers || [];
    state.newsletters = nlData.newsletters || [];
    state.careerJobs = careersData.jobs || [];
    state.mailStatus = mailStatus;
    state.configuratorStats = configuratorStats;

    if (!preserveSelection || !getSelectedModel()) {
      state.selectedModelId = state.models[0]?.id || null;
    }
    if (!preserveSelection || !getSelectedNewsletter()) {
      state.selectedNewsletterId = state.newsletters[0]?.id || null;
    }
    renderMailStatusPill();
    render();
  }

  async function loadConfiguratorStats() {
    state.configuratorStats = await api(
      `/api/admin/configurator/stats?period=${encodeURIComponent(state.dashboardPeriod)}`
    );
    renderSidebar();
    if (state.activeView === 'dashboard') {
      renderDashboard();
    }
  }

  function render() {
    renderSidebar();
    viewDashboard?.classList.add('hidden');
    viewModels?.classList.add('hidden');
    viewModelEditor.classList.add('hidden');
    viewKeys.classList.add('hidden');
    viewSubmissions?.classList.add('hidden');
    viewNewsletters?.classList.add('hidden');
    viewSubscribers?.classList.add('hidden');
    viewCareers?.classList.add('hidden');

    if (state.activeView === 'dashboard') {
      viewDashboard?.classList.remove('hidden');
      renderDashboard();
    } else if (state.activeView === 'models') {
      viewModels?.classList.remove('hidden');
      renderModelsList();
    } else if (state.activeView === 'keys') {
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
    } else if (state.activeView === 'careers') {
      viewCareers?.classList.remove('hidden');
      renderCareers();
    } else {
      const model = getSelectedModel();
      if (model) {
        viewModelEditor.classList.remove('hidden');
        renderModelEditor(model);
      }
    }
  }

  function renderSidebar() {
    if (dashboardFavsBadge) {
      dashboardFavsBadge.textContent = String(state.configuratorStats?.kpis?.activeFavoriteConfigs ?? 0);
    }
    const activeKeysCount = state.pressKeys.filter((k) => k.active).length;
    keysCountBadge.textContent = String(activeKeysCount);
    const modelsCountBadge = document.getElementById('models-count-badge');
    if (modelsCountBadge) {
      const pubModels = state.models.filter((m) => m.status !== 'draft').length;
      modelsCountBadge.textContent = `${pubModels}/${state.models.length}`;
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
    if (careersCountBadge) {
      const pubJobs = state.careerJobs.filter((j) => j.status === 'published').length;
      careersCountBadge.textContent = `${pubJobs}/${state.careerJobs.length}`;
    }

    const navMap = [
      ['btn-nav-dashboard', ['dashboard']],
      ['btn-nav-models', ['models', 'model']],
      ['btn-nav-keys', ['keys']],
      ['btn-nav-submissions', ['submissions']],
      ['btn-nav-newsletters', ['newsletters']],
      ['btn-nav-subscribers', ['subscribers']],
      ['btn-nav-careers', ['careers']],
    ];
    navMap.forEach(([id, activeViews]) => {
      const btn = document.getElementById(id);
      if (btn) {
        const isActive = activeViews.includes(state.activeView);
        btn.classList.toggle('border-primary', isActive);
        btn.classList.toggle('bg-surface-high', isActive);
      }
    });
  }

  function renderModelsList() {
    document.querySelectorAll('.model-topic-btn').forEach((btn) => {
      const active = btn.dataset.modelTopic === state.modelTopicFilter;
      btn.className = `model-topic-btn px-3 py-1.5 border font-mono text-[11px] uppercase whitespace-nowrap transition-colors ${
        active
          ? 'border-primary bg-surface-high text-primary-light'
          : 'border-titanium-slate bg-carbon-dark text-muted-silver hover:text-white'
      }`;
    });

    const listEl = document.getElementById('list-models');
    if (!listEl) return;

    const categoryLabels = { route: 'Road', piste: 'Track', corporate: 'Corporate' };
    const topicLabels = { product: 'Product', motorsport: 'Motorsport', corporate: 'Corporate' };
    const q = state.modelSearch.trim().toLowerCase();
    const canReorder =
      state.modelTopicFilter === 'all' &&
      state.modelCategoryFilter === 'all' &&
      state.modelStatusFilter === 'all' &&
      !q;

    const indexed = state.models.map((m, idx) => ({ model: m, idx }));
    const filtered = indexed.filter(({ model: m }) => {
      const topic = m.topic || 'product';
      if (state.modelTopicFilter !== 'all' && topic !== state.modelTopicFilter) return false;
      if (state.modelCategoryFilter !== 'all' && m.category !== state.modelCategoryFilter) return false;
      if (state.modelStatusFilter !== 'all' && (m.status || 'published') !== state.modelStatusFilter) return false;
      if (q) {
        const hay = `${m.name} ${m.id} ${m.subtitle || ''} ${m.badge || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="xl:col-span-2 bg-surface-container border border-dashed border-titanium-slate p-10 text-center text-sm text-muted-silver">No vehicle models match the current filters.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map(({ model: m, idx }) => {
        const isDraft = m.status === 'draft';
        const topicName = topicLabels[m.topic || 'product'] || 'Product';
        const catName = categoryLabels[m.category] || m.category || 'Road';
        const kitsCount = Array.isArray(m.pressKits) && m.pressKits.length > 0
          ? m.pressKits.length
          : m.pressKit && (m.pressKit.title || m.pressKit.fileUrl || m.pressKit.filename)
          ? 1
          : 0;
        const photosCount = (m.photos || []).length;
        const videosCount = (m.videos || []).length;
        const telemetryCount = (m.telemetry || []).length;

        const thumbHtml = m.coverImage
          ? `<img src="${escapeHtml(m.coverImage)}" alt="${escapeHtml(m.coverAlt || m.name)}" class="w-full sm:w-48 h-36 sm:h-auto object-cover bg-carbon-dark border-b sm:border-b-0 sm:border-r border-titanium-slate shrink-0" />`
          : `<div class="w-full sm:w-48 h-36 sm:h-auto bg-carbon-dark border-b sm:border-b-0 sm:border-r border-titanium-slate flex items-center justify-center text-muted-silver shrink-0"><span class="material-symbols-outlined text-3xl">directions_car</span></div>`;

        return `
          <article class="bg-surface-container border border-titanium-slate hover:border-primary/60 transition-colors flex flex-col sm:flex-row overflow-hidden">
            ${thumbHtml}
            <div class="flex-1 p-5 flex flex-col justify-between gap-4 min-w-0">
              <div class="space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-mono text-[10px] text-muted-silver border border-titanium-slate px-1.5 py-0.5">#${idx + 1}</span>
                    <span class="px-2 py-0.5 font-mono text-[10px] uppercase border ${
                      isDraft
                        ? 'border-amber-500/60 text-amber-300 bg-amber-950/30'
                        : 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30'
                    }">${isDraft ? 'Draft' : 'Published'}</span>
                    <span class="px-2 py-0.5 font-mono text-[10px] uppercase border border-primary/40 text-primary-light">${escapeHtml(topicName)}</span>
                    <span class="px-2 py-0.5 font-mono text-[10px] uppercase border border-titanium-slate text-muted-silver">${escapeHtml(catName)}</span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" class="p-1 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-move-model" data-idx="${idx}" data-dir="-1" ${!canReorder || idx === 0 ? 'disabled' : ''} title="${canReorder ? 'Move Up' : 'Clear filters to reorder'}">
                      <span class="material-symbols-outlined text-[15px]">keyboard_arrow_up</span>
                    </button>
                    <button type="button" class="p-1 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-move-model" data-idx="${idx}" data-dir="1" ${!canReorder || idx === state.models.length - 1 ? 'disabled' : ''} title="${canReorder ? 'Move Down' : 'Clear filters to reorder'}">
                      <span class="material-symbols-outlined text-[15px]">keyboard_arrow_down</span>
                    </button>
                  </div>
                </div>

                <div>
                  <button type="button" class="text-left group js-select-model" data-id="${escapeHtml(m.id)}">
                    <h2 class="text-lg font-bold text-white group-hover:text-primary-light transition-colors truncate">${escapeHtml(m.name)}</h2>
                  </button>
                </div>
              </div>

              <div class="space-y-3 pt-2 border-t border-titanium-slate/70">
                <div class="flex flex-wrap gap-3 font-mono text-[10px] uppercase text-muted-silver">
                  <span>${kitsCount} Press Kit${kitsCount === 1 ? '' : 's'}</span>
                  <span>•</span>
                  <span>${photosCount} Photo${photosCount === 1 ? '' : 's'}</span>
                  <span>•</span>
                  <span>${videosCount} Video${videosCount === 1 ? '' : 's'}</span>
                  <span>•</span>
                  <span>${telemetryCount} Telemetry</span>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" class="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-light text-black font-mono text-[11px] font-semibold uppercase transition-colors js-select-model" data-id="${escapeHtml(m.id)}">
                    <span class="material-symbols-outlined text-[15px]">edit</span>
                    Manage Assets
                  </button>

                  <div class="flex flex-wrap items-center gap-1.5">
                    <button type="button" class="px-2.5 py-1.5 border border-titanium-slate hover:border-primary text-[10px] font-mono uppercase text-muted-silver hover:text-white transition-colors js-toggle-model-card-status" data-id="${escapeHtml(m.id)}">
                      ${isDraft ? 'Publish' : 'Set Draft'}
                    </button>
                    <a href="press-media.html?model=${encodeURIComponent(m.id)}&preview=1" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1.5 border border-titanium-slate hover:border-primary text-[10px] font-mono uppercase text-primary-light transition-colors" title="Preview on Press Portal">
                      <span class="material-symbols-outlined text-[14px]">open_in_new</span>
                      View
                    </a>
                    <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 transition-colors js-delete-model-card" data-id="${escapeHtml(m.id)}" data-name="${escapeHtml(m.name)}" title="Delete model">
                      <span class="material-symbols-outlined text-[15px]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    listEl.querySelectorAll('.js-select-model').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeView = 'model';
        state.selectedModelId = btn.dataset.id;
        state.activeTab = 'info';
        render();
      });
    });

    listEl.querySelectorAll('.js-move-model').forEach((btn) => {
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
        showToast('Model order updated.');
      });
    });

    listEl.querySelectorAll('.js-toggle-model-card-status').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const model = state.models.find((m) => m.id === btn.dataset.id);
        if (!model) return;
        const nextStatus = model.status === 'draft' ? 'published' : 'draft';
        await api(`/api/admin/models/${encodeURIComponent(model.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        });
        await loadAll();
        showToast(nextStatus === 'published' ? 'Model published to the portal.' : 'Model moved back to draft.');
      });
    });

    listEl.querySelectorAll('.js-delete-model-card').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm(`Delete model "${btn.dataset.name}" and all its assets?`)) return;
        await api(`/api/admin/models/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll(false);
        showToast('Model deleted.');
      });
    });
  }

  function renderModelEditor(model) {
    const categoryLabels = { route: 'Road', piste: 'Track', corporate: 'Corporate' };
    const topicLabels = { product: 'Product', motorsport: 'Motorsport', corporate: 'Corporate' };
    document.getElementById('editor-model-title').textContent = model.name;
    document.getElementById('editor-model-id').textContent = `ID: ${model.id} • Topic: ${topicLabels[model.topic || 'product'] || 'Product'} • Category: ${categoryLabels[model.category] || model.category}`;

    const isDraft = model.status === 'draft';
    const pill = document.getElementById('editor-model-status-pill');
    pill.textContent = isDraft ? 'Draft' : 'Published';
    pill.className = `px-2.5 py-0.5 font-mono text-[10px] uppercase border ${
      isDraft ? 'border-amber-500/60 text-amber-300 bg-amber-950/30' : 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30'
    }`;

    const toggleBtn = document.getElementById('btn-toggle-model-status');
    toggleBtn.textContent = isDraft ? 'Publish Model' : 'Move to Draft';

    document.getElementById('btn-preview-model').href = `press-media.html?model=${encodeURIComponent(model.id)}&preview=1`;

    // Tab counts & active tab styles
    const kitsCount = Array.isArray(model.pressKits) && model.pressKits.length > 0
      ? model.pressKits.length
      : (model.pressKit && (model.pressKit.title || model.pressKit.fileUrl || model.pressKit.filename) ? 1 : 0);
    const tabPressKitsEl = document.getElementById('tab-count-presskits');
    if (tabPressKitsEl) tabPressKitsEl.textContent = String(kitsCount);
    document.getElementById('tab-count-photos').textContent = String((model.photos || []).length);
    document.getElementById('tab-count-videos').textContent = String((model.videos || []).length);
    document.getElementById('tab-count-telemetry').textContent = String((model.telemetry || []).length);

    document.querySelectorAll('.admin-tab').forEach((tab) => {
      const active = tab.dataset.tab === state.activeTab;
      tab.className = `admin-tab px-4 py-2 font-mono text-xs uppercase border transition-colors ${
        active
          ? 'border-primary bg-primary text-black font-semibold'
          : 'border-titanium-slate bg-surface-container text-muted-silver hover:text-white'
      }`;
    });

    document.querySelectorAll('.admin-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `panel-${state.activeTab}`);
    });

    // Populate Info & Press Kits fields
    document.getElementById('field-name').value = model.name || '';
    const topicEl = document.getElementById('field-topic');
    if (topicEl) topicEl.value = model.topic || 'product';
    document.getElementById('field-category').value = model.category || 'route';
    document.getElementById('field-subtitle').value = model.subtitle || '';
    document.getElementById('field-badge').value = model.badge || '';
    document.getElementById('field-coverImage').value = model.coverImage || '';
    document.getElementById('preview-cover').src = model.coverImage || '';

    const rawKits = Array.isArray(model.pressKits) && model.pressKits.length > 0
      ? model.pressKits
      : (model.pressKit && (model.pressKit.title || model.pressKit.fileUrl || model.pressKit.filename)
          ? [{ id: 'kit-1', ...model.pressKit }]
          : []);
    state.editingPressKits = rawKits.map((k, idx) => ({
      id: k.id || `kit-${idx + 1}`,
      title: k.title || '',
      desc: k.desc || '',
      filename: k.filename || '',
      fileUrl: k.fileUrl || '',
    }));
    renderAdminPressKits();

    renderPhotosList(model);
    renderVideosList(model);
    renderTelemetryList(model);
  }

  function syncPressKitsFromDom() {
    const container = document.getElementById('admin-presskits-list');
    if (!container) return;
    const cards = Array.from(container.querySelectorAll('.js-kit-card'));
    if (cards.length === 0) return;
    state.editingPressKits = cards.map((card, idx) => ({
      id: card.dataset.kitId || `kit-${idx + 1}`,
      title: card.querySelector('.js-kit-title').value.trim(),
      desc: card.querySelector('.js-kit-desc').value.trim(),
      filename: card.querySelector('.js-kit-filename').value.trim(),
      fileUrl: card.querySelector('.js-kit-fileUrl').value.trim(),
    }));
  }

  function renderAdminPressKits() {
    const container = document.getElementById('admin-presskits-list');
    if (!container) return;
    if (state.editingPressKits.length === 0) {
      container.innerHTML = `<div class="p-4 border border-dashed border-titanium-slate text-center text-xs text-muted-silver">No press kits yet. Click "Add Press Kit".</div>`;
      return;
    }

    container.innerHTML = state.editingPressKits
      .map(
        (kit, idx) => `
      <div class="js-kit-card bg-carbon-dark border border-titanium-slate p-4 space-y-4" data-kit-id="${escapeHtml(kit.id)}">
        <div class="flex items-center justify-between gap-2 border-b border-titanium-slate/70 pb-2">
          <span class="font-mono text-[11px] uppercase text-primary-light">
            Press Kit #${idx + 1}${idx === state.editingPressKits.length - 1 ? ' (Latest — shown first)' : ''}
          </span>
          <div class="flex items-center gap-1">
            <button type="button" class="p-1 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-kit-move" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move Up">
              <span class="material-symbols-outlined text-[14px]">keyboard_arrow_up</span>
            </button>
            <button type="button" class="p-1 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-kit-move" data-idx="${idx}" data-dir="1" ${idx === state.editingPressKits.length - 1 ? 'disabled' : ''} title="Move Down">
              <span class="material-symbols-outlined text-[14px]">keyboard_arrow_down</span>
            </button>
            <button type="button" class="p-1 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-kit-del" data-idx="${idx}" title="Delete">
              <span class="material-symbols-outlined text-[14px]">delete</span>
            </button>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="md:col-span-2">
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1.5">Press Kit Title</label>
            <input type="text" value="${escapeHtml(kit.title)}" class="js-kit-title w-full bg-surface-container border border-titanium-slate px-3.5 py-2 text-sm text-white focus:border-primary focus:ring-0" />
          </div>
          <div class="md:col-span-2">
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1.5">Description</label>
            <textarea rows="2" class="js-kit-desc w-full bg-surface-container border border-titanium-slate px-3.5 py-2 text-sm text-white focus:border-primary focus:ring-0">${escapeHtml(kit.desc)}</textarea>
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1.5">Download Filename</label>
            <input type="text" value="${escapeHtml(kit.filename)}" class="js-kit-filename w-full bg-surface-container border border-titanium-slate px-3.5 py-2 text-sm text-white focus:border-primary focus:ring-0" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1.5">PDF File (URL or Upload)</label>
            <div class="flex gap-2">
              <input type="text" value="${escapeHtml(kit.fileUrl)}" placeholder="uploads/files/..." class="js-kit-fileUrl flex-1 bg-surface-container border border-titanium-slate px-3 py-2 text-sm text-white focus:border-primary focus:ring-0" />
              <label class="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-surface-high hover:bg-primary hover:text-black text-xs font-mono uppercase cursor-pointer transition-colors whitespace-nowrap">
                <span class="material-symbols-outlined text-[15px]">upload_file</span>
                Upload PDF
                <input type="file" accept=".pdf,application/pdf" class="hidden js-kit-upload" />
              </label>
            </div>
          </div>
        </div>
      </div>
      `
      )
      .join('');

    container.querySelectorAll('.js-kit-move').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncPressKitsFromDom();
        const i = Number(btn.dataset.idx);
        const target = i + Number(btn.dataset.dir);
        if (target < 0 || target >= state.editingPressKits.length) return;
        [state.editingPressKits[i], state.editingPressKits[target]] = [state.editingPressKits[target], state.editingPressKits[i]];
        renderAdminPressKits();
      });
    });

    container.querySelectorAll('.js-kit-del').forEach((btn) => {
      btn.addEventListener('click', () => {
        syncPressKitsFromDom();
        state.editingPressKits.splice(Number(btn.dataset.idx), 1);
        renderAdminPressKits();
      });
    });

    container.querySelectorAll('.js-kit-upload').forEach((input) => {
      input.addEventListener('change', async () => {
        const f = input.files?.[0];
        if (!f) return;
        const card = input.closest('.js-kit-card');
        const res = await uploadFile(f, 'pdf');
        if (card) {
          card.querySelector('.js-kit-fileUrl').value = res.fileUrl;
          card.querySelector('.js-kit-filename').value = res.filename;
        }
        showToast('PDF press kit uploaded.');
      });
    });
  }

  function renderSectionItemControls(section, item, idx, total) {
    const isDraft = item.status === 'draft';
    return `
      <div class="flex items-center gap-1.5 flex-shrink-0">
        <button type="button" class="px-2 py-1 border text-[10px] font-mono uppercase js-toggle-item-status ${
          isDraft ? 'border-amber-500/50 text-amber-300' : 'border-emerald-500/50 text-emerald-300'
        }" data-section="${section}" data-id="${escapeHtml(item.id)}" data-status="${isDraft ? 'published' : 'draft'}">
          ${isDraft ? 'Draft' : 'Published'}
        </button>
        <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-move-item" data-section="${section}" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move Up">
          <span class="material-symbols-outlined text-[15px]">arrow_upward</span>
        </button>
        <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-move-item" data-section="${section}" data-idx="${idx}" data-dir="1" ${idx === total - 1 ? 'disabled' : ''} title="Move Down">
          <span class="material-symbols-outlined text-[15px]">arrow_downward</span>
        </button>
        <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-primary-light js-edit-item" data-section="${section}" data-id="${escapeHtml(item.id)}" title="Edit">
          <span class="material-symbols-outlined text-[15px]">edit</span>
        </button>
        <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-delete-item" data-section="${section}" data-id="${escapeHtml(item.id)}" title="Delete">
          <span class="material-symbols-outlined text-[15px]">delete</span>
        </button>
      </div>
    `;
  }

  function renderPhotosList(model) {
    const container = document.getElementById('list-photos');
    const items = model.photos || [];
    if (!items.length) {
      container.innerHTML = '<div class="bg-surface-container border border-titanium-slate p-6 text-sm text-muted-silver">No photos for this model yet.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (photo, idx) => `
        <div class="bg-surface-container border border-titanium-slate p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4 min-w-0">
            <img src="${escapeHtml(photo.src)}" alt="" class="w-24 h-16 object-cover bg-black border border-titanium-slate flex-shrink-0" />
            <div class="min-w-0">
              <div class="text-sm font-medium text-white truncate">${escapeHtml(photo.downloadName || photo.title || photo.src)}</div>
              <div class="font-mono text-[11px] text-muted-silver truncate">${escapeHtml(photo.src)}</div>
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
      container.innerHTML = '<div class="bg-surface-container border border-titanium-slate p-6 text-sm text-muted-silver">No videos for this model yet.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (vid, idx) => `
        <div class="bg-surface-container border border-titanium-slate p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4 min-w-0">
            <img src="${escapeHtml(vid.poster)}" alt="" class="w-24 h-16 object-cover bg-black border border-titanium-slate flex-shrink-0" />
            <div class="min-w-0">
              <div class="text-sm font-medium text-white truncate">${escapeHtml(vid.downloadName || vid.title || vid.src)}</div>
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
      container.innerHTML = '<div class="bg-surface-container border border-titanium-slate p-6 text-sm text-muted-silver">No telemetry sheets for this model yet.</div>';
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
              <div class="font-mono text-xs text-primary mt-0.5">${escapeHtml(row.format || '')}</div>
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
        showToast(status === 'published' ? 'Item published.' : 'Item moved to draft.');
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
        showToast('Order updated.');
      });
    });

    container.querySelectorAll('.js-delete-item').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this item?')) return;
        const { section, id } = btn.dataset;
        await api(`/api/admin/models/${encodeURIComponent(model.id)}/items/${section}/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        await loadAll();
        showToast('Item deleted.');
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
    let uploadedWeight = existing?.weight || '';
    openModal(
      isEdit ? 'Edit Photo' : 'Add HD Photo',
      `
      <form id="modal-photo-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Photo File (Auto WebP + original HD preserved)</label>
          <div class="flex gap-2">
            <input id="mp-src" type="text" required value="${escapeHtml(existing?.src || '')}" placeholder="uploads/previews/..." class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Upload
              <input id="mp-file" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
          <input id="mp-downloadSrc" type="hidden" value="${escapeHtml(existing?.downloadSrc || existing?.src || '')}" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Download Filename</label>
            <input id="mp-downloadName" type="text" value="${escapeHtml(existing?.downloadName || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Status</label>
            <select id="mp-status" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>Published</option>
              <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>Draft</option>
            </select>
          </div>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            ${isEdit ? 'Update' : 'Add'}
          </button>
        </div>
      </form>
      `,
      (root) => {
        const fileInput = root.querySelector('#mp-file');
        fileInput.addEventListener('change', async () => {
          const f = fileInput.files[0];
          if (!f) return;
          showToast('Uploading and generating WebP preview...');
          const res = await uploadFile(f, 'photo');
          root.querySelector('#mp-src').value = res.src;
          root.querySelector('#mp-downloadSrc').value = res.downloadSrc;
          uploadedWeight = res.weight || uploadedWeight;
          if (!root.querySelector('#mp-downloadName').value) {
            root.querySelector('#mp-downloadName').value = res.filename;
          }
          showToast('Photo optimised and uploaded.');
        });

        root.querySelector('#modal-photo-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const src = root.querySelector('#mp-src').value.trim();
          const downloadSrc = root.querySelector('#mp-downloadSrc').value.trim() || src;
          const downloadName = root.querySelector('#mp-downloadName').value.trim() || existing?.downloadName || src.split('/').pop() || 'Rodin_Press_Photo.jpg';
          const fallbackTitle = existing?.title || downloadName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          const extType = (downloadName.split('.').pop() || 'JPG').toUpperCase();
          const type = existing?.type || extType;
          const weight = uploadedWeight || existing?.weight || '';
          const meta = weight ? `${weight} • ${type}` : (existing?.meta || type);
          const payload = {
            src,
            downloadSrc,
            title: fallbackTitle,
            alt: existing?.alt || fallbackTitle,
            type,
            weight,
            meta,
            downloadName,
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
          showToast(isEdit ? 'Photo updated.' : 'Photo added.');
        });
      }
    );
  }

  function openVideoModal(model, existing = null) {
    const isEdit = Boolean(existing);
    openModal(
      isEdit ? 'Edit Video' : 'Add 4K Video',
      `
      <form id="modal-video-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Video File (Server upload or external 4K URL)</label>
          <div class="flex gap-2">
            <input id="mv-src" type="text" required value="${escapeHtml(existing?.src || '')}" placeholder="uploads/files/... or https://..." class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Upload
              <input id="mv-file" type="file" accept="video/*" class="hidden" />
            </label>
          </div>
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Poster Image (Thumbnail)</label>
          <div class="flex gap-2">
            <input id="mv-poster" type="text" required value="${escapeHtml(existing?.poster || '')}" class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Upload
              <input id="mv-poster-file" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Download Filename</label>
            <input id="mv-downloadName" type="text" value="${escapeHtml(existing?.downloadName || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Status</label>
            <select id="mv-status" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>Published</option>
              <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>Draft</option>
            </select>
          </div>
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            ${isEdit ? 'Update' : 'Add'}
          </button>
        </div>
      </form>
      `,
      (root) => {
        const videoInput = root.querySelector('#mv-file');
        videoInput.addEventListener('change', async () => {
          const f = videoInput.files[0];
          if (!f) return;
          showToast('Uploading video...');
          const res = await uploadFile(f, 'video');
          root.querySelector('#mv-src').value = res.fileUrl;
          if (!root.querySelector('#mv-downloadName').value) {
            root.querySelector('#mv-downloadName').value = res.filename;
          }
          showToast('Video uploaded.');
        });

        const posterInput = root.querySelector('#mv-poster-file');
        posterInput.addEventListener('change', async () => {
          const f = posterInput.files[0];
          if (!f) return;
          const res = await uploadFile(f, 'poster');
          root.querySelector('#mv-poster').value = res.src;
          showToast('Poster uploaded.');
        });

        root.querySelector('#modal-video-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const src = root.querySelector('#mv-src').value.trim();
          const downloadName = root.querySelector('#mv-downloadName').value.trim() || existing?.downloadName || src.split('/').pop() || 'Rodin_Video_4K.mp4';
          const fallbackTitle = existing?.title || downloadName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          const payload = {
            title: fallbackTitle,
            src,
            poster: root.querySelector('#mv-poster').value.trim(),
            duration: existing?.duration || '',
            meta: existing?.meta || '',
            downloadName,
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
          showToast(isEdit ? 'Video updated.' : 'Video added.');
        });
      }
    );
  }

  function openTelemetryModal(model, existing = null) {
    const isEdit = Boolean(existing);
    openModal(
      isEdit ? 'Edit Telemetry Sheet' : 'Add Telemetry Sheet',
      `
      <form id="modal-tel-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Document</label>
          <input id="mt-doc" type="text" required value="${escapeHtml(existing?.doc || '')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Material Icon</label>
          <select id="mt-icon" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
            <option value="description" ${existing?.icon === 'description' ? 'selected' : ''}>description (Document)</option>
            <option value="speed" ${existing?.icon === 'speed' ? 'selected' : ''}>speed (Telemetry)</option>
            <option value="air" ${existing?.icon === 'air' ? 'selected' : ''}>air (Aero)</option>
            <option value="engineering" ${existing?.icon === 'engineering' ? 'selected' : ''}>engineering (Engineering)</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Format &amp; Size</label>
            <input id="mt-format" type="text" value="${escapeHtml(existing?.format || 'PDF • 5 MB')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Status</label>
            <select id="mt-status" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>Published</option>
              <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>Draft</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">PDF / CSV File</label>
          <div class="flex gap-2">
            <input id="mt-fileUrl" type="text" value="${escapeHtml(existing?.fileUrl || '')}" placeholder="uploads/files/..." class="flex-1 bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <label class="px-3 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase cursor-pointer">
              Upload
              <input id="mt-file-upload" type="file" accept=".pdf,.csv,.xlsx,.zip" class="hidden" />
            </label>
          </div>
          <input id="mt-file" type="hidden" value="${escapeHtml(existing?.file || '')}" />
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            ${isEdit ? 'Update' : 'Add'}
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
          showToast('Telemetry file uploaded.');
        });

        root.querySelector('#modal-tel-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            doc: root.querySelector('#mt-doc').value.trim(),
            val: existing?.val || '',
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
          showToast(isEdit ? 'Sheet updated.' : 'Sheet added.');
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
              }">${k.active ? 'Active' : 'Revoked'}</span>
            </div>
            <p class="text-sm text-muted-silver mt-1">${escapeHtml(k.label)}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${k.active ? `
            <button type="button" class="inline-flex items-center gap-1 px-3 py-1.5 border border-primary/60 text-primary-light hover:bg-primary hover:text-black font-mono text-xs uppercase transition-colors js-send-key-email" data-code="${escapeHtml(k.code)}" data-label="${escapeHtml(k.label)}">
              <span class="material-symbols-outlined text-[14px]">mail</span>
              Send by Email
            </button>` : ''}
            <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-xs uppercase js-toggle-key" data-id="${escapeHtml(k.id)}" data-active="${!k.active}">
              ${k.active ? 'Revoke' : 'Activate'}
            </button>
            <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-delete-key" data-id="${escapeHtml(k.id)}" title="Delete">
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
        showToast('Key status updated.');
      });
    });

    list.querySelectorAll('.js-send-key-email').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPressTokenModal({
          tokenCode: btn.dataset.code,
          scopeLabel: btn.dataset.label || 'Full Master 8K + Press Kits',
        });
      });
    });

    list.querySelectorAll('.js-delete-key').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Permanently delete this accreditation key?')) return;
        await api(`/api/admin/keys/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Key deleted.');
      });
    });
  }

  /* ========================================================================
     SEND CONFIDENTIAL ACCESS & PRESS TOKEN KEYS
     ======================================================================== */
  function openPressTokenModal(defaults = {}) {
    const activeKeys = state.pressKeys.filter((k) => k.active);
    const defaultToken = defaults.tokenCode || activeKeys[0]?.code || 'RODIN2025';
    const keyOptions = activeKeys.length > 0
      ? activeKeys
          .map((k) => `<option value="${escapeHtml(k.code)}" ${k.code === defaultToken ? 'selected' : ''}>${escapeHtml(k.code)} — ${escapeHtml(k.label)}</option>`)
          .join('')
      : `<option value="${escapeHtml(defaultToken)}">${escapeHtml(defaultToken)}</option>`;

    const scopeModels = state.models || [];
    const scopeItemTypes = [
      { id: 'press-kit', label: 'Press Kit PDF' },
      { id: 'photos', label: 'HD Photos' },
      { id: 'videos', label: 'Videos & Audio' },
      { id: 'telemetry', label: 'Telemetry Sheets' },
    ];
    const validityHourPresets = [
      '6 hours',
      '12 hours',
      '24 hours',
      '48 hours',
      '72 hours',
      '96 hours',
      '168 hours (7 days)',
      '720 hours (30 days)',
    ];
    const defaultValidity = defaults.validity || '72 hours';
    const presetMatched = validityHourPresets.includes(defaultValidity);
    const defaultFutureIso = (() => {
      const d = new Date(Date.now() + 72 * 3600 * 1000);
      d.setMinutes(0, 0, 0);
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    })();

    openModal(
      'Send Confidential Access & Token Key',
      `
      <form id="modal-press-token-form" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Journalist / Recipient Name</label>
            <input id="pt-name" type="text" required value="${escapeHtml(defaults.recipientName || '')}" placeholder="e.g. Mr. James Thornton" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Journalist Email *</label>
            <input id="pt-email" type="email" required value="${escapeHtml(defaults.recipientEmail || '')}" placeholder="journalist@media.com" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Press Token Key</label>
            <select id="pt-token" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">${keyOptions}</select>
          </div>
          <div id="pt-scope">
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Accredited Scope</label>
            <button type="button" id="pt-scope-toggle" class="w-full bg-carbon-dark border border-titanium-slate hover:border-primary px-3 py-2 text-sm text-white flex items-center justify-between gap-2 text-left">
              <span id="pt-scope-summary" class="truncate">All Models &amp; Items</span>
              <span id="pt-scope-chevron" class="material-symbols-outlined text-[18px] text-muted-silver flex-shrink-0 transition-transform">expand_more</span>
            </button>
            <div id="pt-scope-menu" class="hidden mt-1.5 bg-carbon-dark border border-primary/50 p-3 space-y-3 max-h-60 overflow-y-auto">
              <div>
                <div class="font-mono text-[10px] uppercase text-primary mb-1.5">Vehicles &amp; Topics</div>
                <div class="space-y-1.5">
                  ${scopeModels
                    .map(
                      (m) => `
                      <label class="flex items-center gap-2 text-xs text-white cursor-pointer select-none">
                        <input type="checkbox" class="js-pt-scope-model accent-[#A28D5B]" value="${escapeHtml(m.name)}" checked />
                        <span class="truncate">${escapeHtml(m.name)}</span>
                      </label>`
                    )
                    .join('')}
                </div>
              </div>
              <div class="border-t border-titanium-slate/60 pt-2.5">
                <div class="font-mono text-[10px] uppercase text-primary mb-1.5">Accessible Items</div>
                <div class="space-y-1.5">
                  ${scopeItemTypes
                    .map(
                      (it) => `
                      <label class="flex items-center gap-2 text-xs text-white cursor-pointer select-none">
                        <input type="checkbox" class="js-pt-scope-item accent-[#A28D5B]" value="${escapeHtml(it.label)}" checked />
                        <span>${escapeHtml(it.label)}</span>
                      </label>`
                    )
                    .join('')}
                </div>
              </div>
            </div>
          </div>
          <div id="pt-validity" class="space-y-1.5">
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Validity</label>
            <select id="pt-validity-select" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              ${validityHourPresets
                .map((p) => `<option value="${escapeHtml(p)}" ${(presetMatched ? p === defaultValidity : false) ? 'selected' : ''}>${escapeHtml(p)}</option>`)
                .join('')}
              <option value="No expiration">No expiration (until revoked)</option>
              <option value="__custom_datetime__" ${!presetMatched ? 'selected' : ''}>Custom date &amp; time...</option>
            </select>
            <input id="pt-validity-datetime" type="datetime-local" value="${escapeHtml(defaultFutureIso)}" class="${presetMatched ? 'hidden ' : ''}w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button type="button" id="pt-btn-preview" class="px-4 py-2 border border-titanium-slate hover:border-primary text-xs font-mono uppercase text-primary-light">
            Preview Email
          </button>
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            Send Token Email
          </button>
        </div>
        <div id="pt-preview-wrap" class="hidden border border-titanium-slate bg-black">
          <iframe id="pt-preview-frame" title="Token Email Preview" class="w-full h-[380px] bg-[#050505]"></iframe>
        </div>
      </form>
      `,
      (root) => {
        const scopeToggle = root.querySelector('#pt-scope-toggle');
        const scopeMenu = root.querySelector('#pt-scope-menu');
        const scopeChevron = root.querySelector('#pt-scope-chevron');
        const scopeSummaryEl = root.querySelector('#pt-scope-summary');
        const validitySelect = root.querySelector('#pt-validity-select');
        const validityDatetime = root.querySelector('#pt-validity-datetime');

        const getScopeSelection = () => {
          const modelBoxes = Array.from(root.querySelectorAll('.js-pt-scope-model'));
          const itemBoxes = Array.from(root.querySelectorAll('.js-pt-scope-item'));
          const selectedModels = modelBoxes.filter((cb) => cb.checked).map((cb) => cb.value);
          const selectedItems = itemBoxes.filter((cb) => cb.checked).map((cb) => cb.value);
          return { modelBoxes, itemBoxes, selectedModels, selectedItems };
        };

        const computeScopeLabel = () => {
          const { modelBoxes, itemBoxes, selectedModels, selectedItems } = getScopeSelection();
          const allModelsChecked = modelBoxes.length > 0 && selectedModels.length === modelBoxes.length;
          const allItemsChecked = itemBoxes.length > 0 && selectedItems.length === itemBoxes.length;

          const modelsText = allModelsChecked
            ? 'All Models'
            : selectedModels.length > 0
              ? selectedModels.join(', ')
              : 'No Model Selected';
          const itemsText = allItemsChecked
            ? 'Full Master 8K + Press Kits'
            : selectedItems.length > 0
              ? selectedItems.join(', ')
              : 'No Item Selected';

          scopeSummaryEl.textContent = allModelsChecked && allItemsChecked
            ? 'All Models & Items'
            : `${selectedModels.length} model(s) · ${selectedItems.length} item(s)`;

          return `${modelsText} — ${itemsText}`;
        };

        computeScopeLabel();

        scopeToggle.addEventListener('click', () => {
          const opening = scopeMenu.classList.toggle('hidden') === false;
          scopeChevron.style.transform = opening ? 'rotate(180deg)' : '';
        });

        root.querySelectorAll('.js-pt-scope-model, .js-pt-scope-item').forEach((cb) => {
          cb.addEventListener('change', computeScopeLabel);
        });

        validitySelect.addEventListener('change', () => {
          const isCustom = validitySelect.value === '__custom_datetime__';
          validityDatetime.classList.toggle('hidden', !isCustom);
        });

        const getValidityLabel = () => {
          if (validitySelect.value !== '__custom_datetime__') {
            return validitySelect.value;
          }
          const raw = validityDatetime.value;
          if (!raw) return '72 hours';
          const dt = new Date(raw);
          if (Number.isNaN(dt.getTime())) return raw.replace('T', ' ');
          const pad = (n) => String(n).padStart(2, '0');
          return `Until ${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
        };

        const getExpiresAtIso = () => {
          if (validitySelect.value === 'No expiration') {
            return null;
          }
          if (validitySelect.value === '__custom_datetime__') {
            const raw = validityDatetime.value;
            if (!raw) return null;
            const dt = new Date(raw);
            return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
          }
          const match = String(validitySelect.value).match(/^(\d+)\s*hours?/i);
          if (match) {
            return new Date(Date.now() + Number(match[1]) * 3600 * 1000).toISOString();
          }
          return null;
        };

        const readPayload = () => ({
          recipientName: root.querySelector('#pt-name').value.trim(),
          recipientEmail: root.querySelector('#pt-email').value.trim(),
          tokenCode: root.querySelector('#pt-token').value,
          scopeLabel: computeScopeLabel(),
          validity: getValidityLabel(),
          expiresAt: getExpiresAtIso(),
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
              ? `Token access sent to ${res.result.to}.`
              : `Token email generated (${st || 'simulated'}) for ${res.result?.to || ''}.`
          );
        });
      }
    );
  }

  /* ========================================================================
     RECEIVED SUBMISSIONS (SITE, MEDIA & CAREERS)
     ======================================================================== */
  const STATUS_LABELS = {
    new: { label: 'New', cls: 'border-primary text-primary-light bg-primary/10' },
    in_progress: { label: 'In Progress', cls: 'border-amber-500/60 text-amber-300 bg-amber-950/30' },
    handled: { label: 'Handled', cls: 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30' },
    archived: { label: 'Archived', cls: 'border-titanium-slate text-muted-silver bg-carbon-dark' },
  };

  const CHANNEL_LABELS = {
    site: { label: 'Site', cls: 'border-sky-500/40 text-sky-300' },
    media: { label: 'Media', cls: 'border-primary/60 text-primary-light' },
    careers: { label: 'Careers', cls: 'border-purple-500/50 text-purple-300' },
  };

  function formatDateFR(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return iso;
    }
  }

  function renderSubmissions() {
    document.querySelectorAll('.sub-channel-btn').forEach((btn) => {
      const active = btn.dataset.channel === state.subChannelFilter;
      btn.className = `sub-channel-btn px-3 py-1.5 border font-mono text-[11px] uppercase ${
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
      list.innerHTML = `<div class="bg-surface-container border border-titanium-slate p-8 text-center text-sm text-muted-silver">No submissions match these filters.</div>`;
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
                ${escapeHtml(s.fullName || 'Unnamed')} <span class="text-muted-silver font-normal">— ${escapeHtml(s.email || 'No email')}</span>
              </div>
              <div class="text-xs text-muted-silver truncate">
                ${escapeHtml(subtitle)}${mailBadges ? ` • <span class="font-mono text-[10px]">${escapeHtml(mailBadges)}</span>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <button type="button" class="px-3.5 py-2 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase transition-colors js-open-sub" data-id="${escapeHtml(s.id)}">
                Open &amp; Emails
              </button>
              <button type="button" class="p-2 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-del-sub" data-id="${escapeHtml(s.id)}" title="Delete">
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
        if (!confirm('Permanently delete this submission?')) return;
        await api(`/api/admin/submissions/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Submission deleted.');
      });
    });
  }

  function openSubmissionDetailModal(sub) {
    const phone = sub.phone ? [sub.countryCode, sub.phone].filter(Boolean).join(' ') : '—';
    const attachmentsHtml = Array.isArray(sub.attachments) && sub.attachments.length > 0
      ? `<div>
           <span class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Attachments</span>
           <div class="flex flex-wrap gap-2">
             ${sub.attachments.map((a) => `<a href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 border border-primary/50 text-primary-light text-xs font-mono hover:bg-primary hover:text-black">${escapeHtml(a.filename)} (${escapeHtml(a.weight || '')})</a>`).join('')}
           </div>
         </div>`
      : '';

    openModal(
      `Enquiry ${sub.reference}`,
      `
      <div class="space-y-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-carbon-dark border border-titanium-slate p-4 text-xs">
          <div><span class="text-muted-silver block uppercase text-[10px]">Applicant / Contact</span><strong class="text-white text-sm">${escapeHtml(sub.fullName)}</strong></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Email</span><a href="mailto:${escapeHtml(sub.email || '')}" class="text-primary-light underline">${escapeHtml(sub.email || '—')}</a></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Phone</span><span class="text-white font-mono">${escapeHtml(phone)}</span></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Channel / Source</span><span class="text-white">${escapeHtml(sub.contactMode || '—')} (${escapeHtml(sub.source || '')})</span></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Reason / Role</span><span class="text-primary-light">${escapeHtml(sub.reason || sub.role || '—')}</span></div>
          <div><span class="text-muted-silver block uppercase text-[10px]">Media / Circuit</span><span class="text-white">${escapeHtml(sub.publication || sub.circuit || '—')}</span></div>
        </div>

        <div class="bg-carbon-dark border border-titanium-slate p-4">
          <span class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Message</span>
          <p class="text-sm text-white whitespace-pre-wrap leading-relaxed">${escapeHtml(sub.message || 'No message.')}</p>
        </div>

        ${attachmentsHtml}

        <form id="sub-update-form" class="bg-carbon-dark border border-titanium-slate p-4 space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Follow-up Status</label>
              <select id="sub-modal-status" class="w-full bg-surface-container border border-titanium-slate px-3 py-2 text-sm text-white">
                <option value="new" ${sub.status === 'new' ? 'selected' : ''}>New</option>
                <option value="in_progress" ${sub.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
                <option value="handled" ${sub.status === 'handled' ? 'selected' : ''}>Handled</option>
                <option value="archived" ${sub.status === 'archived' ? 'selected' : ''}>Archived</option>
              </select>
            </div>
            <div class="flex items-end justify-end">
              <button type="submit" class="px-5 py-2 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
                Save Follow-up
              </button>
            </div>
          </div>
          <div>
            <label class="block font-mono text-[10px] uppercase text-muted-silver mb-1">Internal Notes</label>
            <textarea id="sub-modal-notes" rows="2" class="w-full bg-surface-container border border-titanium-slate px-3 py-2 text-sm text-white" placeholder="RODIN team notes...">${escapeHtml(sub.notes || '')}</textarea>
          </div>
        </form>

        <div class="border-t border-titanium-slate pt-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono text-[11px] uppercase text-primary">Generated Emails</span>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-[11px] uppercase js-sub-preview" data-kind="client">
                Preview Client Email
              </button>
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-[11px] uppercase js-sub-preview" data-kind="admin">
                Preview Admin Email
              </button>
              ${sub.channel === 'media' && sub.email ? `
              <button type="button" id="sub-send-token-btn" class="px-3 py-1.5 bg-primary/20 border border-primary text-primary-light hover:bg-primary hover:text-black font-mono text-[11px] uppercase">
                Send Token Key
              </button>` : ''}
            </div>
          </div>
          <div id="sub-email-preview-wrap" class="hidden border border-titanium-slate bg-black">
            <iframe id="sub-email-preview-frame" title="Stitch Email Preview" class="w-full h-[420px] bg-[#080808]"></iframe>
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
          showToast('Follow-up updated.');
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
              scopeLabel: sub.publication ? `${sub.publication} — Full Master 8K + Press Kits` : 'Full Master 8K + Press Kits',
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
    pill.textContent = isSent ? `Sent (${nl.sentCount || 0} / sim ${nl.simulatedCount || 0})` : 'Draft';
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
      list.innerHTML = `<div class="bg-surface-container border border-titanium-slate p-8 text-center text-sm text-muted-silver">No subscribers recorded yet.</div>`;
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
                }">${isActive ? 'Active' : 'Unsubscribed'}</span>
              </div>
              <div class="text-xs text-muted-silver font-mono mt-1">
                Source: ${escapeHtml(s.source || '/')} • Subscribed on ${escapeHtml(formatDateFR(s.subscribedAt))}
              </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-xs uppercase js-toggle-subnl" data-id="${escapeHtml(s.id)}" data-status="${isActive ? 'unsubscribed' : 'active'}">
                ${isActive ? 'Unsubscribe' : 'Reactivate'}
              </button>
              <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-del-subnl" data-id="${escapeHtml(s.id)}" title="Delete">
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
        showToast('Subscriber status updated.');
      });
    });

    list.querySelectorAll('.js-del-subnl').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Permanently delete this subscriber?')) return;
        await api(`/api/admin/subscribers/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Subscriber deleted.');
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

  document.getElementById('btn-nav-dashboard')?.addEventListener('click', () => {
    state.activeView = 'dashboard';
    render();
  });

  document.getElementById('btn-nav-models')?.addEventListener('click', () => {
    state.activeView = 'models';
    render();
  });

  document.getElementById('btn-back-to-models')?.addEventListener('click', () => {
    state.activeView = 'models';
    render();
  });

  document.querySelectorAll('.model-topic-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.modelTopicFilter = btn.dataset.modelTopic || 'all';
      renderModelsList();
    });
  });

  document.getElementById('model-category-filter')?.addEventListener('change', (e) => {
    state.modelCategoryFilter = e.target.value;
    renderModelsList();
  });

  document.getElementById('model-status-filter')?.addEventListener('change', (e) => {
    state.modelStatusFilter = e.target.value;
    renderModelsList();
  });

  document.getElementById('model-search-input')?.addEventListener('input', (e) => {
    state.modelSearch = e.target.value;
    renderModelsList();
  });

  document.querySelectorAll('.dash-period-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextPeriod = btn.dataset.dashPeriod || 'all';
      if (nextPeriod === state.dashboardPeriod) return;
      state.dashboardPeriod = nextPeriod;
      try {
        await loadConfiguratorStats();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  document.getElementById('btn-dash-refresh')?.addEventListener('click', async () => {
    try {
      await loadAll(true);
      showToast('Dashboard refreshed.');
    } catch (err) {
      showToast(err.message, true);
    }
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

  document.getElementById('btn-nav-careers')?.addEventListener('click', () => {
    state.activeView = 'careers';
    render();
  });

  /* ========================================================================
     DASHBOARD OVERVIEW & SC410 CONFIGURATOR ANALYTICS
     ======================================================================== */
  function formatShortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function renderDashboardKpis(stats) {
    const kpiEl = document.getElementById('dash-kpis');
    if (!kpiEl) return;
    const k = stats.kpis || {};
    const topFav = stats.topFavoriteColors?.[0] || null;
    const topFavBadge = topFav
      ? `<span class="inline-flex items-center gap-2">
           <span class="w-3.5 h-3.5 border border-white/20 shrink-0" style="background:${escapeHtml(topFav.hex)}"></span>
           <span class="truncate">${escapeHtml(topFav.displayName)}</span>
         </span>`
      : '<span class="text-muted-silver">No data yet</span>';

    const cards = [
      {
        label: 'People with Favourites',
        value: String(k.uniqueFavVisitorsActive ?? 0),
        sub: `${k.uniqueFavVisitorsEver ?? 0} all-time visitors • avg ${k.avgConfigsPerFavVisitor ?? 0} configs`,
        icon: 'person_heart',
      },
      {
        label: 'Saved Configurations',
        value: String(k.activeFavoriteConfigs ?? 0),
        sub: `${k.favAddEvents ?? 0} additions in selected period`,
        icon: 'favorite',
      },
      {
        label: 'Total Shares & Exports',
        value: String(k.totalShares ?? 0),
        sub: `${k.linkShares ?? 0} links/selections • ${k.imageExports ?? 0} image exports`,
        icon: 'share',
      },
      {
        label: '#1 Favourited Colour',
        valueHtml: topFavBadge,
        sub: topFav ? `${topFav.code} • ${topFav.count} active (${topFav.pct}%)` : `${stats.catalogCount || 126} colours in SC410 chart`,
        icon: 'palette',
      },
    ];

    kpiEl.innerHTML = cards
      .map(
        (c) => `
        <div class="bg-surface-container border border-titanium-slate p-5 flex flex-col justify-between gap-3">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-[10px] uppercase text-primary">${escapeHtml(c.label)}</span>
            <span class="material-symbols-outlined text-[18px] text-primary/80">${escapeHtml(c.icon)}</span>
          </div>
          <div class="text-2xl font-bold text-white leading-tight min-w-0">
            ${c.valueHtml || escapeHtml(c.value)}
          </div>
          <div class="font-mono text-[11px] text-muted-silver">${escapeHtml(c.sub)}</div>
        </div>
      `
      )
      .join('');
  }

  function renderDashboardColorList(containerId, items, mode) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!items || items.length === 0) {
      el.innerHTML = `<div class="p-6 border border-dashed border-titanium-slate text-center text-xs text-muted-silver">No ${mode === 'fav' ? 'favourites' : 'shares'} recorded yet.</div>`;
      return;
    }
    const top = items.slice(0, 10);
    const maxCount = Math.max(1, ...top.map((x) => x.count));

    el.innerHTML = top
      .map((item, idx) => {
        const widthPct = Math.max(4, Math.round((item.count / maxCount) * 100));
        const subText =
          mode === 'fav'
            ? `${item.code} • ${item.metal ? 'Metallic' : 'Solid'} • ${item.familyLabel}`
            : `${item.code} • ${item.linkCount} link${item.linkCount > 1 ? 's' : ''} / ${item.imageCount} export${item.imageCount > 1 ? 's' : ''}`;
        const rightStat =
          mode === 'fav'
            ? `${item.count} <span class="text-muted-silver">(${item.pct}%)</span>`
            : `${item.count}`;
        return `
          <div class="bg-carbon-dark border border-titanium-slate/80 p-3 space-y-2">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <span class="font-mono text-[10px] text-muted-silver w-5 shrink-0">#${idx + 1}</span>
                <span class="w-6 h-6 border border-white/20 shrink-0" style="background:${escapeHtml(item.hex)}" title="${escapeHtml(item.hex)}"></span>
                <div class="min-w-0">
                  <div class="text-sm font-medium text-white truncate">${escapeHtml(item.displayName)}</div>
                  <div class="font-mono text-[10px] text-muted-silver truncate">${escapeHtml(subText)}</div>
                </div>
              </div>
              <div class="font-mono text-xs text-primary-light shrink-0">${rightStat}</div>
            </div>
            <div class="h-1 bg-surface-high overflow-hidden">
              <div class="h-full bg-primary" style="width:${widthPct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderDashboardTopConfigs(configs) {
    const el = document.getElementById('dash-top-configs');
    if (!el) return;
    if (!configs || configs.length === 0) {
      el.innerHTML = `<div class="p-6 border border-dashed border-titanium-slate text-center text-xs text-muted-silver">No saved configurations yet.</div>`;
      return;
    }
    el.innerHTML = configs
      .slice(0, 7)
      .map(
        (cfg, idx) => `
        <div class="bg-carbon-dark border border-titanium-slate/80 px-3 py-2.5 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="font-mono text-[10px] text-muted-silver w-4 shrink-0">${idx + 1}.</span>
            <span class="w-5 h-5 border border-white/20 shrink-0" style="background:${escapeHtml(cfg.hex)}"></span>
            <div class="min-w-0">
              <div class="text-xs font-medium text-white truncate">${escapeHtml(cfg.displayName)} <span class="text-muted-silver font-mono text-[10px]">(${escapeHtml(cfg.code)})</span></div>
              <div class="flex items-center gap-2 font-mono text-[10px] text-muted-silver mt-0.5 truncate">
                <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full inline-block border border-white/20" style="background:${escapeHtml(cfg.rimSw)}"></span>${escapeHtml(cfg.rimName)}</span>
                <span>•</span>
                <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full inline-block border border-white/20" style="background:${escapeHtml(cfg.calSw)}"></span>${escapeHtml(cfg.calName)}</span>
              </div>
            </div>
          </div>
          <span class="px-2 py-0.5 bg-surface-high border border-titanium-slate font-mono text-[11px] text-primary-light shrink-0">${cfg.count}</span>
        </div>
      `
      )
      .join('');
  }

  function renderDashboardHardware(rims, calipers) {
    const el = document.getElementById('dash-hardware');
    if (!el) return;
    const renderGroup = (title, list) => {
      const max = Math.max(1, ...(list || []).map((x) => x.count));
      const rows = (list || [])
        .map((item) => {
          const w = item.count > 0 ? Math.max(4, Math.round((item.count / max) * 100)) : 0;
          return `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="inline-flex items-center gap-2 text-on-surface">
                  <span class="w-2.5 h-2.5 rounded-full border border-white/25 inline-block" style="background:${escapeHtml(item.sw)}"></span>
                  ${escapeHtml(item.name)}
                </span>
                <span class="font-mono text-[11px] text-muted-silver">${item.count} (${item.pct}%)</span>
              </div>
              <div class="h-1 bg-carbon-dark overflow-hidden">
                <div class="h-full bg-primary/85" style="width:${w}%"></div>
              </div>
            </div>
          `;
        })
        .join('');
      return `<div><h3 class="font-mono text-[10px] uppercase text-muted-silver mb-2.5">${escapeHtml(title)}</h3><div class="space-y-2">${rows}</div></div>`;
    };
    el.innerHTML = renderGroup('Wheels (Rims)', rims) + renderGroup('Brake Calipers', calipers);
  }

  function renderDashboardShareChannels(breakdown) {
    const el = document.getElementById('dash-share-channels');
    if (!el) return;
    const ch = breakdown?.channels || {};
    const fmt = breakdown?.formats || {};
    const channelRows = [
      ['Copy Colour Link', ch.copy_link || 0],
      ['Selection Link (#sel)', ch.selection || 0],
      ['Native System Share', (ch.native_share || 0) + (ch.native_file || 0)],
      ['Image Download', ch.download || 0],
      ['Instagram Export', ch.instagram || 0],
      ['Facebook Share', ch.facebook || 0],
    ];
    const maxCh = Math.max(1, ...channelRows.map((r) => r[1]));
    const formatTotal = (fmt.story || 0) + (fmt.square || 0) + (fmt.wide || 0);

    el.innerHTML = `
      <div class="space-y-2">
        ${channelRows
          .map(([label, val]) => {
            const w = val > 0 ? Math.max(4, Math.round((val / maxCh) * 100)) : 0;
            return `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-on-surface">${escapeHtml(label)}</span>
                  <span class="font-mono text-[11px] text-primary-light">${val}</span>
                </div>
                <div class="h-1 bg-carbon-dark overflow-hidden">
                  <div class="h-full bg-primary" style="width:${w}%"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
      <div class="pt-3 border-t border-titanium-slate">
        <div class="font-mono text-[10px] uppercase text-muted-silver mb-2">Export Image Ratios (${formatTotal})</div>
        <div class="grid grid-cols-3 gap-2">
          <div class="bg-carbon-dark border border-titanium-slate p-2.5 text-center">
            <div class="font-mono text-[10px] uppercase text-muted-silver">Story 9:16</div>
            <div class="text-base font-semibold text-white mt-0.5">${fmt.story || 0}</div>
          </div>
          <div class="bg-carbon-dark border border-titanium-slate p-2.5 text-center">
            <div class="font-mono text-[10px] uppercase text-muted-silver">Square 1:1</div>
            <div class="text-base font-semibold text-white mt-0.5">${fmt.square || 0}</div>
          </div>
          <div class="bg-carbon-dark border border-titanium-slate p-2.5 text-center">
            <div class="font-mono text-[10px] uppercase text-muted-silver">Wide 16:9</div>
            <div class="text-base font-semibold text-white mt-0.5">${fmt.wide || 0}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderDashboardTimeline(timeline, period) {
    const el = document.getElementById('dash-timeline');
    const subEl = document.getElementById('dash-timeline-sub');
    if (!el) return;
    if (subEl) {
      subEl.textContent = `Daily favourites added vs shares (last ${timeline?.length || 14} days)`;
    }
    if (!timeline || timeline.length === 0) {
      el.innerHTML = `<div class="p-6 text-center text-xs text-muted-silver">No timeline data.</div>`;
      return;
    }
    const maxVal = Math.max(1, ...timeline.map((d) => Math.max(d.favAdds, d.shares)));
    el.innerHTML = `
      <div class="grid gap-1.5 items-end h-44 pt-4" style="grid-template-columns: repeat(${timeline.length}, minmax(0, 1fr))">
        ${timeline
          .map((d) => {
            const fh = d.favAdds > 0 ? Math.max(6, Math.round((d.favAdds / maxVal) * 100)) : 2;
            const sh = d.shares > 0 ? Math.max(6, Math.round((d.shares / maxVal) * 100)) : 2;
            const label = d.date.slice(5);
            return `
              <div class="flex flex-col items-center justify-end h-full gap-1 group" title="${escapeHtml(d.date)} — ${d.favAdds} fav(s), ${d.shares} share(s)">
                <div class="w-full flex items-end justify-center gap-0.5 flex-1">
                  <div class="w-1/2 ${d.favAdds > 0 ? 'bg-primary' : 'bg-titanium-slate/40'}" style="height:${fh}%"></div>
                  <div class="w-1/2 ${d.shares > 0 ? 'bg-white/75' : 'bg-titanium-slate/30'}" style="height:${sh}%"></div>
                </div>
                <span class="font-mono text-[9px] text-muted-silver ${timeline.length > 16 ? 'hidden sm:inline' : ''}">${escapeHtml(label)}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderDashboardFamilies(families) {
    const el = document.getElementById('dash-families');
    if (!el) return;
    if (!families || families.length === 0) {
      el.innerHTML = `<div class="p-6 border border-dashed border-titanium-slate text-center text-xs text-muted-silver">No colour family data yet.</div>`;
      return;
    }
    const maxTotal = Math.max(1, ...families.map((f) => f.favorites + f.shares));
    el.innerHTML = families
      .slice(0, 8)
      .map((f) => {
        const total = f.favorites + f.shares;
        const w = Math.max(4, Math.round((total / maxTotal) * 100));
        return `
          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="text-white">${escapeHtml(f.label)}</span>
              <span class="font-mono text-[11px] text-muted-silver">${f.favorites} fav • ${f.shares} share</span>
            </div>
            <div class="h-1.5 bg-carbon-dark overflow-hidden">
              <div class="h-full bg-primary" style="width:${w}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderDashboardPlatformOverview() {
    const el = document.getElementById('dash-platform-overview');
    if (!el) return;
    const newSubs = state.submissions.filter((s) => s.status === 'new').length;
    const activeSubscribers = state.subscribers.filter((s) => s.status === 'active').length;
    const pubModels = state.models.filter((m) => m.status !== 'draft').length;
    const pubJobs = state.careerJobs.filter((j) => j.status === 'published').length;
    const activeKeys = state.pressKeys.filter((k) => k.active).length;

    const cards = [
      {
        view: 'submissions',
        title: 'Received Submissions',
        metric: `${newSubs} New`,
        detail: `${state.submissions.length} total CRM & Press requests`,
        icon: 'inbox',
      },
      {
        view: 'subscribers',
        title: 'Newsletter Subscribers',
        metric: String(activeSubscribers),
        detail: `${state.newsletters.length} Chronicles editions`,
        icon: 'group',
      },
      {
        view: 'models',
        title: 'Press Portal & Keys',
        metric: `${pubModels} Models`,
        detail: `${activeKeys} active accreditation keys`,
        icon: 'directions_car',
      },
      {
        view: 'careers',
        title: 'Careers Listings',
        metric: `${pubJobs} Published`,
        detail: `${state.careerJobs.length} total jobs & internships`,
        icon: 'work',
      },
    ];

    el.innerHTML = cards
      .map(
        (c) => `
        <button type="button" data-nav-view="${escapeHtml(c.view)}" class="bg-carbon-dark border border-titanium-slate hover:border-primary p-4 text-left transition-colors group">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-[10px] uppercase text-primary group-hover:text-primary-light">${escapeHtml(c.title)}</span>
            <span class="material-symbols-outlined text-[16px] text-muted-silver group-hover:text-primary-light">${escapeHtml(c.icon)}</span>
          </div>
          <div class="text-xl font-bold text-white mt-2">${escapeHtml(c.metric)}</div>
          <div class="font-mono text-[10px] text-muted-silver mt-1">${escapeHtml(c.detail)}</div>
        </button>
      `
      )
      .join('');

    el.querySelectorAll('[data-nav-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.navView;
        if (target === 'model' && !state.selectedModelId && state.models[0]) {
          state.selectedModelId = state.models[0].id;
        }
        state.activeView = target;
        render();
      });
    });
  }

  function renderDashboardRecentActivity(items) {
    const el = document.getElementById('dash-recent-activity');
    const countEl = document.getElementById('dash-recent-count');
    if (!el) return;
    if (countEl) countEl.textContent = `${(items || []).length} latest`;
    if (!items || items.length === 0) {
      el.innerHTML = `<div class="p-6 text-center text-xs text-muted-silver">No configurator activity recorded yet.</div>`;
      return;
    }

    const actionLabels = {
      fav_add: 'Added to favourites',
      fav_remove: 'Removed from favourites',
      fav_bulk_add: 'Added shared selection',
      share: 'Shared configuration',
    };
    const channelLabels = {
      copy_link: 'Copy link',
      native_share: 'Native share',
      selection: 'Selection link',
      download: 'Download image',
      instagram: 'Instagram',
      facebook: 'Facebook',
      native_file: 'Native image share',
    };

    el.innerHTML = items
      .map((it) => {
        const action = actionLabels[it.type] || it.type;
        const extra = [
          it.channel ? channelLabels[it.channel] || it.channel : '',
          it.format ? it.format.toUpperCase() : '',
          it.rimName ? `${it.rimName} wheels` : '',
          it.calName ? `${it.calName} calipers` : '',
        ]
          .filter(Boolean)
          .join(' • ');
        const colorText = it.codesCount > 1
          ? `${it.codesCount} colours`
          : `${it.colorName || it.code}${it.code ? ` (${it.code})` : ''}`;

        return `
          <div class="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-4 h-4 border border-white/20 shrink-0" style="background:${escapeHtml(it.colorHex || '#555')}"></span>
              <span class="font-mono text-[10px] text-muted-silver">#${escapeHtml(it.visitorShort || 'anon')}</span>
              <span class="text-white font-medium">${escapeHtml(action)}</span>
              <span class="text-primary-light truncate">${escapeHtml(colorText)}</span>
              ${extra ? `<span class="font-mono text-[10px] text-muted-silver truncate">${escapeHtml(extra)}</span>` : ''}
            </div>
            <span class="font-mono text-[10px] text-muted-silver shrink-0">${escapeHtml(formatShortDate(it.createdAt))}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderDashboard() {
    document.querySelectorAll('.dash-period-btn').forEach((btn) => {
      const active = btn.dataset.dashPeriod === state.dashboardPeriod;
      btn.className = `dash-period-btn px-3 py-2 font-mono text-[11px] uppercase transition-colors ${
        btn.dataset.dashPeriod !== 'all' ? 'border-l border-titanium-slate ' : ''
      }${active ? 'bg-primary text-black font-semibold' : 'bg-carbon-dark text-muted-silver hover:text-white'}`;
    });

    const exportBtn = document.getElementById('btn-dash-export-csv');
    if (exportBtn) {
      exportBtn.href = `/api/admin/configurator/export.csv?period=${encodeURIComponent(state.dashboardPeriod)}`;
    }

    const stats = state.configuratorStats || {
      kpis: {},
      shareBreakdown: { channels: {}, formats: {} },
      topFavoriteColors: [],
      topSharedColors: [],
      topConfigurations: [],
      topRims: [],
      topCalipers: [],
      familyBreakdown: [],
      timeline: [],
      recentActivity: [],
    };

    const favMeta = document.getElementById('dash-fav-colors-meta');
    if (favMeta) favMeta.textContent = `${(stats.allFavoriteColors || stats.topFavoriteColors || []).length} colours`;
    const shMeta = document.getElementById('dash-shared-colors-meta');
    if (shMeta) shMeta.textContent = `${(stats.allSharedColors || stats.topSharedColors || []).length} colours`;

    renderDashboardKpis(stats);
    renderDashboardColorList('dash-top-fav-colors', stats.topFavoriteColors, 'fav');
    renderDashboardColorList('dash-top-shared-colors', stats.topSharedColors, 'share');
    renderDashboardTopConfigs(stats.topConfigurations);
    renderDashboardHardware(stats.topRims, stats.topCalipers);
    renderDashboardShareChannels(stats.shareBreakdown);
    renderDashboardTimeline(stats.timeline, state.dashboardPeriod);
    renderDashboardFamilies(stats.familyBreakdown);
    renderDashboardPlatformOverview();
    renderDashboardRecentActivity(stats.recentActivity);
  }

  /* ========================================================================
     OFFRES D'EMPLOI & STAGES (CAREERS)
     ======================================================================== */
  function renderCareers() {
    document.querySelectorAll('.career-type-btn').forEach((btn) => {
      const active = btn.dataset.careerType === state.careerTypeFilter;
      btn.className = `career-type-btn px-3 py-1.5 border font-mono text-[11px] uppercase ${
        active
          ? 'border-primary bg-surface-high text-primary-light'
          : 'border-titanium-slate bg-carbon-dark text-muted-silver hover:text-white'
      }`;
    });

    const term = state.careerSearch.trim().toLowerCase();
    const filtered = state.careerJobs.filter((j) => {
      if (state.careerTypeFilter !== 'all' && j.type !== state.careerTypeFilter) return false;
      if (state.careerStatusFilter !== 'all' && j.status !== state.careerStatusFilter) return false;
      if (term) {
        const hay = `${j.title} ${j.location} ${j.intro}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });

    const list = document.getElementById('list-careers');
    if (!list) return;
    if (filtered.length === 0) {
      list.innerHTML = `<div class="bg-surface-container border border-titanium-slate p-8 text-center text-sm text-muted-silver">No listings match these filters.</div>`;
      return;
    }

    const canReorder =
      state.careerTypeFilter === 'all' &&
      state.careerStatusFilter === 'all' &&
      !term;

    list.innerHTML = filtered
      .map((j, idx) => {
        const isDraft = j.status === 'draft';
        const isIntern = j.type === 'internship';
        return `
          <div class="bg-surface-container border border-titanium-slate hover:border-primary/60 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 border font-mono text-[10px] uppercase ${
                  isIntern ? 'border-white/40 text-white bg-white/5' : 'border-primary/60 text-primary-light bg-primary/10'
                }">${isIntern ? 'Internship' : 'Job'}</span>
                <span class="px-2 py-0.5 border font-mono text-[10px] uppercase ${
                  isDraft ? 'border-amber-500/60 text-amber-300 bg-amber-950/30' : 'border-emerald-500/60 text-emerald-300 bg-emerald-950/30'
                }">${isDraft ? 'Draft' : 'Published'}</span>
                <span class="font-mono text-[11px] text-primary uppercase">${escapeHtml(j.location)}</span>
              </div>
              <div class="text-white font-medium text-base truncate">${escapeHtml(j.title)}</div>
              <div class="text-xs text-muted-silver truncate">
                ${(j.sections || []).length} section(s) • CTA: ${escapeHtml(j.applyLabel || 'REGISTER YOUR INTEREST')}${
                  j.externalUrl ? ` → ${escapeHtml(j.externalUrl)}` : ''
                }
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 flex-shrink-0">
              ${
                canReorder
                  ? `
              <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-career-move" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move Up">
                <span class="material-symbols-outlined text-[16px]">keyboard_arrow_up</span>
              </button>
              <button type="button" class="p-1.5 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-career-move" data-idx="${idx}" data-dir="1" ${idx === filtered.length - 1 ? 'disabled' : ''} title="Move Down">
                <span class="material-symbols-outlined text-[16px]">keyboard_arrow_down</span>
              </button>`
                  : ''
              }
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-xs uppercase js-career-toggle" data-id="${escapeHtml(j.id)}" data-status="${isDraft ? 'published' : 'draft'}">
                ${isDraft ? 'Publish' : 'Draft'}
              </button>
              <button type="button" class="px-3 py-1.5 bg-surface-high hover:bg-primary hover:text-black font-mono text-xs uppercase transition-colors js-career-edit" data-id="${escapeHtml(j.id)}">
                Edit
              </button>
              <button type="button" class="px-3 py-1.5 border border-titanium-slate hover:border-primary font-mono text-xs uppercase js-career-dup" data-id="${escapeHtml(j.id)}">
                Duplicate
              </button>
              <button type="button" class="p-1.5 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-career-del" data-id="${escapeHtml(j.id)}" title="Delete">
                <span class="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    list.querySelectorAll('.js-career-move').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.idx);
        const dir = Number(btn.dataset.dir);
        const target = idx + dir;
        if (target < 0 || target >= state.careerJobs.length) return;
        const ids = state.careerJobs.map((j) => j.id);
        [ids[idx], ids[target]] = [ids[target], ids[idx]];
        await api('/api/admin/careers/reorder', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds: ids }),
        });
        await loadAll();
        showToast('Listing order updated.');
      });
    });

    list.querySelectorAll('.js-career-toggle').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api(`/api/admin/careers/${encodeURIComponent(btn.dataset.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: btn.dataset.status }),
        });
        await loadAll();
        showToast(btn.dataset.status === 'published' ? 'Listing published.' : 'Listing moved to draft.');
      });
    });

    list.querySelectorAll('.js-career-edit').forEach((btn) => {
      btn.addEventListener('click', () => {
        const job = state.careerJobs.find((j) => j.id === btn.dataset.id);
        if (job) openCareerJobModal(job);
      });
    });

    list.querySelectorAll('.js-career-dup').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api('/api/admin/careers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sourceId: btn.dataset.id }),
        });
        await loadAll();
        showToast('Listing duplicated as draft.');
      });
    });

    list.querySelectorAll('.js-career-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Permanently delete this listing?')) return;
        await api(`/api/admin/careers/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
        await loadAll();
        showToast('Listing deleted.');
      });
    });
  }

  function openCareerJobModal(existing = null) {
    const isEdit = Boolean(existing);
    const knownLocations = Array.from(
      new Set(['HQ IN NEW ZEALAND', ...state.careerJobs.map((j) => j.location).filter(Boolean)])
    );
    let sections = JSON.parse(
      JSON.stringify(
        existing?.sections || [
          { heading: 'The Role', body: '', bullets: [] },
        ]
      )
    );

    openModal(
      isEdit ? `Edit: ${existing.title}` : 'New Job or Internship Listing',
      `
      <form id="modal-career-form" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="sm:col-span-2">
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Role Title *</label>
            <input id="cj-title" type="text" required value="${escapeHtml(existing?.title || '')}" placeholder="e.g. Aerodynamics Engineer" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Listing Type</label>
            <select id="cj-type" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="job" ${existing?.type !== 'internship' ? 'selected' : ''}>Job</option>
              <option value="internship" ${existing?.type === 'internship' ? 'selected' : ''}>Internship</option>
            </select>
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Status</label>
            <select id="cj-status" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="published" ${existing?.status !== 'draft' ? 'selected' : ''}>Published</option>
              <option value="draft" ${existing?.status === 'draft' ? 'selected' : ''}>Draft</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Location / Entity (Grouping) *</label>
            <input id="cj-location" list="cj-location-list" type="text" required value="${escapeHtml(existing?.location || 'HQ IN NEW ZEALAND')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
            <datalist id="cj-location-list">
              ${knownLocations.map((loc) => `<option value="${escapeHtml(loc)}"></option>`).join('')}
            </datalist>
          </div>
        </div>

        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Introduction Paragraph</label>
          <textarea id="cj-intro" rows="3" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" placeholder="General role overview...">${escapeHtml(existing?.intro || '')}</textarea>
        </div>

        <div class="border-t border-titanium-slate pt-4 space-y-3">
          <div class="flex items-center justify-between">
            <span class="font-mono text-[11px] uppercase text-primary">Listing Sections</span>
            <button type="button" id="cj-add-section" class="inline-flex items-center gap-1 px-3 py-1 bg-surface-high hover:bg-primary hover:text-black font-mono text-[10px] uppercase transition-colors">
              <span class="material-symbols-outlined text-[14px]">add</span>
              Add Section
            </button>
          </div>
          <div id="cj-sections-list" class="space-y-3"></div>
        </div>

        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Closing Text (optional)</label>
          <input id="cj-closing" type="text" value="${escapeHtml(existing?.closing || '')}" placeholder="e.g. Ready to push the limits of innovation?" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">CTA Button Label</label>
            <input id="cj-applyLabel" type="text" value="${escapeHtml(existing?.applyLabel || 'REGISTER YOUR INTEREST')}" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Optional External URL (if empty: on-site application form)</label>
            <input id="cj-externalUrl" type="url" value="${escapeHtml(existing?.externalUrl || '')}" placeholder="https://..." class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-titanium-slate">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            ${isEdit ? 'Save Changes' : 'Create Listing'}
          </button>
        </div>
      </form>
      `,
      (root) => {
        const sectionsContainer = root.querySelector('#cj-sections-list');

        const syncSectionsFromDom = () => {
          const rows = Array.from(sectionsContainer.querySelectorAll('.cj-section-card'));
          if (rows.length === 0) return;
          sections = rows.map((row) => ({
            heading: row.querySelector('.cj-sec-heading').value,
            body: row.querySelector('.cj-sec-body').value,
            bullets: row
              .querySelector('.cj-sec-bullets')
              .value.split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean),
          }));
        };

        const renderSectionCards = () => {
          if (sections.length === 0) {
            sectionsContainer.innerHTML = `<div class="p-4 border border-dashed border-titanium-slate text-center text-xs text-muted-silver">No sections. Click "Add Section".</div>`;
            return;
          }
          sectionsContainer.innerHTML = sections
            .map(
              (sec, idx) => `
              <div class="cj-section-card bg-carbon-dark border border-titanium-slate p-3.5 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-mono text-[10px] uppercase text-primary-light">Section ${idx + 1}</span>
                  <div class="flex items-center gap-1">
                    <button type="button" class="p-1 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-sec-move" data-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} title="Move Up">
                      <span class="material-symbols-outlined text-[14px]">keyboard_arrow_up</span>
                    </button>
                    <button type="button" class="p-1 border border-titanium-slate text-muted-silver hover:text-white disabled:opacity-25 js-sec-move" data-idx="${idx}" data-dir="1" ${idx === sections.length - 1 ? 'disabled' : ''} title="Move Down">
                      <span class="material-symbols-outlined text-[14px]">keyboard_arrow_down</span>
                    </button>
                    <button type="button" class="p-1 border border-red-900/50 text-red-400 hover:bg-red-950/60 js-sec-del" data-idx="${idx}" title="Delete">
                      <span class="material-symbols-outlined text-[14px]">delete</span>
                    </button>
                  </div>
                </div>
                <input type="text" class="cj-sec-heading w-full bg-surface-container border border-titanium-slate px-3 py-1.5 text-sm text-white" value="${escapeHtml(sec.heading || '')}" placeholder="Section heading (e.g. The Role, Key Responsibilities...)" />
                <textarea rows="2" class="cj-sec-body w-full bg-surface-container border border-titanium-slate px-3 py-1.5 text-xs text-white" placeholder="Optional paragraph...">${escapeHtml(sec.body || '')}</textarea>
                <textarea rows="3" class="cj-sec-bullets w-full bg-surface-container border border-titanium-slate px-3 py-1.5 text-xs text-white font-mono" placeholder="Bullet points (one item per line)...">${escapeHtml((sec.bullets || []).join('\n'))}</textarea>
              </div>
            `
            )
            .join('');

          sectionsContainer.querySelectorAll('.js-sec-move').forEach((btn) => {
            btn.addEventListener('click', () => {
              syncSectionsFromDom();
              const i = Number(btn.dataset.idx);
              const target = i + Number(btn.dataset.dir);
              if (target < 0 || target >= sections.length) return;
              [sections[i], sections[target]] = [sections[target], sections[i]];
              renderSectionCards();
            });
          });

          sectionsContainer.querySelectorAll('.js-sec-del').forEach((btn) => {
            btn.addEventListener('click', () => {
              syncSectionsFromDom();
              sections.splice(Number(btn.dataset.idx), 1);
              renderSectionCards();
            });
          });
        };

        renderSectionCards();

        root.querySelector('#cj-add-section').addEventListener('click', () => {
          syncSectionsFromDom();
          sections.push({ heading: '', body: '', bullets: [] });
          renderSectionCards();
        });

        root.querySelector('#modal-career-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          syncSectionsFromDom();
          const payload = {
            title: root.querySelector('#cj-title').value.trim(),
            type: root.querySelector('#cj-type').value,
            status: root.querySelector('#cj-status').value,
            location: root.querySelector('#cj-location').value.trim(),
            intro: root.querySelector('#cj-intro').value.trim(),
            sections,
            closing: root.querySelector('#cj-closing').value.trim(),
            applyLabel: root.querySelector('#cj-applyLabel').value.trim() || 'REGISTER YOUR INTEREST',
            externalUrl: root.querySelector('#cj-externalUrl').value.trim(),
          };
          const url = isEdit
            ? `/api/admin/careers/${encodeURIComponent(existing.id)}`
            : '/api/admin/careers';
          await api(url, {
            method: isEdit ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          closeModal();
          await loadAll();
          showToast(isEdit ? 'Listing updated.' : 'Listing created.');
        });
      }
    );
  }

  document.getElementById('btn-career-new')?.addEventListener('click', () => {
    openCareerJobModal(null);
  });

  document.querySelectorAll('.career-type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.careerTypeFilter = btn.dataset.careerType;
      renderCareers();
    });
  });

  document.getElementById('career-status-filter')?.addEventListener('change', (e) => {
    state.careerStatusFilter = e.target.value;
    renderCareers();
  });

  document.getElementById('career-search-input')?.addEventListener('input', (e) => {
    state.careerSearch = e.target.value;
    renderCareers();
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
      showToast('Subscriber added.');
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
      showToast('Uploading image...');
      const res = await uploadFile(f, 'photo');
      const target = document.getElementById(input.dataset.target);
      if (target) target.value = res.src;
      scheduleNewsletterPreview();
      showToast('Image uploaded to template.');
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
    showToast('New edition created from Stitch template.');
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
    showToast('Edition duplicated.');
  });

  document.getElementById('btn-nl-delete')?.addEventListener('click', async () => {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    if (!confirm(`Delete edition "${nl.subject}"?`)) return;
    await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}`, { method: 'DELETE' });
    await loadAll(false);
    showToast('Edition deleted.');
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
    showToast('Newsletter saved.');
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
    const email = prompt('Test email address:', state.mailStatus?.adminNotifyEmail || '');
    if (!email) return;
    const res = await api(`/api/admin/newsletters/${encodeURIComponent(nl.id)}/send-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    showToast(
      res.result?.status === 'sent'
        ? `Test email sent to ${email}.`
        : `Test generated (${res.result?.status || 'simulated'}) for ${email}.`
    );
  });

  document.getElementById('btn-nl-send')?.addEventListener('click', async () => {
    const nl = getSelectedNewsletter();
    if (!nl) return;
    const activeCount = state.subscribers.filter((s) => s.status === 'active').length;
    if (activeCount === 0) {
      showToast('No active subscribers to broadcast this newsletter to.', true);
      return;
    }
    if (!confirm(`Broadcast "${nl.subject}" to ${activeCount} active subscriber(s)?`)) return;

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
        ? `Newsletter broadcast: ${s.sentCount}/${s.total} sent.`
        : `Simulated broadcast: ${s.simulatedCount || 0}/${s.total} (SMTP not configured).`
    );
  });

  document.getElementById('btn-new-model').addEventListener('click', () => {
    openModal(
      'New Vehicle Model',
      `
      <form id="modal-new-model-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Model Name</label>
          <input id="nm-name" type="text" required placeholder="e.g. RODIN SC410 LE MANS" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Topic (Press Hub)</label>
            <select id="nm-topic" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="product">Product</option>
              <option value="motorsport">Motorsport</option>
              <option value="corporate">Corporate</option>
            </select>
          </div>
          <div>
            <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Category</label>
            <select id="nm-category" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white">
              <option value="route">Road</option>
              <option value="piste">Track</option>
              <option value="corporate">Corporate / Brand</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Short Description</label>
          <input id="nm-subtitle" type="text" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            Create as Draft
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
              topic: root.querySelector('#nm-topic').value,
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
          showToast('Model created as draft.');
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
    showToast(nextStatus === 'published' ? 'Model published to the portal.' : 'Model moved back to draft.');
  });

  document.getElementById('btn-delete-model').addEventListener('click', async () => {
    const model = getSelectedModel();
    if (!model) return;
    if (!confirm(`Delete model "${model.name}" and all its assets?`)) return;
    await api(`/api/admin/models/${encodeURIComponent(model.id)}`, { method: 'DELETE' });
    state.activeView = 'models';
    await loadAll(false);
    showToast('Model deleted.');
  });

  document.getElementById('btn-add-presskit')?.addEventListener('click', () => {
    syncPressKitsFromDom();
    state.editingPressKits.push({
      id: `kit-${Date.now()}`,
      title: '',
      desc: '',
      filename: '',
      fileUrl: '',
    });
    renderAdminPressKits();
  });

  document.getElementById('form-model-info').addEventListener('submit', async (e) => {
    e.preventDefault();
    const model = getSelectedModel();
    if (!model) return;
    syncPressKitsFromDom();
    await api(`/api/admin/models/${encodeURIComponent(model.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('field-name').value.trim(),
        topic: document.getElementById('field-topic')?.value || 'product',
        category: document.getElementById('field-category').value,
        subtitle: document.getElementById('field-subtitle').value.trim(),
        badge: document.getElementById('field-badge').value.trim(),
        coverImage: document.getElementById('field-coverImage').value.trim(),
        pressKits: state.editingPressKits,
      }),
    });
    await loadAll();
    showToast('Model information saved.');
  });

  document.getElementById('form-model-presskits')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const model = getSelectedModel();
    if (!model) return;
    syncPressKitsFromDom();
    await api(`/api/admin/models/${encodeURIComponent(model.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pressKits: state.editingPressKits,
      }),
    });
    await loadAll();
    showToast('Press kits saved.');
  });

  document.getElementById('upload-cover').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const res = await uploadFile(f, 'cover');
    document.getElementById('field-coverImage').value = res.src;
    document.getElementById('preview-cover').src = res.src;
    showToast('Cover image optimised as WebP.');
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
    showToast('Accreditation key created.');
  });

  document.getElementById('btn-open-password').addEventListener('click', () => {
    openModal(
      'Change Administrator Password',
      `
      <form id="modal-pw-form" class="space-y-4">
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">Current Password</label>
          <input id="pw-current" type="password" required class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div>
          <label class="block font-mono text-[11px] uppercase text-muted-silver mb-1">New Password (min. 8 characters)</label>
          <input id="pw-new" type="password" required minlength="8" class="w-full bg-carbon-dark border border-titanium-slate px-3 py-2 text-sm text-white" />
        </div>
        <div class="flex justify-end pt-2">
          <button type="submit" class="px-5 py-2.5 bg-primary hover:bg-primary-light text-black font-mono text-xs font-semibold uppercase">
            Update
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
            showToast('Password updated.');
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
