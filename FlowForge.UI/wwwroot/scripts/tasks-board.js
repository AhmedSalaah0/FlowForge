document.addEventListener('DOMContentLoaded', () => {
  const dataEl = document.getElementById('board-data');
  const rootEl = document.getElementById('boardRoot');
  if (!dataEl || !rootEl) return;

  const {
    fetchJson,
    bindPopover,
    closeAllPopovers,
    escapeHtml,
    parseUtc,
    showToast
  } = window.FlowForgeHttp;

  let store = JSON.parse(dataEl.textContent || '{}');
  let ui = {
    view: store.sections && store.sections.length ? store.sections[0].sectionId : 'all',
    search: '',
    completedCollapsed: true,
    selectedTaskId: null,
    drawerOpen: false,
    addingSection: false
  };

  let sortableInstance = null;
  let droppedOnSidebar = false;
  let pendingRefresh = false;
  let refreshTimer = null;

  function statusRingSvg(status) {
    if (status === 'Completed') {
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="#2da44e"/><polyline points="8.5 12.5 11 15 15.5 9.5" stroke="#0b0d10" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    if (status === 'In_Progress') {
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#5e6ad2" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18z" fill="#5e6ad2"/></svg>`;
    }
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#8a93a2" stroke-width="1.8"/></svg>`;
  }

  function nextStatus(current) {
    if (current === 'Pending') return 'In_Progress';
    if (current === 'In_Progress') return 'Completed';
    return 'Pending';
  }

  function canChangeStatus(task) {
    return store.canManage || (task.assigneeId && task.assigneeId === store.currentUserId);
  }

  function sortTasks(list) {
    return [...list].sort((a, b) => {
      const ao = a.order === null || a.order === undefined ? Number.MAX_SAFE_INTEGER : Number(a.order);
      const bo = b.order === null || b.order === undefined ? Number.MAX_SAFE_INTEGER : Number(b.order);
      if (ao !== bo) return ao - bo;
      const ac = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bc = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (ac !== bc) return ac - bc;
      return String(a.taskId).localeCompare(String(b.taskId));
    });
  }

  function scheduleBadgeInfo(task) {
    if (!task.scheduleDateTime) return null;
    const dt = parseUtc(task.scheduleDateTime);
    if (!dt) return null;
    const now = new Date();
    const isSameDay = dt.getFullYear() === now.getFullYear()
      && dt.getMonth() === now.getMonth()
      && dt.getDate() === now.getDate();

    let cls = '';
    if (task.status !== 'Completed') {
      if (dt.getTime() < now.getTime()) cls = 'overdue';
      else if (isSameDay) cls = 'due-today';
    }

    const label = dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return { cls, label: task.isRecurring ? `${label} ↻` : label };
  }

  function isOverdue(task) {
    if (task.status === 'Completed' || !task.scheduleDateTime) return false;
    const dt = parseUtc(task.scheduleDateTime);
    return dt ? dt.getTime() < Date.now() : false;
  }

  function matchesSearch(task) {
    if (!ui.search.trim()) return true;
    const q = ui.search.trim().toLowerCase();
    return (task.title || '').toLowerCase().includes(q)
      || (task.description || '').toLowerCase().includes(q)
      || (task.assigneeName || '').toLowerCase().includes(q);
  }

  function tasksForCurrentView() {
    let base = store.tasks || [];
    if (ui.view === 'mine') base = base.filter((t) => t.assigneeId === store.currentUserId);
    else if (ui.view === 'scheduled') base = base.filter((t) => !!t.scheduleDateTime);
    else if (ui.view === 'overdue') base = base.filter(isOverdue);
    else if (ui.view === 'unsectioned') base = base.filter((t) => !t.sectionId);
    else if (ui.view !== 'all') base = base.filter((t) => t.sectionId === ui.view);

    return sortTasks(base.filter(matchesSearch));
  }

  function toLocalInputValue(isoString) {
    const dt = parseUtc(isoString);
    if (!dt) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  }

  function computePresetDate(kind) {
    const d = new Date();
    if (kind === 'today') {
      d.setHours(18, 0, 0, 0);
      if (d.getTime() <= Date.now()) d.setTime(Date.now() + 2 * 3600 * 1000);
    } else if (kind === 'tomorrow') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
    } else if (kind === 'nextMonday') {
      const day = d.getDay();
      const delta = ((8 - day) % 7) || 7;
      d.setDate(d.getDate() + delta);
      d.setHours(9, 0, 0, 0);
    }
    return d;
  }

  function hasActiveUserEdit() {
    const active = document.activeElement;
    if (active && rootEl.contains(active)) {
      const tag = active.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable) {
        return true;
      }
    }
    if (document.querySelector('[data-inline-rename="true"]')) {
      return true;
    }
    if (ui.addingSection) {
      const newSecInput = document.getElementById('newSectionNameInput');
      if (newSecInput && newSecInput.value.trim().length > 0) {
        return true;
      }
    }
    if (ui.selectedTaskId) {
      const task = (store.tasks || []).find((t) => t.taskId === ui.selectedTaskId);
      if (task) {
        const titleInput = document.getElementById('detailTitleInput');
        if (titleInput && titleInput.value !== (task.title || '')) return true;
        const descInput = document.getElementById('detailDescInput');
        if (descInput && descInput.value !== (task.description || '')) return true;
        const schedInput = document.getElementById('detailSchedInput');
        if (schedInput && schedInput.value !== toLocalInputValue(task.scheduleDateTime)) return true;
      }
    }
    return false;
  }

  async function refreshBoard(options = {}) {
    const isBackground = !!options.background;
    if (isBackground && hasActiveUserEdit()) {
      pendingRefresh = true;
      return;
    }
    pendingRefresh = false;
    try {
      const fresh = await fetchJson(`/Tasks/Board?projectId=${encodeURIComponent(store.projectId)}`);
      if (isBackground && hasActiveUserEdit()) {
        pendingRefresh = true;
        return;
      }
      store = fresh;
      if (ui.selectedTaskId && !store.tasks.some((t) => t.taskId === ui.selectedTaskId)) {
        ui.selectedTaskId = null;
      }
      render();
    } catch (err) {
      if (err.status === 403 || err.status === 404) {
        window.location.href = '/';
      }
    }
  }

  function scheduleDebouncedRefresh() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => refreshBoard({ background: true }), 250);
  }

  function flushPendingRefresh() {
    if (!pendingRefresh) return;
    setTimeout(() => {
      if (pendingRefresh && !hasActiveUserEdit()) {
        scheduleDebouncedRefresh();
      }
    }, 0);
  }

  function renderTaskRow(task, draggable) {
    const completed = task.status === 'Completed';
    const sched = scheduleBadgeInfo(task);
    const editableStatus = canChangeStatus(task);
    const selected = ui.selectedTaskId === task.taskId;

    return `
      <div class="ff-task-row ${completed ? 'is-completed' : ''} ${selected ? 'selected' : ''}"
           data-task-id="${escapeHtml(task.taskId)}"
           ${store.canManage ? 'draggable="true"' : ''}>
        <div class="ff-task-row-left">
          ${draggable ? `<span class="ff-drag-handle" title="Drag to reorder">⋮⋮</span>` : ''}
          <button type="button"
                  class="ff-status-btn ${editableStatus ? '' : 'locked'}"
                  data-status-toggle="${escapeHtml(task.taskId)}"
                  title="${editableStatus ? `Status: ${escapeHtml(String(task.status || '').replace('_', ' '))}` : 'Assigned to someone else'}">
            ${statusRingSvg(task.status)}
          </button>
          <span class="ff-task-title">${escapeHtml(task.title)}</span>
        </div>
        <div class="ff-task-meta">
          ${sched ? `<span class="ff-sched-tag ${sched.cls}">${escapeHtml(sched.label)}</span>` : ''}
          ${task.assigneeName ? `<span class="ff-assignee-chip">${escapeHtml(task.assigneeName)}</span>` : ''}
        </div>
      </div>
    `;
  }

  function renderDetailPanel() {
    if (!ui.selectedTaskId) return '';
    const task = (store.tasks || []).find((t) => t.taskId === ui.selectedTaskId);
    if (!task) return '';

    const mgr = store.canManage;
    const statusAllowed = canChangeStatus(task);
    const schedInfo = scheduleBadgeInfo(task);
    const sectionOptions = (store.sections || []).map((s) =>
      `<option value="${escapeHtml(s.sectionId)}" ${s.sectionId === task.sectionId ? 'selected' : ''}>${escapeHtml(s.sectionName)}</option>`
    ).join('');

    const memberOptions = [
      `<option value="" ${!task.assigneeId ? 'selected' : ''}>Unassigned</option>`,
      ...(store.members || []).map((m) =>
        `<option value="${escapeHtml(m.memberId)}" ${m.memberId === task.assigneeId ? 'selected' : ''}>${escapeHtml(m.personName)}</option>`
      )
    ].join('');

    return `
      <aside class="ff-detail-panel">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:11.5px; font-weight:600; color:var(--text-secondary);">Task Details</span>
          <button type="button" class="ff-icon-btn" id="detailCloseBtn" aria-label="Close">×</button>
        </div>

        <div class="ff-field" style="margin-bottom:0;">
          <label class="ff-label">Title</label>
          ${mgr
            ? `<input class="ff-input" id="detailTitleInput" value="${escapeHtml(task.title)}" />`
            : `<div style="font-size:13.5px; font-weight:600;">${escapeHtml(task.title)}</div>`}
        </div>

        <div class="ff-field" style="margin-bottom:0;">
          <label class="ff-label">Description</label>
          ${mgr
            ? `<textarea class="ff-textarea" id="detailDescInput" rows="3" placeholder="Add details...">${escapeHtml(task.description || '')}</textarea>`
            : `<div style="font-size:12.5px; color:var(--text-secondary);">${escapeHtml(task.description || 'No description.')}</div>`}
        </div>

        ${mgr ? `<button type="button" class="ff-btn-primary ff-btn-sm" id="detailSaveTextBtn">Save Title &amp; Notes</button>` : ''}

        <div style="border-top:1px solid var(--border-hairline); padding-top:10px; display:flex; flex-direction:column; gap:10px;">
          <div class="ff-field" style="margin-bottom:0;">
            <label class="ff-label">Status</label>
            <select class="ff-select" id="detailStatusSelect" ${statusAllowed ? '' : 'disabled'}>
              <option value="Pending" ${task.status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="In_Progress" ${task.status === 'In_Progress' ? 'selected' : ''}>In Progress</option>
              <option value="Completed" ${task.status === 'Completed' ? 'selected' : ''}>Completed</option>
            </select>
          </div>

          <div class="ff-field" style="margin-bottom:0;">
            <label class="ff-label">Section</label>
            <select class="ff-select" id="detailSectionSelect" ${mgr ? '' : 'disabled'}>
              ${!task.sectionId ? '<option value="" selected>Unsectioned</option>' : ''}
              ${sectionOptions}
            </select>
          </div>

          <div class="ff-field" style="margin-bottom:0;">
            <label class="ff-label">Assignee</label>
            <select class="ff-select" id="detailAssigneeSelect" ${mgr ? '' : 'disabled'}>
              ${memberOptions}
            </select>
          </div>
        </div>

        <div style="border-top:1px solid var(--border-hairline); padding-top:10px; display:flex; flex-direction:column; gap:8px;">
          <label class="ff-label">Schedule &amp; Reminder</label>
          ${mgr ? `
            <div class="ff-preset-grid">
              <button type="button" class="ff-preset-chip" data-preset="today">Later today</button>
              <button type="button" class="ff-preset-chip" data-preset="tomorrow">Tomorrow 9am</button>
              <button type="button" class="ff-preset-chip" data-preset="nextMonday">Next Monday</button>
            </div>
            <input type="datetime-local" class="ff-input" id="detailSchedInput" value="${escapeHtml(toLocalInputValue(task.scheduleDateTime))}" />
            <select class="ff-select" id="detailRepeatSelect">
              <option value="0" ${!task.isRecurring ? 'selected' : ''}>No repeat</option>
              <option value="1" ${task.isRecurring && task.recurringInterval === 1 ? 'selected' : ''}>Daily (every 1 day)</option>
              <option value="7" ${task.isRecurring && task.recurringInterval === 7 ? 'selected' : ''}>Weekly (every 7 days)</option>
              <option value="14" ${task.isRecurring && task.recurringInterval === 14 ? 'selected' : ''}>Bi-weekly (every 14 days)</option>
              <option value="30" ${task.isRecurring && task.recurringInterval === 30 ? 'selected' : ''}>Every 30 days</option>
            </select>
            <div style="display:flex; gap:6px;">
              <button type="button" class="ff-btn-primary ff-btn-sm" id="detailSaveSchedBtn" style="flex:1;">Save Schedule</button>
              ${task.scheduleDateTime ? `<button type="button" class="ff-btn-ghost ff-btn-sm" id="detailClearSchedBtn">Clear</button>` : ''}
            </div>
          ` : `
            <div style="font-size:12px; color:var(--text-secondary);">
              ${schedInfo ? escapeHtml(schedInfo.label) : 'Not scheduled'}
            </div>
          `}
        </div>

        ${mgr ? `
          <div style="border-top:1px solid var(--border-hairline); padding-top:10px;">
            <button type="button" class="ff-btn-danger ff-btn-sm" id="detailDeleteTaskBtn" style="width:100%;">Delete Task</button>
          </div>
        ` : ''}
      </aside>
    `;
  }

  function render() {
    const allTasks = store.tasks || [];
    const sections = store.sections || [];
    if (ui.view !== 'all' && ui.view !== 'mine' && ui.view !== 'scheduled' && ui.view !== 'overdue' && ui.view !== 'unsectioned') {
      if (!sections.some((s) => s.sectionId === ui.view)) {
        ui.view = sections.length ? sections[0].sectionId : 'all';
      }
    }

    const unsectionedCount = allTasks.filter((t) => !t.sectionId).length;
    const isSectionView = sections.some((s) => s.sectionId === ui.view);
    const activeSection = isSectionView ? sections.find((s) => s.sectionId === ui.view) : null;

    const smartViews = [
      { id: 'all', label: 'All Tasks', count: allTasks.length },
      { id: 'mine', label: 'Assigned to Me', count: allTasks.filter((t) => t.assigneeId === store.currentUserId).length },
      { id: 'scheduled', label: 'Scheduled', count: allTasks.filter((t) => !!t.scheduleDateTime).length },
      { id: 'overdue', label: 'Overdue', count: allTasks.filter(isOverdue).length }
    ];
    if (unsectionedCount > 0) {
      smartViews.push({ id: 'unsectioned', label: 'Unsectioned', count: unsectionedCount });
    }

    const sidebarHtml = `
      <aside class="ff-sidebar ${ui.drawerOpen ? 'drawer-open' : ''}" id="boardSidebar">
        <div style="padding:4px 8px 8px; border-bottom:1px solid var(--border-hairline); margin-bottom:4px;">
          <div style="font-size:13px; font-weight:600; color:var(--text-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(store.projectTitle)}</div>
          <div style="font-size:11px; color:var(--text-muted);">${escapeHtml(store.currentUserRole)}</div>
        </div>

        <div class="ff-sidebar-label">Views</div>
        ${smartViews.map((v) => `
          <button type="button" class="ff-sidebar-item ${ui.view === v.id ? 'active' : ''}" data-view-id="${escapeHtml(v.id)}">
            <div class="ff-sidebar-top">
              <span>${escapeHtml(v.label)}</span>
              <span class="ff-sidebar-count" style="${v.id === 'overdue' && v.count > 0 ? 'color:var(--status-overdue);' : ''}">${v.count}</span>
            </div>
          </button>
        `).join('')}

        <div class="ff-sidebar-label" style="margin-top:6px;">Sections</div>
        ${sections.map((sec) => {
          const secTasks = allTasks.filter((t) => t.sectionId === sec.sectionId);
          const done = secTasks.filter((t) => t.status === 'Completed').length;
          const pct = secTasks.length ? Math.round((done / secTasks.length) * 100) : 0;
          return `
            <button type="button"
                    class="ff-sidebar-item ${ui.view === sec.sectionId ? 'active' : ''}"
                    data-view-id="${escapeHtml(sec.sectionId)}"
                    data-drop-section="${escapeHtml(sec.sectionId)}">
              <div class="ff-sidebar-top">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(sec.sectionName)}</span>
                <span class="ff-sidebar-count">${done}/${secTasks.length}</span>
              </div>
              <div class="ff-mini-track"><div class="ff-mini-fill" style="width:${pct}%;"></div></div>
            </button>
          `;
        }).join('')}

        ${store.canManage ? (ui.addingSection ? `
          <form id="addSectionInlineForm" style="margin-top:6px; display:flex; flex-direction:column; gap:6px;">
            <input id="newSectionNameInput" class="ff-input" placeholder="Section name..." required maxlength="120" autofocus />
            <div style="display:flex; gap:6px;">
              <button type="submit" class="ff-btn-primary ff-btn-sm" style="flex:1;">Add</button>
              <button type="button" class="ff-btn-ghost ff-btn-sm" id="cancelAddSectionBtn">Cancel</button>
            </div>
          </form>
        ` : `
          <button type="button" class="ff-btn-ghost ff-btn-sm" id="showAddSectionBtn" style="margin-top:8px; width:100%; border-style:dashed;">
            + Add section
          </button>
        `) : ''}
      </aside>
    `;

    const scopedTasks = tasksForCurrentView();
    const activeTasks = scopedTasks.filter((t) => t.status !== 'Completed');
    const completedTasks = scopedTasks.filter((t) => t.status === 'Completed');

    const titleText = activeSection
      ? activeSection.sectionName
      : (smartViews.find((v) => v.id === ui.view)?.label || 'All Tasks');

    const canReorderHere = store.canManage && isSectionView && !ui.search.trim();

    const paneHtml = `
      <div class="ff-pane">
        <div class="ff-pane-head">
          <div class="ff-pane-head-left">
            <button type="button" class="ff-btn-ghost ff-btn-sm ff-drawer-toggle" id="drawerToggleBtn">☰</button>
            ${activeSection && store.canManage
              ? `<span class="ff-sec-title editable" id="activeSectionTitle" title="Click to rename">${escapeHtml(titleText)}</span>
                 <button type="button" class="ff-icon-btn" id="deleteSectionBtn" title="Delete section" aria-label="Delete section" style="color:var(--text-muted);">🗑</button>`
              : `<span class="ff-sec-title">${escapeHtml(titleText)}</span>`}

            <button type="button" class="ff-badge" id="boardVisTrigger" ${store.canManage ? '' : 'disabled'} style="cursor:${store.canManage ? 'pointer' : 'default'};">
              ${escapeHtml(store.visibility)}
            </button>

            <button type="button" class="ff-badge" id="boardMembersTrigger" style="cursor:pointer;">
              Members (${(store.members || []).length})
            </button>
          </div>

          <div class="ff-pane-head-right">
            <div class="ff-search-box">
              <input type="text" id="boardSearchInput" placeholder="Filter tasks..." value="${escapeHtml(ui.search)}" />
            </div>

            ${store.canManage ? `
              <button type="button" class="ff-btn-ghost ff-btn-sm" id="openAiBtn">
                <span style="color:var(--accent);">✦</span> AI Assistant
              </button>
              <button type="button" class="ff-btn-primary ff-btn-sm" id="openNewTaskBtn">+ New Task</button>
            ` : ''}
          </div>
        </div>

        <div class="ff-subhead" style="cursor:default;">
          <span>Active (${activeTasks.length})</span>
        </div>

        <div id="activeTasksList" data-section-id="${activeSection ? escapeHtml(activeSection.sectionId) : ''}">
          ${activeTasks.length
            ? activeTasks.map((t) => renderTaskRow(t, canReorderHere)).join('')
            : `<div style="padding:26px 14px; text-align:center; font-size:12px; color:var(--text-muted);">${sections.length === 0 && store.canManage ? 'No sections yet. Create a section in the sidebar first.' : 'No active tasks in this view.'}</div>`}
        </div>

        <button type="button" class="ff-subhead" id="toggleCompletedBtn">
          <span>Completed (${completedTasks.length})</span>
          <span>${ui.completedCollapsed ? '▸ Show' : '▾ Hide'}</span>
        </button>

        ${ui.completedCollapsed ? '' : `
          <div id="completedTasksList">
            ${completedTasks.length
              ? completedTasks.map((t) => renderTaskRow(t, false)).join('')
              : `<div style="padding:18px 14px; text-align:center; font-size:12px; color:var(--text-muted);">No completed tasks.</div>`}
          </div>
        `}
      </div>
    `;

    rootEl.innerHTML = `
      <div class="ff-drawer-backdrop ${ui.drawerOpen ? 'open' : ''}" id="drawerBackdrop"></div>
      <div class="ff-board-grid">
        ${sidebarHtml}
        <div class="ff-board-main ${ui.selectedTaskId ? 'with-detail' : ''}">
          ${paneHtml}
          ${renderDetailPanel()}
        </div>
      </div>
    `;

    wireBoardEvents(activeSection, canReorderHere);
  }

  function wireBoardEvents(activeSection, canReorderHere) {
    if (sortableInstance) {
      sortableInstance.destroy();
      sortableInstance = null;
    }

    document.querySelectorAll('[data-view-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.view = btn.dataset.viewId;
        ui.drawerOpen = false;
        render();
        flushPendingRefresh();
      });
    });

    if (store.canManage) {
      document.querySelectorAll('[data-drop-section]').forEach((secEl) => {
        secEl.addEventListener('dragover', (e) => {
          e.preventDefault();
          secEl.classList.add('drag-over');
        });
        secEl.addEventListener('dragleave', () => secEl.classList.remove('drag-over'));
        secEl.addEventListener('drop', async (e) => {
          e.preventDefault();
          secEl.classList.remove('drag-over');
          const taskId = e.dataTransfer?.getData('text/plain');
          const targetSectionId = secEl.dataset.dropSection;
          if (!taskId || !targetSectionId) return;
          droppedOnSidebar = true;
          try {
            await fetchJson('/Tasks/ReorderTasks', {
              method: 'POST',
              body: { projectId: store.projectId, sectionId: targetSectionId, taskId, prevTaskId: null, nextTaskId: null }
            });
            await refreshBoard();
          } catch (err) {
            showToast('Move failed', err.message, true);
          }
        });
      });

      document.querySelectorAll('.ff-task-row[draggable="true"]').forEach((row) => {
        row.addEventListener('dragstart', (e) => {
          droppedOnSidebar = false;
          e.dataTransfer?.setData('text/plain', row.dataset.taskId || '');
        });
      });
    }

    const drawerBtn = document.getElementById('drawerToggleBtn');
    if (drawerBtn) {
      drawerBtn.addEventListener('click', () => {
        ui.drawerOpen = !ui.drawerOpen;
        render();
      });
    }
    const drawerBackdrop = document.getElementById('drawerBackdrop');
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener('click', () => {
        ui.drawerOpen = false;
        render();
      });
    }

    const searchInput = document.getElementById('boardSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        ui.search = e.target.value;
        render();
        const nextSearch = document.getElementById('boardSearchInput');
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(ui.search.length, ui.search.length);
        }
      });
    }

    const toggleCompletedBtn = document.getElementById('toggleCompletedBtn');
    if (toggleCompletedBtn) {
      toggleCompletedBtn.addEventListener('click', () => {
        ui.completedCollapsed = !ui.completedCollapsed;
        render();
      });
    }

    document.querySelectorAll('[data-status-toggle]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const taskId = btn.dataset.statusToggle;
        const task = store.tasks.find((t) => t.taskId === taskId);
        if (!task || !canChangeStatus(task)) return;
        const targetStatus = nextStatus(task.status);
        try {
          await fetchJson('/Tasks/taskState', {
            method: 'POST',
            body: { projectId: store.projectId, taskId, status: targetStatus }
          });
          task.status = targetStatus;
          render();
        } catch (err) {
          showToast('Status update failed', err.message, true);
          await refreshBoard();
        }
      });
    });

    document.querySelectorAll('.ff-task-row').forEach((row) => {
      row.addEventListener('click', () => {
        ui.selectedTaskId = row.dataset.taskId;
        render();
        flushPendingRefresh();
      });
    });

    const showAddSecBtn = document.getElementById('showAddSectionBtn');
    if (showAddSecBtn) {
      showAddSecBtn.addEventListener('click', () => {
        ui.addingSection = true;
        render();
      });
    }
    const cancelAddSecBtn = document.getElementById('cancelAddSectionBtn');
    if (cancelAddSecBtn) {
      cancelAddSecBtn.addEventListener('click', () => {
        ui.addingSection = false;
        render();
        flushPendingRefresh();
      });
    }
    const addSecForm = document.getElementById('addSectionInlineForm');
    if (addSecForm) {
      addSecForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('newSectionNameInput')?.value?.trim();
        if (!name) return;
        try {
          const created = await fetchJson('/Sections/Create', {
            method: 'POST',
            body: { projectId: store.projectId, sectionName: name }
          });
          ui.addingSection = false;
          ui.view = created.sectionId;
          await refreshBoard();
        } catch (err) {
          showToast('Error', err.message, true);
        }
      });
    }

    const secTitleEl = document.getElementById('activeSectionTitle');
    if (secTitleEl && activeSection && store.canManage) {
      secTitleEl.addEventListener('click', () => {
        const input = document.createElement('input');
        input.className = 'ff-input';
        input.dataset.inlineRename = 'true';
        input.style.width = '220px';
        input.value = activeSection.sectionName;
        secTitleEl.replaceWith(input);
        input.focus();
        input.select();

        let done = false;

        const commit = async () => {
          if (done) return;
          done = true;
          const nextName = input.value.trim();
          if (nextName && nextName !== activeSection.sectionName) {
            try {
              await fetchJson('/Sections/EditSectionName', {
                method: 'POST',
                body: { projectId: store.projectId, sectionId: activeSection.sectionId, sectionName: nextName }
              });
              await refreshBoard();
              return;
            } catch (err) {
              showToast('Rename failed', err.message, true);
            }
          }
          render();
          flushPendingRefresh();
        };

        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            if (done) return;
            done = true;
            e.preventDefault();
            render();
            flushPendingRefresh();
          }
        });
        input.addEventListener('blur', commit);
      });
    }

    const delSecBtn = document.getElementById('deleteSectionBtn');
    if (delSecBtn && activeSection && store.canManage) {
      delSecBtn.addEventListener('click', async () => {
        const count = store.tasks.filter((t) => t.sectionId === activeSection.sectionId).length;
        const msg = count > 0
          ? `Delete section "${activeSection.sectionName}" and its ${count} task(s)?`
          : `Delete empty section "${activeSection.sectionName}"?`;
        if (!window.confirm(msg)) return;
        try {
          await fetchJson('/Sections/Delete', {
            method: 'POST',
            body: { projectId: store.projectId, sectionId: activeSection.sectionId }
          });
          ui.view = 'all';
          await refreshBoard();
        } catch (err) {
          showToast('Delete failed', err.message, true);
        }
      });
    }

    const openNewTaskBtn = document.getElementById('openNewTaskBtn');
    if (openNewTaskBtn) {
      openNewTaskBtn.addEventListener('click', () => {
        if (!store.sections || store.sections.length === 0) {
          showToast('Create a section first', 'Add a section in the left sidebar before creating tasks.', true);
          ui.addingSection = true;
          render();
          return;
        }
        const select = document.getElementById('newTaskSectionSelect');
        if (select) {
          const defaultSec = activeSection ? activeSection.sectionId : store.sections[0].sectionId;
          select.innerHTML = store.sections.map((s) =>
            `<option value="${escapeHtml(s.sectionId)}" ${s.sectionId === defaultSec ? 'selected' : ''}>${escapeHtml(s.sectionName)}</option>`
          ).join('');
        }
        document.getElementById('newTaskTitleInput').value = '';
        document.getElementById('newTaskDescInput').value = '';
        document.getElementById('newTaskModal').classList.add('open');
        document.getElementById('newTaskTitleInput').focus();
      });
    }

    const openAiBtn = document.getElementById('openAiBtn');
    if (openAiBtn) {
      openAiBtn.addEventListener('click', () => {
        document.getElementById('ai-modal')?.classList.add('open');
        document.getElementById('ai-input')?.focus();
      });
    }

    const visTrigger = document.getElementById('boardVisTrigger');
    const visPop = document.getElementById('boardVisPopover');
    if (visTrigger && visPop && store.canManage) {
      bindPopover({ triggerEl: visTrigger, popoverEl: visPop, alignRight: false });
    }

    const memTrigger = document.getElementById('boardMembersTrigger');
    const memPop = document.getElementById('boardMembersPopover');
    if (memTrigger && memPop) {
      renderMembersPopover();
      bindPopover({ triggerEl: memTrigger, popoverEl: memPop, alignRight: false });
    }

    if (canReorderHere && typeof Sortable !== 'undefined') {
      const activeListEl = document.getElementById('activeTasksList');
      if (activeListEl && activeListEl.children.length > 0) {
        sortableInstance = new Sortable(activeListEl, {
          handle: '.ff-drag-handle',
          animation: 140,
          onStart: () => {
            droppedOnSidebar = false;
          },
          onEnd: async (evt) => {
            if (droppedOnSidebar || evt.oldIndex === evt.newIndex) {
              droppedOnSidebar = false;
              return;
            }
            const rows = [...activeListEl.querySelectorAll('.ff-task-row')];
            const movedEl = evt.item;
            const taskId = movedEl.dataset.taskId;
            const idx = rows.indexOf(movedEl);
            const prevTaskId = idx > 0 ? rows[idx - 1].dataset.taskId : null;
            const nextTaskId = idx < rows.length - 1 ? rows[idx + 1].dataset.taskId : null;
            try {
              await fetchJson('/Tasks/ReorderTasks', {
                method: 'POST',
                body: {
                  projectId: store.projectId,
                  sectionId: activeSection.sectionId,
                  taskId,
                  prevTaskId,
                  nextTaskId
                }
              });
              await refreshBoard();
            } catch (err) {
              showToast('Reorder failed', err.message, true);
              await refreshBoard();
            }
          }
        });
      }
    }

    wireDetailPanelEvents();
  }

  function wireDetailPanelEvents() {
    if (!ui.selectedTaskId) return;
    const task = store.tasks.find((t) => t.taskId === ui.selectedTaskId);
    if (!task) return;

    document.getElementById('detailCloseBtn')?.addEventListener('click', () => {
      ui.selectedTaskId = null;
      render();
      flushPendingRefresh();
    });

    document.getElementById('detailSaveTextBtn')?.addEventListener('click', async () => {
      const title = document.getElementById('detailTitleInput')?.value?.trim();
      const description = document.getElementById('detailDescInput')?.value ?? '';
      if (!title) {
        showToast('Validation', 'Task title is required.', true);
        return;
      }
      try {
        await fetchJson('/Tasks/Update', {
          method: 'POST',
          body: { projectId: store.projectId, taskId: task.taskId, title, description, status: task.status }
        });
        await refreshBoard();
        showToast('Saved', 'Task updated.');
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });

    document.getElementById('detailStatusSelect')?.addEventListener('change', async (e) => {
      try {
        await fetchJson('/Tasks/taskState', {
          method: 'POST',
          body: { projectId: store.projectId, taskId: task.taskId, status: e.target.value }
        });
        await refreshBoard();
      } catch (err) {
        showToast('Error', err.message, true);
        await refreshBoard();
      }
    });

    document.getElementById('detailSectionSelect')?.addEventListener('change', async (e) => {
      const newSectionId = e.target.value;
      if (!newSectionId) return;
      try {
        await fetchJson('/Tasks/MoveTask', {
          method: 'POST',
          body: { projectId: store.projectId, taskId: task.taskId, newSectionId }
        });
        await refreshBoard();
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });

    document.getElementById('detailAssigneeSelect')?.addEventListener('change', async (e) => {
      const val = e.target.value || null;
      try {
        await fetchJson('/Tasks/Assign', {
          method: 'POST',
          body: { projectId: store.projectId, taskId: task.taskId, memberId: val }
        });
        await refreshBoard();
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });

    document.querySelectorAll('.ff-preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dt = computePresetDate(btn.dataset.preset);
        const input = document.getElementById('detailSchedInput');
        if (input) input.value = toLocalInputValue(dt.toISOString());
      });
    });

    document.getElementById('detailSaveSchedBtn')?.addEventListener('click', async () => {
      const raw = document.getElementById('detailSchedInput')?.value;
      if (!raw) {
        showToast('Validation', 'Pick a date and time first.', true);
        return;
      }
      const localDate = new Date(raw);
      if (Number.isNaN(localDate.getTime())) {
        showToast('Validation', 'Invalid date/time.', true);
        return;
      }
      if (localDate.getTime() < Date.now()) {
        showToast('Heads up', 'Scheduled time is in the past; reminder will trigger immediately.');
      }
      const interval = parseInt(document.getElementById('detailRepeatSelect')?.value || '0', 10);
      try {
        await fetchJson('/Tasks/Schedule', {
          method: 'POST',
          body: {
            projectId: store.projectId,
            taskId: task.taskId,
            scheduleDateTime: localDate.toISOString(),
            isRecurring: interval > 0,
            recurringInterval: interval
          }
        });
        await refreshBoard();
        showToast('Scheduled', 'Task schedule saved.');
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });

    document.getElementById('detailClearSchedBtn')?.addEventListener('click', async () => {
      try {
        await fetchJson('/Tasks/Unschedule', {
          method: 'POST',
          body: { projectId: store.projectId, taskId: task.taskId }
        });
        await refreshBoard();
        showToast('Cleared', 'Schedule removed.');
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });

    document.getElementById('detailDeleteTaskBtn')?.addEventListener('click', async () => {
      if (!window.confirm(`Delete task "${task.title}"?`)) return;
      try {
        await fetchJson('/Tasks/Delete', {
          method: 'POST',
          body: { projectId: store.projectId, taskId: task.taskId }
        });
        ui.selectedTaskId = null;
        await refreshBoard();
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });
  }

  function renderMembersPopover() {
    const inviteLink = document.getElementById('boardInviteLink');
    const listEl = document.getElementById('boardMembersList');
    if (inviteLink) inviteLink.style.display = store.canManage ? 'inline' : 'none';
    if (!listEl) return;

    listEl.innerHTML = (store.members || []).map((m) => {
      const isSelf = m.memberId === store.currentUserId;
      const canRemove = !isSelf && m.role !== 'Creator'
        && (store.currentUserRole === 'Creator' || (store.currentUserRole === 'Moderator' && m.role === 'Member'));
      const canLeave = isSelf && m.role !== 'Creator';

      return `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 12px; border-bottom:1px solid var(--border-hairline);">
          <div style="min-width:0;">
            <div style="font-size:12.5px; font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(m.personName)}</div>
            <div style="font-size:11px; color:var(--text-muted);">${escapeHtml(m.role)}</div>
          </div>
          ${canRemove ? `<button type="button" class="ff-btn-danger ff-btn-sm" data-remove-member="${escapeHtml(m.memberId)}">Remove</button>` : ''}
          ${canLeave ? `<button type="button" class="ff-btn-ghost ff-btn-sm" data-remove-member="${escapeHtml(m.memberId)}">Leave</button>` : ''}
        </div>
      `;
    }).join('');
  }

  document.getElementById('boardMembersList')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove-member]');
    if (!btn) return;
    const memberId = btn.dataset.removeMember;
    try {
      const res = await fetchJson('/ProjectMembers/RemoveMember', {
        method: 'POST',
        body: { projectId: store.projectId, memberId }
      });
      closeAllPopovers();
      if (res.leftProject) {
        window.location.href = '/';
      } else {
        await refreshBoard();
      }
    } catch (err) {
      showToast('Error', err.message, true);
    }
  });

  document.querySelectorAll('#boardVisPopover [data-vis]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await fetchJson('/Projects/change-visibility', {
          method: 'POST',
          body: { projectId: store.projectId, projectVisibility: btn.dataset.vis }
        });
        closeAllPopovers();
        await refreshBoard();
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });
  });

  document.getElementById('newTaskCloseBtn')?.addEventListener('click', () => {
    document.getElementById('newTaskModal')?.classList.remove('open');
  });
  document.getElementById('newTaskCancelBtn')?.addEventListener('click', () => {
    document.getElementById('newTaskModal')?.classList.remove('open');
  });
  document.getElementById('newTaskForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sectionId = document.getElementById('newTaskSectionSelect')?.value;
    const title = document.getElementById('newTaskTitleInput')?.value?.trim();
    const description = document.getElementById('newTaskDescInput')?.value ?? '';
    if (!sectionId || !title) return;
    try {
      const created = await fetchJson('/Tasks/Create', {
        method: 'POST',
        body: { projectId: store.projectId, sectionId, title, description, status: 'Pending' }
      });
      document.getElementById('newTaskModal')?.classList.remove('open');
      ui.selectedTaskId = created.taskId;
      await refreshBoard();
    } catch (err) {
      showToast('Create failed', err.message, true);
    }
  });

  document.getElementById('aiCloseBtn')?.addEventListener('click', () => {
    document.getElementById('ai-modal')?.classList.remove('open');
  });

  rootEl.addEventListener('focusout', flushPendingRefresh);
  window.addEventListener('focus', scheduleDebouncedRefresh);

  if (window.FlowForgeSignalR && window.FlowForgeSignalR.connection) {
    const { connection, ready } = window.FlowForgeSignalR;
    const joinGroup = () => connection.invoke('JoinProjectGroup', store.projectId).catch(() => {});

    Promise.resolve(ready).then(() => {
      if (connection.state === 'Connected') joinGroup();
    });
    connection.onreconnected(() => {
      joinGroup();
      scheduleDebouncedRefresh();
    });
    connection.on('BoardChanged', (payload) => {
      if (payload && String(payload.projectId).toLowerCase() === String(store.projectId).toLowerCase()) {
        scheduleDebouncedRefresh();
      }
    });
  }

  window.FlowForgeBoard = { refreshBoard };
  render();
});
