/* ==========================================================================
   RODIN — Press Portal (Model Selection & Media Library)
   ========================================================================== */

(() => {
  const urlParams = new URLSearchParams(window.location.search);
  const isPreviewMode = urlParams.get('preview') === '1';

  const isAuthenticated =
    isPreviewMode ||
    sessionStorage.getItem('rodin_press_auth') === '1' ||
    localStorage.getItem('rodin_press_auth') === '1';

  if (!isAuthenticated) {
    window.location.replace('log-press.html');
    return;
  }

  const PRESS_MODELS = {
    'sintura-road': {
      id: 'sintura-road',
      badge: 'RODIN SINTURA ROAD • RESSOURCES OFFICIELLES 2025',
      heading: 'Médiathèque Presse — Sintura Road',
      pressKit: {
        tag: 'DOSSIER DE PRESSE MONDIAL 2025',
        meta: '84 PAGES • FR / EN • 28 MB',
        title: 'Rodin Sintura Road — Genèse, Livrée Or Satiné & Grand Tourisme',
        desc: 'Document officiel complet : développement aérodynamique route, monocoque carbone T1000, impression 3D titane et déclarations de David Dicker.',
        filename: 'Dossier_de_Presse_Rodin_Sintura_Road_2025.pdf',
        basketName: 'Dossier de Presse Sintura Road 2025 (PDF 84p)',
        weight: '28 MB',
      },
      photos: [
        {
          title: 'Vue Studio Face Avant Dorée GT',
          meta: '42.8 MB • JPG / RAW',
          type: 'JPG / RAW',
          weight: '42.8 MB',
          src: 'assets/images/gallery-road-front.png',
          alt: 'Rodin Sintura Road Face Avant Dorée',
          downloadName: 'Rodin_Sintura_Road_Gold_Front.png',
        },
        {
          title: 'Profil Latéral Route Champagne Bronze',
          meta: '68.2 MB • TIFF 16-bit',
          type: 'TIFF 16-bit',
          weight: '68.2 MB',
          src: 'assets/images/sc410-road-champagne.webp',
          alt: 'Profil Latéral Route Champagne Bronze GT',
          downloadName: 'Rodin_Sintura_Road_Profile_Champagne.webp',
        },
        {
          title: 'Vue Arrière & Signature Lumineuse Road',
          meta: '54.6 MB • RAW DNG',
          type: 'RAW DNG',
          weight: '54.6 MB',
          src: 'assets/images/gallery-road-rear.png',
          alt: 'Vue Arrière Rodin Sintura Road',
          downloadName: 'Rodin_Sintura_Road_Rear.png',
        },
        {
          title: 'Étude Sculpturale 3/4 Arrière Champagne',
          meta: '49.1 MB • JPG 300 DPI',
          type: 'JPG 300 DPI',
          weight: '49.1 MB',
          src: 'assets/images/hero-gt2-gold.png',
          alt: 'Rodin Sintura Road 3/4 Champagne',
          downloadName: 'Rodin_Sintura_Road_3Quarter_Gold.png',
        },
        {
          title: 'Détail Jante Or Forgée & Freinage',
          meta: '46.3 MB • RAW DNG',
          type: 'RAW DNG',
          weight: '46.3 MB',
          src: 'assets/images/Track-35-Dettaglio-Spalla-e-ruota-posteriore.webp',
          alt: 'Détail Aile Arrière, Jante Or Forgée & Freinage Carbone',
          downloadName: 'Rodin_Sintura_Road_Wheel_Brake.webp',
        },
        {
          title: 'Vue Zénithale Architecture Carbone',
          meta: '58.0 MB • TIFF 16-bit',
          type: 'TIFF 16-bit',
          weight: '58.0 MB',
          src: 'assets/images/born-top-car.png',
          alt: 'Vue Zénithale Rodin GT',
          downloadName: 'Rodin_Sintura_Road_Top_Zenith.png',
        },
      ],
      videos: [
        {
          title: 'Atelier & Craftsmanship — Manifesto',
          meta: 'ProRes 422 HQ • 1.84 GB • Audio direct',
          duration: '02:18 • 4K 24FPS',
          poster: 'assets/images/manifesto-uno-poster.webp',
          src: 'assets/videos/manifesto-uno.mp4',
          downloadName: 'Rodin_Sintura_Road_Atelier_4K.mp4',
        },
        {
          title: 'Moteur V10 & Signature LightBlade',
          meta: 'ProRes 422 • 1.42 GB • Prises studio & piste',
          duration: '01:54 • 4K 60FPS',
          poster: 'assets/images/sc410-road-champagne.webp',
          src: 'assets/GT2-Track-67-Motore-LightBlade-4K.mp4',
          downloadName: 'Rodin_Sintura_Road_V10_LightBlade_4K.mp4',
        },
      ],
      telemetry: [
        {
          icon: 'description',
          doc: 'Homologation & Châssis Monocoque T1000',
          val: '62 000 Nm / degré',
          format: 'PDF • 14.2 MB',
          file: 'Sintura_Road_Chassis_T1000.pdf',
        },
        {
          icon: 'speed',
          doc: 'Télémétrie Accélération, V-Max & G-Force',
          val: '0-100 km/h : 2.90 sec',
          format: 'CSV / PDF • 4.8 MB',
          file: 'Sintura_Road_Telemetry_GForce.csv',
        },
        {
          icon: 'air',
          doc: 'Rapport Soufflerie & Aérodynamique Route',
          val: '1 450 kg @ 240 km/h',
          format: 'PDF Vectoriel • 21.5 MB',
          file: 'Sintura_Road_Aero_Report.pdf',
        },
      ],
    },
    'fzero-track': {
      id: 'fzero-track',
      badge: 'RODIN FZERO TRACK • RESSOURCES OFFICIELLES 2025',
      heading: 'Médiathèque Presse — FZero Track',
      pressKit: {
        tag: 'DOSSIER DE PRESSE CIRCUIT 2025',
        meta: '96 PAGES • FR / EN • 34 MB',
        title: 'Rodin FZero Track — Aérodynamique Extrême & Télémétrie Circuit',
        desc: 'Document officiel complet : carbone apparent, package aéro piste haute charge, motorisation V10 atmosphérique et données d’homologation.',
        filename: 'Dossier_de_Presse_Rodin_FZero_Track_2025.pdf',
        basketName: 'Dossier de Presse FZero Track 2025 (PDF 96p)',
        weight: '34 MB',
      },
      photos: [
        {
          title: 'Vue Frontale Carbone & LED Track',
          meta: '51.4 MB • RAW DNG',
          type: 'RAW DNG',
          weight: '51.4 MB',
          src: 'assets/images/gallery-race-front.png',
          alt: 'Rodin FZero Track Frontale Carbone & Éclairage LED',
          downloadName: 'Rodin_FZero_Track_Carbon_Front.png',
        },
        {
          title: 'Profil Course Carbone Brut & Aileron',
          meta: '72.4 MB • JPG 300 DPI',
          type: 'JPG 300 DPI',
          weight: '72.4 MB',
          src: 'assets/images/sc410-race-carbone.webp',
          alt: 'Profil Latéral Course Carbone Brut & Aileron',
          downloadName: 'Rodin_FZero_Track_Race_Profile.webp',
        },
        {
          title: 'Vue Arrière Extracteur & Aileron GT2',
          meta: '61.2 MB • TIFF 16-bit',
          type: 'TIFF 16-bit',
          weight: '61.2 MB',
          src: 'assets/images/gallery-race-rear.webp',
          alt: 'Vue Arrière Rodin FZero Track',
          downloadName: 'Rodin_FZero_Track_Rear_Aero.webp',
        },
        {
          title: 'Architecture Châssis Monocoque Haut',
          meta: '56.0 MB • PNG 16-bit',
          type: 'PNG 16-bit',
          weight: '56.0 MB',
          src: 'assets/GT2-Track-63-Telaio-Alto.png',
          alt: 'Châssis Carbone Haute Rigidité Rodin',
          downloadName: 'Rodin_FZero_Track_Telaio_Alto.png',
        },
        {
          title: 'Détail Jante Or Forgée & Freinage Carbone',
          meta: '46.3 MB • RAW DNG',
          type: 'RAW DNG',
          weight: '46.3 MB',
          src: 'assets/images/Track-35-Dettaglio-Spalla-e-ruota-posteriore.webp',
          alt: 'Détail Jante Or & Freinage Carbone',
          downloadName: 'Rodin_FZero_Track_Wheel_Brake.webp',
        },
        {
          title: 'Vue Zénithale Aileron & Carbone',
          meta: '58.0 MB • TIFF 16-bit',
          type: 'TIFF 16-bit',
          weight: '58.0 MB',
          src: 'assets/images/born-top-car.png',
          alt: 'Vue Zénithale Aileron Arrière & Carbone',
          downloadName: 'Rodin_FZero_Track_Top_Zenith.png',
        },
      ],
      videos: [
        {
          title: 'B-Roll Piste — Moteur V10 & LightBlade',
          meta: 'ProRes 422 HQ • 1.84 GB • Audio direct',
          duration: '03:42 • 4K 60FPS',
          poster: 'assets/images/sc410-race-carbone.webp',
          src: 'assets/GT2-Track-67-Motore-LightBlade-4K.mp4',
          downloadName: 'Rodin_FZero_Track_Dynamic_4K.mp4',
        },
        {
          title: 'Éclaté 3D Châssis & Impression Titane',
          meta: 'ProRes 422 • 1.15 GB • Ingénierie',
          duration: '01:36 • 4K 24FPS',
          poster: 'assets/images/sc410-exploded-poster.webp',
          src: 'assets/videos/sc410-exploded.mp4',
          downloadName: 'Rodin_FZero_Track_Exploded_3D_4K.mp4',
        },
      ],
      telemetry: [
        {
          icon: 'description',
          doc: 'Homologation FIA Châssis Monocoque T1000',
          val: '62 000 Nm / degré',
          format: 'PDF • 14.2 MB',
          file: 'FZero_Track_Homologation_T1000.pdf',
        },
        {
          icon: 'speed',
          doc: 'Télémétrie Circuit, V-Max & G-Force Latérale',
          val: '0-100 km/h : 2.65 sec • > 360 km/h',
          format: 'CSV / PDF • 5.4 MB',
          file: 'FZero_Track_Telemetry_GForce.csv',
        },
        {
          icon: 'air',
          doc: 'Rapport Soufflerie & Appui Aérodynamique',
          val: '2 280 kg @ 240 km/h',
          format: 'PDF Vectoriel • 21.5 MB',
          file: 'FZero_Track_Windtunnel_Report.pdf',
        },
      ],
    },
  };

  function showToast(message) {
    let toast = document.getElementById('press-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'press-toast';
      toast.className =
        'fixed bottom-6 left-6 z-50 max-w-md bg-carbon-dark border border-primary/70 text-pure-white px-5 py-3.5 shadow-2xl font-body-md text-sm transition-all duration-300 opacity-0 translate-y-2 pointer-events-none';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.remove('opacity-0', 'translate-y-2');
    toast.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      toast.classList.remove('opacity-100', 'translate-y-0');
    }, 3600);
  }

  function triggerLocalDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || '';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function initSharedControls() {
    document.querySelectorAll('.js-press-logout').forEach((btn) => {
      btn.addEventListener('click', () => {
        sessionStorage.removeItem('rodin_press_auth');
        sessionStorage.removeItem('rodin_press_user');
        localStorage.removeItem('rodin_press_auth');
        localStorage.removeItem('rodin_press_user');
        window.location.href = 'log-press.html';
      });
    });

    const menuBtn = document.querySelector('.js-mobile-menu-toggle');
    const mobileMenu = document.getElementById('mobile-menu-drawer');
    if (menuBtn && mobileMenu) {
      menuBtn.addEventListener('click', () => {
        const isHidden = mobileMenu.classList.contains('hidden');
        mobileMenu.classList.toggle('hidden', !isHidden);
        menuBtn.setAttribute('aria-expanded', String(isHidden));
      });
    }
  }

  async function initModelsPage() {
    const grid = document.getElementById('models-grid');
    if (!grid) return;

    const previewQuery = isPreviewMode ? '?preview=1' : '';
    try {
      const res = await fetch(`/api/press/models${previewQuery}`);
      if (res.ok) {
        const data = await res.json();
        const models = data.models || [];
        if (data.preview) {
          const banner = document.createElement('div');
          banner.className =
            'bg-primary text-black text-center py-2 px-4 font-mono text-xs uppercase tracking-widest';
          banner.textContent = 'Mode Aperçu Administrateur — Les modèles et médias en brouillon sont visibles';
          document.body.prepend(banner);
        }
        grid.innerHTML = models
          .map(
            (m) => `
          <article
            class="model-card group cursor-pointer bg-carbon-dark border border-titanium-slate hover:border-primary/60 transition-colors duration-300 flex flex-col"
            data-category="${m.category}" data-title="${m.name}">
            <div class="relative aspect-[3/2] w-full overflow-hidden bg-absolute-black border-b border-titanium-slate">
              <img alt="${m.coverAlt || m.name}"
                class="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-700 ease-out"
                src="${m.coverImage}" />
              ${
                m.status === 'draft'
                  ? '<span class="absolute top-3 left-3 px-2.5 py-1 bg-amber-500 text-black font-mono text-[10px] font-semibold uppercase tracking-wider">Brouillon</span>'
                  : ''
              }
              <div
                class="absolute inset-0 bg-gradient-to-t from-carbon-dark/80 via-transparent to-transparent pointer-events-none">
              </div>
            </div>
            <div class="p-8 lg:p-10 flex flex-col flex-1 justify-between gap-8">
              <div>
                <h2 class="font-headline-md text-headline-md text-pure-white tracking-wide mb-3">
                  ${m.name}
                </h2>
                <p class="font-body-lg text-body-lg text-on-surface-variant mb-6">
                  ${m.subtitle || ''}
                </p>
                <p
                  class="font-label-technical text-label-technical text-primary uppercase pt-4 border-t border-titanium-slate/70">
                  ${m.summaryStats || ''}
                </p>
              </div>
              <div>
                <a class="inline-flex items-center justify-center w-full sm:w-auto px-8 py-4 bg-primary-container text-on-primary-fixed font-label-technical text-label-technical uppercase hover:bg-primary transition-colors duration-200 whitespace-nowrap"
                  href="press-media.html?model=${encodeURIComponent(m.id)}${isPreviewMode ? '&preview=1' : ''}">
                  ACCESS MEDIA LIBRARY →
                </a>
              </div>
            </div>
          </article>`
          )
          .join('');
      }
    } catch {
      // Fallback to static HTML cards if API is unavailable
    }

    const filterButtons = document.querySelectorAll('.filter-btn');
    const searchInput = document.getElementById('model-search');
    const cards = document.querySelectorAll('.model-card');
    const emptyState = document.getElementById('models-empty');
    let activeFilter = 'all';

    function applyFilters() {
      const query = (searchInput?.value || '').trim().toLowerCase();
      let visibleCount = 0;

      cards.forEach((card) => {
        const category = card.getAttribute('data-category');
        const title = (card.getAttribute('data-title') || '').toLowerCase();
        const matchesCategory = activeFilter === 'all' || category === activeFilter;
        const matchesQuery = !query || title.includes(query);
        const visible = matchesCategory && matchesQuery;
        card.style.display = visible ? 'flex' : 'none';
        if (visible) visibleCount += 1;
      });

      if (emptyState) {
        emptyState.classList.toggle('hidden', visibleCount > 0);
      }
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-filter') || 'all';
        filterButtons.forEach((b) => {
          b.classList.remove('bg-primary-container', 'text-on-primary-fixed');
          b.classList.add('text-muted-silver');
        });
        btn.classList.add('bg-primary-container', 'text-on-primary-fixed');
        btn.classList.remove('text-muted-silver');
        applyFilters();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }

    cards.forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        const link = card.querySelector('a[href]');
        if (link) window.location.href = link.getAttribute('href');
      });
    });
  }

  async function initMediaPage() {
    const photosGrid = document.getElementById('photos-grid');
    if (!photosGrid) return;

    const modelParam = urlParams.get('model');
    const previewQuery = isPreviewMode ? '?preview=1' : '';
    let model = PRESS_MODELS[modelParam] || PRESS_MODELS['sintura-road'];

    try {
      if (modelParam) {
        const res = await fetch(`/api/press/models/${encodeURIComponent(modelParam)}${previewQuery}`);
        if (res.ok) {
          const data = await res.json();
          if (data.model) model = data.model;
          if (data.preview) {
            const banner = document.createElement('div');
            banner.className =
              'bg-primary text-black text-center py-2 px-4 font-mono text-xs uppercase tracking-widest';
            banner.textContent = 'Mode Aperçu Administrateur — Éléments en brouillon inclus';
            document.body.prepend(banner);
          }
        }
      } else {
        const res = await fetch(`/api/press/models${previewQuery}`);
        if (res.ok) {
          const data = await res.json();
          if (data.models && data.models[0]) model = data.models[0];
        }
      }
    } catch {
      // Fallback to static PRESS_MODELS
    }

    // Update model headers & press kit
    const badgeEl = document.getElementById('model-badge');
    const headingEl = document.getElementById('media-page-heading');
    const kitTagEl = document.getElementById('presskit-tag');
    const kitMetaEl = document.getElementById('presskit-meta');
    const kitTitleEl = document.getElementById('presskit-title');
    const kitDescEl = document.getElementById('presskit-desc');
    const kitPreviewBtn = document.getElementById('presskit-preview-btn');
    const kitDownloadBtn = document.getElementById('presskit-download-btn');

    if (badgeEl) badgeEl.textContent = model.badge;
    if (headingEl) headingEl.textContent = model.heading;
    document.title = `RODIN — ${model.heading}`;

    if (kitTagEl) kitTagEl.textContent = model.pressKit.tag;
    if (kitMetaEl) kitMetaEl.textContent = model.pressKit.meta;
    if (kitTitleEl) kitTitleEl.textContent = model.pressKit.title;
    if (kitDescEl) kitDescEl.textContent = model.pressKit.desc;

    // Render Photos
    photosGrid.innerHTML = model.photos
      .map(
        (photo, idx) => `
      <div class="carbon-card group flex flex-col overflow-hidden" data-searchable="${photo.title.toLowerCase()} ${photo.type.toLowerCase()}">
        <button type="button" class="relative w-full aspect-[16/10] bg-surface-container-lowest overflow-hidden text-left js-preview-photo" data-photo-idx="${idx}" aria-label="Aperçu ${photo.title}">
          <img alt="${photo.alt}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out" src="${photo.src}" loading="lazy"/>
        </button>
        <div class="p-5 flex items-center justify-between gap-4">
          <div class="min-w-0">
            <h3 class="font-headline-sm text-[17px] text-pure-white truncate">${photo.title}</h3>
            <span class="font-label-technical text-label-technical text-primary">${photo.meta}</span>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <button type="button" class="p-2 border border-titanium-border hover:border-primary text-muted-silver hover:text-primary transition-colors js-add-photo" data-photo-idx="${idx}" title="Ajouter à la sélection">
              <span class="material-symbols-outlined text-[18px]">add</span>
            </button>
            <button type="button" class="p-2 bg-surface-container-high hover:bg-primary text-pure-white hover:text-absolute-black transition-colors js-download-photo" data-photo-idx="${idx}" title="Télécharger">
              <span class="material-symbols-outlined text-[18px]">download</span>
            </button>
          </div>
        </div>
      </div>`
      )
      .join('');

    // Render Videos (keep Audio card intact)
    const videosGrid = document.getElementById('videos-grid');
    const audioCard = document.getElementById('audio-v10-card');
    if (videosGrid) {
      const videoCardsHtml = model.videos
        .map(
          (vid, idx) => `
        <div class="carbon-card p-5 flex flex-col justify-between" data-searchable="${vid.title.toLowerCase()} ${vid.meta.toLowerCase()} 4k video">
          <div>
            <button type="button" class="relative w-full aspect-video bg-surface-container-lowest mb-4 overflow-hidden block text-left group js-preview-video" data-video-idx="${idx}" aria-label="Lire ${vid.title}">
              <img alt="${vid.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" src="${vid.poster}" loading="lazy"/>
              <div class="absolute inset-0 bg-absolute-black/40 flex items-center justify-center">
                <div class="w-12 h-12 rounded-full bg-primary/90 text-absolute-black flex items-center justify-center group-hover:scale-110 transition-transform">
                  <span class="material-symbols-outlined text-2xl ml-0.5">play_arrow</span>
                </div>
              </div>
              <div class="absolute bottom-2.5 left-2.5 bg-carbon-dark/90 px-2 py-0.5 text-label-sm font-label-sm text-pure-white">${vid.duration}</div>
            </button>
            <h3 class="font-headline-sm text-[17px] text-pure-white mb-1">${vid.title}</h3>
            <p class="font-body-md text-body-md text-muted-silver mb-4">${vid.meta}</p>
          </div>
          <button type="button" class="w-full bg-surface-container-high py-2.5 text-pure-white font-label-technical text-label-technical uppercase tracking-widest hover:bg-primary hover:text-absolute-black transition-colors flex items-center justify-center gap-2 js-download-video" data-video-idx="${idx}">
            <span class="material-symbols-outlined text-[16px]">download</span>
            <span>Télécharger (MP4 / MOV)</span>
          </button>
        </div>`
        )
        .join('');

      videosGrid.innerHTML = videoCardsHtml;
      if (audioCard) videosGrid.appendChild(audioCard);
    }

    // Render Telemetry Table
    const telemetryBody = document.getElementById('telemetry-body');
    if (telemetryBody) {
      telemetryBody.innerHTML = model.telemetry
        .map(
          (row, idx) => `
        <tr class="hover:bg-surface-container transition-colors">
          <td class="p-4 font-body-md text-pure-white font-medium flex items-center gap-3">
            <span class="material-symbols-outlined text-primary text-[20px]">${row.icon}</span>
            <span>${row.doc}</span>
          </td>
          <td class="p-4 font-label-technical text-primary">${row.val}</td>
          <td class="p-4 text-muted-silver text-xs font-label-technical">${row.format}</td>
          <td class="p-4 text-right">
            <button type="button" class="text-pure-white hover:text-primary js-download-telemetry" data-telemetry-idx="${idx}" title="Télécharger ${row.file}">
              <span class="material-symbols-outlined text-[18px]">download</span>
            </button>
          </td>
        </tr>`
        )
        .join('');
    }

    // Basket state
    const basket = [];
    if (model.pressKit && model.pressKit.basketName) {
      basket.push({
        name: model.pressKit.basketName,
        type: 'PDF',
        weight: parseFloat(model.pressKit.weight) || 28.0,
      });
    }
    if (model.photos && model.photos[0]) {
      basket.push({
        name: model.photos[0].title,
        type: model.photos[0].type,
        weight: parseFloat(model.photos[0].weight) || 42.8,
      });
    }

    function updateBasketUI() {
      const container = document.getElementById('basketItemsContainer');
      const badge = document.getElementById('basketCountBadge');
      const totalWeightEl = document.getElementById('basketTotalWeight');
      if (!container || !badge || !totalWeightEl) return;

      container.innerHTML = '';
      let total = 0;

      if (basket.length === 0) {
        container.innerHTML =
          '<p class="text-xs text-muted-silver py-2">Aucun asset sélectionné.</p>';
      } else {
        basket.forEach((item, index) => {
          total += item.weight;
          const row = document.createElement('div');
          row.className =
            'flex items-center justify-between text-xs py-1 border-b border-titanium-border/20';

          const infoDiv = document.createElement('div');
          infoDiv.className = 'truncate pr-2';
          const nameSpan = document.createElement('span');
          nameSpan.className = 'text-pure-white font-medium block truncate';
          nameSpan.textContent = item.name;
          const metaSpan = document.createElement('span');
          metaSpan.className = 'text-muted-silver text-[10px]';
          metaSpan.textContent = `${item.type} • ${item.weight} MB`;
          infoDiv.appendChild(nameSpan);
          infoDiv.appendChild(metaSpan);

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'text-muted-silver hover:text-error';
          delBtn.setAttribute('aria-label', `Retirer ${item.name}`);
          delBtn.innerHTML = '<span class="material-symbols-outlined text-[16px]">close</span>';
          delBtn.addEventListener('click', () => {
            basket.splice(index, 1);
            updateBasketUI();
          });

          row.appendChild(infoDiv);
          row.appendChild(delBtn);
          container.appendChild(row);
        });
      }

      badge.textContent = `${basket.length} ASSET${basket.length > 1 ? 'S' : ''}`;
      totalWeightEl.textContent = `${total.toFixed(1)} MB`;
    }

    function addToBasket(name, type, weightStr) {
      const weightNum = parseFloat(weightStr) || 15.0;
      basket.push({ name, type, weight: weightNum });
      updateBasketUI();
      const drawer = document.getElementById('pressBasketDrawer');
      if (drawer) {
        drawer.classList.add('ring-2', 'ring-primary');
        setTimeout(() => drawer.classList.remove('ring-2', 'ring-primary'), 400);
      }
      showToast(`Ajouté à votre sélection : ${name}`);
    }

    updateBasketUI();

    // Preview Modal helpers
    const previewModal = document.getElementById('previewModal');
    const modalTag = document.getElementById('modalTag');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    const modalDownloadBtn = document.getElementById('modalDownloadBtn');
    let currentModalDownload = null;

    function openPreviewModal({ tag, title, bodyHtml, onDownload }) {
      if (!previewModal || !modalTitle || !modalBody) return;
      if (modalTag) modalTag.textContent = tag;
      modalTitle.textContent = title;
      modalBody.innerHTML = bodyHtml;
      currentModalDownload = onDownload || null;
      previewModal.classList.remove('hidden');
      previewModal.classList.add('flex');
    }

    function closePreviewModal() {
      if (!previewModal) return;
      const vid = previewModal.querySelector('video');
      if (vid) vid.pause();
      previewModal.classList.add('hidden');
      previewModal.classList.remove('flex');
    }

    document.querySelectorAll('.js-close-preview').forEach((btn) => {
      btn.addEventListener('click', closePreviewModal);
    });

    if (previewModal) {
      previewModal.addEventListener('click', (e) => {
        if (e.target === previewModal) closePreviewModal();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && previewModal && !previewModal.classList.contains('hidden')) {
        closePreviewModal();
      }
    });

    if (modalDownloadBtn) {
      modalDownloadBtn.addEventListener('click', () => {
        if (currentModalDownload) currentModalDownload();
        closePreviewModal();
      });
    }

    if (kitPreviewBtn) {
      kitPreviewBtn.addEventListener('click', () => {
        openPreviewModal({
          tag: '// APERÇU DOCUMENT PRESSE',
          title: `Aperçu : ${model.pressKit.filename}`,
          bodyHtml: `
            <div class="w-full h-72 bg-surface-container-lowest border border-titanium-border flex flex-col items-center justify-center p-6 text-center">
              <span class="material-symbols-outlined text-5xl text-primary mb-3">auto_stories</span>
              <p class="font-headline-sm text-base text-pure-white mb-2">${model.pressKit.title}</p>
              <p class="font-body-md text-ghost-silver max-w-md">${model.pressKit.desc}</p>
              <span class="mt-4 px-3 py-1 bg-carbon-dark text-xs text-muted-silver border border-titanium-border font-label-technical">${model.pressKit.meta}</span>
            </div>`,
          onDownload: () => {
            showToast(`Téléchargement lancé : ${model.pressKit.filename}`);
          },
        });
      });
    }

    if (kitDownloadBtn) {
      kitDownloadBtn.addEventListener('click', () => {
        addToBasket(model.pressKit.basketName, 'PDF Interactif', model.pressKit.weight);
      });
    }

    photosGrid.addEventListener('click', (e) => {
      const previewBtn = e.target.closest('.js-preview-photo');
      if (previewBtn) {
        const photo = model.photos[Number(previewBtn.dataset.photoIdx)];
        if (!photo) return;
        openPreviewModal({
          tag: '// APERÇU PHOTOTHÈQUE HD',
          title: photo.title,
          bodyHtml: `
            <div class="w-full bg-surface-container-lowest border border-titanium-border overflow-hidden">
              <img src="${photo.src}" alt="${photo.alt}" class="w-full max-h-[60vh] object-contain mx-auto" />
            </div>
            <p class="mt-3 text-xs font-label-technical text-primary uppercase">${photo.meta}</p>`,
          onDownload: () => {
            triggerLocalDownload(photo.downloadSrc || photo.src, photo.downloadName);
            showToast(`Téléchargement lancé : ${photo.downloadName}`);
          },
        });
        return;
      }

      const addBtn = e.target.closest('.js-add-photo');
      if (addBtn) {
        const photo = model.photos[Number(addBtn.dataset.photoIdx)];
        if (photo) addToBasket(photo.title, photo.type, photo.weight);
        return;
      }

      const dlBtn = e.target.closest('.js-download-photo');
      if (dlBtn) {
        const photo = model.photos[Number(dlBtn.dataset.photoIdx)];
        if (photo) {
          triggerLocalDownload(photo.downloadSrc || photo.src, photo.downloadName);
          showToast(`Téléchargement lancé : ${photo.downloadName}`);
        }
      }
    });

    if (videosGrid) {
      videosGrid.addEventListener('click', (e) => {
        const previewBtn = e.target.closest('.js-preview-video');
        if (previewBtn) {
          const vid = model.videos[Number(previewBtn.dataset.videoIdx)];
          if (!vid) return;
          openPreviewModal({
            tag: '// LECTURE FLUX B-ROLL 4K',
            title: vid.title,
            bodyHtml: `
              <div class="w-full bg-absolute-black border border-titanium-border overflow-hidden">
                <video src="${vid.src}" poster="${vid.poster}" controls autoplay playsinline class="w-full max-h-[60vh]"></video>
              </div>
              <p class="mt-3 text-xs font-label-technical text-primary uppercase">${vid.duration} • ${vid.meta}</p>`,
            onDownload: () => {
              triggerLocalDownload(vid.src, vid.downloadName);
              showToast(`Téléchargement lancé : ${vid.downloadName}`);
            },
          });
          return;
        }

        const dlVidBtn = e.target.closest('.js-download-video');
        if (dlVidBtn) {
          const vid = model.videos[Number(dlVidBtn.dataset.videoIdx)];
          if (vid) {
            triggerLocalDownload(vid.src, vid.downloadName);
            showToast(`Téléchargement lancé : ${vid.downloadName}`);
          }
          return;
        }

        const audioBtn = e.target.closest('.js-download-audio');
        if (audioBtn) {
          showToast(`Téléchargement audio lancé : ${audioBtn.dataset.audioFile}`);
        }
      });
    }

    if (telemetryBody) {
      telemetryBody.addEventListener('click', (e) => {
        const dlBtn = e.target.closest('.js-download-telemetry');
        if (!dlBtn) return;
        const row = model.telemetry[Number(dlBtn.dataset.telemetryIdx)];
        if (row) showToast(`Téléchargement de la fiche technique : ${row.file}`);
      });
    }

    const batchDownloadBtn = document.getElementById('downloadBatchBtn');
    if (batchDownloadBtn) {
      batchDownloadBtn.addEventListener('click', () => {
        if (basket.length === 0) {
          showToast('Votre sélection presse est vide.');
          return;
        }
        const totalTxt = document.getElementById('basketTotalWeight')?.textContent || '';
        showToast(
          `Archive ZIP en préparation (${basket.length} asset${basket.length > 1 ? 's' : ''} — ${totalTxt}).`
        );
      });
    }

    const basketToggleBtn = document.getElementById('toggleBasketBtn');
    const basketBody = document.getElementById('basketItemsContainer');
    const basketFooter = document.getElementById('basketFooter');
    if (basketToggleBtn && basketBody && basketFooter) {
      basketToggleBtn.addEventListener('click', () => {
        const collapsed = basketBody.classList.toggle('hidden');
        basketFooter.classList.toggle('hidden', collapsed);
        basketToggleBtn.querySelector('span').textContent = collapsed
          ? 'expand_less'
          : 'expand_more';
      });
    }

    // Category tabs & Search
    const tabs = document.querySelectorAll('.filter-tab');
    const assetGroups = document.querySelectorAll('.asset-group');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.remove('bg-primary', 'text-absolute-black', 'font-semibold');
          t.classList.add('bg-surface-container-low', 'text-muted-silver');
        });
        tab.classList.add('bg-primary', 'text-absolute-black', 'font-semibold');
        tab.classList.remove('bg-surface-container-low', 'text-muted-silver');

        const filter = tab.getAttribute('data-filter');
        assetGroups.forEach((group) => {
          group.style.display =
            filter === 'all' || group.getAttribute('data-category') === filter ? 'block' : 'none';
        });
      });
    });

    const searchInput = document.getElementById('assetSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const term = e.target.value.trim().toLowerCase();
        document.querySelectorAll('.asset-group .carbon-card').forEach((card) => {
          const text = card.textContent.toLowerCase();
          card.style.display = !term || text.includes(term) ? '' : 'none';
        });
      });
    }

    // Track test form
    const trackForm = document.getElementById('track-request-form');
    if (trackForm) {
      const savedUser =
        sessionStorage.getItem('rodin_press_user') ||
        localStorage.getItem('rodin_press_user') ||
        '';
      if (savedUser && trackForm.email && !trackForm.email.value) {
        trackForm.email.value = savedUser;
      }

      const submitBtn = trackForm.querySelector('button[type="submit"]');
      trackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!trackForm.checkValidity()) {
          trackForm.reportValidity();
          return;
        }
        const modelId = new URLSearchParams(window.location.search).get('model') || '';
        const payload = {
          publication: trackForm.publication?.value?.trim() || '',
          journalistName: trackForm.journalistName?.value?.trim() || '',
          email: trackForm.email?.value?.trim() || savedUser,
          circuit: trackForm.circuit?.value || '',
          modelId,
        };
        if (submitBtn) submitBtn.disabled = true;
        try {
          const res = await fetch('/api/press/track-request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || "Erreur lors de l'envoi.");
          }
          showToast(
            `Demande d'accréditation (${data.reference || 'enregistrée'}) transmise à la Direction de Presse Rodin Cars.`
          );
          trackForm.reset();
          if (savedUser && trackForm.email) trackForm.email.value = savedUser;
        } catch (err) {
          showToast(err.message || "Impossible d'envoyer la demande.", true);
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSharedControls();
    initModelsPage();
    initMediaPage();
  });
})();
