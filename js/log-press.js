/* ==========================================================================
   RODIN — Press Gate Authentication Interactions (logPress 27:76)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('press-login-form');
  const statusEl = document.getElementById('press-status');
  const keyInput = document.getElementById('press-key');
  const toggleKeyBtn = document.getElementById('toggle-key-visibility');
  const forgotBtn = document.getElementById('forgot-key-btn');

  if (toggleKeyBtn && keyInput) {
    toggleKeyBtn.addEventListener('click', () => {
      const isPassword = keyInput.type === 'password';
      keyInput.type = isPassword ? 'text' : 'password';
      toggleKeyBtn.setAttribute('aria-pressed', String(isPassword));
      toggleKeyBtn.setAttribute(
        'aria-label',
        isPassword ? 'Hide accreditation key' : 'Show accreditation key'
      );
    });
  }

  if (forgotBtn && statusEl) {
    forgotBtn.addEventListener('click', () => {
      statusEl.textContent =
        'Please contact press@rodincars.com to reset your accreditation token.';
    });
  }

  if (form && statusEl) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      statusEl.textContent =
        'Verification requested. Press portal authentication requires an active backend token.';
    });
  }
});
