document.addEventListener('DOMContentLoaded', () => {
  const { fetchJson, bindPopover, closeAllPopovers, escapeHtml, formatRelativeUtc, showToast } = window.FlowForgeHttp;

  const triggerEl = document.getElementById('notifTrigger');
  const popoverEl = document.getElementById('notifPopover');
  const badgeEl = document.getElementById('unreadCount');
  const listEl = document.getElementById('notifList');
  const markAllBtn = document.getElementById('notifMarkAllBtn');
  const clearAllBtn = document.getElementById('notifClearAllBtn');
  const filterBtns = document.querySelectorAll('.notif-filter-pill');

  let state = { unreadCount: 0, items: [], filter: 'all' };

  function updateLocalTimeElements() {
    document.querySelectorAll('time[data-utc]').forEach((el) => {
      const formatted = formatRelativeUtc(el.dataset.utc);
      if (formatted) {
        el.textContent = formatted;
        const parsed = window.FlowForgeHttp.parseUtc(el.dataset.utc);
        if (parsed) el.title = parsed.toLocaleString();
      }
    });
  }

  function renderBadge() {
    if (!badgeEl) return;
    const count = state.unreadCount || 0;
    badgeEl.textContent = count > 99 ? '99+' : String(count);
    badgeEl.classList.toggle('is-hidden', count <= 0);
  }

  function iconForType(type) {
    switch (type) {
      case 'JOIN_REQUEST':
        return `<span class="notif-icon-badge badge-invite" title="Invitation"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg></span>`;
      case 'REMINDER':
        return `<span class="notif-icon-badge badge-reminder" title="Reminder"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></span>`;
      case 'ALERT':
        return `<span class="notif-icon-badge badge-alert" title="Alert"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>`;
      default:
        return `<span class="notif-icon-badge badge-info" title="Info"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg></span>`;
    }
  }

  function renderList() {
    if (!listEl) return;
    const filtered = state.filter === 'unread'
      ? state.items.filter((n) => !n.isRead)
      : state.items;

    if (!filtered.length) {
      listEl.innerHTML = `<div style="padding:24px 12px; text-align:center; color:var(--text-muted); font-size:12px;">${state.filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}</div>`;
      return;
    }

    listEl.innerHTML = filtered.slice(0, 20).map((n) => {
      const isInvite = n.notificationType === 'JOIN_REQUEST' && n.projectId;
      const deepLink = n.projectId && !isInvite
        ? `<a class="jump-link" href="/Tasks/Tasks?projectId=${encodeURIComponent(n.projectId)}">Open project</a>`
        : '';
      const inviteBtns = isInvite
        ? `<button type="button" class="ff-btn-success ff-btn-sm notif-accept-btn" data-project-id="${escapeHtml(n.projectId)}" data-id="${escapeHtml(n.notificationId)}">Accept</button>
           <button type="button" class="ff-btn-danger ff-btn-sm notif-reject-btn" data-project-id="${escapeHtml(n.projectId)}" data-id="${escapeHtml(n.notificationId)}">Decline</button>`
        : '';

      return `
        <div class="notif-row ${n.isRead ? '' : 'unread'}" data-id="${escapeHtml(n.notificationId)}">
          ${iconForType(n.notificationType)}
          <div class="notif-body">
            <div class="notif-top">
              <span style="color:var(--text-primary);">${escapeHtml(n.message)}</span>
              <button type="button" class="notif-dismiss" data-dismiss-id="${escapeHtml(n.notificationId)}" title="Dismiss" aria-label="Dismiss">×</button>
            </div>
            <div class="notif-actions-row">
              <span class="notif-time">${escapeHtml(formatRelativeUtc(n.createdAt))}</span>
              ${deepLink}
              ${inviteBtns}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  async function loadNotifications() {
    if (!triggerEl) return;
    try {
      const data = await fetchJson('/Notification/List');
      state.items = Array.isArray(data.items) ? data.items : [];
      state.unreadCount = typeof data.unreadCount === 'number'
        ? data.unreadCount
        : state.items.filter((n) => !n.isRead).length;
      renderBadge();
      renderList();
    } catch (err) {
      if (listEl) {
        listEl.innerHTML = `<div style="padding:18px 12px; text-align:center; color:var(--text-muted); font-size:12px;">Failed to load notifications</div>`;
      }
    }
  }

  if (triggerEl && popoverEl) {
    bindPopover({
      triggerEl,
      popoverEl,
      alignRight: true,
      onOpen: async () => {
        await loadNotifications();
      }
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.filter = btn.dataset.nf || 'all';
      renderList();
    });
  });

  if (markAllBtn) {
    markAllBtn.addEventListener('click', async () => {
      try {
        await fetchJson('/Notification/MarkAllAsRead', { method: 'POST' });
        state.items.forEach((n) => { n.isRead = true; });
        state.unreadCount = 0;
        renderBadge();
        renderList();
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });
  }

  if (clearAllBtn) {
    clearAllBtn.addEventListener('click', async () => {
      try {
        await fetchJson('/Notification/ClearAll', { method: 'POST' });
        state.items = [];
        state.unreadCount = 0;
        renderBadge();
        renderList();
      } catch (err) {
        showToast('Error', err.message, true);
      }
    });
  }

  if (listEl) {
    listEl.addEventListener('click', async (e) => {
      const dismissBtn = e.target.closest('[data-dismiss-id]');
      if (dismissBtn) {
        const id = dismissBtn.dataset.dismissId;
        try {
          await fetchJson(`/Notification/Dismiss/${encodeURIComponent(id)}`, { method: 'POST' });
          const removed = state.items.find((n) => n.notificationId === id);
          state.items = state.items.filter((n) => n.notificationId !== id);
          if (removed && !removed.isRead && state.unreadCount > 0) state.unreadCount -= 1;
          renderBadge();
          renderList();
        } catch (err) {
          showToast('Error', err.message, true);
        }
        return;
      }

      const acceptBtn = e.target.closest('.notif-accept-btn');
      if (acceptBtn) {
        const projectId = acceptBtn.dataset.projectId;
        try {
          await fetchJson(`/ProjectMembers/AcceptInvite/${encodeURIComponent(projectId)}`, { method: 'POST' });
          closeAllPopovers();
          showToast('Joined Project', 'Invitation accepted.');
          window.location.href = `/Tasks/Tasks?projectId=${encodeURIComponent(projectId)}`;
        } catch (err) {
          showToast('Error', err.message, true);
        }
        return;
      }

      const rejectBtn = e.target.closest('.notif-reject-btn');
      if (rejectBtn) {
        const projectId = rejectBtn.dataset.projectId;
        try {
          await fetchJson(`/ProjectMembers/RejectInvite/${encodeURIComponent(projectId)}`, { method: 'POST' });
          await loadNotifications();
          showToast('Invitation Declined', 'Invitation removed.');
        } catch (err) {
          showToast('Error', err.message, true);
        }
        return;
      }

      const row = e.target.closest('.notif-row');
      if (row && !e.target.closest('button')) {
        const id = row.dataset.id;
        const item = state.items.find((n) => String(n.notificationId) === String(id));
        if (item && !item.isRead && !item._markingRead) {
          item._markingRead = true;
          try {
            await fetchJson(`/Notification/MarkRead/${encodeURIComponent(item.notificationId)}`, {
              method: 'POST',
              keepalive: true
            });
            item.isRead = true;
            if (state.unreadCount > 0) state.unreadCount -= 1;
            renderBadge();
            renderList();
          } catch (err) {
            showToast('Error', err.message, true);
          } finally {
            item._markingRead = false;
          }
        }
      }
    });
  }

  updateLocalTimeElements();

  if (triggerEl) {
    loadNotifications();

    if (typeof signalR !== 'undefined') {
      const connection = new signalR.HubConnectionBuilder()
        .withUrl('/notification-hub')
        .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
        .build();

      connection.on('ReceiveNotification', (notification) => {
        const normalizedType = typeof notification.notificationType === 'number'
          ? (['JOIN_REQUEST', 'INFO', 'ALERT', 'REMINDER'][notification.notificationType] || 'INFO')
          : String(notification.notificationType || 'INFO');

        const item = {
          notificationId: notification.notificationId,
          message: notification.message || 'New notification',
          notificationType: normalizedType,
          projectId: notification.projectId || null,
          isRead: false,
          createdAt: notification.createdAt || new Date().toISOString()
        };

        state.items.unshift(item);
        state.unreadCount += 1;
        renderBadge();
        renderList();
        showToast(normalizedType === 'REMINDER' ? 'Task Reminder' : 'Notification', item.message);
      });

      const startPromise = connection.start().catch((err) => {
        console.error('SignalR connection error:', err);
      });

      window.FlowForgeSignalR = { connection, ready: startPromise };
    }
  }
});
