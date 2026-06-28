(async function() {
  if (window.location.protocol === 'chrome-extension:' ||
      window.location.protocol === 'chrome:' ||
      window.location.protocol === 'about:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1') {
    return;
  }

  var currentUrl = window.location.href;
  var domain = extractDomain(currentUrl);

  function extractDomain(url) {
    try {
      if (!url.includes('://')) url = 'https://' + url;
      return new URL(url).hostname.replace(/^www\./, '');
    } catch(e) { return url.replace(/^www\./, ''); }
  }

  function getCategoryUrls(cat, statusData) {
    var cats = {
      social_media: ['facebook.com','twitter.com','x.com','instagram.com','tiktok.com',
        'snapchat.com','linkedin.com','reddit.com','pinterest.com','tumblr.com']
    };
    if (statusData && statusData.categories && statusData.categories[cat]) {
      return statusData.categories[cat].urls || [];
    }
    return cats[cat] || [];
  }

  function sendMessage(data) {
    return new Promise(function(resolve) {
      chrome.runtime.sendMessage(data, function(response) {
        resolve(response);
      });
    });
  }

  try {
    var res = await sendMessage({ type: 'GET_STATUS' });
    if (!res || !res.success) return;
    var d = res.data;

    if (d.forceMajeure && d.forceMajeure.active && d.forceMajeure.expiresAt > Date.now()) {
      return;
    }

    var temp = d.unblock && d.unblock.temporary;
    if (temp && temp.active && temp.site) {
      var td = extractDomain(temp.site);
      if ((domain === td || domain.endsWith('.' + td)) && Date.now() < temp.expiresAt) {
        return;
      }
    }

    var isBlocked = false;
    var blockReason = '';

    if (d.activeMode && d.modes && d.modes[d.activeMode]) {
      var modeWhitelist = d.modes[d.activeMode].whitelist || [];
      var modeName = d.modes[d.activeMode].name || d.activeMode;
      var isAllowed = modeWhitelist.some(function(u) {
        var wd = extractDomain(u);
        return domain === wd || domain.endsWith('.' + wd);
      });
      if (!isAllowed) { isBlocked = true; blockReason = 'Mode: ' + modeName + ' active'; }
    } else if (d.whitelistMode) {
      var wl = d.whitelistUrls || [];
      var isWhitelisted = wl.some(function(u) {
        var wd = extractDomain(u);
        return domain === wd || domain.endsWith('.' + wd);
      });
      if (!isWhitelisted) { isBlocked = true; blockReason = 'Whitelist mode active'; }
    } else {
      for (var i = 0; i < (d.blockedUrls || []).length; i++) {
        var bd = extractDomain(d.blockedUrls[i]);
        if (domain === bd || domain.endsWith('.' + bd)) {
          isBlocked = true;
          blockReason = 'Blocked URL';
          break;
        }
      }
      if (!isBlocked) {
        for (var c = 0; c < (d.blockedCategories || []).length; c++) {
          var urls = getCategoryUrls(d.blockedCategories[c], d);
          for (var j = 0; j < urls.length; j++) {
            var cd = extractDomain(urls[j]);
            if (domain === cd || domain.endsWith('.' + cd)) {
              isBlocked = true;
              blockReason = 'Category: ' + d.blockedCategories[c];
              break;
            }
          }
          if (isBlocked) break;
        }
      }
    }

    if (isBlocked) {
      sendMessage({ type: 'BLOCKED_SITE', url: currentUrl });
      sendMessage({ type: 'TRACK_BLOCKED_ATTEMPT', domain: domain });
      replacePage(domain, blockReason, d, currentUrl);
    }
  } catch(e) {}

  function replacePage(domain, reason, data, origUrl) {
    document.documentElement.innerHTML = '';
    document.head.innerHTML = '';
    document.body.innerHTML = '';

    var fm = data.forceMajeure || {};
    var fmUsage = fm.usageCount || 0;
    var fmMax = fm.maxDaily || 2;
    var fmDisabled = fmUsage >= fmMax;

    var style = document.createElement('style');
    style.textContent = '*{margin:0;padding:0;box-sizing:border-box}' +
    'body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Inter",Roboto,sans-serif;background:#0a0a14;color:#f0f0ff;min-height:100vh;display:flex;justify-content:center;align-items:center;padding:40px 20px}' +
    'body.light{background:#f0f2f5;color:#1a1a2e}' +
    '.container{max-width:440px;width:100%;text-align:center;padding:40px 32px;background:rgba(22,22,42,0.7);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border-radius:16px;border:1px solid rgba(120,120,255,0.12);box-shadow:0 8px 40px rgba(0,0,0,0.4);animation:fadeIn .5s ease}' +
    'body.light .container{background:rgba(255,255,255,0.7);border-color:rgba(0,0,0,0.08);box-shadow:0 8px 40px rgba(0,0,0,0.1)}' +
    '@keyframes fadeIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}' +
    '.icon{font-size:64px;margin-bottom:16px}' +
    'h1{font-size:26px;margin-bottom:8px;background:linear-gradient(135deg,#a78bfa,#06d6a0);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;font-weight:700}' +
    '.domain{font-size:15px;color:#9898b8;margin-bottom:8px;word-break:break-all}' +
    '.reason{font-size:11px;color:#5a5a78;margin-bottom:18px;padding:5px 14px;background:rgba(255,255,255,0.04);border-radius:20px;display:inline-block;text-transform:uppercase;letter-spacing:.5px}' +
    '.message{font-size:14px;line-height:1.6;margin-bottom:24px;color:#9898b8}' +
    '.message strong{color:#f0f0ff}' +
    '.buttons{display:flex;flex-direction:column;gap:10px;margin-bottom:16px}' +
    '.btn{padding:14px 24px;border:none;border-radius:10px;font-size:15px;font-weight:600;cursor:pointer;transition:all .3s;width:100%;color:white}' +
    '.btn:disabled{opacity:.4;cursor:not-allowed}' +
    '.btn-accent{background:linear-gradient(135deg,#7c3aed,#5b21b6);box-shadow:0 0 30px rgba(124,58,237,0.3)}' +
    '.btn-accent:hover:not(:disabled){box-shadow:0 0 40px rgba(124,58,237,0.5);transform:translateY(-1px)}' +
    '.btn-warning{background:linear-gradient(135deg,#fbbf24,#f97316)}' +
    '.btn-warning:hover:not(:disabled){filter:brightness(1.1);transform:translateY(-1px)}' +
    '.btn-ghost{background:rgba(255,255,255,0.06);color:#9898b8;border:1px solid rgba(255,255,255,0.08);font-size:13px;padding:10px}' +
    '.btn-ghost:hover{background:rgba(255,255,255,0.1);color:#f0f0ff}' +
    '.fm-info{font-size:12px;color:#5a5a78}' +
    '.fm-banner{position:fixed;top:0;left:0;right:0;background:linear-gradient(90deg,#fbbf24,#f97316);color:#1a1a2e;text-align:center;padding:14px;font-size:15px;font-weight:700;z-index:9999;display:none;animation:slideDown .3s ease}' +
    '@keyframes slideDown{from{transform:translateY(-100%)}to{transform:translateY(0)}}' +
    '.fm-banner .fm-t{font-size:22px;font-weight:800;margin-left:10px}' +
    '.modal-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,0.7);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);justify-content:center;align-items:center;z-index:10000}' +
    '.modal-overlay.active{display:flex}' +
    '.modal{background:rgba(22,22,42,0.85);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);padding:28px;border-radius:16px;max-width:440px;width:92%;max-height:85vh;overflow-y:auto;border:1px solid rgba(120,120,255,0.12);animation:fadeIn .3s ease}' +
    '.modal h2{font-size:20px;background:linear-gradient(135deg,#a78bfa,#06d6a0);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:14px;font-weight:700}' +
    '.modal p{font-size:14px;color:#9898b8;line-height:1.6;margin-bottom:14px}' +
    '.step{display:none}.step.active{display:block}' +
    '.delay-timer{font-size:56px;font-weight:800;background:linear-gradient(135deg,#7c3aed,#06d6a0);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin:20px 0}' +
    '.delay-sub{font-size:12px;color:#5a5a78}' +
    '.deterrent-box{background:rgba(255,255,255,0.03);padding:16px;border-radius:10px;margin:14px 0;font-style:italic;color:#a78bfa;line-height:1.7;font-size:14px;border:1px solid rgba(120,120,255,0.08)}' +
    'textarea.deterrent-input,input.pw-input{width:100%;padding:14px;border-radius:10px;border:1px solid rgba(120,120,255,0.12);background:rgba(255,255,255,0.04);color:#f0f0ff;font-size:14px;font-family:inherit;line-height:1.6;resize:vertical;margin-bottom:10px}' +
    'textarea.deterrent-input{min-height:110px}' +
    'textarea.deterrent-input:focus,input.pw-input:focus{outline:none;border-color:#7c3aed}' +
    '.char-info{font-size:11px;color:#5a5a78;text-align:right;margin-bottom:10px}' +
    '.err{color:#ef4444;font-size:13px;margin-bottom:10px;display:none}' +
    '.modal-buttons{display:flex;gap:10px;margin-top:16px}' +
    '.modal-buttons .btn{flex:1}' +
    '.btn-secondary{background:rgba(255,255,255,0.06);color:#9898b8;border:1px solid rgba(255,255,255,0.08)}' +
    '.btn-secondary:hover{background:rgba(255,255,255,0.1);color:#f0f0ff}' +
    '.success-msg{font-size:17px;color:#06d6a0;margin:20px 0 10px}' +
    '.theme-btn{position:fixed;top:16px;right:16px;width:36px;height:36px;border:none;border-radius:10px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.1);cursor:pointer;font-size:16px;z-index:9999;backdrop-filter:blur(8px)}' +
    '.theme-btn:hover{background:rgba(124,58,237,0.2)}' +
    'body.light .theme-btn{background:rgba(0,0,0,0.06);border-color:rgba(0,0,0,0.1)}' +
    'body.light .domain{color:#555566}' +
    'body.light .reason{background:rgba(0,0,0,0.05);color:#888899}' +
    'body.light .message{color:#555566}' +
    'body.light .message strong{color:#1a1a2e}' +
    'body.light .fm-info{color:#888899}' +
    'body.light .fm-banner{background:linear-gradient(90deg,#fbbf24,#f97316);color:#1a1a2e}' +
    'body.light .btn-ghost{background:rgba(0,0,0,0.05);color:#555566;border-color:rgba(0,0,0,0.1)}' +
    'body.light .btn-ghost:hover{background:rgba(0,0,0,0.08);color:#1a1a2e}' +
    'body.light .modal{background:rgba(255,255,255,0.85);border-color:rgba(0,0,0,0.1)}' +
    'body.light .modal h2{color:#1a1a2e}' +
    'body.light .modal p{color:#555566}' +
    'body.light .deterrent-box{background:rgba(0,0,0,0.04);border-color:rgba(0,0,0,0.08);color:#7c3aed}' +
    'body.light input.pw-input, body.light textarea.deterrent-input{background:rgba(0,0,0,0.04);border-color:rgba(0,0,0,0.1);color:#1a1a2e}' +
    'body.light .btn-secondary{background:rgba(0,0,0,0.05);color:#555566;border-color:rgba(0,0,0,0.1)}' +
    'body.light .btn-secondary:hover{background:rgba(0,0,0,0.08);color:#1a1a2e}' +
    'body.light .err{color:#ef4444}' +
    'body.light .delay-sub{color:#888899}' +
    'body.light .char-info{color:#888899}';
    document.head.appendChild(style);

    document.title = 'Site Blocked - Time Guardian';

    document.body.innerHTML =
      '<button class="theme-btn" id="themeBtn">\uD83C\uDF19</button>' +
      '<div class="fm-banner" id="fmBanner">Force Majeure Active \u2014 <span class="fm-t" id="fmTimer">05:00</span> remaining</div>' +
      '<div class="container">' +
      '<div class="icon">\uD83D\uDEE1\uFE0F</div>' +
      '<h1>Site Blocked</h1>' +
      '<div class="domain">' + escapeHtml(domain) + '</div>' +
      '<div class="reason">' + escapeHtml(reason) + '</div>' +
      '<div class="message">This site has been blocked by <strong>Time Guardian</strong> to help you stay focused and productive.</div>' +
      '<div class="buttons">' +
      '<button class="btn btn-accent" id="unblockBtn">\uD83D\uDD13 Request Unblock</button>' +
      '<button class="btn btn-warning" id="fmBtn">⚡ EMERGENCY: 5 MINUTE ACCESS</button>' +
      '<button class="btn btn-ghost" id="backBtn">← Go Back</button>' +
      '</div>' +
      '<div class="fm-info">Force Majeure usage today: <strong id="fmUsage">' + fmUsage + ' / ' + fmMax + '</strong></div>' +
      '</div>' +
      '<div class="modal-overlay" id="unblockModal"><div class="modal">' +
      '<h2>Unlock Site</h2>' +
      '<div class="step active" id="stepDelay"><p>Please wait while the security delay counts down.</p>' +
      '<div class="delay-timer" id="delayDisplay">60</div>' +
      '<p class="delay-sub">This delay prevents impulsive decisions. Take this time to reconsider.</p></div>' +
      '<div class="step" id="stepDeterrent"><p>Type the following sentence <strong>exactly</strong> as shown:</p>' +
      '<div class="deterrent-box" id="deterrentText"></div>' +
      '<textarea class="deterrent-input" id="deterrentInput" placeholder="Type the sentence here\u2026" autocomplete="off" spellcheck="false"></textarea>' +
      '<div class="char-info"><span id="charCount">0</span> / <span id="charTotal">50</span></div>' +
      '<div class="err" id="detErr"></div></div>' +
      '<div class="step" id="stepPassword"><p>Enter your password to confirm the unblock:</p>' +
      '<input type="password" class="pw-input" id="pwInput" placeholder="Password" autocomplete="off">' +
      '<div class="err" id="pwErr"></div></div>' +
      '<div class="step" id="stepSuccess"><div class="success-msg">\u2705 Site unblocked for 15 minutes!</div>' +
      '<p style="color:#888;font-size:13px">Redirecting shortly\u2026</p></div>' +
      '<div class="modal-buttons">' +
      '<button class="btn btn-secondary" id="modalCancel">Cancel</button>' +
      '<button class="btn btn-primary" id="modalSubmit" style="display:none">Continue</button>' +
      '</div></div></div>';

    if (fmDisabled) {
      document.getElementById('fmBtn').disabled = true;
    }

    var deterrentSentence = '';

    // Load theme
    chrome.storage.local.get('theme', function(r) {
      if (r.theme === 'light') document.body.classList.add('light');
      document.getElementById('themeBtn').textContent = r.theme === 'light' ? '\u2600\uFE0F' : '\uD83C\uDF19';
    });
    document.getElementById('themeBtn').addEventListener('click', function() {
      document.body.classList.toggle('light');
      var isLight = document.body.classList.contains('light');
      chrome.storage.local.set({ theme: isLight ? 'light' : 'dark' });
      document.getElementById('themeBtn').textContent = isLight ? '\u2600\uFE0F' : '\uD83C\uDF19';
    });

    document.getElementById('unblockBtn').addEventListener('click', function() {
      document.getElementById('unblockModal').classList.add('active');
      goToStep('stepDelay');
      sendMessage({ type: 'UNBLOCK_REQUEST', site: domain }).then(function(r) {
        if (r && r.success) {
          deterrentSentence = r.deterrentSentence;
          document.getElementById('deterrentText').textContent = deterrentSentence;
          document.getElementById('charTotal').textContent = deterrentSentence.length;
          countDelay(r.delayMs);
        } else {
          alert(r.error || 'Could not start unblock');
          closeModal();
        }
      });
    });

    document.getElementById('fmBtn').addEventListener('click', function() {
      sendMessage({ type: 'FORCE_MAJEURE' }).then(function(r) {
        if (r && r.success) {
          setTimeout(function() { window.location.reload(); }, 500);
        } else {
          alert(r.error || 'Could not activate Force Majeure');
        }
      });
    });

    document.getElementById('backBtn').addEventListener('click', function() {
      history.back();
    });

    document.getElementById('modalCancel').addEventListener('click', closeModal);

    document.getElementById('modalSubmit').addEventListener('click', onSubmit);

    document.getElementById('deterrentInput').addEventListener('input', function() {
      document.getElementById('charCount').textContent = document.getElementById('deterrentInput').value.length;
    });

    function showFMBanner(expiresAt) {
      var banner = document.getElementById('fmBanner');
      banner.style.display = 'block';
      var iv = setInterval(function() {
        var rem = Math.max(0, expiresAt - Date.now());
        var m = Math.floor(rem / 60000);
        var s = Math.floor((rem % 60000) / 1000);
        document.getElementById('fmTimer').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        if (rem <= 0) { clearInterval(iv); banner.style.display = 'none'; }
      }, 1000);
    }

    function countDelay(ms) {
      var rem = Math.ceil(ms / 1000);
      var el = document.getElementById('delayDisplay');
      el.textContent = rem;
      var iv = setInterval(function() {
        rem--;
        el.textContent = rem;
        if (rem <= 0) {
          clearInterval(iv);
          goToStep('stepDeterrent');
          document.getElementById('modalSubmit').style.display = '';
        }
      }, 1000);
    }

    function onSubmit() {
      if (document.getElementById('stepDeterrent').classList.contains('active')) {
        var typed = document.getElementById('deterrentInput').value;
        var e = document.getElementById('detErr');
        if (typed !== deterrentSentence) {
          e.textContent = 'Sentence does not match exactly. Please try again.';
          e.style.display = 'block';
          document.getElementById('deterrentInput').value = '';
          document.getElementById('charCount').textContent = '0';
          return;
        }
        e.style.display = 'none';
        goToStep('stepPassword');
        document.getElementById('modalSubmit').textContent = 'Submit';
        document.getElementById('pwInput').focus();
      } else if (document.getElementById('stepPassword').classList.contains('active')) {
        var pw = document.getElementById('pwInput').value;
        var e2 = document.getElementById('pwErr');
        if (!pw) { e2.textContent = 'Please enter your password.'; e2.style.display = 'block'; return; }
        document.getElementById('modalSubmit').disabled = true;
        document.getElementById('modalSubmit').textContent = 'Verifying\u2026';
        sendMessage({ type: 'UNBLOCK_VERIFY', password: pw }).then(function(r) {
          if (r && r.success) {
            goToStep('stepSuccess');
            document.getElementById('modalSubmit').style.display = 'none';
            document.getElementById('modalCancel').style.display = 'none';
            setTimeout(function() { window.location.href = origUrl; }, 2000);
          } else {
            e2.textContent = r.error || 'Invalid password.';
            e2.style.display = 'block';
            document.getElementById('pwInput').value = '';
            document.getElementById('modalSubmit').disabled = false;
            document.getElementById('modalSubmit').textContent = 'Submit';
          }
        });
      }
    }

    function goToStep(id) {
      ['stepDelay', 'stepDeterrent', 'stepPassword', 'stepSuccess'].forEach(function(s) {
        document.getElementById(s).classList.toggle('active', s === id);
      });
      document.getElementById('modalSubmit').textContent = 'Continue';
      document.getElementById('modalSubmit').disabled = false;
    }

    function closeModal() {
      document.getElementById('unblockModal').classList.remove('active');
      document.getElementById('deterrentInput').value = '';
      document.getElementById('pwInput').value = '';
      document.getElementById('detErr').style.display = 'none';
      document.getElementById('pwErr').style.display = 'none';
      document.getElementById('modalSubmit').textContent = 'Continue';
      document.getElementById('modalSubmit').disabled = false;
      document.getElementById('modalSubmit').style.display = '';
      document.getElementById('modalCancel').style.display = '';
      goToStep('stepDelay');
    }

    function escapeHtml(str) {
      var div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }
  }
})();
