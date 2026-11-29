(() => {
  function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && meta.content) return meta.content;
    const input = document.querySelector('input[name="__RequestVerificationToken"]');
    return input ? input.value : '';
  }

  async function fetchJson(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');
    headers.set('X-Requested-With', 'XMLHttpRequest');

    let body = options.body;
    if (body !== undefined && body !== null && typeof body === 'object' && !(body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(body);
    }

    if (method !== 'GET' && method !== 'HEAD') {
      const token = getCsrfToken();
      if (token) {
        headers.set('RequestVerificationToken', token);
      }
    }

    const response = await fetch(url, { ...options, method, headers, body });

    if (response.status === 401) {
      window.location.href = '/Account/Login';
      throw new Error('Authentication required.');
    }

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json().catch(() => null) : await response.text().catch(() => '');

    if (!response.ok) {
      const msg = (data && (data.error || data.message || data.title))
        || (typeof data === 'string' && data.trim())
        || `Request failed (${response.status})`;
      const err = new Error(msg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  function positionPopover(triggerEl, popoverEl, alignRight = true) {
    if (!triggerEl || !popoverEl) return;
    const margin = 8;
    const rect = triggerEl.getBoundingClientRect();
    const popWidth = popoverEl.offsetWidth || 260;
    const popHeight = popoverEl.offsetHeight || 200;

    let left = alignRight ? rect.right - popWidth : rect.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - popWidth - margin));

    let top = rect.bottom + 6;
    if (top + popHeight > window.innerHeight - margin) {
      const above = rect.top - popHeight - 6;
      top = above >= margin ? above : Math.max(margin, window.innerHeight - popHeight - margin);
    }

    popoverEl.style.left = `${Math.round(left)}px`;
    popoverEl.style.top = `${Math.round(top)}px`;
  }

  const activePopovers = new Map();

  function closeAllPopovers(exceptEl = null) {
    activePopovers.forEach((entry, popoverEl) => {
      if (popoverEl !== exceptEl) {
        popoverEl.classList.remove('open');
      }
    });
  }

  function bindPopover({ triggerEl, popoverEl, alignRight = true, onOpen = null }) {
    if (!triggerEl || !popoverEl) return () => {};

    const prev = activePopovers.get(popoverEl);
    if (prev && typeof prev.unbind === 'function') {
      prev.unbind();
    }

    const onTriggerClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !popoverEl.classList.contains('open');
      closeAllPopovers(willOpen ? popoverEl : null);
      if (willOpen) {
        popoverEl.classList.add('open');
        positionPopover(triggerEl, popoverEl, alignRight);
        if (typeof onOpen === 'function') onOpen();
      } else {
        popoverEl.classList.remove('open');
      }
    };

    triggerEl.addEventListener('click', onTriggerClick);

    const entry = { triggerEl, popoverEl, alignRight, unbind: null };
    const unbind = () => {
      triggerEl.removeEventListener('click', onTriggerClick);
      if (activePopovers.get(popoverEl) === entry) {
        activePopovers.delete(popoverEl);
      }
    };
    entry.unbind = unbind;

    activePopovers.set(popoverEl, entry);

    return unbind;
  }

  document.addEventListener('pointerdown', (e) => {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    activePopovers.forEach(({ triggerEl, popoverEl }) => {
      if (!popoverEl.classList.contains('open')) return;
      const inside = path.includes(popoverEl) || (triggerEl.isConnected && path.includes(triggerEl));
      if (!inside) {
        popoverEl.classList.remove('open');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllPopovers();
  });

  window.addEventListener('resize', () => {
    activePopovers.forEach(({ triggerEl, popoverEl, alignRight }) => {
      if (popoverEl.classList.contains('open')) {
        if (!triggerEl.isConnected) {
          popoverEl.classList.remove('open');
          return;
        }
        positionPopover(triggerEl, popoverEl, alignRight);
      }
    });
  });

  function clearAiChatStorage() {
    try {
      const keysToRemove = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith('ff:ai-chat:')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      // Ignore storage access errors in private/restricted modes.
    }
  }

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (form instanceof HTMLFormElement) {
      const action = form.getAttribute('action') || '';
      if (/logout/i.test(action)) {
        clearAiChatStorage();
      }
    }
  });

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function parseUtc(isoString) {
    if (!isoString) return null;
    const s = String(isoString);
    const normalized = (s.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(s)) ? s : `${s}Z`;
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatRelativeUtc(isoString) {
    const date = parseUtc(isoString);
    if (!date) return '';
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 45) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function showToast(title, message, isError = false) {
    let stack = document.getElementById('ffToastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'ffToastStack';
      stack.className = 'ff-toast-stack';
      document.body.appendChild(stack);
    }

    const toast = document.createElement('div');
    toast.className = 'ff-toast';
    if (isError) toast.style.borderColor = 'rgba(229, 83, 75, 0.5)';
    toast.innerHTML = `<div style="font-weight:600; margin-bottom:2px;">${escapeHtml(title)}</div><div style="color:var(--text-secondary);">${escapeHtml(message)}</div>`;
    stack.appendChild(toast);
    setTimeout(() => toast.remove(), 4200);
  }

  window.FlowForgeHttp = {
    getCsrfToken,
    fetchJson,
    positionPopover,
    bindPopover,
    closeAllPopovers,
    escapeHtml,
    parseUtc,
    formatRelativeUtc,
    showToast
  };
})();
