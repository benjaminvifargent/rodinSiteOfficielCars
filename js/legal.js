/* ==========================================================================
   RODIN — Legal Pages Scroll-Spy Navigation
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const tocLinks = Array.from(document.querySelectorAll('.legal-toc__link'));
  const articles = Array.from(document.querySelectorAll('.legal-article[id]'));

  if (!tocLinks.length || !articles.length) return;

  const setActive = (id) => {
    tocLinks.forEach((link) => {
      const targetId = link.getAttribute('href')?.replace('#', '');
      link.classList.toggle('is-active', targetId === id);
    });
  };

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length > 0) {
          setActive(visible[0].target.id);
        }
      },
      {
        rootMargin: '-120px 0px -60% 0px',
        threshold: 0,
      }
    );

    articles.forEach((article) => observer.observe(article));
  }

  tocLinks.forEach((link) => {
    link.addEventListener('click', () => {
      const id = link.getAttribute('href')?.replace('#', '');
      if (id) setActive(id);
    });
  });
});
