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
