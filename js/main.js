/* ==========================================================================
   RODIN — Interactions & Scroll Animations (GSAP + ScrollTrigger)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  initHeaderAndDrawer();
  initVolumeToggle();
  initComparisonSlider();
  initGallerySliders();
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
    });
  }
});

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
    link.addEventListener('click', () => {
      const reason = link.getAttribute('data-select-reason');
      if (reason) {
        const reasonSelect = document.querySelector('#contact-form select[name="reason"]');
        if (reasonSelect) reasonSelect.value = reason;
      }
      setOpen(false);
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

    gsap.set(items, {
      y: 110,
      opacity: 0,
      filter: 'blur(18px)',
      pointerEvents: 'none'
    });

    const scrollDistance = items.length * 800;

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
      const startAt = index === 0 ? 0 : index * 1.15 - 0.35;
      const holdEnd = item.getAttribute('data-hold-end') === 'true';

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
            y: -110,
            opacity: 0,
            filter: 'blur(18px)',
            duration: 0.55,
            ease: 'power2.in'
          },
          startAt + 1.0
        );

        tl.set(item, { pointerEvents: 'none' }, startAt + 1.4);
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
      const targetY = Math.round(section.getBoundingClientRect().top + window.scrollY);
      const scrollProxy = { y: window.scrollY };
      let scrollTween = null;

      const cancelOnReverseWheel = (e) => {
        if (e.deltaY < -5 && scrollTween) {
          scrollTween.kill();
          scrollTween = null;
        }
      };
      window.addEventListener('wheel', cancelOnReverseWheel, { passive: true });

      scrollTween = gsap.to(scrollProxy, {
        y: targetY,
        duration: 0.75,
        ease: 'power4.out',
        onUpdate: () => {
          window.scrollTo({ top: scrollProxy.y, behavior: 'instant' });
        },
        onComplete: () => {
          window.removeEventListener('wheel', cancelOnReverseWheel);
        }
      });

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

  const setPosition = (pct) => {
    currentPct = Math.max(2, Math.min(98, pct));
    slider.style.setProperty('--split', `${currentPct}%`);
    slider.setAttribute('aria-valuenow', String(Math.round(currentPct)));
  };

  const updateFromClientX = (clientX) => {
    const rect = slider.getBoundingClientRect();
    if (!rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(pct);
  };

  slider.addEventListener('pointerdown', (e) => {
    dragging = true;
    slider.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  });

  slider.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  });

  const stopDragging = () => {
    dragging = false;
  };

  slider.addEventListener('pointerup', stopDragging);
  slider.addEventListener('pointercancel', stopDragging);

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
   6. Gold Gallery Carousel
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
      const offset = activeIndex === 0 ? 0 : maxOffset;
      track.style.transform = `translate3d(-${offset}px, 0, 0)`;
    };

    prevBtn.addEventListener('click', () => {
      activeIndex = activeIndex === 0 ? 1 : 0;
      updateTrack();
    });

    nextBtn.addEventListener('click', () => {
      activeIndex = activeIndex === 1 ? 0 : 1;
      updateTrack();
    });

    window.addEventListener('resize', updateTrack);
  });
}

/* --------------------------------------------------------------------------
   7. Contact & Newsletter Forms
   -------------------------------------------------------------------------- */
function initForms() {
  const contactForm = document.getElementById('contact-form');
  const contactFeedback = document.getElementById('contact-feedback');

  if (contactForm && contactFeedback) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }
      contactFeedback.textContent = 'Thank you. Your private inquiry has been recorded.';
      contactForm.reset();
    });
  }

  const newsletterForm = document.getElementById('newsletter-form');
  const newsletterFeedback = document.getElementById('newsletter-feedback');

  if (newsletterForm && newsletterFeedback) {
    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!newsletterForm.checkValidity()) {
        newsletterForm.reportValidity();
        return;
      }
      newsletterFeedback.textContent = 'Subscribed.';
      newsletterForm.reset();
    });
  }
}
