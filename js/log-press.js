/* ==========================================================================
   RODIN — Press Gate Authentication Interactions (logPress 27:76)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('press-login-form');
  const statusEl = document.getElementById('press-status');
  const emailInput = document.getElementById('press-email');
  const keyInput = document.getElementById('press-key');
  const toggleKeyBtn = document.getElementById('toggle-key-visibility');
  const forgotBtn = document.getElementById('forgot-key-btn');

  const VALID_PRESS_KEYS = ['RODIN2025', 'RODIN-PRESS-2025', 'PRESS2025'];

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

  const showForgotMessage = () => {
    if (statusEl) {
      statusEl.textContent =
        'Please contact press@rodincars.com to reset your accreditation token.';
    }
  };

  if (forgotBtn && statusEl) {
    forgotBtn.addEventListener('click', showForgotMessage);
  }

  if (form && statusEl) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      const email = emailInput ? emailInput.value.trim() : '';
      const key = keyInput ? keyInput.value.trim().toUpperCase() : '';
      const remember = Boolean(form.rememberSession && form.rememberSession.checked);

      let authenticated = false;
      try {
        const res = await fetch('/api/press/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, key }),
        });
        authenticated = res.ok;
      } catch {
        // Fallback if opened without Node server
        authenticated = Boolean(email && VALID_PRESS_KEYS.includes(key));
      }

      if (authenticated) {
        sessionStorage.setItem('rodin_press_auth', '1');
        sessionStorage.setItem('rodin_press_user', email);
        if (remember) {
          localStorage.setItem('rodin_press_auth', '1');
          localStorage.setItem('rodin_press_user', email);
        }
        statusEl.textContent = 'Accreditation verified. Redirecting to the Press Portal...';
        window.location.href = 'press-models.html';
        return;
      }

      statusEl.innerHTML =
        'We are sorry but we do not recognize the media ID or accreditation key. If you have forgotten yours, please <button type="button" class="press-field__link press-status__link" id="press-status-forgot">click here</button>. If you don\'t have any yet, please see the section below.';
      const statusForgotBtn = document.getElementById('press-status-forgot');
      if (statusForgotBtn) {
        statusForgotBtn.addEventListener('click', showForgotMessage);
      }
    });
  }
});
