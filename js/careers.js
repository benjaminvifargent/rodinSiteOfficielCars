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
  if (!form || !feedback) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    feedback.classList.remove('is-error');

    const name = form.fullName.value.trim();
    const email = form.email.value.trim();
    const role = form.role.value.trim();
    const portfolio = form.portfolio.value.trim();
    const message = form.message.value.trim();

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

    const subject = encodeURIComponent(`Speculative Application — ${role} (${name})`);
    const bodyLines = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Department / Role: ${role}`,
      portfolio ? `CV / Portfolio: ${portfolio}` : null,
      '',
      'Cover Letter / Experience:',
      message
    ].filter((line) => line !== null);

    const mailtoUrl = `mailto:careers@rodinmotorsport.com?subject=${subject}&body=${encodeURIComponent(bodyLines.join('\n'))}`;

    feedback.textContent = 'Your email client is opening with your pre-filled application for careers@rodinmotorsport.com.';
    window.location.href = mailtoUrl;
  });
});
