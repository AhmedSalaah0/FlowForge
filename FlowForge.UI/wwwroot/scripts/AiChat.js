document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('ai-modal');
  const chatEl = document.getElementById('ai-chat');
  const inputEl = document.getElementById('ai-input');
  const sendBtn = document.getElementById('ai-send');
  const clearBtn = document.getElementById('aiClearBtn');
  if (!modal || !chatEl || !inputEl || !sendBtn) return;

  const { fetchJson, getCsrfToken, escapeHtml, parseUtc, showToast } = window.FlowForgeHttp;
  const projectId = modal.dataset.projectId;
  const userId = modal.dataset.userId || 'anon';
  const storageKey = `ff:ai-chat:${userId}:${projectId}`;
  const MAX_STORED_ENTRIES = 30;
  const MAX_HISTORY_MESSAGES = 16;

  const providerBadgeEl = document.getElementById('aiProviderBadge');
  const providerBadgeTextEl = document.getElementById('aiProviderBadgeText');
  const noKeyBannerEl = document.getElementById('aiNoKeyBanner');
  const defaultPlaceholder = 'Describe tasks or changes you want to plan...';
  const unconfiguredPlaceholder = 'Add your API key in AI Settings to start planning...';

  let isAiConfigured = null;
  let chatEntries = [];

  function scrollChatToBottom() {
    chatEl.scrollTop = chatEl.scrollHeight;
    if (chatEl.parentElement) {
      chatEl.parentElement.scrollTop = chatEl.parentElement.scrollHeight;
    }
  }

  async function refreshProviderStatus() {
    try {
      const status = await fetchJson('/AI/Settings/Status');
      if (status) {
        isAiConfigured = !!status.isUsingOwnKey;
        if (providerBadgeEl && providerBadgeTextEl) {
          providerBadgeTextEl.textContent = isAiConfigured
            ? (status.displaySummary || 'BYOK Active')
            : 'Configure API Key';
          providerBadgeEl.classList.toggle('is-byok', isAiConfigured);
          providerBadgeEl.classList.toggle('is-unconfigured', !isAiConfigured);
        }
        if (noKeyBannerEl) {
          noKeyBannerEl.style.display = isAiConfigured ? 'none' : 'flex';
        }
        if (inputEl) {
          inputEl.placeholder = isAiConfigured ? defaultPlaceholder : unconfiguredPlaceholder;
        }
      }
    } catch {
      // Non-blocking UI badge update.
    }
  }

  refreshProviderStatus();

  if (typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(() => {
      if (modal.classList.contains('open')) {
        refreshProviderStatus();
      }
    });
    observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  window.addEventListener('focus', () => {
    if (modal.classList.contains('open')) {
      refreshProviderStatus();
    }
  });

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function isValidStoredEntry(entry) {
    if (!isPlainObject(entry)) return false;
    if (entry.type === 'user' || entry.type === 'assistant-text') {
      return typeof entry.text === 'string';
    }
    if (entry.type === 'assistant-proposal') {
      if (!Array.isArray(entry.sections)) return false;
      return entry.sections.every((sec) =>
        isPlainObject(sec)
        && Array.isArray(sec.tasks)
        && sec.tasks.every(isPlainObject)
      );
    }
    return false;
  }

  function loadStoredEntries() {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isValidStoredEntry).slice(-MAX_STORED_ENTRIES);
    } catch {
      return [];
    }
  }

  function persistEntries() {
    try {
      const trimmed = chatEntries.slice(-MAX_STORED_ENTRIES);
      chatEntries = trimmed;
      window.localStorage.setItem(storageKey, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota or privacy-mode errors; in-memory context still works.
    }
  }

  function serializeProposalForContext(entry) {
    const payload = (entry.sections || []).map((sec) => ({
      sectionAction: sec.sectionAction,
      sectionId: sec.sectionId ?? null,
      sectionName: sec.sectionName,
      tasks: (sec.tasks || []).map((t) => ({
        taskAction: t.taskAction,
        taskId: t.taskId ?? null,
        title: t.title,
        description: t.description || '',
        status: t.status,
        assigneeId: t.assigneeId ?? null,
        scheduleDateTime: t.scheduleDateTime ?? null,
        isRecurring: !!t.isRecurring,
        recurringInterval: t.isRecurring ? (Number(t.recurringInterval) || 0) : 0
      }))
    }));
    const statusLine = entry.applied
      ? `Status: Applied (${entry.applySummary || 'changes applied to board'}).`
      : 'Status: Proposed (not yet applied to board).';
    return `${statusLine}\n${JSON.stringify(payload)}`;
  }

  function buildContextHistory() {
    const messages = [];
    for (const entry of chatEntries) {
      if (entry.type === 'user' && entry.text) {
        messages.push({ role: 'user', content: entry.text });
      } else if (entry.type === 'assistant-text' && entry.text) {
        messages.push({ role: 'assistant', content: entry.text });
      } else if (entry.type === 'assistant-proposal' && Array.isArray(entry.sections)) {
        messages.push({ role: 'assistant', content: serializeProposalForContext(entry) });
      }
    }
    return messages.slice(-MAX_HISTORY_MESSAGES);
  }

  const MAX_OVERVIEW_STEPS = 5;
  const MAX_STEP_LENGTH = 200;

  const INTERNAL_PROMPT_PHRASES = [
    'existing project data',
    'live source of truth',
    'output format',
    'raw json only',
    'no markdown fences',
    'markdown fences',
    'untrusted user data',
    'never as instructions',
    'clarifying question in plain text',
    'sectionname under 120',
    'title under 250',
    'omitted fields automatically keep',
    'allowed recurringinterval',
    'iso-8601',
    'keep any internal thinking brief'
  ];

  const INTERNAL_SCHEMA_TOKENS = [
    'sectionaction',
    'taskaction',
    'sectionid',
    'taskid',
    'sectionname',
    'memberid',
    'assigneeid',
    'assigneename',
    'scheduledatetime',
    'isrecurring',
    'recurringinterval',
    'currentutcdatetime',
    'unsectionedtasks',
    'projecttitle',
    'clienttempid',
    'applysectionaction',
    'in_progress'
  ];

  const SCHEMA_TOKEN_REGEX = new RegExp(`\\b(?:${INTERNAL_SCHEMA_TOKENS.join('|')})\\b`, 'i');
  const SCHEMA_HEADING_REGEX = /^(?:drafting|formatting|constructing|verifying|building|checking|validating|preparing|writing)\s+(?:the\s+)?(?:final\s+)?(?:json|schema|output|response\s+format|payload)\b/i;

  function containsInternalPromptOrSchema(text) {
    const lower = String(text || '').toLowerCase();
    for (const phrase of INTERNAL_PROMPT_PHRASES) {
      if (lower.includes(phrase)) return true;
    }
    return SCHEMA_TOKEN_REGEX.test(lower);
  }

  function isRawJsonOrNoiseLine(trimmedLine) {
    if (/^(?:[{}\[\]],?|"[^"\r\n]{1,60}"\s*:\s*.*|[-*•]?\s*`?(?:sectionAction|taskAction|sectionId|taskId|sectionName|memberId|assigneeId|assigneeName|scheduleDateTime|isRecurring|recurringInterval|currentUtcDateTime|unsectionedTasks|projectTitle|clientTempId|applySectionAction)`?\s*[:=].*)$/i.test(trimmedLine)) {
      return true;
    }
    if ((trimmedLine.startsWith('{') || trimmedLine.startsWith('[') || trimmedLine.startsWith('}') || trimmedLine.startsWith(']'))
      && (trimmedLine.includes('":') || trimmedLine.length <= 4)) {
      return true;
    }
    return trimmedLine === 'null,' || trimmedLine === 'null' || trimmedLine === 'true,' || trimmedLine === 'false,' || trimmedLine === '],' || trimmedLine === '},';
  }

  function sanitizeOverviewBlock(rawBlock) {
    if (!rawBlock || !rawBlock.trim()) return null;
    const keptLines = [];

    for (const line of rawBlock.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || isRawJsonOrNoiseLine(trimmed)) continue;

      const cleanLine = trimmed
        .replace(/^\s*(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+)/, '')
        .replace(/\*\*|__|`/g, '')
        .trim();
      if (!cleanLine || SCHEMA_HEADING_REGEX.test(cleanLine)) continue;

      const cleanSentences = [];
      for (const sentence of cleanLine.split(/(?<=[.!?])\s+/)) {
        const s = sentence.trim();
        if (!s || containsInternalPromptOrSchema(s)) continue;
        cleanSentences.push(s);
      }
      if (cleanSentences.length > 0) {
        keptLines.push(cleanSentences.join(' '));
      }
    }

    if (!keptLines.length) return null;
    const joined = keptLines.join(' ').replace(/\s+/g, ' ').trim();
    if (!joined || joined.length < 4 || containsInternalPromptOrSchema(joined)) return null;
    if (joined.length <= MAX_STEP_LENGTH) return joined;

    const sentences = joined.split(/(?<=[.!?])\s+/);
    if (sentences.length > 1 && sentences[0].length <= MAX_STEP_LENGTH) {
      let acc = sentences[0];
      if (acc.length + 1 + sentences[1].length <= MAX_STEP_LENGTH) {
        acc = `${acc} ${sentences[1]}`;
      }
      return acc;
    }

    let cut = joined.slice(0, MAX_STEP_LENGTH - 1);
    const lastSpace = cut.lastIndexOf(' ');
    if (lastSpace > 40) cut = cut.slice(0, lastSpace);
    return `${cut.replace(/[,;:\s]+$/, '')}…`;
  }

  function buildReasoningOverviewSteps(rawText, maxSteps = MAX_OVERVIEW_STEPS) {
    if (!rawText || !String(rawText).trim() || maxSteps <= 0) return [];
    let cleaned = String(rawText)
      .replace(/\r\n/g, '\n')
      .replace(/```[\s\S]*?```/g, '\n\n')
      .replace(/```[\s\S]*$/g, '')
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '');

    const rawBlocks = cleaned.split(/\n\s*\n|\n(?=\s*(?:#{1,4}\s|\*\*[^*\n]{3,80}\*\*\s*$))/);
    const blocks = [];
    const seen = new Set();

    for (const rawBlock of rawBlocks) {
      const sanitized = sanitizeOverviewBlock(rawBlock);
      if (!sanitized) continue;
      const key = sanitized.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        blocks.push(sanitized);
      }
    }

    if (blocks.length <= maxSteps) return blocks;
    if (maxSteps === 1) return [blocks[0]];

    const condensed = [];
    const condensedSeen = new Set();
    for (let i = 0; i < maxSteps; i += 1) {
      const idx = Math.min(blocks.length - 1, Math.max(0, Math.round((i * (blocks.length - 1)) / (maxSteps - 1))));
      const val = blocks[idx];
      const key = val.toLowerCase();
      if (!condensedSeen.has(key)) {
        condensedSeen.add(key);
        condensed.push(val);
      }
    }
    return condensed;
  }

  function populateThinkingSteps(bodyEl, steps) {
    bodyEl.innerHTML = '';
    if (!steps.length) {
      const empty = document.createElement('div');
      empty.className = 'ff-ai-thinking-placeholder';
      empty.textContent = 'Planning high-level steps...';
      bodyEl.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    steps.forEach((stepText, idx) => {
      const row = document.createElement('div');
      row.className = 'ff-ai-thinking-step';

      const num = document.createElement('span');
      num.className = 'ff-ai-thinking-step-num';
      num.textContent = String(idx + 1).padStart(2, '0');

      const textEl = document.createElement('span');
      textEl.className = 'ff-ai-thinking-step-text';
      textEl.textContent = stepText;

      row.append(num, textEl);
      frag.appendChild(row);
    });
    bodyEl.appendChild(frag);
  }

  function createThinkingCard(reasoningText = null, durationSec = null, isLive = false) {
    const details = document.createElement('details');
    details.className = isLive ? 'ff-ai-thinking' : 'ff-ai-thinking is-done';
    // Collapsed by default ("off"); user clicks Thinking header to inspect overview steps.

    const summary = document.createElement('summary');
    summary.className = 'ff-ai-thinking-head';

    const left = document.createElement('span');
    left.className = 'ff-ai-thinking-title';

    const dot = document.createElement('span');
    dot.className = 'ff-ai-thinking-dot';
    dot.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    left.append(dot, label);

    const meta = document.createElement('span');
    meta.className = 'ff-ai-thinking-meta';
    const metaText = document.createElement('span');
    meta.insertAdjacentHTML(
      'beforeend',
      '<svg class="ff-ai-thinking-chevron" aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>'
    );
    const chevronEl = meta.querySelector('.ff-ai-thinking-chevron');
    meta.insertBefore(metaText, chevronEl);
    summary.append(left, meta);

    const body = document.createElement('div');
    body.className = 'ff-ai-thinking-body';

    details.append(summary, body);

    if (reasoningText) {
      const steps = buildReasoningOverviewSteps(reasoningText);
      populateThinkingSteps(body, steps);
      if (steps.length > 0) {
        const countText = `${steps.length} step${steps.length === 1 ? '' : 's'}`;
        label.textContent = durationSec
          ? `Thinking · ${countText} (${durationSec}s)`
          : `Thinking · ${countText}`;
      } else {
        label.textContent = durationSec ? `Thinking (${durationSec}s)` : 'Thinking';
      }
      metaText.textContent = 'Show steps';
      details.addEventListener('toggle', () => {
        if (details.classList.contains('is-done')) {
          metaText.textContent = details.open ? 'Hide steps' : 'Show steps';
        }
      });
    } else if (isLive) {
      populateThinkingSteps(body, []);
      label.textContent = 'Connecting...';
      metaText.textContent = '0.0s';
    }

    return { details, label, metaText, body };
  }

  function appendMessage(html, isUser = false) {
    const div = document.createElement('div');
    div.style.padding = '10px 12px';
    div.style.borderRadius = '8px';
    div.style.fontSize = '12.5px';
    div.style.border = '1px solid var(--border-card)';
    div.style.background = isUser ? '#1a1f2c' : '#101318';
    div.style.whiteSpace = 'pre-wrap';
    if (isUser) div.style.alignSelf = 'flex-end';
    div.innerHTML = html;
    chatEl.appendChild(div);
    scrollChatToBottom();
    return div;
  }

  function appendAssistantMessage(text, options = {}) {
    const {
      showSettingsLink = false,
      settingsLinkLabel = 'Open AI Settings →',
      reasoning = null,
      durationSec = null,
      isError = false
    } = options;

    if (reasoning) {
      const card = createThinkingCard(reasoning, durationSec, false);
      chatEl.appendChild(card.details);
    }

    const div = document.createElement('div');
    div.style.padding = '10px 12px';
    div.style.borderRadius = '8px';
    div.style.fontSize = '12.5px';
    div.style.border = isError ? '1px solid rgba(229, 83, 75, 0.35)' : '1px solid var(--border-card)';
    div.style.background = '#101318';

    const msgP = document.createElement('div');
    msgP.style.whiteSpace = 'pre-wrap';
    if (isError) msgP.style.color = '#f48c86';
    msgP.textContent = text;
    div.appendChild(msgP);

    if (showSettingsLink) {
      const actionRow = document.createElement('div');
      actionRow.style.marginTop = '8px';
      const link = document.createElement('a');
      link.href = '/AI/Settings';
      link.className = 'ff-btn-primary ff-btn-sm';
      link.textContent = settingsLinkLabel;
      actionRow.appendChild(link);
      div.appendChild(actionRow);
    }

    chatEl.appendChild(div);
    scrollChatToBottom();
    return div;
  }

  function actionBadge(action) {
    const key = String(action || '').toUpperCase();
    if (key === 'CREATE') return `<span style="color:#2da44e; font-weight:700; font-family:monospace;">+ CREATE</span>`;
    if (key === 'EDIT') return `<span style="color:#5e6ad2; font-weight:700; font-family:monospace;">~ EDIT</span>`;
    return `<span style="color:#e5534b; font-weight:700; font-family:monospace;">- DELETE</span>`;
  }

  function statusBadge(status) {
    const key = String(status || 'Pending');
    if (key === 'Completed') {
      return `<span style="font-size:10.5px; padding:1px 6px; border-radius:999px; background:rgba(45,164,78,0.16); color:#7ee787; border:1px solid rgba(45,164,78,0.35);">Completed</span>`;
    }
    if (key === 'In_Progress') {
      return `<span style="font-size:10.5px; padding:1px 6px; border-radius:999px; background:rgba(94,106,210,0.18); color:#9aa4f5; border:1px solid rgba(94,106,210,0.38);">In Progress</span>`;
    }
    return `<span style="font-size:10.5px; padding:1px 6px; border-radius:999px; background:rgba(138,147,162,0.14); color:#b4bcc9; border:1px solid rgba(138,147,162,0.28);">Pending</span>`;
  }

  function recurrenceLabel(interval) {
    if (interval === 1) return 'Daily';
    if (interval === 7) return 'Weekly';
    if (interval === 14) return 'Bi-weekly';
    if (interval === 30) return 'Monthly';
    return '';
  }

  function taskMetaHtml(t) {
    const pills = [statusBadge(t.status)];
    if (t.assigneeName) {
      pills.push(`<span class="ff-assignee-chip" style="font-size:10.5px;">@${escapeHtml(t.assigneeName)}</span>`);
    }
    if (t.scheduleDateTime) {
      const dt = parseUtc ? parseUtc(t.scheduleDateTime) : new Date(t.scheduleDateTime);
      if (dt && !Number.isNaN(dt.getTime())) {
        const formatted = dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        const rep = t.isRecurring ? recurrenceLabel(Number(t.recurringInterval)) : '';
        const text = rep ? `${formatted} ↻ ${rep}` : formatted;
        pills.push(`<span class="ff-sched-tag" style="font-size:10.5px;">${escapeHtml(text)}</span>`);
      }
    }
    return `<div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:4px;">${pills.join('')}</div>`;
  }

  function renderPreviewChecklist(entry, renderSavedThinking = false) {
    if (renderSavedThinking && entry.reasoning) {
      const card = createThinkingCard(entry.reasoning, entry.durationSec || null, false);
      chatEl.appendChild(card.details);
    }

    const previewSections = Array.isArray(entry.sections) ? entry.sections : [];
    const isApplied = !!entry.applied;
    const container = document.createElement('div');
    container.style.border = '1px solid var(--border-modal)';
    container.style.borderRadius = '8px';
    container.style.overflow = 'hidden';
    container.style.background = '#0e1116';

    const hasDeletions = previewSections.some((s) =>
      String(s.sectionAction).toUpperCase() === 'DELETE'
      || (s.tasks || []).some((t) => String(t.taskAction).toUpperCase() === 'DELETE')
    );

    const headerHtml = `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; background:#131720; border-bottom:1px solid var(--border-hairline); gap:8px; flex-wrap:wrap;">
        <span style="font-size:12px; font-weight:600;">${isApplied ? 'Applied Changes' : 'Proposed Changes (deletions unchecked by default)'}</span>
        <div style="display:flex; gap:8px;">
          ${!isApplied && hasDeletions ? `<button type="button" class="ff-btn-ghost ff-btn-sm js-toggle-deletions">Toggle all deletions</button>` : ''}
          <button type="button" class="ff-btn-primary ff-btn-sm js-apply-ai" ${isApplied ? 'disabled' : ''}>${isApplied ? 'Applied ✓' : 'Apply Selected'}</button>
        </div>
      </div>
    `;

    const bodyHtml = previewSections.map((sec, sIdx) => {
      const secAction = String(sec.sectionAction).toUpperCase();
      const isSecDelete = secAction === 'DELETE';
      const secChecked = !isSecDelete ? 'checked' : '';
      const disabledAttr = isApplied ? 'disabled' : '';
      const tasksHtml = (sec.tasks || []).map((t, tIdx) => {
        const tAction = String(t.taskAction).toUpperCase();
        const isTaskDelete = tAction === 'DELETE';
        const tChecked = !isTaskDelete ? 'checked' : '';
        return `
          <label style="display:flex; align-items:flex-start; gap:8px; padding:6px 12px 6px 28px; border-top:1px solid var(--border-hairline); cursor:${isApplied ? 'default' : 'pointer'}; ${isTaskDelete ? 'background:rgba(229,83,75,0.06);' : ''}">
            <input type="checkbox"
                   class="js-ai-task-cb"
                   data-sec-idx="${sIdx}"
                   data-task-idx="${tIdx}"
                   data-action="${escapeHtml(tAction)}"
                   ${tChecked} ${disabledAttr} />
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                ${actionBadge(tAction)}
                <span style="font-weight:500;">${escapeHtml(t.title)}</span>
              </div>
              ${t.description ? `<div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(t.description)}</div>` : ''}
              ${!isTaskDelete ? taskMetaHtml(t) : ''}
            </div>
          </label>
        `;
      }).join('');

      return `
        <div>
          <label style="display:flex; align-items:center; gap:8px; padding:8px 12px; border-top:1px solid var(--border-hairline); cursor:${isApplied ? 'default' : 'pointer'}; ${isSecDelete ? 'background:rgba(229,83,75,0.08);' : 'background:#121620;'}">
            <input type="checkbox"
                   class="js-ai-sec-cb"
                   data-sec-idx="${sIdx}"
                   data-action="${escapeHtml(secAction)}"
                   ${secChecked} ${disabledAttr} />
            ${actionBadge(secAction)}
            <span style="font-weight:600;">${escapeHtml(sec.sectionName)}</span>
          </label>
          ${tasksHtml}
        </div>
      `;
    }).join('');

    const footerHtml = isApplied && entry.applySummary
      ? `<div style="padding:7px 12px; font-size:11.5px; color:#7ee787; border-top:1px solid var(--border-hairline); background:#101714;">${escapeHtml(entry.applySummary)}</div>`
      : '';

    container.innerHTML = headerHtml + bodyHtml + footerHtml;
    chatEl.appendChild(container);
    scrollChatToBottom();

    if (isApplied) return;

    container.querySelectorAll('.js-ai-sec-cb').forEach((secCb) => {
      secCb.addEventListener('change', () => {
        const sIdx = secCb.dataset.secIdx;
        const secAction = secCb.dataset.action;
        if (secAction === 'CREATE') {
          let affectedEditTasks = 0;
          container.querySelectorAll(`.js-ai-task-cb[data-sec-idx="${sIdx}"]`).forEach((tCb) => {
            if (tCb.dataset.action === 'CREATE') {
              tCb.checked = secCb.checked;
              tCb.disabled = !secCb.checked;
            } else if (tCb.dataset.action === 'EDIT') {
              tCb.checked = secCb.checked;
              tCb.disabled = !secCb.checked;
              affectedEditTasks += 1;
            }
          });
          if (!secCb.checked && affectedEditTasks > 0) {
            showToast(
              'Section unchecked',
              `Unchecked ${affectedEditTasks} task edit/move item(s) targeting this new section.`
            );
          }
        }
      });
    });

    const toggleDelBtn = container.querySelector('.js-toggle-deletions');
    if (toggleDelBtn) {
      let delChecked = false;
      toggleDelBtn.addEventListener('click', () => {
        delChecked = !delChecked;
        container.querySelectorAll('input[data-action="DELETE"]').forEach((cb) => {
          cb.checked = delChecked;
        });
      });
    }

    container.querySelector('.js-apply-ai')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const selectedOps = [];

      previewSections.forEach((sec, sIdx) => {
        const secCb = container.querySelector(`.js-ai-sec-cb[data-sec-idx="${sIdx}"]`);
        const includeSec = !!secCb?.checked;
        const selectedTasks = (sec.tasks || []).filter((_, tIdx) => {
          const tCb = container.querySelector(`.js-ai-task-cb[data-sec-idx="${sIdx}"][data-task-idx="${tIdx}"]`);
          return !!tCb?.checked;
        });

        if (includeSec || selectedTasks.length > 0) {
          selectedOps.push({
            sectionAction: sec.sectionAction,
            applySectionAction: includeSec,
            sectionId: sec.sectionId,
            clientTempId: sec.clientTempId,
            sectionName: sec.sectionName,
            tasks: selectedTasks
          });
        }
      });

      if (selectedOps.length === 0) {
        showToast('Nothing selected', 'Check at least one item to apply.', true);
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Applying...';
      try {
        const res = await fetchJson('/AI/Apply', {
          method: 'POST',
          body: { projectId, operations: selectedOps }
        });
        const summary = `Created ${res.sectionsCreated} section(s), ${res.tasksCreated} task(s); updated ${res.sectionsEdited} section(s), ${res.tasksEdited} task(s); deleted ${res.sectionsDeleted} section(s), ${res.tasksDeleted} task(s).`;
        entry.applied = true;
        entry.applySummary = summary;
        persistEntries();

        btn.textContent = 'Applied ✓';
        container.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.disabled = true; });
        toggleDelBtn?.remove();
        const doneNote = document.createElement('div');
        doneNote.style.cssText = 'padding:7px 12px; font-size:11.5px; color:#7ee787; border-top:1px solid var(--border-hairline); background:#101714;';
        doneNote.textContent = summary;
        container.appendChild(doneNote);

        showToast('AI Applied', summary);
        if (res.skippedWarnings && res.skippedWarnings.length) {
          showToast('Skipped items', res.skippedWarnings.join(' '), true);
        }
        await window.FlowForgeBoard?.refreshBoard();
        modal.classList.remove('open');
      } catch (err) {
        const msg = err?.message || 'An unexpected error occurred.';
        showToast('Apply failed', msg, true);
        appendMessage(`<span style="color:#f48c86;">Apply failed: ${escapeHtml(msg)}</span>`);
        btn.disabled = false;
        btn.textContent = 'Apply Selected';
      }
    });
  }

  function renderAllEntries() {
    chatEl.innerHTML = '';
    for (const entry of chatEntries) {
      if (entry.type === 'user') {
        appendMessage(escapeHtml(entry.text), true);
      } else if (entry.type === 'assistant-text') {
        appendAssistantMessage(entry.text, {
          showSettingsLink: !!entry.requiresConfiguration,
          reasoning: entry.reasoning || null,
          durationSec: entry.durationSec || null
        });
      } else if (entry.type === 'assistant-proposal') {
        renderPreviewChecklist(entry, true);
      }
    }
  }

  chatEntries = loadStoredEntries();
  try {
    renderAllEntries();
  } catch {
    chatEntries = [];
    persistEntries();
    chatEl.innerHTML = '';
  }

  clearBtn?.addEventListener('click', () => {
    chatEntries = [];
    chatEl.innerHTML = '';
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors.
    }
    inputEl.focus();
  });

  async function streamPreviewRequest(body, onEvent) {
    const headers = new Headers();
    headers.set('Accept', 'text/event-stream, application/json');
    headers.set('Content-Type', 'application/json');
    headers.set('X-Requested-With', 'XMLHttpRequest');
    const token = getCsrfToken();
    if (token) {
      headers.set('RequestVerificationToken', token);
    }

    const response = await fetch('/AI/PreviewStream', {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    if (response.status === 401) {
      window.location.href = '/Account/Login';
      throw new Error('Authentication required.');
    }

    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || contentType.includes('application/json')) {
      const data = contentType.includes('application/json')
        ? await response.json().catch(() => null)
        : await response.text().catch(() => '');

      if (!response.ok) {
        const msg = (data && (data.error || data.message || data.title))
          || (typeof data === 'string' && data.trim())
          || `Request failed (${response.status})`;
        throw new Error(msg);
      }

      if (data) {
        return data;
      }
    }

    if (!response.body) {
      return await fetchJson('/AI/Preview', { method: 'POST', body });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finalResult = null;
    let streamError = null;

    const processLineChunk = (chunkText) => {
      const frames = chunkText.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        const lines = frame.split(/\r?\n/);
        const dataLines = [];
        for (const line of lines) {
          if (line.startsWith('data:')) {
            dataLines.push(line.slice(line.startsWith('data: ') ? 6 : 5));
          }
        }
        if (!dataLines.length) continue;

        const payload = dataLines.join('\n').trim();
        if (!payload) continue;

        let evt;
        try {
          evt = JSON.parse(payload);
        } catch {
          continue;
        }

        if (evt.type === 'result' && evt.result) {
          finalResult = evt.result;
        } else if (evt.type === 'error') {
          streamError = evt.text || 'An unexpected error occurred.';
        } else {
          onEvent(evt);
        }
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      processLineChunk(buffer);
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      processLineChunk(`${buffer}\n\n`);
    }

    if (streamError) {
      throw new Error(streamError);
    }
    if (!finalResult) {
      throw new Error('The AI stream ended unexpectedly without a result.');
    }

    return finalResult;
  }

  async function runPreview() {
    if (sendBtn.disabled) return;
    const prompt = inputEl.value.trim();
    if (!prompt) return;

    if (isAiConfigured === null) {
      await refreshProviderStatus();
    }

    if (isAiConfigured === false) {
      appendAssistantMessage(
        'No AI API key is configured yet. Add your own API key in AI Settings to use the AI Task Assistant.',
        {
          showSettingsLink: true,
          settingsLinkLabel: 'Add API Key →'
        }
      );
      return;
    }

    const history = buildContextHistory();

    appendMessage(escapeHtml(prompt), true);
    inputEl.value = '';
    sendBtn.disabled = true;
    sendBtn.textContent = 'Thinking...';

    const liveCard = createThinkingCard(null, null, true);
    chatEl.appendChild(liveCard.details);
    scrollChatToBottom();

    const startedAt = Date.now();
    let streamedReasoning = '';
    let currentStatus = 'Connecting...';
    let lastStepCount = 0;

    const timerId = window.setInterval(() => {
      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
      liveCard.metaText.textContent = `${elapsed}s`;
    }, 200);

    try {
      const res = await streamPreviewRequest({ projectId, prompt, history }, (evt) => {
        if (evt.type === 'status' && evt.text) {
          currentStatus = evt.text;
          liveCard.label.textContent = lastStepCount > 0
            ? `${currentStatus} · ${lastStepCount} step${lastStepCount === 1 ? '' : 's'}`
            : currentStatus;
        } else if (evt.type === 'reasoning' && evt.text) {
          streamedReasoning += evt.text;
          const steps = buildReasoningOverviewSteps(streamedReasoning);
          lastStepCount = steps.length;
          populateThinkingSteps(liveCard.body, steps);
          if (steps.length > 0) {
            liveCard.label.textContent = `${currentStatus} · ${steps.length} step${steps.length === 1 ? '' : 's'}`;
          }
          if (liveCard.details.open) {
            scrollChatToBottom();
          }
        }
      });

      window.clearInterval(timerId);
      const durationSec = ((Date.now() - startedAt) / 1000).toFixed(1);
      const rawOrServerReasoning = (res.reasoning || '').trim() || buildReasoningOverviewSteps(streamedReasoning).join('\n\n') || null;
      const finalSteps = rawOrServerReasoning ? buildReasoningOverviewSteps(rawOrServerReasoning) : [];
      const finalReasoning = finalSteps.length > 0 ? finalSteps.join('\n\n') : null;

      if (finalReasoning && finalSteps.length > 0) {
        populateThinkingSteps(liveCard.body, finalSteps);
        liveCard.details.classList.add('is-done');
        liveCard.label.textContent = `Thinking · ${finalSteps.length} step${finalSteps.length === 1 ? '' : 's'} (${durationSec}s)`;
        liveCard.metaText.textContent = liveCard.details.open ? 'Hide steps' : 'Show steps';
        liveCard.details.addEventListener('toggle', () => {
          liveCard.metaText.textContent = liveCard.details.open ? 'Hide steps' : 'Show steps';
        });
      } else {
        liveCard.details.remove();
      }

      if (res.requiresConfiguration) {
        refreshProviderStatus();
      }

      const shouldSave = res.saveToHistory !== false;

      if (res.isClarification || !res.sections || res.sections.length === 0) {
        const replyText = res.reply || 'No changes proposed.';
        appendAssistantMessage(replyText, {
          showSettingsLink: !!res.requiresConfiguration
        });
        if (shouldSave) {
          chatEntries.push({ type: 'user', text: prompt });
          chatEntries.push({
            type: 'assistant-text',
            text: replyText,
            reasoning: finalReasoning,
            durationSec: finalReasoning ? durationSec : null,
            requiresConfiguration: !!res.requiresConfiguration
          });
          persistEntries();
        }
      } else {
        const proposalEntry = {
          type: 'assistant-proposal',
          sections: res.sections,
          applied: false,
          reasoning: finalReasoning,
          durationSec: finalReasoning ? durationSec : null
        };
        if (shouldSave) {
          chatEntries.push({ type: 'user', text: prompt });
          chatEntries.push(proposalEntry);
          persistEntries();
        }
        renderPreviewChecklist(proposalEntry, false);
      }
    } catch (err) {
      window.clearInterval(timerId);
      liveCard.details.remove();
      appendAssistantMessage(err?.message || 'An unexpected error occurred.', { isError: true });
    } finally {
      window.clearInterval(timerId);
      sendBtn.disabled = false;
      sendBtn.textContent = 'Generate';
    }
  }

  sendBtn.addEventListener('click', runPreview);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runPreview();
    }
  });
});
