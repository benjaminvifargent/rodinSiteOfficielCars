/* ==========================================================================
   RODIN — Careers Page (Scroll Reveals & Speculative Application Form)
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
            once: true
          }
        }
      );
    });
  }

  const form = document.getElementById('careers-form');
  const feedback = document.getElementById('careers-feedback');
  const attachmentsInput = document.getElementById('careers-attachments');
  const attachmentsList = document.getElementById('careers-attachments-list');
  if (!form || !feedback) return;

  const allowedExt = /\.(pdf|jpe?g)$/i;

  if (attachmentsInput && attachmentsList) {
    attachmentsInput.addEventListener('change', () => {
      const files = Array.from(attachmentsInput.files || []);
      if (files.length === 0) {
        attachmentsList.textContent = 'Accepted formats: PDF, JPG / JPEG. You can select multiple files.';
        return;
      }
      const invalid = files.filter((file) => !allowedExt.test(file.name));
      if (invalid.length > 0) {
        feedback.classList.add('is-error');
        feedback.textContent = 'Only PDF and JPG/JPEG files are accepted.';
        attachmentsInput.value = '';
        attachmentsList.textContent = 'Accepted formats: PDF, JPG / JPEG. You can select multiple files.';
        return;
      }
      feedback.classList.remove('is-error');
      feedback.textContent = '';
      attachmentsList.textContent = `Selected: ${files.map((f) => f.name).join(', ')}`;
    });
  }

  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedback.classList.remove('is-error');

    const name = form.fullName.value.trim();
    const email = form.email.value.trim();
    const role = form.role.value.trim();
    const portfolio = form.portfolio.value.trim();
    const message = form.message.value.trim();
    const files = attachmentsInput ? Array.from(attachmentsInput.files || []) : [];

    if (!name || !email || !role || !message) {
      feedback.classList.add('is-error');
      feedback.textContent = 'Please complete all required fields before submitting.';
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      feedback.classList.add('is-error');
      feedback.textContent = 'Please enter a valid email address.';
      return;
    }

    const fd = new FormData();
    fd.append('fullName', name);
    fd.append('email', email);
    fd.append('role', role);
    fd.append('portfolio', portfolio);
    fd.append('message', message);
    files.forEach((file) => fd.append('attachments', file));

    if (submitBtn) submitBtn.disabled = true;
    feedback.textContent = 'Sending your application...';

    try {
      const res = await fetch('/api/careers', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit application.');
      }
      feedback.textContent = `Thank you. Your application (${data.reference || 'recorded'}) has been transmitted to our Motorsport team.`;
      form.reset();
      if (attachmentsList) {
        attachmentsList.textContent = 'Accepted formats: PDF, JPG / JPEG. You can select multiple files.';
      }
    } catch (err) {
      feedback.classList.add('is-error');
      feedback.textContent = err.message || 'An error occurred. Please try again.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
});
