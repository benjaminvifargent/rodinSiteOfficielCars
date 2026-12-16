/* ==========================================================================
   RODIN — Careers Page (Dynamic Jobs & Internships + Expressions of Interest)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!prefersReducedMotion && typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);

    gsap.utils.toArray('.js-careers-reveal').forEach((el) => {
      gsap.fromTo(
        el,
        { opacity: 0.15, y: 22 },
        {
          opacity: 1,
          y: 0,
          duration: 0.75,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        }
      );
    });
  }

  const jobsRoot = document.getElementById('careers-jobs-root');
  const filtersBar = document.getElementById('careers-type-filters');
  const roleSelect = document.getElementById('careers-role');
  const form = document.getElementById('careers-form');
  const feedback = document.getElementById('careers-feedback');
  const attachmentsInput = document.getElementById('careers-attachments');
  const attachmentsList = document.getElementById('careers-attachments-list');
  const dropzone = document.getElementById('careers-dropzone');

  let allJobs = [];
  let activeFilter = 'all';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatParagraphs(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join('');
  }

  function syncRoleOptions(jobs) {
    if (!roleSelect) return;
    const prevValue = roleSelect.value;
    const options = [
      '<option value="">Please select one</option>',
      ...jobs.map(
        (job) =>
          `<option value="${escapeHtml(job.title)}">${escapeHtml(job.title)}${
            job.type === 'internship' ? ' (Internship)' : ''
          }</option>`
      ),
      '<option value="General Expression of Interest">General Expression of Interest</option>',
    ];
    roleSelect.innerHTML = options.join('');
    if (prevValue && Array.from(roleSelect.options).some((opt) => opt.value === prevValue)) {
      roleSelect.value = prevValue;
    }
  }

  function scrollToApplicationForm(roleTitle) {
    if (roleSelect && roleTitle) {
      roleSelect.value = roleTitle;
    }
    const formSection = document.getElementById('careers-form-section');
    if (formSection) {
      formSection.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
    setTimeout(() => {
      form?.fullName?.focus({ preventScroll: true });
    }, 350);
  }

  function renderJobs() {
    if (!jobsRoot) return;

    const filtered = allJobs.filter((job) => activeFilter === 'all' || job.type === activeFilter);

    if (filtersBar) {
      filtersBar.hidden = allJobs.length === 0;
      filtersBar.querySelectorAll('[data-career-filter]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.getAttribute('data-career-filter') === activeFilter);
      });
    }

    if (filtered.length === 0) {
      jobsRoot.innerHTML = `<p class="careers-empty-note">${
        allJobs.length === 0
          ? 'No open positions are currently listed. You may still submit a General Expression of Interest below.'
          : 'No positions match this filter. Select ALL or submit a General Expression of Interest below.'
      }</p>`;
      return;
    }

    // Group by location while preserving order
    const groupsMap = new Map();
    filtered.forEach((job) => {
      const loc = String(job.location || 'HQ IN NEW ZEALAND').trim();
      if (!groupsMap.has(loc)) groupsMap.set(loc, []);
      groupsMap.get(loc).push(job);
    });

    let globalIdx = 0;
    const html = Array.from(groupsMap.entries())
      .map(([loc, jobs]) => {
        const headingText = loc.endsWith(':') ? loc : `${loc}:`;
        const cardsHtml = jobs
          .map((job) => {
            globalIdx += 1;
            const panelId = `job-panel-${globalIdx}`;
            const triggerId = `job-trigger-${globalIdx}`;
            const typeLabel = job.type === 'internship' ? 'INTERNSHIP' : 'JOB';
            const typeClass =
              job.type === 'internship'
                ? 'careers-job__type-pill careers-job__type-pill--internship'
                : 'careers-job__type-pill';
            const draftPill =
              job.status === 'draft'
                ? '<span class="careers-job__draft-pill">DRAFT</span>'
                : '';

            const sectionsHtml = (job.sections || [])
              .map((sec) => {
                const h = sec.heading ? `<h4>${escapeHtml(sec.heading)}</h4>` : '';
                const b = sec.body ? formatParagraphs(sec.body) : '';
                const bullets =
                  Array.isArray(sec.bullets) && sec.bullets.length > 0
                    ? `<ul>${sec.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
                    : '';
                return `${h}${b}${bullets}`;
              })
              .join('');

            const closingHtml = job.closing ? formatParagraphs(job.closing) : '';
            const ctaLabel = escapeHtml(job.applyLabel || 'REGISTER YOUR INTEREST');
            const ctaHtml = job.externalUrl
              ? `<a href="${escapeHtml(job.externalUrl)}" target="_blank" rel="noopener noreferrer" class="careers-btn careers-btn--primary">${ctaLabel}</a>`
              : `<button type="button" class="careers-btn careers-btn--primary" data-select-role="${escapeHtml(job.title)}">${ctaLabel}</button>`;

            return `
              <article class="careers-job">
                <h3 class="careers-job__header">
                  <button
                    type="button"
                    class="careers-job__trigger"
                    aria-expanded="false"
                    aria-controls="${panelId}"
                    id="${triggerId}"
                  >
                    <span class="careers-job__icon" aria-hidden="true"></span>
                    <span class="careers-job__meta">
                      <span class="careers-job__title">${escapeHtml(job.title)}</span>
                      <span class="${typeClass}">${typeLabel}</span>
                      ${draftPill}
                    </span>
                  </button>
                </h3>
                <div class="careers-job__panel" id="${panelId}" role="region" aria-labelledby="${triggerId}" hidden>
                  <div class="careers-job__content">
                    ${job.intro ? formatParagraphs(job.intro) : ''}
                    ${sectionsHtml}
                    ${closingHtml}
                    <div class="careers-job__cta">${ctaHtml}</div>
                  </div>
                </div>
              </article>
            `;
          })
          .join('');

        return `
          <div class="careers-region-group">
            <h3 class="careers-region-heading">${escapeHtml(headingText)}</h3>
            <div class="careers-accordion">${cardsHtml}</div>
          </div>
        `;
      })
      .join('');

    jobsRoot.innerHTML = html;

    jobsRoot.querySelectorAll('.careers-job__trigger').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const expanded = trigger.getAttribute('aria-expanded') === 'true';
        const panelId = trigger.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;
        const article = trigger.closest('.careers-job');

        trigger.setAttribute('aria-expanded', String(!expanded));
        if (panel) panel.hidden = expanded;
        if (article) article.classList.toggle('is-open', !expanded);
      });
    });

    jobsRoot.querySelectorAll('[data-select-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        scrollToApplicationForm(btn.getAttribute('data-select-role'));
      });
    });
  }

  if (filtersBar) {
    filtersBar.querySelectorAll('[data-career-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-career-filter') || 'all';
        renderJobs();
      });
    });
  }

  async function loadCareerJobs() {
    const isPreview = new URLSearchParams(window.location.search).get('preview') === '1';
    const url = isPreview ? '/api/careers/jobs?preview=1' : '/api/careers/jobs';
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Unable to load positions');
      const data = await res.json();
      allJobs = Array.isArray(data.jobs) ? data.jobs : [];
      syncRoleOptions(allJobs);
      renderJobs();
    } catch {
      allJobs = [];
      syncRoleOptions([]);
      renderJobs();
    }
  }

  loadCareerJobs();

  if (!form || !feedback) return;

  const allowedExt = /\.(pdf|jpe?g|jpe|png)$/i;
  const maxFileBytes = 5 * 1024 * 1024; // 5 MB max per file

  const validateFiles = (files) => {
    if (files.length === 0) {
      if (attachmentsList) attachmentsList.textContent = 'Note: Max file upload of 5mb.';
      return true;
    }
    const invalidType = files.filter((f) => !allowedExt.test(f.name));
    if (invalidType.length > 0) {
      feedback.classList.add('is-error');
      feedback.textContent = 'Only PDF, JPG/JPEG and PNG files are accepted.';
      if (attachmentsInput) attachmentsInput.value = '';
      if (attachmentsList) attachmentsList.textContent = 'Note: Max file upload of 5mb.';
      return false;
    }
    const oversized = files.filter((f) => f.size > maxFileBytes);
    if (oversized.length > 0) {
      feedback.classList.add('is-error');
      feedback.textContent = 'Maximum file size allowed is 5 MB per file.';
      if (attachmentsInput) attachmentsInput.value = '';
      if (attachmentsList) attachmentsList.textContent = 'Note: Max file upload of 5mb.';
      return false;
    }
    feedback.classList.remove('is-error');
    feedback.textContent = '';
    if (attachmentsList) {
      attachmentsList.textContent = `Selected: ${files.map((f) => f.name).join(', ')}`;
    }
    return true;
  };

  if (attachmentsInput) {
    attachmentsInput.addEventListener('change', () => {
      validateFiles(Array.from(attachmentsInput.files || []));
    });
  }

  if (dropzone && attachmentsInput) {
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
      });
    });
    dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer?.files?.length) {
        attachmentsInput.files = e.dataTransfer.files;
        validateFiles(Array.from(e.dataTransfer.files));
      }
    });
  }

  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedback.classList.remove('is-error');

    const name = form.fullName.value.trim();
    const email = form.email.value.trim();
    const phone = form.phone.value.trim();
    const role = form.role.value.trim();
    const files = attachmentsInput ? Array.from(attachmentsInput.files || []) : [];

    if (!name || !email || !phone || !role) {
      feedback.classList.add('is-error');
      feedback.textContent = 'Please complete all required fields before submitting.';
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      feedback.classList.add('is-error');
      feedback.textContent = 'Please enter a valid email address.';
      return;
    }

    if (!validateFiles(files)) return;

    const fd = new FormData();
    fd.append('fullName', name);
    fd.append('email', email);
    fd.append('phone', phone);
    fd.append('role', role);
    files.forEach((file) => fd.append('attachments', file));

    if (submitBtn) submitBtn.disabled = true;
    feedback.textContent = 'Submitting your expression of interest...';

    try {
      const res = await fetch('/api/careers', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit application.');
      }
      feedback.textContent = `Thank you for your interest in Rodin Cars. Reference: ${data.reference || 'recorded'}.`;
      form.reset();
      if (attachmentsList) {
        attachmentsList.textContent = 'Note: Max file upload of 5mb.';
      }
    } catch (err) {
      feedback.classList.add('is-error');
      feedback.textContent = err.message || 'An error occurred. Please try again.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
