document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('ai-modal');
  const chatEl = document.getElementById('ai-chat');
  const inputEl = document.getElementById('ai-input');
  const sendBtn = document.getElementById('ai-send');
  const clearBtn = document.getElementById('aiClearBtn');
  if (!modal || !chatEl || !inputEl || !sendBtn) return;

  const { fetchJson, escapeHtml, parseUtc, showToast } = window.FlowForgeHttp;
  const projectId = modal.dataset.projectId;
  const userId = modal.dataset.userId || 'anon';
  const storageKey = `ff:ai-chat:${userId}:${projectId}`;
  const MAX_STORED_ENTRIES = 30;
  const MAX_HISTORY_MESSAGES = 16;

  let chatEntries = [];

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
    chatEl.scrollTop = chatEl.scrollHeight;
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

  function renderPreviewChecklist(entry) {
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
    chatEl.scrollTop = chatEl.scrollHeight;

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
        appendMessage(escapeHtml(entry.text), false);
      } else if (entry.type === 'assistant-proposal') {
        renderPreviewChecklist(entry);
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

  async function runPreview() {
    if (sendBtn.disabled) return;
    const prompt = inputEl.value.trim();
    if (!prompt) return;

    const history = buildContextHistory();

    appendMessage(escapeHtml(prompt), true);
    inputEl.value = '';
    sendBtn.disabled = true;
    sendBtn.textContent = 'Thinking...';

    try {
      const res = await fetchJson('/AI/Preview', {
        method: 'POST',
        body: { projectId, prompt, history }
      });

      const shouldSave = res.saveToHistory !== false;

      if (res.isClarification || !res.sections || res.sections.length === 0) {
        const replyText = res.reply || 'No changes proposed.';
        appendMessage(escapeHtml(replyText));
        if (shouldSave) {
          chatEntries.push({ type: 'user', text: prompt });
          chatEntries.push({ type: 'assistant-text', text: replyText });
          persistEntries();
        }
      } else {
        const proposalEntry = {
          type: 'assistant-proposal',
          sections: res.sections,
          applied: false
        };
        if (shouldSave) {
          chatEntries.push({ type: 'user', text: prompt });
          chatEntries.push(proposalEntry);
          persistEntries();
        }
        renderPreviewChecklist(proposalEntry);
      }
    } catch (err) {
      appendMessage(`<span style="color:#f48c86;">${escapeHtml(err.message)}</span>`);
    } finally {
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
