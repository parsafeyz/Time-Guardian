(function() {
  let statusData = null;
  let pendingAction = null;

  function $(id) { return document.getElementById(id); }

  function init() {
    loadTheme();
    // Setup
    $('setPasswordBtn').addEventListener('click', handleSetPassword);
    $('themeTogglePopup').addEventListener('click', toggleTheme);

    // Sidebar nav
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Blocklist
    $('addSiteBtn').addEventListener('click', addBlockedSite);
    $('newSiteUrl').addEventListener('keypress', e => { if (e.key === 'Enter') addBlockedSite(); });

    // Emergency
    $('forceMajeureBtn').addEventListener('click', activateForceMajeure);

    // Settings
    $('toggleWhitelistBtn').addEventListener('click', () => requestPassword('whitelist'));
    $('openOptionsBtn').addEventListener('click', () => chrome.runtime.openOptionsPage());

    // Modal
    $('cancelVerifyBtn').addEventListener('click', () => hideModal('verifyPasswordModal'));
    $('confirmVerifyBtn').addEventListener('click', verifyPassword);
    $('verifyPasswordInput').addEventListener('keypress', e => { if (e.key === 'Enter') verifyPassword(); });

    loadStatus();
    setInterval(loadStatus, 5000);
  }

  async function loadStatus() {
    const res = await send({ type: 'GET_STATUS' });
    if (!res || !res.success) return;
    statusData = res.data;

    if (!statusData.isPasswordSet) {
      $('passwordSetup').style.display = '';
      $('mainContent').style.display = 'none';
    } else {
      $('passwordSetup').style.display = 'none';
      $('mainContent').style.display = '';
      render();
    }
  }

  function render() {
    if (!statusData) return;
    renderDate();
    renderStats();
    renderFocusChart();
    renderCategoryBars();
    renderEmergency();
    renderBlocklist();
    renderCategories();
    renderSettings();
  }

  function renderDate() {
    const d = new Date();
    $('dateDisplay').textContent = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function renderStats() {
    const total = statusData.todayStats.total || 0;
    if (total < 3600) $('todayTime').textContent = Math.floor(total / 60) + 'm';
    else {
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      $('todayTime').textContent = h + 'h ' + m + 'm';
    }
    let bc = statusData.blockedUrls.length;
    (statusData.blockedCategories || []).forEach(c => { bc += (CONSTANTS.CATEGORIES[c] || []).length; });
    $('blockedCount').textContent = bc;
    $('resistedCount').textContent = (statusData.blockedAttempts && statusData.blockedAttempts.today) || 0;
  }

  function renderFocusChart() {
    const canvas = $('focusChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const bySite = (statusData.todayStats && statusData.todayStats.bySite) || {};
    const entries = Object.entries(bySite).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (entries.length === 0) {
      ctx.fillStyle = '#5a5a78';
      ctx.font = '13px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No usage data yet', w / 2, h / 2);
      return;
    }

    const maxVal = entries[0][1] || 1;
    const padL = 10, padR = 10, padT = 20, padB = 30;
    const chartW = w - padL - padR;
    const chartH = h - padT - padB;
    const barW = Math.min(32, chartW / entries.length - 6);
    const gap = (chartW - entries.length * barW) / (entries.length + 1);
    const colors = ['#7c3aed', '#a78bfa', '#06d6a0', '#00f5d4', '#fbbf24', '#f97316', '#ec4899', '#ef4444', '#a3e635', '#60a5fa'];

    // Gradient bg
    const bgGrad = ctx.createLinearGradient(0, padT, 0, padT + chartH);
    bgGrad.addColorStop(0, 'rgba(124,58,237,0.05)');
    bgGrad.addColorStop(1, 'rgba(6,214,160,0.02)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(padL, padT, chartW, chartH);

    // Bars with animation feel
    entries.forEach(([name, secs], i) => {
      const barH = Math.max(4, (secs / maxVal) * chartH);
      const x = padL + gap + i * (barW + gap);
      const y = padT + chartH - barH;
      const color = colors[i % colors.length];

      // Glow
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;

      const grad = ctx.createLinearGradient(x, y, x, y + barH);
      grad.addColorStop(0, color);
      grad.addColorStop(1, color + '44');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 4);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Label
      ctx.fillStyle = '#9898b8';
      ctx.font = '9px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      const lbl = name.length > 7 ? name.substring(0, 6) + '…' : name;
      ctx.fillText(lbl, x + barW / 2, padT + chartH + 16);

      // Value
      ctx.fillStyle = '#f0f0ff';
      ctx.font = 'bold 9px -apple-system, sans-serif';
      ctx.fillText(Math.floor(secs / 60) + 'm', x + barW / 2, y - 6);
    });
  }

  function renderCategoryBars() {
    const bySite = (statusData.todayStats && statusData.todayStats.bySite) || {};
    const cats = {
      social_media: { name: 'Social Media', color: '#7c3aed', sites: CONSTANTS.CATEGORIES.social_media || [] },
      video: { name: 'Video', color: '#ef4444', sites: [] },
      other: { name: 'Other', color: '#06d6a0', sites: [] }
    };

    let total = 0;
    const catTime = {};
    Object.entries(bySite).forEach(([site, secs]) => {
      total += secs;
      let found = false;
      for (const [cat, info] of Object.entries(cats)) {
        if (info.sites.some(s => site.includes(s) || s.includes(site))) {
          catTime[cat] = (catTime[cat] || 0) + secs;
          found = true;
          break;
        }
      }
      if (!found) catTime.other = (catTime.other || 0) + secs;
    });

    const container = $('categoryBars');
    container.innerHTML = '';
    const maxTime = Math.max(...Object.values(catTime), 1);

    Object.entries(cats).forEach(([key, info]) => {
      const time = catTime[key] || 0;
      const pct = total > 0 ? Math.round((time / total) * 100) : 0;
      const barPct = total > 0 ? (time / maxTime) * 100 : 0;

      const row = document.createElement('div');
      row.className = 'cat-bar-row';
      row.innerHTML =
        '<span class="cat-bar-label">' + info.name + '</span>' +
        '<div class="cat-bar-track"><div class="cat-bar-fill" style="width:' + barPct + '%;background:linear-gradient(90deg,' + info.color + ',' + info.color + '88)">' +
        (pct > 10 ? pct + '%' : '') + '</div></div>' +
        '<span class="cat-bar-pct">' + Math.floor(time / 60) + 'm</span>';
      container.appendChild(row);
    });
  }

  function renderEmergency() {
    const fm = statusData.forceMajeure;
    $('fmUsage').textContent = fm.usageCount + '/' + fm.maxDaily;
    const btn = $('forceMajeureBtn');
    btn.disabled = fm.usageCount >= fm.maxDaily;
    btn.textContent = fm.usageCount >= fm.maxDaily ? '⚡ LIMIT REACHED TODAY' : '⚡ EMERGENCY: 5 MINUTE ACCESS';

    if (fm.active && fm.expiresAt > Date.now()) {
      $('emergencyTimer').style.display = '';
      updateEmergencyTimer(fm.expiresAt);
    } else {
      $('emergencyTimer').style.display = 'none';
    }
  }

  function updateEmergencyTimer(expiresAt) {
    const circumference = 2 * Math.PI * 52;
    const ring = $('emergencyRing');
    const text = $('emergencyTime');

    function update() {
      const rem = Math.max(0, expiresAt - Date.now());
      const m = Math.floor(rem / 60000);
      const s = Math.floor((rem % 60000) / 1000);
      text.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      const pct = rem / (5 * 60 * 1000);
      ring.style.strokeDashoffset = circumference * (1 - pct);
      if (rem > 0) requestAnimationFrame(update);
      else $('emergencyTimer').style.display = 'none';
    }
    update();
  }

  function renderBlocklist() {
    const list = $('blockedSitesList');
    list.innerHTML = '';
    if (statusData.blockedUrls.length === 0) {
      list.innerHTML = '<div class="empty-msg">No blocked sites yet</div>';
      return;
    }
    statusData.blockedUrls.forEach(url => {
      const item = document.createElement('div');
      item.className = 'site-item';
      item.innerHTML = '<span class="site-name">' + url + '</span><button class="remove-btn">×</button>';
      item.querySelector('.remove-btn').addEventListener('click', () => requestPassword('removeSite', url));
      list.appendChild(item);
    });
  }

  function renderCategories() {
    const list = $('categoriesList');
    list.innerHTML = '';
    const names = { social_media: 'Social Media' };
    Object.keys(CONSTANTS.CATEGORIES).forEach(cat => {
      const active = (statusData.blockedCategories || []).includes(cat);
      const item = document.createElement('div');
      item.className = 'cat-item';
      item.innerHTML =
        '<div><div class="cat-name">' + (names[cat] || cat) + '</div><div class="cat-count">' +
        CONSTANTS.CATEGORIES[cat].length + ' sites</div></div>' +
        '<div class="toggle' + (active ? ' on' : '') + '"></div>';
      item.querySelector('.toggle').addEventListener('click', () => requestPassword('toggleCategory', cat));
      list.appendChild(item);
    });
  }

  function renderSettings() {
    if (statusData.whitelistMode) {
      $('whitelistLabel').textContent = 'On';
      $('toggleWhitelistBtn').classList.add('on');
    } else {
      $('whitelistLabel').textContent = 'Off';
      $('toggleWhitelistBtn').classList.remove('on');
    }
    const pill = $('passwordStatus');
    pill.textContent = statusData.isPasswordSet ? 'Set' : 'Not Set';
    pill.className = 'status-pill ' + (statusData.isPasswordSet ? 'set' : 'not-set');
  }

  function switchTab(tab) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('[data-tab="' + tab + '"]').classList.add('active');
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    $('tab-' + tab).classList.add('active');
  }

  async function handleSetPassword() {
    const pw = $('newPassword').value;
    const cf = $('confirmPassword').value;
    const err = $('passwordError');
    if (pw.length < 8) { err.textContent = 'Min 8 characters'; err.style.display = 'block'; return; }
    if (pw !== cf) { err.textContent = 'Passwords do not match'; err.style.display = 'block'; return; }
    const res = await send({ type: 'SET_PASSWORD', password: pw });
    if (res && res.success) loadStatus();
    else { err.textContent = res.error || 'Failed'; err.style.display = 'block'; }
  }

  function requestPassword(action, data) {
    pendingAction = { action, data };
    $('verifyPasswordInput').value = '';
    $('verifyPasswordError').style.display = 'none';
    showModal('verifyPasswordModal');
    $('verifyPasswordInput').focus();
  }

  async function verifyPassword() {
    const pw = $('verifyPasswordInput').value;
    if (!pw) { showErr($('verifyPasswordError'), 'Enter password'); return; }
    const res = await send({ type: 'VERIFY_PASSWORD', password: pw });
    if (res && res.success) { hideModal('verifyPasswordModal'); executePending(); }
    else { showErr($('verifyPasswordError'), res.error || 'Invalid'); $('verifyPasswordInput').value = ''; }
  }

  async function executePending() {
    if (!pendingAction) return;
    const { action, data } = pendingAction;
    pendingAction = null;
    if (action === 'removeSite') {
      statusData.blockedUrls = statusData.blockedUrls.filter(u => u !== data);
      await send({ type: 'UPDATE_RULES', rules: { blockedUrls: statusData.blockedUrls } });
      renderBlocklist(); renderStats();
    } else if (action === 'toggleCategory') {
      const idx = statusData.blockedCategories.indexOf(data);
      if (idx > -1) statusData.blockedCategories.splice(idx, 1);
      else statusData.blockedCategories.push(data);
      await send({ type: 'UPDATE_RULES', rules: { blockedCategories: statusData.blockedCategories } });
      renderCategories(); renderStats();
    } else if (action === 'whitelist') {
      statusData.whitelistMode = !statusData.whitelistMode;
      await send({ type: 'UPDATE_RULES', rules: { whitelistMode: statusData.whitelistMode } });
      renderSettings();
    }
  }

  async function addBlockedSite() {
    const url = $('newSiteUrl').value.trim();
    if (!url) return;
    const clean = url.replace(/^https?:\/\//, '').replace(/^www\./, '');
    if (!statusData.blockedUrls.includes(clean)) statusData.blockedUrls.push(clean);
    await send({ type: 'UPDATE_RULES', rules: { blockedUrls: statusData.blockedUrls } });
    $('newSiteUrl').value = '';
    renderBlocklist(); renderStats();
  }

  async function activateForceMajeure() {
    const res = await send({ type: 'FORCE_MAJEURE' });
    if (res && res.success) {
      statusData.forceMajeure.usageCount = res.usageCount;
      statusData.forceMajeure.active = true;
      statusData.forceMajeure.expiresAt = res.expiresAt;
      renderEmergency();
    } else {
      alert(res.error || 'Failed');
    }
  }

  function showModal(id) { $(id).classList.add('active'); }
  function hideModal(id) { $(id).classList.remove('active'); }
  function showErr(e, msg) { e.textContent = msg; e.style.display = 'block'; }
  function send(msg) { return new Promise(r => chrome.runtime.sendMessage(msg, r)); }

  /* ── THEME ── */
  function loadTheme() {
    chrome.storage.local.get('theme', r => {
      if (r.theme === 'light') document.body.classList.add('light');
    });
  }
  function toggleTheme() {
    document.body.classList.toggle('light');
    const isLight = document.body.classList.contains('light');
    chrome.storage.local.set({ theme: isLight ? 'light' : 'dark' });
  }

  init();
})();
