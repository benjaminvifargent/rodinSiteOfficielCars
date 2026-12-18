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
  const DEFAULT_SESSION_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours timeout by default
  const REMEMBER_SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours if "Keep press session active" is checked

  const clearPressSession = () => {
    sessionStorage.removeItem('rodin_press_auth');
    sessionStorage.removeItem('rodin_press_user');
    sessionStorage.removeItem('rodin_press_key');
    localStorage.removeItem('rodin_press_auth');
    localStorage.removeItem('rodin_press_user');
    localStorage.removeItem('rodin_press_key');
    localStorage.removeItem('rodin_press_expires_at');
    localStorage.removeItem('rodin_press_grant_expires_at');
    localStorage.removeItem('rodin_press_ttl');
  };

  const isPressSessionValid = () => {
    const hasAuth =
      localStorage.getItem('rodin_press_auth') === '1' ||
      sessionStorage.getItem('rodin_press_auth') === '1';
    if (!hasAuth) return false;
    const expiresAt = Number(localStorage.getItem('rodin_press_expires_at') || 0);
    const grantExpiresAt = Number(localStorage.getItem('rodin_press_grant_expires_at') || 0);
    if ((expiresAt > 0 && Date.now() > expiresAt) || (grantExpiresAt > 0 && Date.now() > grantExpiresAt)) {
      clearPressSession();
      return false;
    }
    return true;
  };

  // Auto-redirect accredited journalists back to the portal while within the timeout window
  if (isPressSessionValid()) {
    const ttl = Number(localStorage.getItem('rodin_press_ttl')) || DEFAULT_SESSION_TTL_MS;
    localStorage.setItem('rodin_press_expires_at', String(Date.now() + ttl));
    window.location.replace('press-topics.html');
    return;
  }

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
      let loginError = '';
      let isExpiredError = false;
      let grantExpiresAtMs = 0;
      try {
        const res = await fetch('/api/press/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, key }),
        });
        const data = await res.json().catch(() => ({}));
        authenticated = res.ok;
        if (!res.ok) {
          loginError = data.error || '';
          isExpiredError = Boolean(data.expired);
        } else if (data.expiresAt) {
          const parsed = new Date(data.expiresAt).getTime();
          if (Number.isFinite(parsed) && parsed > 0) grantExpiresAtMs = parsed;
        }
      } catch {
        // Fallback if opened without Node server
        authenticated = Boolean(email && VALID_PRESS_KEYS.includes(key));
      }

      if (authenticated) {
        const ttl = remember ? REMEMBER_SESSION_TTL_MS : DEFAULT_SESSION_TTL_MS;
        sessionStorage.setItem('rodin_press_auth', '1');
        sessionStorage.setItem('rodin_press_user', email);
        sessionStorage.setItem('rodin_press_key', key);
        localStorage.setItem('rodin_press_auth', '1');
        localStorage.setItem('rodin_press_user', email);
        localStorage.setItem('rodin_press_key', key);
        localStorage.setItem('rodin_press_ttl', String(ttl));
        localStorage.setItem('rodin_press_expires_at', String(Date.now() + ttl));
        if (grantExpiresAtMs > 0) {
          localStorage.setItem('rodin_press_grant_expires_at', String(grantExpiresAtMs));
        } else {
          localStorage.removeItem('rodin_press_grant_expires_at');
        }
        statusEl.textContent = 'Accreditation verified. Redirecting to the Press Portal...';
        window.location.href = 'press-topics.html';
        return;
      }

      if (isExpiredError && loginError) {
        statusEl.textContent = loginError;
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
