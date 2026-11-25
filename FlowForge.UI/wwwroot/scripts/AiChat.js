document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('ai-modal');
  const chatEl = document.getElementById('ai-chat');
  const inputEl = document.getElementById('ai-input');
  const sendBtn = document.getElementById('ai-send');
  if (!modal || !chatEl || !inputEl || !sendBtn) return;

  const { fetchJson, escapeHtml, showToast } = window.FlowForgeHttp;
  const projectId = modal.dataset.projectId;
  let lastPreviewSections = [];

  function appendMessage(html, isUser = false) {
    const div = document.createElement('div');
    div.style.padding = '10px 12px';
    div.style.borderRadius = '8px';
    div.style.fontSize = '12.5px';
    div.style.border = '1px solid var(--border-card)';
    div.style.background = isUser ? '#1a1f2c' : '#101318';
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

  function renderPreviewChecklist(sections) {
    lastPreviewSections = sections;
    const container = document.createElement('div');
    container.style.border = '1px solid var(--border-modal)';
    container.style.borderRadius = '8px';
    container.style.overflow = 'hidden';
    container.style.background = '#0e1116';

    const hasDeletions = sections.some((s) =>
      String(s.sectionAction).toUpperCase() === 'DELETE'
      || (s.tasks || []).some((t) => String(t.taskAction).toUpperCase() === 'DELETE')
    );

    const headerHtml = `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; background:#131720; border-bottom:1px solid var(--border-hairline); gap:8px; flex-wrap:wrap;">
        <span style="font-size:12px; font-weight:600;">Proposed Changes (deletions unchecked by default)</span>
        <div style="display:flex; gap:8px;">
          ${hasDeletions ? `<button type="button" class="ff-btn-ghost ff-btn-sm js-toggle-deletions">Toggle all deletions</button>` : ''}
          <button type="button" class="ff-btn-primary ff-btn-sm js-apply-ai">Apply Selected</button>
        </div>
      </div>
    `;

    const bodyHtml = sections.map((sec, sIdx) => {
      const secAction = String(sec.sectionAction).toUpperCase();
      const isSecDelete = secAction === 'DELETE';
      const secChecked = !isSecDelete ? 'checked' : '';
      const tasksHtml = (sec.tasks || []).map((t, tIdx) => {
        const tAction = String(t.taskAction).toUpperCase();
        const isTaskDelete = tAction === 'DELETE';
        const tChecked = !isTaskDelete ? 'checked' : '';
        return `
          <label style="display:flex; align-items:flex-start; gap:8px; padding:6px 12px 6px 28px; border-top:1px solid var(--border-hairline); cursor:pointer; ${isTaskDelete ? 'background:rgba(229,83,75,0.06);' : ''}">
            <input type="checkbox"
                   class="js-ai-task-cb"
                   data-sec-idx="${sIdx}"
                   data-task-idx="${tIdx}"
                   data-action="${escapeHtml(tAction)}"
                   ${tChecked} />
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:8px;">
                ${actionBadge(tAction)}
                <span style="font-weight:500;">${escapeHtml(t.title)}</span>
              </div>
              ${t.description ? `<div style="font-size:11.5px; color:var(--text-secondary);">${escapeHtml(t.description)}</div>` : ''}
            </div>
          </label>
        `;
      }).join('');

      return `
        <div>
          <label style="display:flex; align-items:center; gap:8px; padding:8px 12px; border-top:1px solid var(--border-hairline); cursor:pointer; ${isSecDelete ? 'background:rgba(229,83,75,0.08);' : 'background:#121620;'}">
            <input type="checkbox"
                   class="js-ai-sec-cb"
                   data-sec-idx="${sIdx}"
                   data-action="${escapeHtml(secAction)}"
                   ${secChecked} />
            ${actionBadge(secAction)}
            <span style="font-weight:600;">${escapeHtml(sec.sectionName)}</span>
          </label>
          ${tasksHtml}
        </div>
      `;
    }).join('');

    container.innerHTML = headerHtml + bodyHtml;
    chatEl.appendChild(container);
    chatEl.scrollTop = chatEl.scrollHeight;

    container.querySelectorAll('.js-ai-sec-cb').forEach((secCb) => {
      secCb.addEventListener('change', () => {
        const sIdx = secCb.dataset.secIdx;
        const secAction = secCb.dataset.action;
        if (secAction === 'CREATE') {
          container.querySelectorAll(`.js-ai-task-cb[data-sec-idx="${sIdx}"]`).forEach((tCb) => {
            if (tCb.dataset.action === 'CREATE') {
              tCb.checked = secCb.checked;
              tCb.disabled = !secCb.checked;
            }
          });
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

      lastPreviewSections.forEach((sec, sIdx) => {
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
        showToast('AI Applied', summary);
        if (res.skippedWarnings && res.skippedWarnings.length) {
          showToast('Skipped items', res.skippedWarnings.join(' '), true);
        }
        await window.FlowForgeBoard?.refreshBoard();
        modal.classList.remove('open');
      } catch (err) {
        showToast('Apply failed', err.message, true);
        btn.disabled = false;
        btn.textContent = 'Apply Selected';
      }
    });
  }

  async function runPreview() {
    const prompt = inputEl.value.trim();
    if (!prompt) return;

    appendMessage(escapeHtml(prompt), true);
    inputEl.value = '';
    sendBtn.disabled = true;
    sendBtn.textContent = 'Thinking...';

    try {
      const res = await fetchJson('/AI/Preview', {
        method: 'POST',
        body: { projectId, prompt }
      });

      if (res.isClarification || !res.sections || res.sections.length === 0) {
        appendMessage(escapeHtml(res.reply || 'No changes proposed.'));
      } else {
        renderPreviewChecklist(res.sections);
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
