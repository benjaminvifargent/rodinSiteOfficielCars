/* ==========================================================================
   RODIN — Story Page ("The Illuminated Spine" Scroll & Light Choreography)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const timeline = document.getElementById('story-timeline');
  const spineFill = document.getElementById('story-spine-fill');
  const spineHead = document.getElementById('story-spine-head');
  const chapters = Array.from(document.querySelectorAll('.js-story-chapter'));
  const indexLinks = Array.from(document.querySelectorAll('[data-story-link]'));
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!timeline || !chapters.length) return;

  initStoryGalleries();

  const setActiveIndex = (id) => {
    indexLinks.forEach((link) => {
      link.classList.toggle('is-active', link.getAttribute('data-story-link') === id);
    });
  };

  const animateCounters = (chapter) => {
    if (chapter.dataset.counted === 'true') return;
    chapter.dataset.counted = 'true';

    const counters = chapter.querySelectorAll('[data-count]');
    counters.forEach((el) => {
      const target = Number(el.getAttribute('data-count'));
      const suffix = el.getAttribute('data-suffix') || '';
      if (!Number.isFinite(target)) return;

      if (prefersReducedMotion || typeof gsap === 'undefined') {
        el.textContent = `${target}${suffix}`;
        return;
      }

      const state = { val: 0 };
      gsap.to(state, {
        val: target,
        duration: 0.95,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = `${Math.round(state.val)}${suffix}`;
        },
        onComplete: () => {
          el.textContent = `${target}${suffix}`;
        }
      });
    });
  };

  const illuminateAll = () => {
    chapters.forEach((ch) => {
      ch.classList.add('is-lit');
      animateCounters(ch);
    });
    if (spineFill) spineFill.style.transform = 'scaleY(1)';
  };

  if (prefersReducedMotion || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
    illuminateAll();

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible.length) setActiveIndex(visible[0].target.id);
        },
        { rootMargin: '-25% 0px -55% 0px' }
      );
      chapters.forEach((ch) => observer.observe(ch));
    }
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // Measure chapter node Y positions relative to timeline top
  let nodeOffsets = [];
  const measureNodes = () => {
    const tlHeight = timeline.offsetHeight || 1;
    nodeOffsets = chapters.map((ch) => {
      const node = ch.querySelector('.story-node');
      const y = ch.offsetTop + (node ? node.offsetTop : 84);
      return { id: ch.id, ch, y, frac: Math.min(1, Math.max(0, y / tlHeight)) };
    });
  };
  measureNodes();

  const updateSpine = (progress) => {
    const p = Math.min(1, Math.max(0, progress));
    const tlHeight = timeline.offsetHeight || 1;
    const beamY = p * tlHeight;

    if (spineFill) spineFill.style.transform = `scaleY(${p.toFixed(4)})`;
    if (spineHead) spineHead.style.transform = `translate3d(-50%, ${beamY.toFixed(1)}px, 0)`;

    let activeId = chapters[0].id;
    nodeOffsets.forEach(({ id, ch, y }) => {
      const reached = beamY >= y - 28;
      ch.classList.toggle('is-lit', reached);
      if (reached) {
        activeId = id;
        animateCounters(ch);
      }
    });
    setActiveIndex(activeId);
  };

  ScrollTrigger.create({
    trigger: timeline,
    start: 'top 54%',
    end: 'bottom 58%',
    scrub: 0.25,
    onRefresh: () => measureNodes(),
    onUpdate: (self) => updateSpine(self.progress)
  });

  // Progressive light & focus reveal for paragraphs, titles, metrics and cards
  gsap.utils.toArray('.js-story-reveal').forEach((el) => {
    gsap.fromTo(
      el,
      {
        opacity: 0.12,
        y: 24,
        filter: 'blur(8px)'
      },
      {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 90%',
          end: 'top 64%',
          scrub: 0.45
        }
      }
    );
  });

  window.addEventListener('load', () => {
    measureNodes();
    ScrollTrigger.refresh();
  });

  window.addEventListener('resize', () => {
    measureNodes();
  }, { passive: true });
});

function initStoryGalleries() {
  const galleries = Array.from(document.querySelectorAll('[data-story-gallery]'));
  const lightbox = document.getElementById('story-lightbox');
  const lbTitle = document.getElementById('story-lightbox-title');
  const lbCounter = document.getElementById('story-lightbox-counter');
  const lbImg = document.getElementById('story-lightbox-img');
  const lbCaption = document.getElementById('story-lightbox-caption');
  const lbPrev = document.getElementById('story-lightbox-prev');
  const lbNext = document.getElementById('story-lightbox-next');
  const lbClose = document.getElementById('story-lightbox-close');

  if (!galleries.length) return;

  let activeItems = [];
  let activeTitle = '';
  let activeIndex = 0;
  let lastTrigger = null;

  const formatIndex = (idx, total) =>
    `${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;

  const renderLightbox = (index) => {
    if (!activeItems.length || !lbImg) return;
    activeIndex = (index + activeItems.length) % activeItems.length;
    const item = activeItems[activeIndex];
    lbImg.src = item.src;
    lbImg.alt = item.alt;
    if (lbTitle) lbTitle.textContent = activeTitle;
    if (lbCounter) lbCounter.textContent = formatIndex(activeIndex, activeItems.length);
    if (lbCaption) lbCaption.textContent = item.alt;
  };

  const openLightbox = (items, title, index, trigger) => {
    if (!lightbox) return;
    activeItems = items;
    activeTitle = title;
    lastTrigger = trigger || document.activeElement;
    renderLightbox(index);
    lightbox.hidden = false;
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      lightbox.classList.add('is-open');
      lbClose?.focus({ preventScroll: true });
    });
  };

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setTimeout(() => {
      if (!lightbox.classList.contains('is-open')) {
        lightbox.hidden = true;
        lastTrigger?.focus?.({ preventScroll: true });
      }
    }, 240);
  };

  galleries.forEach((gallery) => {
    const stageBtn = gallery.querySelector('.story-gallery__stage');
    const stageImg = stageBtn?.querySelector('img');
    const countEl = stageBtn?.querySelector('.story-gallery__count');
    const thumbs = Array.from(gallery.querySelectorAll('.story-gallery__thumb'));
    const title = gallery.getAttribute('data-gallery-title') || 'RODIN ARCHIVE';

    if (!stageBtn || !stageImg || !thumbs.length) return;

    const items = thumbs.map((btn) => ({
      src: btn.getAttribute('data-src') || '',
      alt: btn.getAttribute('data-alt') || '',
      pos: btn.getAttribute('data-pos') || 'center'
    }));

    let current = 0;

    const selectItem = (idx) => {
      current = (idx + items.length) % items.length;
      const item = items[current];
      stageImg.src = item.src;
      stageImg.alt = item.alt;
      stageImg.style.objectPosition = item.pos;
      if (countEl) countEl.textContent = formatIndex(current, items.length);
      thumbs.forEach((btn, i) => {
        const selected = i === current;
        btn.classList.toggle('is-active', selected);
        btn.setAttribute('aria-selected', String(selected));
      });
    };

    thumbs.forEach((btn, idx) => {
      btn.addEventListener('click', () => selectItem(idx));
    });

    stageBtn.addEventListener('click', () => {
      openLightbox(items, title, current, stageBtn);
    });
  });

  lbClose?.addEventListener('click', closeLightbox);
  lightbox?.querySelector('[data-lightbox-close]')?.addEventListener('click', closeLightbox);
  lbPrev?.addEventListener('click', () => renderLightbox(activeIndex - 1));
  lbNext?.addEventListener('click', () => renderLightbox(activeIndex + 1));

  document.addEventListener('keydown', (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeLightbox();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      renderLightbox(activeIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      renderLightbox(activeIndex + 1);
    }
  });
}
