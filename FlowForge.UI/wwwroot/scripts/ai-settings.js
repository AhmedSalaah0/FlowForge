document.addEventListener('DOMContentLoaded', () => {
  const dataEl = document.getElementById('ai-settings-data');
  const formEl = document.getElementById('aiSettingsForm');
  if (!dataEl || !formEl) return;

  const { fetchJson, showToast, formatRelativeUtc } = window.FlowForgeHttp;

  let savedState = JSON.parse(dataEl.textContent || '{}');
  let selectedProvider = savedState.provider || 'Default';
  let loadedModels = [];
  let modelSearchQuery = '';
  let lastCustomOrigin = '';
  let busy = false;

  const PROVIDER_NAMES = {
    Default: 'Not Configured',
    OpenRouter: 'OpenRouter',
    OpenAI: 'OpenAI',
    Gemini: 'Google Gemini',
    Anthropic: 'Anthropic',
    Custom: 'Custom Endpoint'
  };

  const summaryTextEl = document.getElementById('aiSummaryText');
  const activeBadgeEl = document.getElementById('aiActiveBadge');
  const savedKeySummaryEl = document.getElementById('aiSavedKeySummary');
  const savedKeyCodeEl = document.getElementById('aiSavedKeyCode');
  const updatedAtTextEl = document.getElementById('aiUpdatedAtText');

  const providerBtns = Array.from(document.querySelectorAll('#providerSelectorGrid [data-provider]'));
  const selectProviderPromptEl = document.getElementById('selectProviderPrompt');
  const byokPanelEl = document.getElementById('byokConfigPanel');
  const customEndpointFieldEl = document.getElementById('customEndpointField');
  const customEndpointInputEl = document.getElementById('customEndpointInput');
  const resolvedEndpointPreviewEl = document.getElementById('resolvedEndpointPreview');
  const apiKeyInputEl = document.getElementById('apiKeyInput');
  const toggleApiKeyVisBtn = document.getElementById('toggleApiKeyVisBtn');
  const apiKeyStatusBadgeEl = document.getElementById('apiKeyStatusBadge');
  const apiKeyHelpTextEl = document.getElementById('apiKeyHelpText');
  const modelInputEl = document.getElementById('modelInput');
  const fetchModelsBtn = document.getElementById('fetchModelsBtn');
  const loadedModelsMetaEl = document.getElementById('loadedModelsMeta');
  const modelPickerPanelEl = document.getElementById('modelPickerPanel');
  const modelSearchInputEl = document.getElementById('modelSearchInput');
  const modelPickerListEl = document.getElementById('modelPickerList');
  const feedbackEl = document.getElementById('aiSettingsFeedback');
  const testBtn = document.getElementById('testConnectionBtn');
  const saveBtn = document.getElementById('saveSettingsBtn');
  const resetBtn = document.getElementById('resetDefaultBtn');

  function clearFeedback() {
    if (!feedbackEl) return;
    feedbackEl.style.display = 'none';
    feedbackEl.className = 'ff-alert';
    feedbackEl.textContent = '';
  }

  function showFeedback(message, kind) {
    if (!feedbackEl) return;
    feedbackEl.textContent = message;
    feedbackEl.className = kind === 'success'
      ? 'ff-alert ff-alert-success'
      : kind === 'error'
        ? 'ff-alert ff-alert-error'
        : 'ff-alert ff-alert-info';
    feedbackEl.style.display = 'flex';
  }

  function parseHttpsUrl(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return { empty: true };
    let url;
    try {
      url = new URL(trimmed);
    } catch {
      return { valid: false, error: 'Enter a valid HTTPS URL (e.g. https://api.groq.com/openai/v1).' };
    }
    if (url.protocol !== 'https:') {
      return { valid: false, error: 'Custom endpoint must use HTTPS (https://).' };
    }
    if (url.username || url.password) {
      return { valid: false, error: 'URL must not contain embedded credentials.' };
    }
    if (url.hash) {
      return { valid: false, error: 'URL must not contain a fragment (#).' };
    }
    const portNum = url.port ? Number(url.port) : 443;
    if (portNum !== 443 && portNum < 1024) {
      return { valid: false, error: 'Port must be 443 or 1024 or higher.' };
    }
    const host = (url.hostname || '').replace(/\.+$/, '').toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
      return { valid: false, error: 'Localhost and internal hostnames are not permitted.' };
    }
    const trimmedPath = url.pathname.replace(/\/+$/, '');
    if (!trimmedPath.toLowerCase().endsWith('/chat/completions')) {
      url.pathname = trimmedPath ? `${trimmedPath}/chat/completions` : '/chat/completions';
    } else {
      url.pathname = trimmedPath;
    }
    return { valid: true, normalized: url.toString(), origin: url.origin.toLowerCase() };
  }

  function sameCustomOrigin(candidateRaw, savedRaw) {
    const a = parseHttpsUrl(candidateRaw);
    const b = parseHttpsUrl(savedRaw);
    return !!(a.valid && b.valid && a.origin === b.origin);
  }

  function canReuseSavedKey() {
    if (!savedState.hasApiKey) return false;
    if (selectedProvider !== savedState.provider) return false;
    if (selectedProvider === 'Custom') {
      return sameCustomOrigin(customEndpointInputEl?.value, savedState.customEndpoint);
    }
    return true;
  }

  function clearLoadedModels() {
    loadedModels = [];
    modelSearchQuery = '';
    if (modelSearchInputEl) modelSearchInputEl.value = '';
    if (modelPickerListEl) modelPickerListEl.innerHTML = '';
    if (modelPickerPanelEl) modelPickerPanelEl.style.display = 'none';
    if (loadedModelsMetaEl) {
      loadedModelsMetaEl.style.display = 'none';
      loadedModelsMetaEl.textContent = '';
    }
  }

  function renderModelPickerList() {
    if (!modelPickerListEl || !modelPickerPanelEl) return;

    if (!loadedModels.length) {
      modelPickerPanelEl.style.display = 'none';
      return;
    }

    modelPickerPanelEl.style.display = 'block';
    modelPickerListEl.innerHTML = '';

    const q = modelSearchQuery.trim().toLowerCase();
    const filtered = q
      ? loadedModels.filter((m) =>
        (m.id || '').toLowerCase().includes(q)
        || (m.displayName || '').toLowerCase().includes(q))
      : loadedModels;

    if (loadedModelsMetaEl) {
      loadedModelsMetaEl.style.display = 'inline';
      loadedModelsMetaEl.textContent = q
        ? `${filtered.length} of ${loadedModels.length} models`
        : `${loadedModels.length} model${loadedModels.length === 1 ? '' : 's'} loaded`;
    }

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'ff-model-picker-empty';
      empty.textContent = `No models match "${modelSearchQuery.trim()}".`;
      modelPickerListEl.appendChild(empty);
      return;
    }

    const currentId = (modelInputEl?.value || '').trim();
    const frag = document.createDocumentFragment();

    filtered.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ff-model-option';
      btn.setAttribute('role', 'option');
      const isSelected = m.id === currentId;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isSelected) {
        btn.classList.add('active');
      }

      const main = document.createElement('span');
      main.className = 'ff-model-option-main';

      const title = document.createElement('span');
      title.className = 'ff-model-option-title';
      title.textContent = m.displayName || m.id;
      main.appendChild(title);

      if (m.displayName && m.displayName !== m.id) {
        const sub = document.createElement('span');
        sub.className = 'ff-model-option-id';
        sub.textContent = m.id;
        main.appendChild(sub);
      }

      btn.appendChild(main);

      if (isSelected) {
        const check = document.createElement('span');
        check.className = 'ff-model-option-badge';
        check.textContent = 'Selected';
        btn.appendChild(check);
      }

      btn.addEventListener('click', () => {
        if (modelInputEl) {
          modelInputEl.value = m.id;
        }
        renderModelPickerList();
        clearFeedback();
      });

      frag.appendChild(btn);
    });

    modelPickerListEl.appendChild(frag);
  }

  function renderSummaryCard() {
    if (summaryTextEl) {
      summaryTextEl.textContent = savedState.isUsingOwnKey
        ? (savedState.displaySummary || 'BYOK Active')
        : 'No API key configured';
    }
    if (activeBadgeEl) {
      activeBadgeEl.textContent = savedState.isUsingOwnKey ? 'BYOK Active' : 'Not Configured';
      activeBadgeEl.classList.toggle('is-byok', !!savedState.isUsingOwnKey);
      activeBadgeEl.classList.toggle('is-unconfigured', !savedState.isUsingOwnKey);
    }
    if (savedKeySummaryEl && savedKeyCodeEl) {
      if (savedState.hasApiKey && savedState.keyHint) {
        savedKeyCodeEl.textContent = savedState.keyHint;
        savedKeySummaryEl.style.display = 'block';
      } else {
        savedKeySummaryEl.style.display = 'none';
      }
    }
    if (updatedAtTextEl) {
      updatedAtTextEl.textContent = savedState.updatedAtUtc
        ? `Updated ${formatRelativeUtc(savedState.updatedAtUtc)}`
        : 'Select a provider below to connect your API key';
    }
    if (resetBtn) {
      resetBtn.style.display = savedState.isUsingOwnKey ? 'inline-flex' : 'none';
    }
  }

  function renderEndpointPreview() {
    if (!resolvedEndpointPreviewEl || selectedProvider !== 'Custom') return;
    const parsed = parseHttpsUrl(customEndpointInputEl?.value);
    resolvedEndpointPreviewEl.style.color = '';
    resolvedEndpointPreviewEl.textContent = '';

    if (parsed.empty) {
      resolvedEndpointPreviewEl.textContent = 'Enter your base OpenAI-compatible HTTPS URL; /chat/completions is appended automatically if needed.';
      return;
    }
    if (!parsed.valid) {
      resolvedEndpointPreviewEl.style.color = '#f48c86';
      resolvedEndpointPreviewEl.textContent = parsed.error;
      return;
    }

    const label = document.createTextNode('Resolved endpoint: ');
    const code = document.createElement('code');
    code.textContent = parsed.normalized;
    resolvedEndpointPreviewEl.append(label, code);
  }

  function renderApiKeyState() {
    if (!apiKeyInputEl || !apiKeyStatusBadgeEl || !apiKeyHelpTextEl) return;

    const reusable = canReuseSavedKey();
    if (reusable && savedState.keyHint) {
      apiKeyStatusBadgeEl.style.display = 'inline';
      apiKeyStatusBadgeEl.style.color = '#8ee5a4';
      apiKeyStatusBadgeEl.textContent = `Saved: ${savedState.keyHint}`;
      apiKeyInputEl.placeholder = 'Leave blank to keep saved key, or paste a new key...';
      apiKeyHelpTextEl.textContent = 'Leave blank to keep your saved encrypted key when loading models or updating the model.';
    } else if (savedState.hasApiKey && selectedProvider !== 'Default') {
      apiKeyStatusBadgeEl.style.display = 'inline';
      apiKeyStatusBadgeEl.style.color = '#d99b26';
      apiKeyStatusBadgeEl.textContent = selectedProvider !== savedState.provider
        ? 'Provider changed — key required'
        : 'Host changed — key required';
      apiKeyInputEl.placeholder = 'Enter API key for this provider/host...';
      apiKeyHelpTextEl.textContent = 'For security, saved keys cannot be reused across different providers or endpoint hosts.';
    } else {
      apiKeyStatusBadgeEl.style.display = 'none';
      apiKeyInputEl.placeholder = 'Paste your API key...';
      apiKeyHelpTextEl.textContent = 'Your key is encrypted with per-user Data Protection keys in SQL Server and never returned in plaintext.';
    }
  }

  function syncActionButtonsState() {
    const isUnselected = selectedProvider === 'Default';
    if (testBtn) testBtn.disabled = busy || isUnselected;
    if (saveBtn) saveBtn.disabled = busy || isUnselected;
    if (fetchModelsBtn) fetchModelsBtn.disabled = busy || isUnselected;
    if (resetBtn) resetBtn.disabled = busy;
  }

  function renderProviderView(resetModelFromSelection) {
    providerBtns.forEach((btn) => {
      const isSelected = btn.dataset.provider === selectedProvider;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    const isUnselected = selectedProvider === 'Default';
    const isCustom = selectedProvider === 'Custom';

    if (selectProviderPromptEl) selectProviderPromptEl.style.display = isUnselected ? 'flex' : 'none';
    if (byokPanelEl) byokPanelEl.style.display = isUnselected ? 'none' : 'block';
    if (customEndpointFieldEl) customEndpointFieldEl.style.display = isCustom ? 'flex' : 'none';

    if (resetModelFromSelection && modelInputEl) {
      if (selectedProvider === savedState.provider && savedState.model) {
        modelInputEl.value = savedState.model;
      } else {
        modelInputEl.value = '';
      }
      if (isCustom && customEndpointInputEl && savedState.provider === 'Custom' && savedState.customEndpoint && !customEndpointInputEl.value) {
        customEndpointInputEl.value = savedState.customEndpoint;
      }
      lastCustomOrigin = isCustom ? (parseHttpsUrl(customEndpointInputEl?.value).origin || '') : '';
    }

    if (modelInputEl && !isUnselected) {
      modelInputEl.placeholder = isCustom
        ? "Click 'Load Models' or type a custom model ID..."
        : `Click 'Load Models' for ${PROVIDER_NAMES[selectedProvider] || selectedProvider} or type a model ID...`;
    }

    renderEndpointPreview();
    renderApiKeyState();
    syncActionButtonsState();
  }

  function setBusy(isBusy, activeAction) {
    busy = isBusy;
    if (fetchModelsBtn) {
      fetchModelsBtn.textContent = isBusy && activeAction === 'models' ? 'Loading...' : 'Load Models';
    }
    if (testBtn) {
      testBtn.textContent = isBusy && activeAction === 'test' ? 'Testing...' : 'Test Connection';
    }
    if (saveBtn) {
      saveBtn.textContent = isBusy && activeAction === 'save' ? 'Saving...' : 'Save Settings';
    }
    if (resetBtn) {
      resetBtn.textContent = isBusy && activeAction === 'reset' ? 'Removing...' : 'Remove API Key';
    }
    syncActionButtonsState();
  }

  function buildPayload() {
    return {
      provider: selectedProvider,
      model: modelInputEl ? modelInputEl.value.trim() : null,
      customEndpoint: selectedProvider === 'Custom' && customEndpointInputEl ? customEndpointInputEl.value.trim() : null,
      apiKey: apiKeyInputEl && apiKeyInputEl.value.trim() ? apiKeyInputEl.value.trim() : null,
      clearApiKey: false
    };
  }

  function buildModelsPayload() {
    return {
      provider: selectedProvider,
      customEndpoint: selectedProvider === 'Custom' && customEndpointInputEl ? customEndpointInputEl.value.trim() : null,
      apiKey: apiKeyInputEl && apiKeyInputEl.value.trim() ? apiKeyInputEl.value.trim() : null
    };
  }

  providerBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (busy) return;
      const next = btn.dataset.provider || 'Default';
      if (next === selectedProvider) return;
      selectedProvider = next;
      clearLoadedModels();
      if (apiKeyInputEl) {
        apiKeyInputEl.value = '';
        apiKeyInputEl.type = 'password';
      }
      if (toggleApiKeyVisBtn) {
        toggleApiKeyVisBtn.textContent = 'Show';
        toggleApiKeyVisBtn.setAttribute('aria-pressed', 'false');
      }
      clearFeedback();
      renderProviderView(true);
    });
  });

  customEndpointInputEl?.addEventListener('input', () => {
    renderEndpointPreview();
    renderApiKeyState();
    const nextOrigin = parseHttpsUrl(customEndpointInputEl.value).origin || '';
    if (nextOrigin !== lastCustomOrigin) {
      lastCustomOrigin = nextOrigin;
      clearLoadedModels();
    }
    clearFeedback();
  });

  modelInputEl?.addEventListener('input', () => {
    if (loadedModels.length) {
      renderModelPickerList();
    }
    clearFeedback();
  });

  modelSearchInputEl?.addEventListener('input', () => {
    modelSearchQuery = modelSearchInputEl.value || '';
    renderModelPickerList();
  });

  toggleApiKeyVisBtn?.addEventListener('click', () => {
    if (!apiKeyInputEl) return;
    const willShow = apiKeyInputEl.type === 'password';
    apiKeyInputEl.type = willShow ? 'text' : 'password';
    toggleApiKeyVisBtn.textContent = willShow ? 'Hide' : 'Show';
    toggleApiKeyVisBtn.setAttribute('aria-pressed', willShow ? 'true' : 'false');
  });

  fetchModelsBtn?.addEventListener('click', async () => {
    if (busy || selectedProvider === 'Default') return;
    clearFeedback();
    setBusy(true, 'models');
    try {
      const result = await fetchJson('/AI/Settings/Models', {
        method: 'POST',
        body: buildModelsPayload()
      });

      if (result.success && Array.isArray(result.models) && result.models.length > 0) {
        loadedModels = result.models;
        modelSearchQuery = '';
        if (modelSearchInputEl) modelSearchInputEl.value = '';
        renderModelPickerList();
        showFeedback(result.message || `Loaded ${result.models.length} models.`, 'success');
        modelSearchInputEl?.focus();
      } else {
        clearLoadedModels();
        const kind = result.manualEntryFallback ? 'info' : 'error';
        showFeedback(result.message || 'Unable to load models.', kind);
        if (result.manualEntryFallback) {
          modelInputEl?.focus();
        }
      }
    } catch (err) {
      clearLoadedModels();
      showFeedback(err?.message || 'Unable to load models.', 'error');
    } finally {
      setBusy(false);
    }
  });

  testBtn?.addEventListener('click', async () => {
    if (busy || selectedProvider === 'Default') return;
    clearFeedback();
    if (!(modelInputEl?.value || '').trim()) {
      showFeedback('Load available models and pick one, or enter a model ID first.', 'error');
      modelInputEl?.focus();
      return;
    }

    setBusy(true, 'test');
    try {
      const result = await fetchJson('/AI/Settings/Test', {
        method: 'POST',
        body: buildPayload()
      });
      if (result.success) {
        showFeedback(result.message || 'Connection succeeded.', 'success');
        showToast('AI Connected', result.message || 'Connection test succeeded.');
      } else {
        showFeedback(result.message || 'Connection test failed.', 'error');
      }
    } catch (err) {
      showFeedback(err?.message || 'Connection test failed.', 'error');
    } finally {
      setBusy(false);
    }
  });

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    clearFeedback();
    if (selectedProvider === 'Default') {
      showFeedback('Choose a provider and enter your API key before saving.', 'error');
      return;
    }
    if (!(modelInputEl?.value || '').trim()) {
      showFeedback('Load available models and pick one, or enter a model ID first.', 'error');
      modelInputEl?.focus();
      return;
    }

    setBusy(true, 'save');
    try {
      const updated = await fetchJson('/AI/Settings', {
        method: 'POST',
        body: buildPayload()
      });
      savedState = updated;
      selectedProvider = updated.provider || 'Default';
      if (apiKeyInputEl) {
        apiKeyInputEl.value = '';
        apiKeyInputEl.type = 'password';
      }
      if (toggleApiKeyVisBtn) {
        toggleApiKeyVisBtn.textContent = 'Show';
        toggleApiKeyVisBtn.setAttribute('aria-pressed', 'false');
      }
      if (customEndpointInputEl) {
        customEndpointInputEl.value = updated.customEndpoint || '';
      }
      renderSummaryCard();
      renderProviderView(true);
      if (loadedModels.length) {
        renderModelPickerList();
      }
      showFeedback(`Saved ${updated.displaySummary}.`, 'success');
      showToast('AI Settings Saved', updated.displaySummary || 'Settings updated.');
    } catch (err) {
      showFeedback(err?.message || 'Failed to save AI settings.', 'error');
      showToast('Save failed', err?.message || 'Failed to save AI settings.', true);
    } finally {
      setBusy(false);
    }
  });

  resetBtn?.addEventListener('click', async () => {
    if (busy) return;
    if (!window.confirm('Remove your saved API key and disconnect AI?')) return;
    clearFeedback();
    setBusy(true, 'reset');
    try {
      const updated = await fetchJson('/AI/Settings/Reset', { method: 'POST' });
      savedState = updated;
      selectedProvider = 'Default';
      clearLoadedModels();
      if (apiKeyInputEl) {
        apiKeyInputEl.value = '';
        apiKeyInputEl.type = 'password';
      }
      if (customEndpointInputEl) {
        customEndpointInputEl.value = '';
      }
      if (toggleApiKeyVisBtn) {
        toggleApiKeyVisBtn.textContent = 'Show';
        toggleApiKeyVisBtn.setAttribute('aria-pressed', 'false');
      }
      renderSummaryCard();
      renderProviderView(true);
      showFeedback('Removed your stored API key.', 'info');
      showToast('API Key Removed', 'Your saved AI key was deleted.');
    } catch (err) {
      showFeedback(err?.message || 'Failed to remove API key.', 'error');
      showToast('Remove failed', err?.message || 'Failed to remove API key.', true);
    } finally {
      setBusy(false);
    }
  });

  if (customEndpointInputEl && savedState.customEndpoint) {
    customEndpointInputEl.value = savedState.customEndpoint;
  }
  renderSummaryCard();
  renderProviderView(true);
});
