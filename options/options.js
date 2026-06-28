(function(){
  let D=null,pending=null,editingMode=null,newCatSites=[];
  const $=id=>document.getElementById(id);

  function init(){
    loadTheme();
    document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
    $('themeToggle').addEventListener('click',toggleTheme);
    $('addSiteBtn').addEventListener('click',addBlockedSite);
    $('confirmAddSite').addEventListener('click',addBlockedSite);
    $('newBlockedSite').addEventListener('keypress',e=>{if(e.key==='Enter')addBlockedSite()});
    $('fmActivate').addEventListener('click',activateFM);
    $('whitelistToggle').addEventListener('click',()=>reqPw('whitelist'));
    $('addWhitelistBtn').addEventListener('click',addWhitelist);
    $('newWhitelistSite').addEventListener('keypress',e=>{if(e.key==='Enter')addWhitelist()});
    $('addQuotaBtn').addEventListener('click',addQuota);
    $('saveFmBtn').addEventListener('click',saveFM);
    $('resetAllBtn').addEventListener('click',()=>$('confirmModal').classList.add('active'));
    $('resetCancel').addEventListener('click',()=>$('confirmModal').classList.remove('active'));
    $('resetConfirm').addEventListener('click',resetAll);
    $('verifyCancel').addEventListener('click',()=>$('verifyModal').classList.remove('active'));
    $('verifyConfirm').addEventListener('click',verifyPw);
    $('verifyPwInput').addEventListener('keypress',e=>{if(e.key==='Enter')verifyPw()});
    $('addModeBtn').addEventListener('click',showAddModeForm);
    $('addModeWhitelistBtn').addEventListener('click',addModeWhitelistSite);
    $('modeWhitelistInput').addEventListener('keypress',e=>{if(e.key==='Enter')addModeWhitelistSite()});
    $('closeModeEditor').addEventListener('click',closeModeEditor);
    $('deleteModeBtn').addEventListener('click',deleteMode);
    $('addCategoryBtn').addEventListener('click',toggleAddCategory);
    $('confirmAddCat').addEventListener('click',addCustomCategory);
    $('newCatSite').addEventListener('keypress',e=>{if(e.key==='Enter')addCustomCategory()});
    load();
    setInterval(load,5000);
  }

  async function load(){
    const r=await send({type:'GET_STATUS'});
    if(!r||!r.success)return;
    D=r.data;render();
  }

  function render(){
    if(!D)return;
    renderHome();renderBlocklist();renderCategories();renderStats();renderFM();renderModes();renderSettings();
  }

  function switchTab(t){
    document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));
    document.querySelectorAll('.tab').forEach(s=>s.classList.toggle('active',s.id==='tab-'+t));
  }

  /* ── HOME ── */
  function renderHome(){
    const tot=D.todayStats.total||0;
    $('statScreenTime').textContent=tot<3600?Math.floor(tot/60)+'m':Math.floor(tot/3600)+'h '+Math.floor((tot%3600)/60)+'m';
    let bc=D.blockedUrls.length;(D.blockedCategories||[]).forEach(c=>{bc+=(CONSTANTS.CATEGORIES[c]||[]).length});
    $('statBlocked').textContent=bc;
    $('statResisted').textContent=(D.blockedAttempts&&D.blockedAttempts.today)||0;
    drawFocusPulse();renderCatFlow();
  }

  function drawFocusPulse(){
    const c=$('focusPulseChart');if(!c)return;
    const ctx=c.getContext('2d'),dpr=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;
    c.width=w*dpr;c.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
    const by=D.todayStats.bySite||{};
    const entries=Object.entries(by).sort((a,b)=>b[1]-a[1]);
    if(!entries.length){ctx.fillStyle='#5a5a78';ctx.font='14px -apple-system,sans-serif';ctx.textAlign='center';ctx.fillText('No usage data yet',w/2,h/2);return}
    const maxV=Math.max(...entries.map(e=>e[1]),1);
    const pad={l:50,r:20,t:20,b:36},cw=w-pad.l-pad.r,ch=h-pad.t-pad.b;
    ctx.strokeStyle='rgba(255,255,255,0.04)';ctx.lineWidth=1;
    for(let i=0;i<=4;i++){
      const y=pad.t+ch*(i/4);ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();
      ctx.fillStyle='#5a5a78';ctx.font='10px -apple-system,sans-serif';ctx.textAlign='right';
      ctx.fillText(Math.round(maxV*(1-i/4)/60)+'m',pad.l-8,y+4);
    }
    const pts=entries.slice(0,12).map((e,i)=>({x:pad.l+(i/(entries.length-1||1))*cw,y:pad.t+ch*(1-e[1]/maxV)}));
    const grad=ctx.createLinearGradient(0,pad.t,0,pad.t+ch);
    grad.addColorStop(0,'rgba(124,58,237,0.35)');grad.addColorStop(1,'rgba(6,214,160,0.02)');
    ctx.beginPath();ctx.moveTo(pts[0].x,pad.t+ch);pts.forEach(p=>ctx.lineTo(p.x,p.y));ctx.lineTo(pts[pts.length-1].x,pad.t+ch);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
    const lineGrad=ctx.createLinearGradient(pad.l,0,w-pad.r,0);lineGrad.addColorStop(0,'#7c3aed');lineGrad.addColorStop(1,'#06d6a0');
    ctx.beginPath();pts.forEach((p,i)=>i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y));ctx.strokeStyle=lineGrad;ctx.lineWidth=2.5;ctx.shadowColor='#7c3aed';ctx.shadowBlur=10;ctx.stroke();ctx.shadowBlur=0;
    pts.forEach((p,i)=>{
      const e=entries[i];ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle=i%2===0?'#7c3aed':'#06d6a0';ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,0.3)';ctx.lineWidth=1.5;ctx.stroke();
      ctx.shadowColor=i%2===0?'#7c3aed':'#06d6a0';ctx.shadowBlur=8;ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();ctx.shadowBlur=0;
      ctx.fillStyle='#f0f0ff';ctx.font='bold 10px -apple-system,sans-serif';ctx.textAlign='center';ctx.fillText(Math.round(e[1]/60),p.x,p.y-12);
      ctx.fillStyle='#5a5a78';ctx.font='9px -apple-system,sans-serif';const nm=e[0].length>8?e[0].substring(0,7)+'…':e[0];ctx.fillText(nm,p.x,h-8);
    });
    const bd=$('focusBreakdown');bd.innerHTML='';const colors=['#7c3aed','#a78bfa','#06d6a0','#00f5d4','#fbbf24','#f97316','#ec4899','#ef4444'];
    entries.slice(0,6).forEach(([name,secs],i)=>{
      const pct=Math.round((secs/(D.todayStats.total||1))*100);
      const d=document.createElement('div');d.className='bd-item';
      d.innerHTML='<span class="bd-dot" style="background:'+colors[i%colors.length]+'"></span><span class="bd-name">'+name+'</span><div class="bd-bar-bg"><div class="bd-bar" style="width:'+pct+'%;background:'+colors[i%colors.length]+'"></div></div><span class="bd-time" style="color:'+colors[i%colors.length]+'">'+Math.floor(secs/60)+'m</span>';
      bd.appendChild(d);
    });
  }

  function renderCatFlow(){
    const by=D.todayStats.bySite||{};
    const cats=[{key:'social_media',name:'Social Media',color:'#7c3aed',sites:CONSTANTS.CATEGORIES.social_media||[]},{key:'video',name:'Video',color:'#ef4444',sites:[]},{key:'news',name:'News',color:'#06d6a0',sites:[]},{key:'other',name:'Other',color:'#fbbf24',sites:[]}];
    let total=0;const ct={};
    Object.entries(by).forEach(([site,secs])=>{total+=secs;let f=false;for(const c of cats){if(c.sites.some(s=>site.includes(s)||s.includes(site))){ct[c.key]=(ct[c.key]||0)+secs;f=true;break}}if(!f)ct.other=(ct.other||0)+secs});
    const mx=Math.max(...Object.values(ct),1);const el=$('catFlow');el.innerHTML='';
    cats.forEach(c=>{
      const time=ct[c.key]||0;const pct=total>0?Math.round(time/total*100):0;const bPct=total>0?time/mx*100:0;const active=(D.blockedCategories||[]).includes(c.key);
      const r=document.createElement('div');r.className='cf-row';
      r.innerHTML='<span class="cf-label">'+c.name+'</span><div class="cf-track"><div class="cf-fill" style="width:'+bPct+'%;background:linear-gradient(90deg,'+c.color+','+c.color+'66)">'+(pct>8?pct+'%':'')+'</div></div><span class="cf-pct">'+Math.floor(time/60)+'m</span><div class="cf-actions"><div class="cf-toggle'+(active?' on':'')+'" data-cat="'+c.key+'"></div><button class="cf-quota" data-cat="'+c.key+'">Set Quota</button></div>';
      r.querySelector('.cf-toggle').addEventListener('click',()=>reqPw('toggleCategory',c.key));
      r.querySelector('.cf-quota').addEventListener('click',()=>{const v=prompt('Set daily quota in minutes for '+c.name+':');if(v&&!isNaN(parseInt(v))){addQuotaForSites(c.sites,parseInt(v))}});
      el.appendChild(r);
    });
  }

  /* ── BLOCKLIST ── */
  function renderBlocklist(){
    const el=$('blocklistList');el.innerHTML='';$('blocklistCount').textContent=D.blockedUrls.length;
    if(!D.blockedUrls.length){el.innerHTML='<div class="empty">No blocked sites</div>';return}
    D.blockedUrls.forEach(u=>{const d=document.createElement('div');d.className='site-item';d.innerHTML='<span class="site-name">'+u+'</span><button class="rm-btn">×</button>';d.querySelector('.rm-btn').addEventListener('click',()=>reqPw('removeSite',u));el.appendChild(d)});
  }

  async function addBlockedSite(){
    const url=$('newBlockedSite').value.trim();if(!url)return;
    const c=url.replace(/^https?:\/\//,'').replace(/^www\./,'');
    if(!D.blockedUrls.includes(c))D.blockedUrls.push(c);
    await send({type:'UPDATE_RULES',rules:{blockedUrls:D.blockedUrls}});$('newBlockedSite').value='';renderBlocklist();renderHome();
  }

  /* ── CATEGORIES ── */
  function renderCategories(){
    const el=$('categoryGrid');el.innerHTML='';const names=D.customCategories||{};
    Object.keys(CONSTANTS.CATEGORIES).forEach(cat=>{
      const active=(D.blockedCategories||[]).includes(cat);const isCustom=names[cat];const display=isCustom?names[cat]:cat;
      const d=document.createElement('div');d.className='cat-item';
      d.innerHTML='<div><div class="cat-name">'+display+'</div><div class="cat-count">'+CONSTANTS.CATEGORIES[cat].length+' sites</div></div><div class="toggle'+(active?' on':'')+'" data-cat="'+cat+'"></div>';
      d.querySelector('.toggle').addEventListener('click',()=>reqPw('toggleCategory',cat));el.appendChild(d);
    });
  }

  function toggleAddCategory(){
    const card=$('addCategoryCard');card.style.display=card.style.display==='none'?'':'none';
  }

  async function addCustomCategory(){
    const name=$('newCatName').value.trim();const site=$('newCatSite').value.trim();
    if(!name){alert('Enter a category name');return}
    if(site){
      const c=site.replace(/^https?:\/\//,'').replace(/^www\./,'');
      if(!newCatSites.includes(c))newCatSites.push(c);
      $('newCatSite').value='';renderNewCatSites();return;
    }
    if(!newCatSites.length){alert('Add at least one site');return}
    const key='custom_'+name.toLowerCase().replace(/\s+/g,'_');
    CONSTANTS.CATEGORIES[key]=newCatSites;
    let customs=await chrome.storage.local.get('customCategories');customs=customs.customCategories||{};customs[key]=name;
    await chrome.storage.local.set({customCategories:customs});
    newCatSites=[];$('newCatName').value='';$('newCatSite').value='';renderNewCatSites();renderCategories();renderHome();
  }

  function renderNewCatSites(){
    const el=$('newCatSites');el.innerHTML='';
    newCatSites.forEach((s,i)=>{const d=document.createElement('div');d.className='site-item';d.innerHTML='<span class="site-name">'+s+'</span><button class="rm-btn">×</button>';d.querySelector('.rm-btn').addEventListener('click',()=>{newCatSites.splice(i,1);renderNewCatSites()});el.appendChild(d)});
  }

  /* ── STATISTICS ── */
  function renderStats(){
    const tot=D.todayStats.total||1;const bySite=D.todayStats.bySite||{};
    const focusSecs=Object.values(bySite).reduce((a,b)=>a+b,0);const focusPct=Math.min(100,Math.round(focusSecs/tot*100));const circ=314;
    $('donutPurple').style.strokeDashoffset=circ-(circ*focusPct/100);$('donutCyan').style.strokeDashoffset=-(circ*focusPct/100);$('donutVal1').textContent=focusPct+'%';
    const resisted=(D.blockedAttempts&&D.blockedAttempts.today)||0;const effPct=Math.min(100,resisted*10);
    $('donutYellow').style.strokeDashoffset=circ-(circ*effPct/100);$('donutVal2').textContent=effPct+'%';
    const hours=Math.floor(tot/3600);const mins=Math.floor((tot%3600)/60);$('gaugeTime').textContent=hours>0?hours+'h '+mins+'m':mins+'m';
    const quotaPct=Math.min(100,Math.round(tot/(8*3600)*100));$('gaugePct').textContent=quotaPct+'% quota';
    $('gaugeFill').style.strokeDashoffset=251-(251*quotaPct/100);drawStreak();
  }

  function drawStreak(){
    const c=$('streakChart');if(!c)return;const ctx=c.getContext('2d'),dpr=devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;
    c.width=w*dpr;c.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
    const byDay=D.blockedAttempts.byDay||{};const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const today=new Date();const dayOfWeek=(today.getDay()+6)%7;
    const data=days.map((_,i)=>{const d2=new Date(today);d2.setDate(today.getDate()-(dayOfWeek-i));return byDay[d2.toISOString().split('T')[0]]||0});
    const maxV=Math.max(...data,1);const barW=Math.min(40,(w-40)/7-8);const gap=(w-7*barW)/8;const bottom=28;const top=16;const ch=h-top-bottom;
    data.forEach((v,i)=>{
      const barH=Math.max(4,v/maxV*ch);const x=gap+i*(barW+gap);const y=top+ch-barH;
      const grad=ctx.createLinearGradient(x,y,x,y+barH);grad.addColorStop(0,'#7c3aed');grad.addColorStop(1,'#06d6a0');
      ctx.shadowColor='#7c3aed';ctx.shadowBlur=6;ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(x,y,barW,barH,4);ctx.fill();ctx.shadowBlur=0;
      if(v>0){ctx.fillStyle='#f0f0ff';ctx.font='bold 10px -apple-system,sans-serif';ctx.textAlign='center';ctx.fillText(Math.round(v/Math.max(maxV,1)*100)+'%',x+barW/2,y-6)}
      ctx.fillStyle='#5a5a78';ctx.font='10px -apple-system,sans-serif';ctx.textAlign='center';ctx.fillText(days[i],x+barW/2,h-8);
    });
  }

  /* ── FORCE MAJEURE ── */
  function renderFM(){
    const fm=D.forceMajeure;$('fmUsage').textContent=fm.usageCount+'/'+fm.maxDaily;const btn=$('fmActivate');
    btn.disabled=fm.usageCount>=fm.maxDaily;btn.textContent=fm.usageCount>=fm.maxDaily?'⚡ LIMIT REACHED TODAY':'⚡ EMERGENCY: 5 MINUTE FORCE MAJEURE';
    if(fm.active&&fm.expiresAt>Date.now()){$('fmTimerWrap').style.display='';updateFMTimer(fm.expiresAt)}else{$('fmTimerWrap').style.display='none'}
  }

  function updateFMTimer(exp){const circ=439.82;const ring=$('fmRing');const txt=$('fmTime');function up(){const rem=Math.max(0,exp-Date.now());const m=Math.floor(rem/60000),s=Math.floor((rem%60000)/1000);txt.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');ring.style.strokeDashoffset=circ*(1-rem/(5*60*1000));if(rem>0)setTimeout(up,1000);else $('fmTimerWrap').style.display='none'}up()}

  async function activateFM(){const r=await send({type:'FORCE_MAJEURE'});if(r&&r.success){D.forceMajeure.usageCount=r.usageCount;D.forceMajeure.active=true;D.forceMajeure.expiresAt=r.expiresAt;renderFM()}else alert(r.error||'Failed')}

  /* ── MODES ── */
  function renderModes(){
    const modes=D.modes||{};const el=$('modesList');el.innerHTML='';const activeKey=D.activeMode;
    Object.entries(modes).forEach(([key,mode])=>{
      const isActive=key===activeKey;
      const d=document.createElement('div');d.className='mode-card'+(isActive?' active':'');
      d.innerHTML='<div class="mode-card-header"><div class="mode-card-icon">'+mode.icon+'</div><div><div class="mode-card-name">'+mode.name+'</div><div class="mode-card-count">'+(mode.whitelist||[]).length+' whitelisted sites</div></div></div><div class="toggle'+(isActive?' on':'')+'" data-mode="'+key+'"></div><div class="mode-card-actions"><button class="btn glass-btn sm edit-mode" data-mode="'+key+'">Edit Whitelist</button></div>';
      d.querySelector('.toggle').addEventListener('click',()=>toggleMode(key));
      d.querySelector('.edit-mode').addEventListener('click',()=>openModeEditor(key));
      el.appendChild(d);
    });
    if(!Object.keys(modes).length)el.innerHTML='<div class="empty">No modes created yet. Click "+ New Mode" to start.</div>';
    if(editingMode)renderModeEditor();
  }

  function showAddModeForm(){
    const name=prompt('Mode name (e.g., Study, Workout, Reading):');if(!name)return;
    const icons=['🎯','📚','💼','🏋️','🎵','🧘','📖','🎮','✍️','🔬'];
    const icon=prompt('Choose an icon (emoji):',icons[Math.floor(Math.random()*icons.length)])||'📌';
    const key='mode_'+name.toLowerCase().replace(/\s+/g,'_');
    send({type:'ADD_MODE',key,name,icon,color:'#7c3aed'}).then(()=>{load()});
  }

  async function toggleMode(key){
    if(D.activeMode===key){await send({type:'DEACTIVATE_MODES'})}
    else{await send({type:'ACTIVATE_MODE',modeKey:key})}
    load();
  }

  function openModeEditor(key){
    editingMode=key;renderModeEditor();$('modeEditor').style.display='';
  }

  function renderModeEditor(){
    if(!editingMode||!D.modes||!D.modes[editingMode])return;
    const mode=D.modes[editingMode];$('modeEditorTitle').textContent='Edit: '+mode.name+' Whitelist';
    const el=$('modeWhitelistList');el.innerHTML='';
    (mode.whitelist||[]).forEach((u,i)=>{
      const d=document.createElement('div');d.className='site-item';d.innerHTML='<span class="site-name">'+u+'</span><button class="rm-btn">×</button>';
      d.querySelector('.rm-btn').addEventListener('click',()=>removeModeWhitelistSite(i));el.appendChild(d);
    });
    if(!(mode.whitelist||[]).length)el.innerHTML='<div class="empty">No whitelisted sites. Add sites this mode allows.</div>';
  }

  async function addModeWhitelistSite(){
    if(!editingMode)return;const url=$('modeWhitelistInput').value.trim();if(!url)return;
    const c=url.replace(/^https?:\/\//,'').replace(/^www\./,'');
    const mode=D.modes[editingMode];if(!mode.whitelist)mode.whitelist=[];
    if(!mode.whitelist.includes(c))mode.whitelist.push(c);
    await send({type:'UPDATE_MODE_WHITELIST',modeKey:editingMode,whitelist:mode.whitelist});
    $('modeWhitelistInput').value='';D.modes[editingMode].whitelist=mode.whitelist;renderModeEditor();renderModes();
  }

  async function removeModeWhitelistSite(idx){
    if(!editingMode||!D.modes[editingMode])return;
    const mode=D.modes[editingMode];mode.whitelist.splice(idx,1);
    await send({type:'UPDATE_MODE_WHITELIST',modeKey:editingMode,whitelist:mode.whitelist});
    D.modes[editingMode].whitelist=mode.whitelist;renderModeEditor();renderModes();
  }

  function closeModeEditor(){editingMode=null;$('modeEditor').style.display='none'}

  async function deleteMode(){
    if(!editingMode)return;if(!confirm('Delete this mode?'))return;
    await send({type:'REMOVE_MODE',modeKey:editingMode});editingMode=null;$('modeEditor').style.display='none';load();
  }

  /* ── SETTINGS ── */
  function renderSettings(){
    const wl=$('whitelistToggle');const ls=$('whitelistSection');
    if(D.whitelistMode){wl.classList.add('on');ls.style.display=''}else{wl.classList.remove('on');ls.style.display='none'}
    const ps=$('pwStatus');ps.textContent=D.isPasswordSet?'Set':'Not Set';ps.className='pill '+(D.isPasswordSet?'set':'not-set');
    $('fmMax').value=D.forceMajeure.maxDaily||2;
    const wlEl=$('whitelistList');wlEl.innerHTML='';
    if(D.whitelistUrls.length){D.whitelistUrls.forEach(u=>{const d=document.createElement('div');d.className='site-item';d.innerHTML='<span class="site-name">'+u+'</span><button class="rm-btn">×</button>';d.querySelector('.rm-btn').addEventListener('click',()=>reqPw('removeWhitelist',u));wlEl.appendChild(d)})}else{wlEl.innerHTML='<div class="empty">No whitelist sites</div>'}
    const qEl=$('quotasList');qEl.innerHTML='';const qs=D.quotas||{};
    if(Object.keys(qs).length){Object.entries(qs).forEach(([s,q])=>{const d=document.createElement('div');d.className='site-item';d.innerHTML='<span class="site-name">'+s+': '+Math.floor(q.used/60)+'/'+Math.floor(q.limit/60)+' min</span><button class="rm-btn">×</button>';d.querySelector('.rm-btn').addEventListener('click',()=>removeQuota(s));qEl.appendChild(d)})}else{qEl.innerHTML='<div class="empty">No quotas set</div>'}
  }

  async function addWhitelist(){const url=$('newWhitelistSite').value.trim();if(!url)return;const c=url.replace(/^https?:\/\//,'').replace(/^www\./,'');if(!D.whitelistUrls.includes(c))D.whitelistUrls.push(c);await send({type:'UPDATE_RULES',rules:{whitelistUrls:D.whitelistUrls}});$('newWhitelistSite').value='';renderSettings()}

  async function addQuota(){const site=$('quotaSite').value.trim();const mins=parseInt($('quotaMinutes').value);if(!site||isNaN(mins)||mins<=0){alert('Enter valid site and minutes');return}const data=await chrome.storage.local.get('quotas');const qs=data.quotas||{};qs[site.replace(/^https?:\/\//,'').replace(/^www\./,'')]={limit:mins*60,used:0};await chrome.storage.local.set({quotas:qs});D.quotas=qs;$('quotaSite').value='';$('quotaMinutes').value='';renderSettings()}

  async function addQuotaForSites(sites,mins){const data=await chrome.storage.local.get('quotas');const qs=data.quotas||{};sites.forEach(s=>{qs[s]={limit:mins*60,used:0}});await chrome.storage.local.set({quotas:qs});D.quotas=qs;renderSettings()}

  async function removeQuota(site){const data=await chrome.storage.local.get('quotas');const qs=data.quotas||{};delete qs[site];await chrome.storage.local.set({quotas:qs});D.quotas=qs;renderSettings()}

  async function saveFM(){const mx=parseInt($('fmMax').value),dur=parseInt($('fmDur').value);if(isNaN(mx)||isNaN(dur)||mx<=0||dur<=0){alert('Enter valid values');return}CONSTANTS.DEFAULTS.FORCE_MAJEURE_MAX_DAILY=mx;CONSTANTS.DEFAULTS.FORCE_MAJEURE_DURATION_MS=dur*60*1000;alert('Force Majeure settings saved!')}

  async function resetAll(){await chrome.storage.local.clear();await send({type:'UPDATE_RULES',rules:{blockedUrls:[],blockedCategories:CONSTANTS.DEFAULTS.BLOCKED_CATEGORIES,whitelistMode:false,whitelistUrls:[]}});$('confirmModal').classList.remove('active');alert('All data reset. Reloading...');location.reload()}

  /* ── PASSWORD ── */
  function reqPw(action,data){pending={action,data};$('verifyPwInput').value='';$('verifyErr').style.display='none';$('verifyModal').classList.add('active');$('verifyPwInput').focus()}

  async function verifyPw(){const pw=$('verifyPwInput').value;if(!pw){showErr($('verifyErr'),'Enter password');return}const r=await send({type:'VERIFY_PASSWORD',password:pw});if(r&&r.success){$('verifyModal').classList.remove('active');execPending()}else{showErr($('verifyErr'),r.error||'Invalid');$('verifyPwInput').value=''}}

  async function execPending(){
    if(!pending)return;const{action,data}=pending;pending=null;
    if(action==='removeSite'){D.blockedUrls=D.blockedUrls.filter(u=>u!==data);await send({type:'UPDATE_RULES',rules:{blockedUrls:D.blockedUrls}});renderBlocklist();renderHome()}
    else if(action==='removeWhitelist'){D.whitelistUrls=D.whitelistUrls.filter(u=>u!==data);await send({type:'UPDATE_RULES',rules:{whitelistUrls:D.whitelistUrls}});renderSettings()}
    else if(action==='toggleCategory'){const i=D.blockedCategories.indexOf(data);if(i>-1)D.blockedCategories.splice(i,1);else D.blockedCategories.push(data);await send({type:'UPDATE_RULES',rules:{blockedCategories:D.blockedCategories}});renderCategories();renderHome();renderCatFlow()}
    else if(action==='whitelist'){D.whitelistMode=!D.whitelistMode;await send({type:'UPDATE_RULES',rules:{whitelistMode:D.whitelistMode}});renderSettings()}
  }

  function showErr(e,m){e.textContent=m;e.style.display='block'}
  function send(m){return new Promise(r=>chrome.runtime.sendMessage(m,r))}

  /* ── THEME ── */
  function loadTheme(){
    chrome.storage.local.get('theme',r=>{
      if(r.theme==='light')document.body.classList.add('light');
    });
  }
  function toggleTheme(){
    document.body.classList.toggle('light');
    const isLight=document.body.classList.contains('light');
    chrome.storage.local.set({theme:isLight?'light':'dark'});
  }

  init();
})();
