document.addEventListener('DOMContentLoaded', async () => {
  const triggerEl = document.getElementById('profileTrigger');
  const popoverEl = document.getElementById('profilePopover');
  if (!triggerEl || !popoverEl) return;

  const { fetchJson, bindPopover } = window.FlowForgeHttp;
  bindPopover({ triggerEl, popoverEl, alignRight: true });

  try {
    const user = await fetchJson('/Account/ProfileSummary');
    const initialsEl = document.getElementById('profileInitials');
    const nameEl = document.getElementById('profileShortName');
    const fullNameEl = document.getElementById('profileMenuFullName');
    const emailEl = document.getElementById('profileMenuEmail');

    if (initialsEl) initialsEl.textContent = user.initials || 'U';
    if (nameEl) nameEl.textContent = (user.personName || 'Account').split(' ')[0];
    if (fullNameEl) fullNameEl.textContent = user.personName || 'Account';
    if (emailEl) emailEl.textContent = user.email || '';
  } catch {
    // Non-blocking fallback keeps defaults in DOM
  }
});
