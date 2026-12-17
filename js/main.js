/* ==========================================================================
   RODIN — Interactions & Scroll Animations (GSAP + ScrollTrigger)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  initHeaderAndDrawer();
  initVolumeToggle();
  initComparisonSlider();
  initAtelierShowcase(prefersReducedMotion);
  initGallerySliders();
  initConfiguratorBridge();
  initForms();

  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);

    if (!prefersReducedMotion) {
      initHeroScrollSequence();
      initGroupTextEffetBlur();
      initSpeedBlurSections();
      initScrollReveals();
    }

    window.addEventListener('load', () => {
      ScrollTrigger.refresh();
      syncHashScrollPosition();
    });
  }

  if (window.location.hash && !window.location.hash.startsWith('#sel=')) {
    requestAnimationFrame(() => syncHashScrollPosition());
  }
});

let programmaticScrollUntil = 0;
let activeSpeedScrollTween = null;

function scrollToSectionTarget(target, smooth = true) {
  if (!target) return;
  programmaticScrollUntil = Date.now() + (smooth ? 1600 : 600);
  if (activeSpeedScrollTween) {
    activeSpeedScrollTween.kill();
    activeSpeedScrollTween = null;
  }
  if (typeof ScrollTrigger !== 'undefined') {
    ScrollTrigger.refresh();
  }
  const header = document.getElementById('site-header');
  const offset = header ? header.offsetHeight : 0;
  const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - offset));
  window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
}

function syncHashScrollPosition() {
  const hash = window.location.hash;
  if (!hash || hash.startsWith('#sel=')) return;
  const target = document.getElementById(decodeURIComponent(hash.slice(1)));
  if (target) {
    scrollToSectionTarget(target, false);
  }
}

/* --------------------------------------------------------------------------
   1. Sticky Header & Fullscreen Burger Drawer
   -------------------------------------------------------------------------- */
function initHeaderAndDrawer() {
  const header = document.getElementById('site-header');
  const toggleBtn = document.getElementById('menu-toggle');
  const closeBtn = document.getElementById('menu-close');
  const drawer = document.getElementById('nav-drawer');

  if (header) {
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  if (!toggleBtn || !drawer) return;

  const setOpen = (isOpen) => {
    drawer.classList.toggle('is-open', isOpen);
    drawer.setAttribute('aria-hidden', String(!isOpen));
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    document.body.style.overflow = isOpen ? 'hidden' : '';
  };

  toggleBtn.addEventListener('click', () => setOpen(true));
  if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', (e) => {
      const reason = link.getAttribute('data-select-reason');
      if (reason) {
        const reasonSelect = document.querySelector('#contact-form select[name="reason"]');
        if (reasonSelect) reasonSelect.value = reason;
      }
      setOpen(false);

      const href = link.getAttribute('href') || '';
      if (href.includes('#')) {
        const url = new URL(href, window.location.href);
        const norm = (p) => (p === '/' ? '/index.html' : p);
        if (norm(url.pathname) === norm(window.location.pathname) && url.hash) {
          const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
          if (target) {
            e.preventDefault();
            if (window.history && window.history.replaceState) {
              window.history.replaceState(null, '', url.hash);
            }
            requestAnimationFrame(() => scrollToSectionTarget(target, true));
          }
        }
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
      setOpen(false);
    }
  });
}

/* --------------------------------------------------------------------------
   2. Hero Scroll Sequence (GT2_Reveal_edit_V3) & Volume Toggle
   -------------------------------------------------------------------------- */
function initHeroScrollSequence() {
  const hero = document.getElementById('hero');
  const canvas = document.getElementById('hero-canvas');
  if (!hero || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const FRAME_COUNT = 25;
  const frames = new Array(FRAME_COUNT);
  let currentFrame = 0;

  const frameUrl = (index) =>
    `assets/hero-sequence/frame-${String(index + 1).padStart(2, '0')}.webp`;

  const drawCover = (img) => {
    const cw = canvas.width;
    const ch = canvas.height;
    if (!cw || !ch || !img || !img.complete || !img.naturalWidth) return;

    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const offsetX = (cw - drawW) * 0.5;
    const offsetY = (ch - drawH) * 0.5;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  };

  const renderFrame = (index) => {
    for (let i = index; i >= 0; i -= 1) {
      const candidate = frames[i];
      if (candidate && candidate.complete && candidate.naturalWidth) {
        drawCover(candidate);
        return;
      }
    }
  };

  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = hero.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    renderFrame(currentFrame);
  };

  for (let i = 0; i < FRAME_COUNT; i += 1) {
    const img = new Image();
    img.src = frameUrl(i);
    if (i === 0) {
      img.addEventListener('load', () => renderFrame(currentFrame), { once: true });
    }
    frames[i] = img;
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });

  const playhead = { frame: 0 };
  const statement = document.getElementById('hero-statement');
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: '+=900',
      pin: true,
      scrub: 0.35,
      anticipatePin: 1
    }
  });

  tl.to(playhead, {
    frame: FRAME_COUNT - 1,
    ease: 'none',
    duration: 0.82,
    onUpdate: () => {
      const idx = Math.min(FRAME_COUNT - 1, Math.max(0, Math.round(playhead.frame)));
      if (idx !== currentFrame) {
        currentFrame = idx;
        renderFrame(currentFrame);
      }
    }
  }).to({}, { duration: 0.18 });

  if (statement) {
    tl.fromTo(
      statement,
      {
        opacity: 1,
        filter: 'blur(0px)',
        y: 0
      },
      {
        opacity: 0,
        filter: 'blur(20px)',
        y: -16,
        duration: 0.47,
        ease: 'power2.out'
      },
      0.15
    );
  }
}

function initVolumeToggle() {
  const btn = document.getElementById('volume-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const muted = btn.classList.toggle('is-muted');
    btn.setAttribute('aria-pressed', String(muted));
  });
}

/* --------------------------------------------------------------------------
   3. GroupTextEffetblur (25:15 & NOT FROM NOWHERE)
      Pinned sections (fixed background + fixed vertical lines),
      texts scroll bottom-to-top and transition with a blur effect.
   -------------------------------------------------------------------------- */
function initGroupTextEffetBlur() {
  const sections = document.querySelectorAll('.blur-scroll-section');
  if (sections.length === 0) return;

  sections.forEach((section) => {
    const stage = section.querySelector('.blur-stage');
    const items = gsap.utils.toArray(section.querySelectorAll('.blur-text-item'));

    if (!stage || items.length === 0) return;

    const titleItem = items[0];
    const bodyItems = items.slice(1);

    // Title is immediately visible & sharp so entering the section never shows a blank screen
    gsap.set(titleItem, {
      yPercent: -50,
      y: 0,
      opacity: 1,
      filter: 'blur(0px)',
      pointerEvents: 'auto'
    });

    gsap.set(bodyItems, {
      yPercent: -50,
      y: 130,
      opacity: 0,
      filter: 'blur(18px)',
      pointerEvents: 'none'
    });

    const scrollDistance = Math.max(1400, (items.length - 0.5) * 760);

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: `+=${scrollDistance}`,
        pin: stage,
        scrub: 0.75,
        anticipatePin: 1
      }
    });

    items.forEach((item, index) => {
      const holdEnd = item.getAttribute('data-hold-end') === 'true';

      if (index === 0) {
        // Hold title briefly at top of pin, then clear upward as first paragraph enters
        tl.to(
          item,
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.45,
            ease: 'none'
          },
          0
        );

        if (!holdEnd && items.length > 1) {
          tl.to(
            item,
            {
              y: -130,
              opacity: 0,
              filter: 'blur(18px)',
              duration: 0.45,
              ease: 'power2.out'
            },
            0.45
          );
          tl.set(item, { pointerEvents: 'none' }, 0.9);
        }
        return;
      }

      const startAt = 0.45 + (index - 1) * 1.15;

      tl.set(item, { pointerEvents: 'auto' }, startAt + 0.15);

      // Enter from bottom into sharp focus
      tl.to(
        item,
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 0.55,
          ease: 'power2.out'
        },
        startAt
      );

      // Hold in center for comfortable reading
      tl.to(
        item,
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: holdEnd ? 0.85 : 0.45,
          ease: 'none'
        },
        startAt + 0.55
      );

      if (!holdEnd) {
        // Exit upward with blur
        tl.to(
          item,
          {
            y: -130,
            opacity: 0,
            filter: 'blur(18px)',
            duration: 0.55,
            ease: 'power2.in'
          },
          startAt + 1.0
        );

        tl.set(item, { pointerEvents: 'none' }, startAt + 1.55);
      }
    });
  });
}

/* --------------------------------------------------------------------------
   4. Speed & Vertical Directional Blur Entrance (Born to Competition - Option B)
   -------------------------------------------------------------------------- */
function initSpeedBlurSections() {
  const section = document.getElementById('born-to-competition');
  const stage = document.querySelector('#born-to-competition .js-speed-stage');
  if (!section || !stage) return;

  const filterId = stage.getAttribute('data-blur-filter');
  const blurNode = filterId
    ? document.querySelector(`#${filterId} feGaussianBlur`)
    : null;

  gsap.set(stage, {
    y: 140,
    scaleY: 1.22,
    scaleX: 0.97,
    opacity: 0.35
  });

  ScrollTrigger.create({
    trigger: section,
    start: 'top 88%',
    once: true,
    onEnter: () => {
      if (Date.now() >= programmaticScrollUntil) {
        const targetY = Math.round(section.getBoundingClientRect().top + window.scrollY);
        const scrollProxy = { y: window.scrollY };

        const cancelOnReverseWheel = (e) => {
          if (e.deltaY < -5 && activeSpeedScrollTween) {
            activeSpeedScrollTween.kill();
            activeSpeedScrollTween = null;
          }
        };
        window.addEventListener('wheel', cancelOnReverseWheel, { passive: true });

        activeSpeedScrollTween = gsap.to(scrollProxy, {
          y: targetY,
          duration: 0.75,
          ease: 'power4.out',
          onUpdate: () => {
            window.scrollTo({ top: scrollProxy.y, behavior: 'instant' });
          },
          onComplete: () => {
            activeSpeedScrollTween = null;
            window.removeEventListener('wheel', cancelOnReverseWheel);
          }
        });
      }

      const tl = gsap.timeline();

      tl.to(
        stage,
        {
          y: 0,
          scaleY: 1,
          scaleX: 1,
          opacity: 1,
          duration: 0.75,
          ease: 'power4.out'
        },
        0
      );

      if (blurNode) {
        const motionState = { blurY: 0 };

        // Sharp peak of vertical motion blur then rapid settle to 0
        tl.to(
          motionState,
          {
            blurY: 48,
            duration: 0.16,
            ease: 'power2.out',
            onUpdate: () => {
              const yVal = motionState.blurY;
              blurNode.setAttribute('stdDeviation', `0 ${yVal.toFixed(2)}`);
              // Slight brightness change forces GPU compositor to repaint SVG filter every frame
              stage.style.filter = `url(#${filterId}) brightness(${(1 + yVal * 0.002).toFixed(3)})`;
            }
          },
          0
        ).to(
          motionState,
          {
            blurY: 0,
            duration: 0.59,
            ease: 'power4.out',
            onUpdate: () => {
              const yVal = Math.max(0, motionState.blurY);
              blurNode.setAttribute('stdDeviation', `0 ${yVal.toFixed(2)}`);
              stage.style.filter = `url(#${filterId}) brightness(${(1 + yVal * 0.002).toFixed(3)})`;
            },
            onComplete: () => {
              blurNode.setAttribute('stdDeviation', '0 0');
              stage.style.filter = '';
            }
          },
          0.16
        );
      }
    }
  });
}

/* --------------------------------------------------------------------------
   5. Scroll-Triggered Section Reveals
   -------------------------------------------------------------------------- */
function initScrollReveals() {
  gsap.utils.toArray('.js-reveal').forEach((el) => {
    gsap.from(el, {
      y: 44,
      opacity: 0,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 84%',
        once: true
      }
    });
  });

  gsap.utils.toArray('.js-line-reveal').forEach((line) => {
    gsap.from(line, {
      scaleY: 0,
      duration: 0.85,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: line,
        start: 'top 88%',
        once: true
      }
    });
  });

  const mosaicItems = gsap.utils.toArray('.js-mosaic-item');
  if (mosaicItems.length > 0) {
    gsap.from(mosaicItems, {
      y: 36,
      opacity: 0,
      duration: 0.75,
      stagger: 0.08,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '#showcase-mosaic',
        start: 'top 80%',
        once: true
      }
    });
  }
}

/* --------------------------------------------------------------------------
   5. SC410 / GT2 Interactive Comparison Slider (ROAD / RACE)
   -------------------------------------------------------------------------- */
function initComparisonSlider() {
  const slider = document.getElementById('comparison-slider');
  if (!slider) return;

  let currentPct = 50;
  let dragging = false;
  let activePointerId = null;
  let cachedRect = null;
  let pendingClientX = null;
  let rafId = 0;

  const setPosition = (pct) => {
    currentPct = Math.max(2, Math.min(98, pct));
    const edgeScale = Math.max(0, Math.min((currentPct - 2) / 10, (98 - currentPct) / 10, 1));
    slider.style.setProperty('--split', `${currentPct}%`);
    slider.style.setProperty('--fade-scale', edgeScale.toFixed(3));
    slider.setAttribute('aria-valuenow', String(Math.round(currentPct)));
  };

  const applyClientX = (clientX) => {
    const rect = cachedRect || slider.getBoundingClientRect();
    if (!rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(pct);
  };

  const scheduleUpdate = (clientX) => {
    pendingClientX = clientX;
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      if (pendingClientX !== null) {
        const x = pendingClientX;
        pendingClientX = null;
        applyClientX(x);
      }
    });
  };

  slider.addEventListener('dragstart', (e) => {
    e.preventDefault();
  });

  slider.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    activePointerId = e.pointerId;
    cachedRect = slider.getBoundingClientRect();
    try {
      slider.setPointerCapture(e.pointerId);
    } catch (_) {
      // Fallback handled by window listeners
    }
    applyClientX(e.clientX);
  });

  const handlePointerMove = (e) => {
    if (!dragging) return;
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    scheduleUpdate(e.clientX);
  };

  const stopDragging = (e) => {
    if (!dragging) return;
    if (e && activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) {
      return;
    }
    if (activePointerId !== null) {
      try {
        if (slider.hasPointerCapture(activePointerId)) {
          slider.releasePointerCapture(activePointerId);
        }
      } catch (_) {}
    }
    dragging = false;
    activePointerId = null;
    cachedRect = null;
    pendingClientX = null;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  slider.addEventListener('pointermove', handlePointerMove);
  slider.addEventListener('pointerup', stopDragging);
  slider.addEventListener('pointercancel', stopDragging);
  slider.addEventListener('lostpointercapture', stopDragging);
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', stopDragging);
  window.addEventListener('blur', () => stopDragging());
  window.addEventListener('resize', () => {
    if (dragging) cachedRect = slider.getBoundingClientRect();
  });

  slider.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition(currentPct - 4);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition(currentPct + 4);
    }
  });
}

/* --------------------------------------------------------------------------
   6. Design & Conception Bento Showcase + Editorial Split-Screen Modal
   -------------------------------------------------------------------------- */
function initAtelierShowcase(prefersReducedMotion) {
  const section = document.getElementById('showcase-mosaic');
  const modal = document.getElementById('atelier-modal');
  if (!section || !modal) return;

  const CHAPTERS = [
    {
      index: '01',
      title: 'NO COMPROMISES',
      text: 'Here, competition is not a derivative, it is the starting point. The SC410 GT2 is developed for racing, nothing more, nothing else. Its road-going version, the SC410, derives from this DNA. A philosophy that goes against conventional practices, where the road adapts to competition, not the other way around. No compromises in the design, no concessions in development. And so that the enjoyment can be multiplied, several variants of the SC410 will be brought to market, offering different levels of driving pleasure!',
      type: 'video',
      src: 'assets/videos/sc410-seethrough.mp4',
      poster: 'assets/images/sc410-seethrough-poster.webp',
      alt: 'RODIN SC410 GT2 see-through carbon chassis and engineering animation'
    },
    {
      index: '02',
      title: 'OFF-TRACK',
      text: 'This is the name given to this piece. A kind of starting point for the new era RODIN is entering. An ancestral connection, rooted in New Zealand, our land of origin, through this 38,000-year-old Kauri wood, combined with an unconventional, curved and dynamic perspective, like our upcoming models, crafted according to the finest traditions of automotive craftsmanship.',
      type: 'video',
      src: 'assets/videos/manifesto-uno.mp4',
      poster: 'assets/images/manifesto-uno-poster.webp',
      alt: 'RODIN craftsmanship atelier film showing hand-formed coachwork'
    },
    {
      index: '03',
      title: 'NO DONOR HERE',
      text: 'The freedom to create without a template, the boldness to follow no formula. The SC410 GT2 is conceived, developed, shaped and produced by RODIN, according to our own unique vision. An approach in which independence and mastery of craftsmanship give rise to a truly unique car. Without equal.',
      type: 'image',
      src: 'assets/GT2-Track-63-Telaio-Alto.png',
      alt: 'RODIN SC410 GT2 bespoke carbon chassis architecture',
      darkStage: true
    },
    {
      index: '04',
      title: 'ITALIAN TOUCH',
      text: 'The design of the SC410 was entrusted to Signum Stile, based in Milan, Italy. This brings a dimension that goes beyond mere aesthetics. A combination of elegance, sensual lines, character and emotion, while giving performance its rightful place. The mechanical elements become objects of desire, making the SC410 much more than a machine.',
      type: 'image',
      src: 'assets/images/design-render-champagne.webp',
      alt: 'RODIN SC410 champagne design render by Signum Stile',
      slides: [
        {
          src: 'assets/images/design-render-champagne.webp',
          alt: 'RODIN SC410 champagne design render by Signum Stile'
        },
        {
          src: 'assets/images/design-sketch-sinuosa.webp',
          alt: 'RODIN SC410 sinuosa design sketch'
        },
        {
          src: 'assets/images/design-sketch-speedform.webp',
          alt: 'RODIN SC410 speedform design sketch'
        }
      ],
      darkStage: true
    },
    {
      index: '05',
      title: 'A CONNOISSEUR\'S CHOICE',
      text: 'All variants of the SC410 will be equipped with a V10 engine developed and built by RODIN. This significant choice goes beyond the simple pursuit of power. It embodies a passionate vision of the automobile, where mechanical refinement, character and sensations take centre stage. Its distinctive sound, its climb through the rev range and its immediate response to throttle input create an incomparable sensory experience. A connoisseur’s choice, against the prevailing trends of the times…',
      type: 'video',
      src: 'assets/GT2-Track-67-Motore-LightBlade-4K.mp4',
      alt: 'RODIN SC410 GT2 V10 engine and rear light blade film'
    }
  ];

  const italianSlider = document.getElementById('italian-touch-slider');
  if (italianSlider) {
    const slides = Array.from(italianSlider.querySelectorAll('.atelier-card__slide'));
    if (slides.length > 1) {
      let slideIdx = 0;
      setInterval(() => {
        slides[slideIdx].classList.remove('is-active');
        slideIdx = (slideIdx + 1) % slides.length;
        slides[slideIdx].classList.add('is-active');
      }, 3500);
    }
  }

  const previewVideos = Array.from(section.querySelectorAll('.js-atelier-video'));
  const mediaWrap = document.getElementById('atelier-modal-media');
  const mediaStage = document.getElementById('atelier-modal-media-stage');
  const modalImg = document.getElementById('atelier-modal-img');
  const modalVideo = document.getElementById('atelier-modal-video');
  const zoomBtn = document.getElementById('atelier-modal-zoom');
  const sliderControls = document.getElementById('atelier-modal-slider-controls');
  const slidePrevBtn = document.getElementById('atelier-modal-slide-prev');
  const slideNextBtn = document.getElementById('atelier-modal-slide-next');
  const slideCounter = document.getElementById('atelier-modal-slide-counter');
  const titleEl = document.getElementById('atelier-modal-title');
  const textEl = document.getElementById('atelier-modal-text');
  const closeBtn = document.getElementById('atelier-modal-close');
  const prevBtn = document.getElementById('atelier-modal-prev');
  const nextBtn = document.getElementById('atelier-modal-next');

  let activeIdx = 0;
  let activeSlideIdx = 0;
  let lastTrigger = null;
  let sectionVisible = false;

  const syncPreviewVideos = () => {
    const shouldPlay = sectionVisible && modal.hidden && !prefersReducedMotion;
    previewVideos.forEach((video) => {
      if (shouldPlay) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  };

  if (typeof IntersectionObserver !== 'undefined' && previewVideos.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        sectionVisible = entries.some((entry) => entry.isIntersecting);
        syncPreviewVideos();
      },
      { threshold: 0.15 }
    );
    observer.observe(section);
  }

  const setZoom = (zoomed) => {
    if (!mediaWrap || !zoomBtn || !mediaStage) return;
    mediaWrap.classList.toggle('is-zoomed', zoomed);
    zoomBtn.setAttribute('aria-pressed', String(zoomed));
    zoomBtn.setAttribute('aria-label', zoomed ? 'Reset zoom' : 'Zoom image');
    if (!zoomed) {
      mediaStage.scrollTop = 0;
      mediaStage.scrollLeft = 0;
    }
  };

  const renderModalSlide = (slideIndex) => {
    const ch = CHAPTERS[activeIdx];
    const slides = Array.isArray(ch?.slides) ? ch.slides : null;
    if (!slides || slides.length === 0 || !modalImg) return;
    activeSlideIdx = (slideIndex + slides.length) % slides.length;
    const current = slides[activeSlideIdx];
    setZoom(false);
    modalImg.src = current.src;
    modalImg.alt = current.alt;
    if (slideCounter) {
      slideCounter.textContent = `${activeSlideIdx + 1} / ${slides.length}`;
    }
  };

  const renderChapter = (index) => {
    activeIdx = (index + CHAPTERS.length) % CHAPTERS.length;
    activeSlideIdx = 0;
    const ch = CHAPTERS[activeIdx];

    setZoom(false);
    if (titleEl) titleEl.textContent = ch.title;
    if (textEl) textEl.textContent = ch.text;

    if (ch.type === 'video') {
      mediaWrap?.classList.remove('is-plate', 'is-dark-stage');
      if (modalImg) {
        modalImg.hidden = true;
        modalImg.removeAttribute('src');
      }
      if (zoomBtn) zoomBtn.hidden = true;
      if (sliderControls) sliderControls.hidden = true;
      if (modalVideo) {
        modalVideo.hidden = false;
        if (modalVideo.getAttribute('src') !== ch.src) {
          modalVideo.src = ch.src;
          if (ch.poster) {
            modalVideo.poster = ch.poster;
          } else {
            modalVideo.removeAttribute('poster');
          }
        }
        modalVideo.currentTime = 0;
        modalVideo.muted = true;
        modalVideo.play().catch(() => {});
      }
    } else {
      mediaWrap?.classList.add('is-plate');
      mediaWrap?.classList.toggle('is-dark-stage', Boolean(ch.darkStage));
      if (modalVideo) {
        modalVideo.pause();
        modalVideo.hidden = true;
        modalVideo.removeAttribute('src');
        modalVideo.load();
      }
      if (modalImg) {
        modalImg.hidden = false;
        if (Array.isArray(ch.slides) && ch.slides.length > 0) {
          renderModalSlide(0);
          if (sliderControls) sliderControls.hidden = ch.slides.length <= 1;
        } else {
          modalImg.src = ch.src;
          modalImg.alt = ch.alt;
          if (sliderControls) sliderControls.hidden = true;
        }
      }
      if (zoomBtn) zoomBtn.hidden = false;
    }
  };

  const openModal = (index, triggerEl) => {
    lastTrigger = triggerEl || document.activeElement;
    renderChapter(index);
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    syncPreviewVideos();
    requestAnimationFrame(() => {
      modal.classList.add('is-open');
      closeBtn?.focus({ preventScroll: true });
    });
  };

  const closeModal = () => {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (modalVideo) {
      modalVideo.pause();
      modalVideo.removeAttribute('src');
      modalVideo.load();
    }
    setZoom(false);
    document.body.style.overflow = '';
    setTimeout(() => {
      if (!modal.classList.contains('is-open')) {
        modal.hidden = true;
        syncPreviewVideos();
        lastTrigger?.focus?.({ preventScroll: true });
      }
    }, 280);
  };

  section.querySelectorAll('.atelier-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (window.getSelection?.()?.toString()) return;
      const idx = Number(card.getAttribute('data-atelier-index'));
      const cta = card.querySelector('[data-atelier-open]') || card;
      if (!Number.isNaN(idx)) openModal(idx, e.target.closest('button') || cta);
    });
  });

  closeBtn?.addEventListener('click', closeModal);
  slidePrevBtn?.addEventListener('click', () => renderModalSlide(activeSlideIdx - 1));
  slideNextBtn?.addEventListener('click', () => renderModalSlide(activeSlideIdx + 1));
  modal.querySelector('[data-atelier-close]')?.addEventListener('click', closeModal);
  prevBtn?.addEventListener('click', () => renderChapter(activeIdx - 1));
  nextBtn?.addEventListener('click', () => renderChapter(activeIdx + 1));
  zoomBtn?.addEventListener('click', () => {
    setZoom(!mediaWrap?.classList.contains('is-zoomed'));
  });

  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
    } else if (e.key === 'ArrowLeft' && document.activeElement !== modalVideo) {
      e.preventDefault();
      renderChapter(activeIdx - 1);
    } else if (e.key === 'ArrowRight' && document.activeElement !== modalVideo) {
      e.preventDefault();
      renderChapter(activeIdx + 1);
    } else if (e.key === 'Tab') {
      const focusables = Array.from(
        modal.querySelectorAll('button:not([hidden]), video[controls]:not([hidden])')
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

/* --------------------------------------------------------------------------
   7. Gold Gallery Carousel
   -------------------------------------------------------------------------- */
function initGallerySliders() {
  document.querySelectorAll('[data-gallery-row]').forEach((row) => {
    const track = row.querySelector('.gallery-track');
    const prevBtn = row.querySelector('.gallery-arrow--prev');
    const nextBtn = row.querySelector('.gallery-arrow--next');
    const slides = row.querySelectorAll('.gallery-slide');

    if (!track || !prevBtn || !nextBtn || slides.length < 2) return;

    let activeIndex = 0;

    const updateTrack = () => {
      const maxOffset = Math.max(0, track.scrollWidth - row.clientWidth);
      const slideOffset = slides[activeIndex].offsetLeft - slides[0].offsetLeft;
      const offset =
        activeIndex === 0
          ? 0
          : activeIndex === slides.length - 1
            ? maxOffset
            : Math.min(slideOffset, maxOffset);
      track.style.transform = `translate3d(-${offset}px, 0, 0)`;
    };

    prevBtn.addEventListener('click', () => {
      activeIndex = (activeIndex - 1 + slides.length) % slides.length;
      updateTrack();
    });

    nextBtn.addEventListener('click', () => {
      activeIndex = (activeIndex + 1) % slides.length;
      updateTrack();
    });

    window.addEventListener('resize', updateTrack);
  });
}

/* --------------------------------------------------------------------------
   7. Embedded SC 410 Configurator Bridge (Lazy Load + Color/Modal Sync)
   -------------------------------------------------------------------------- */
function initConfiguratorBridge() {
  const section = document.getElementById('create-your-own');
  const frame = document.getElementById('configurator-frame');
  if (!section || !frame) return;

  const baseSrc = frame.getAttribute('data-src') || 'configurateur/index.html?embed=1';
  const parentBase = window.location.href.split('#')[0].split('?')[0];
  const params = new URLSearchParams(window.location.search);
  const paintParam = params.get('paint')?.trim() || '';
  const selParam = params.get('sel')?.trim() || '';

  let targetHash = '';
  if (selParam) {
    targetHash = `#sel=${encodeURIComponent(selParam)}`;
  } else if (paintParam) {
    targetHash = `#${encodeURIComponent(paintParam)}`;
  } else if (window.location.hash.startsWith('#sel=')) {
    targetHash = window.location.hash;
  }

  const sep = baseSrc.includes('?') ? '&' : '?';
  const targetUrl = `${baseSrc}${sep}parent=${encodeURIComponent(parentBase)}${targetHash}`;

  const loadFrame = () => {
    if (!frame.getAttribute('src')) {
      frame.src = targetUrl;
    }
  };

  if (
    targetHash ||
    window.location.hash === '#create-your-own' ||
    typeof IntersectionObserver === 'undefined'
  ) {
    loadFrame();
    if ((paintParam || selParam) && window.location.hash !== '#create-your-own') {
      requestAnimationFrame(() => section.scrollIntoView({ behavior: 'auto' }));
    }
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadFrame();
          observer.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    observer.observe(section);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow) return;
    if (window.location.origin !== 'null' && event.origin !== window.location.origin) return;

    const data = event.data;
    if (!data || typeof data !== 'object') return;

    if (data.type === 'rodin:bg' && typeof data.color === 'string') {
      section.style.setProperty('--color-config-top', data.color);
    }
  });
}

/* --------------------------------------------------------------------------
   8. Contact & Newsletter Forms
   -------------------------------------------------------------------------- */
function createInquiryModal() {
  const modal = document.createElement('div');
  modal.className = 'inquiry-modal';
  modal.id = 'inquiry-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'inquiry-modal-message');
  modal.setAttribute('aria-hidden', 'true');
  modal.hidden = true;

  modal.innerHTML = `
    <div class="inquiry-modal__backdrop" data-inquiry-close></div>
    <div class="inquiry-modal__dialog">
      <button
        type="button"
        class="inquiry-modal__close"
        aria-label="Close and return to homepage"
      >&times;</button>
      <p class="inquiry-modal__message" id="inquiry-modal-message">
        Thank you. Your private inquiry has been recorded.
      </p>
    </div>
  `;

  document.body.appendChild(modal);

  const closeBtn = modal.querySelector('.inquiry-modal__close');
  const backdrop = modal.querySelector('[data-inquiry-close]');

  const closeModal = () => {
    if (modal.hidden) return;
    const isHomepage =
      !document.body.classList.contains('contact-page') &&
      (window.location.pathname === '/' ||
        window.location.pathname.endsWith('/index.html'));

    if (!isHomepage) {
      window.location.href = 'index.html';
      return;
    }

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';

    if (window.location.hash) {
      history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });

    setTimeout(() => {
      if (!modal.classList.contains('is-open')) {
        modal.hidden = true;
      }
    }, 280);
  };

  const openModal = () => {
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      modal.classList.add('is-open');
      closeBtn?.focus({ preventScroll: true });
    });
  };

  closeBtn?.addEventListener('click', closeModal);
  backdrop?.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) {
      closeModal();
    }
  });

  return { openModal, closeModal };
}

function initForms() {
  const contactForm = document.getElementById('contact-form');
  const contactFeedback = document.getElementById('contact-feedback');

  if (contactForm) {
    const reasonParam = new URLSearchParams(window.location.search).get('reason');
    const reasonSelect = contactForm.querySelector('select[name="reason"]');
    if (reasonParam && reasonSelect) {
      const hasOption = Array.from(reasonSelect.options).some(
        (opt) => opt.value === reasonParam
      );
      if (hasOption) reasonSelect.value = reasonParam;
    }
  }

  if (contactForm && contactFeedback) {
    const inquiryModal = createInquiryModal();
    const submitBtn = contactForm.querySelector('button[type="submit"]');
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }

      const payload = {
        title: contactForm.title?.value || '',
        givenName: contactForm.givenName?.value?.trim() || '',
        lastName: contactForm.lastName?.value?.trim() || '',
        email: contactForm.email?.value?.trim() || '',
        countryCode: contactForm.countryCode?.value || '',
        phone: contactForm.phone?.value?.trim() || '',
        contactMode: contactForm.contactMode?.value || '',
        reason: contactForm.reason?.value || '',
        message: contactForm.message?.value?.trim() || '',
        source: document.body.classList.contains('contact-page') ? 'contact' : 'homepage',
      };

      if (submitBtn) submitBtn.disabled = true;
      contactFeedback.textContent = '';

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Unable to submit your inquiry right now.');
        }
        contactForm.reset();
        inquiryModal.openModal();
      } catch (err) {
        contactFeedback.textContent = err.message || 'Submission failed. Please try again.';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  const newsletterForm = document.getElementById('newsletter-form');
  const newsletterFeedback = document.getElementById('newsletter-feedback');

  if (newsletterForm && newsletterFeedback) {
    const nlBtn = newsletterForm.querySelector('button[type="submit"]');
    newsletterForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!newsletterForm.checkValidity()) {
        newsletterForm.reportValidity();
        return;
      }

      const emailInput = newsletterForm.querySelector('input[type="email"]');
      const email = emailInput ? emailInput.value.trim() : '';
      if (nlBtn) nlBtn.disabled = true;

      try {
        const res = await fetch('/api/newsletter/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            source: window.location.pathname || '/',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Subscription failed.');
        }
        newsletterFeedback.textContent = data.alreadySubscribed
          ? 'Already subscribed.'
          : 'Subscribed.';
        newsletterForm.reset();
      } catch (err) {
        newsletterFeedback.textContent = err.message || 'Subscription failed.';
      } finally {
        if (nlBtn) nlBtn.disabled = false;
      }
    });
  }
}
