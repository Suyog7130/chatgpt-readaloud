// ==UserScript==
// @name         ChatGPT Auto Read Aloud (Jennie ❤️) — v3.3.0
// @namespace    https://suyog.jennie
// @version      3.3.0
// @description  Auto-read (no click), built-in by default. Play button ONLY restarts the latest message by clicking the last “Read aloud” once (does nothing if already reading). Adds a dummy comma-pad at the start to absorb startup lag (configurable), no pause/resume nudge. All UI polish retained.
// @match        https://chat.openai.com/*
// @match        https://chatgpt.com/*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const LS_KEY = 'jennie_auto_read_settings_v255';
  const DEFAULTS = {
    enabled: true,
    engine: 'builtin', // 'builtin' | 'webspeech'
    voiceName: '',
    rate: 1.0,
    pitch: 1.05,
    volume: 1.0,
    skipCode: true,
    readOnlyFinal: true,
    maxChars: 12000,
    panel: { top: null, left: null, minimized: false },
    // NEW: sacrificial dummy pad at the start to absorb startup delay
    dummyPad: { enabled: true, commas: 6, autoAlso: true }
  };

  let settings = load();
  function load(){ try{ return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(LS_KEY))||{})}; }catch{ return {...DEFAULTS};}}
  function save(){ localStorage.setItem(LS_KEY, JSON.stringify(settings)); }

  /* ---------------- UI PANEL ---------------- */
  const panel = document.createElement('div');
  panel.id = 'jennie-tts-panel';
  Object.assign(panel.style, {
    position:'fixed', right:'16px', bottom:'16px', zIndex:'2147483647',
    background:'#101114', color:'#fff', padding:'10px 12px', borderRadius:'14px',
    boxShadow:'0 8px 24px rgba(0,0,0,.35)', font:'12px/1.4 system-ui,-apple-system,Segoe UI,Roboto',
    userSelect:'none', minWidth:'280px', transition:'opacity .15s'
  });
  if (num(settings.panel.top) && num(settings.panel.left)) {
    panel.style.top = settings.panel.top+'px';
    panel.style.left = settings.panel.left+'px';
    panel.style.right = 'auto'; panel.style.bottom = 'auto';
  }
  panel.innerHTML = `
  <style>
    #jennie-tts-panel * { font: inherit; }
    #jennie-tts-panel .row{display:flex;gap:8px;align-items:center;margin:6px 0;}
    #jennie-tts-panel .btn{background:#2d6cdf;border:none;color:#fff;border-radius:10px;padding:6px 10px;cursor:pointer}
    #jennie-tts-panel .btn.sec{background:#2a2e35}
    #jennie-tts-panel select, #jennie-tts-panel input[type="range"]{
      background:#1b1e24;color:#fff;border:1px solid #2b2f36;border-radius:8px;padding:6px;width:100%;
    }
    #jennie-tts-minibtn{
      position:fixed; right:16px; bottom:16px; width:28px; height:28px; border-radius:50%;
      background:#2d6cdf; color:#fff; display:none; align-items:center; justify-content:center;
      box-shadow:0 8px 24px rgba(0,0,0,.35); cursor:pointer; z-index:2147483647; font-size:14px; line-height:1;
    }
    #jennie-tts-panel.min { display:none; }
    #j-drag{display:flex;align-items:center;gap:8px;cursor:move}
    #j-drag .spacer{flex:1}
    #j-status{opacity:.8}
    #j-eta{opacity:.9}
    #j-elapsed{opacity:.8}
    @keyframes jenniePulse {
      0% { box-shadow: 0 0 0 0 rgba(45,108,223,0.55); }
      70% { box-shadow: 0 0 0 12px rgba(45,108,223,0); }
      100% { box-shadow: 0 0 0 0 rgba(45,108,223,0); }
    }
    #jennie-tts-panel.speaking { animation: jenniePulse 1.6s ease-out infinite; border: 1px solid rgba(45,108,223,0.55); }
    #jennie-tts-minibtn.speaking { animation: jenniePulse 1.6s ease-out infinite; border: 1px solid rgba(255,255,255,0.55); }
  </style>
  <div id="j-drag">
    <strong>Jennie Voice 🔊</strong>
    <span id="j-status">${settings.enabled?'Auto: ON':'Auto: OFF'}</span>
    <div class="spacer"></div>
    <button class="btn sec" id="j-min" title="Minimize">▾</button>
  </div>
  <div class="row">
    <select id="j-engine">
      <option value="builtin"${sel('builtin')}>Built-in Read Aloud</option>
      <option value="webspeech"${sel('webspeech')}>Web Speech TTS</option>
    </select>
    <label style="display:flex;align-items:center;gap:6px">
      <input id="j-enabled" type="checkbox"${settings.enabled?' checked':''}/><span>Auto</span>
    </label>
  </div>
  <div class="row" id="j-voice-row" style="display:${settings.engine==='webspeech'?'flex':'none'}"><select id="j-voice"></select></div>
  <div class="row" id="j-sliders" style="display:${settings.engine==='webspeech'?'grid':'none'};grid-template-columns:1fr auto;gap:6px">
    <label>Rate <input id="j-rate" type="range" min="0.6" max="1.4" step="0.01" value="${settings.rate}" /></label><span id="j-rate-val">${settings.rate.toFixed(2)}</span>
    <label>Pitch <input id="j-pitch" type="range" min="0.8" max="1.4" step="0.01" value="${settings.pitch}" /></label><span id="j-pitch-val">${settings.pitch.toFixed(2)}</span>
    <label>Vol <input id="j-vol" type="range" min="0.2" max="1.0" step="0.01" value="${settings.volume}" /></label><span id="j-vol-val">${settings.volume.toFixed(2)}</span>
  </div>
  <div class="row" style="gap:12px">
    <div style="display:flex;gap:8px;align-items:baseline"><span style="opacity:.7">Est:</span> <span id="j-eta">—</span></div>
    <div style="display:flex;gap:8px;align-items:baseline"><span style="opacity:.7">Elapsed:</span> <span id="j-elapsed">00:00</span></div>
  </div>
  <div class="row" style="flex-wrap:wrap">
    <label><input id="j-skip-code" type="checkbox"${settings.skipCode?' checked':''}/> Skip code</label>
    <label><input id="j-final" type="checkbox"${settings.readOnlyFinal?' checked':''}/> Read only final</label>
  </div>
  <div class="row" style="justify-content:flex-end; gap:6px; flex-wrap:wrap">
    <button class="btn" id="j-test" title="Play">Play</button>
  </div>`;
  const miniBtn = document.createElement('div'); miniBtn.id='jennie-tts-minibtn'; miniBtn.title='Show Jennie Voice'; miniBtn.textContent='🔊';
  (document.body||document.documentElement).appendChild(panel);
  (document.body||document.documentElement).appendChild(miniBtn);

  if (!settings.panel.minimized) hoverFade(true);
  if (settings.panel.minimized) { panel.classList.add('min'); miniBtn.style.display='flex'; hoverFade(false); }

  const $ = (id)=>panel.querySelector(id);
  const enabledEl=$('#j-enabled'), engineEl=$('#j-engine'), voiceRowEl=$('#j-voice-row'),
        slidersEl=$('#j-sliders'), voiceEl=$('#j-voice'), rateEl=$('#j-rate'), pitchEl=$('#j-pitch'),
        volEl=$('#j-vol'), rateVal=$('#j-rate-val'), pitchVal=$('#j-pitch-val'),
        volVal=$('#j-vol-val'), testBtn=$('#j-test'), statusEl=$('#j-status'),
        skipCodeEl=$('#j-skip-code'), finalEl=$('#j-final'), minBtn=$('#j-min'),
        dragHandle=$('#j-drag'), etaEl=$('#j-eta'), elapsedEl=$('#j-elapsed');

  enabledEl.onchange = ()=>{ settings.enabled=enabledEl.checked; save(); statusEl.textContent=settings.enabled?'Auto: ON':'Auto: OFF'; };
  engineEl.onchange = ()=>{ settings.engine=engineEl.value; save(); const web=settings.engine==='webspeech'; voiceRowEl.style.display=web?'flex':'none'; slidersEl.style.display=web?'grid':'none';};
  rateEl.oninput = ()=>{ settings.rate=+rateEl.value; rateVal.textContent=settings.rate.toFixed(2); save();};
  pitchEl.oninput = ()=>{ settings.pitch=+pitchEl.value; pitchVal.textContent=settings.pitch.toFixed(2); save();};
  volEl.oninput = ()=>{ settings.volume=+volEl.value; volVal.textContent=settings.volume.toFixed(2); save();};
  skipCodeEl.onchange = ()=>{ settings.skipCode=skipCodeEl.checked; save();};
  finalEl.onchange = ()=>{ settings.readOnlyFinal=finalEl.checked; save();};

  minBtn.onclick=()=>minimize(true); miniBtn.onclick=()=>minimize(false);
  function minimize(toMin){
    if (toMin){
        panel.classList.add('min');
        miniBtn.style.display='flex';
        settings.panel.minimized=true;
        hoverFade(false);
    } else {
        panel.classList.remove('min');
        miniBtn.style.display='none';
        settings.panel.minimized=false;
        hoverFade(true);
    }
    save();
  }
  function hoverFade(on){
    if (on){
        panel.style.opacity='.25';
        panel.addEventListener('mouseenter', hi);
        panel.addEventListener('mouseleave', lo);
    } else {
        panel.style.opacity='';
        panel.removeEventListener('mouseenter', hi);
        panel.removeEventListener('mouseleave', lo);
    }
  }
  function hi(){ panel.style.opacity='.96'; } function lo(){ panel.style.opacity='.25'; }

  // Dragging
  let dragging=false, dx=0, dy=0;
  dragHandle.addEventListener('mousedown',(e)=>{ dragging=true; const r=panel.getBoundingClientRect(); dx=e.clientX-r.left; dy=e.clientY-r.top; e.preventDefault();});
  window.addEventListener('mousemove',(e)=>{ if(!dragging) return; panel.style.left=(e.clientX-dx)+'px'; panel.style.top=(e.clientY-dy)+'px'; panel.style.right='auto'; panel.style.bottom='auto';});
  window.addEventListener('mouseup',()=>{ if(!dragging) return; dragging=false; const r=panel.getBoundingClientRect(); settings.panel.left=r.left; settings.panel.top=r.top; save(); });

  /* ---------------- CORE ---------------- */
  let voices=[], prewarmed=false, lastSpokenId=null, lastText='', progressTimer=null, readStartMs=0;

  function isPlaying(){
    const builtinActive = !!findControl(null, /(Pause|Stop)/i, true);
    const webActive = ('speechSynthesis' in window) && speechSynthesis.speaking && !speechSynthesis.paused;
    return builtinActive || webActive;
  }

  function prewarm(){ if(prewarmed||!('speechSynthesis' in window)) return; try{ const u=new SpeechSynthesisUtterance(' '); u.volume=0; u.onend=()=>{prewarmed=true;}; speechSynthesis.speak(u);}catch{}}
  prewarm(); document.addEventListener('click', prewarm, { once:true });
  if ('speechSynthesis' in window){ populateVoices(); window.speechSynthesis.onvoiceschanged=populateVoices; }
  function populateVoices(){
    voices = speechSynthesis.getVoices()||[];
    if (!voiceEl) return;
    voiceEl.innerHTML='';
    if (!voices.length){ const o=document.createElement('option'); o.value=''; o.textContent='No voices found'; voiceEl.appendChild(o); return; }
    voices.forEach(v=>{ const o=document.createElement('option'); o.value=v.name; o.textContent=`${v.name} — ${v.lang}`; voiceEl.appendChild(o); });
    if (settings.voiceName && voices.some(v=>v.name===settings.voiceName)) voiceEl.value=settings.voiceName;
    else { const pref = voices.find(v=>/female/i.test(v.name)) || voices.find(v=>/^en[-_]/i.test(v.lang)) || voices[0]; settings.voiceName=pref?pref.name:''; voiceEl.value=settings.voiceName; save(); }
  }

  function detectLanguage(sample){
    const s = sample.slice(0, 600);
    const tests = [
      {lang:'hi-IN', re:/[\u0900-\u097F]/}, {lang:'ja-JP', re:/[\u3040-\u30FF\u4E00-\u9FAF]/},
      {lang:'ko-KR', re:/[\uAC00-\uD7AF]/}, {lang:'zh-CN', re:/[\u4E00-\u9FFF]/},
      {lang:'th-TH', re:/[\u0E00-\u0E7F]/}, {lang:'ru-RU', re:/[\u0400-\u04FF]/},
      {lang:'bn-IN', re:/[\u0980-\u09FF]/}, {lang:'ta-IN', re:/[\u0B80-\u0BFF]/},
      {lang:'ml-IN', re:/[\u0D00-\u0D7F]/}, {lang:'te-IN', re:/[\u0C00-\u0C7F]/},
      {lang:'pl-PL', re:/\b[ąćęłńóśźż]\b/i}, {lang:'es-ES', re:/\b(el|la|de|que|y|en)\b/i},
      {lang:'fr-FR', re:/\b(le|la|de|et|à|est)\b/i}, {lang:'en-US', re:/[A-Za-z]/}
    ];
    for (const t of tests){ if (t.re.test(s)) return t.lang; } return 'en-US';
  }
  function estimateMs(text){
    const lang = detectLanguage(text); const words=(text.match(/\S+/g)||[]).length;
    if (/ja|zh|ko/.test(lang)){ const chars=text.replace(/\s+/g,'').length; const cps=6.0; return Math.max(1200,(chars/cps)*1000); }
    const wpm = /hi|bn|ta|ml|te/.test(lang) ? 145 : /ru/.test(lang) ? 155 : 165; return Math.max(1200,(words/wpm)*60000);
  }
  function fmt(ms){ const s=Math.round(ms/1000); const m=Math.floor(s/60), r=s%60; return `${m}:${String(r).padStart(2,'0')}`; }
  function startTimers(text){
    etaEl.textContent = fmt(estimateMs(text)); readStartMs=Date.now(); clearInterval(progressTimer); elapsedEl.textContent='00:00';
    progressTimer=setInterval(()=>{
      const elapsed=Date.now()-readStartMs; elapsedEl.textContent=fmt(elapsed);
      if (!isPlaying()){ stopTimers(); setSpeaking(false); }
    }, 500);
  }
  function stopTimers(){ clearInterval(progressTimer); }
  function setSpeaking(on){ panel.classList.toggle('speaking', on); miniBtn.classList.toggle('speaking', on); }

  /* -------- Dummy-pad helpers (NEW) -------- */
  function injectDummyPadIntoMessage(msgEl){
    try {
      const pad = document.createElement('span');
      pad.className = 'jennie-dummy-pad';
      pad.dataset.jenniePad = '1';
      const count = (settings.dummyPad?.commas ?? 6);
      pad.textContent = (', '.repeat(count)).trim() + '\n';
      pad.style.cssText = 'position:absolute;left:-9999px;top:auto;height:1px;width:1px;overflow:hidden;';
      msgEl.insertBefore(pad, msgEl.firstChild);
      let cleaned = false;
      return () => { if (!cleaned) { cleaned = true; try { pad.remove(); } catch {} } };
    } catch { return () => {}; }
  }

  function speakPadThen(text){
    if (!('speechSynthesis' in window)) return;
    const lang = detectLanguage(text);
    const v = voiceFor(lang);
    const setProps = u => { if (v) u.voice=v; u.lang=v?.lang||lang; u.rate=settings.rate; u.pitch=settings.pitch; u.volume=settings.volume; };

    const padStr = (', '.repeat(settings.dummyPad?.commas ?? 6)).trim();
    const uPad = new SpeechSynthesisUtterance(padStr);
    const uMain = new SpeechSynthesisUtterance(text.slice(0, settings.maxChars));
    setProps(uPad); setProps(uMain);

    uPad.onend = ()=> { try { speechSynthesis.speak(uMain); } catch {} };
    uPad.onerror = ()=> { try { speechSynthesis.speak(uMain); } catch {} };
    uMain.onend = ()=>{ stopTimers(); setSpeaking(false); };
    uMain.onerror = ()=>{ stopTimers(); setSpeaking(false); };

    try {
      if (speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.cancel();
      speechSynthesis.speak(uPad);
    } catch {}
  }

  // —— Manual Play behavior (unchanged + pad) ——
  function scrollToEndNow(){
    try{
      const top = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      window.scrollTo({ top, behavior: 'instant' });
    }catch{
      window.scrollTo(0, document.body.scrollHeight);
    }
  }
  function lastReadAloudButton(){
    const btns = Array.from(document.querySelectorAll('button[aria-label], button[title], button'))
      .filter(b=>b.offsetParent!==null);
    const matches = btns.filter(b=>{
      const t=(b.getAttribute('aria-label')||b.getAttribute('title')||b.textContent||'').trim();
      return /^Read aloud$/i.test(t);
    });
    return matches.length ? matches[matches.length-1] : null;
  }
  function singleClick(el){ try{ el.click(); }catch{} }

  function playLatestViaBuiltinSingleClick(){
    if (isPlaying()) return; // do nothing if already reading

    // Scroll, pick the LAST "Read aloud", click ONCE
    scrollToEndNow();
    const last = latestAssistant();
    const text = last ? cleanText(last) : '';
    if (text){ lastSpokenId = lastId(last); lastText = text; startTimers(text); setSpeaking(true); }

    // Inject sacrificial pad (temporary)
    let cleanup = ()=>{};
    if (settings.dummyPad?.enabled && last) cleanup = injectDummyPadIntoMessage(last);

    const btn = lastReadAloudButton();
    if (btn) {
      // Click once
      requestAnimationFrame(()=>{ try{ btn.click(); }catch{} });
      // Remove pad after a few seconds (audio engine grabs text at click time)
      setTimeout(()=> cleanup(), 5000);
    } else {
      cleanup();
    }
  }

  // Bind Play button
  $('#j-test').addEventListener('click', playLatestViaBuiltinSingleClick);

  // Observe new content + kick on load (auto mode preserved)
  const obs=new MutationObserver(debounce(handleNewContent,100));
  obs.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('load', ()=> setTimeout(()=> autoPlayLatestIfReady(true), 300));

  let inflightTimer=null;
  function handleNewContent(){ if (!settings.enabled) return; autoPlayLatestIfReady(false); }

  function autoPlayLatestIfReady(onLoadKick){
    const last = latestAssistant(); if (!last) return;
    const id = lastId(last);
    const isGenerating = !!document.querySelector('[data-testid="stop-button"], [data-state*="inflight"]');
    if (settings.readOnlyFinal && isGenerating){ if (inflightTimer) clearTimeout(inflightTimer); inflightTimer=setTimeout(()=>{},100); return; }
    if (id && id===lastSpokenId && !onLoadKick) return;

    const text = cleanText(last); if (!text) return;
    lastSpokenId=id; lastText=text; startTimers(text); setSpeaking(true);

    if (settings.engine==='builtin'){
      try{ last.scrollIntoView({block:'nearest'}); }catch{}
      // Optional sacrificial pad for auto, too
      let autoCleanup = ()=>{};
      if (settings.dummyPad?.enabled && settings.dummyPad?.autoAlso) {
        autoCleanup = injectDummyPadIntoMessage(last);
      }
      // Keep auto robustness: stop any previous built-in playback, then click the latest
      ensureBuiltinStopped(()=>{
        const play = findControl(last, /^(Read aloud)$/i, true) || findControl(null, /^(Read aloud)$/i, true);
        if (play) { try{ play.click(); }catch{} }
      });
      setTimeout(()=> autoCleanup(), 5000);
    } else {
      // Web Speech path: optional pad-first utterance
      if (settings.dummyPad?.enabled && settings.dummyPad?.autoAlso) {
        speakPadThen(text);
      } else {
        playWebSpeech(text,true);
      }
    }
  }

  /* -------- Built-in helpers (no nudge) -------- */
  function ensureBuiltinStopped(cb){
    const stopBtn = findControl(null, /^(Stop)$/i, true);
    if (stopBtn){ try{ stopBtn.click(); }catch{} setTimeout(()=>{ cb&&cb(); }, 40); } else { cb&&cb(); }
  }

  function findControl(container, regex, preferLatest){
    const scopes=[]; if (container){ scopes.push(container, container.parentElement); } scopes.push(document);
    for (const scope of scopes){
      const btns = Array.from(scope.querySelectorAll('button[aria-label], button[title], button')).filter(b=>b.offsetParent!==null);
      if (preferLatest) btns.reverse();
      const btn = btns.find(b => {
        const t = (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
        return regex.test(t);
      });
      if (btn) return btn;
    }
    return null;
  }

  function latestAssistant(){
    const nodes=[...document.querySelectorAll('article[data-message-author-role="assistant"], div[data-message-author-role="assistant"]')];
    return nodes.length ? nodes[nodes.length-1] : null;
  }
  function lastId(el){ return el.getAttribute('data-message-id') || el.dataset.messageId || (el.innerText||'').slice(0,64); }

  function cleanText(container){
    const clone=container.cloneNode(true);
    clone.querySelectorAll('button, svg, nav, textarea, input, [data-testid="copy-button"]').forEach(el=>el.remove());
    if (settings.skipCode){ clone.querySelectorAll('pre, code, div[class*="code"], div[data-language]').forEach(el=>el.remove()); }
    clone.querySelectorAll('sup, sub, rt, rp').forEach(n=>n.remove());
    let out=''; const w=document.createTreeWalker(clone, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()){ let t=w.currentNode.nodeValue||''; t=t.replace(/\s+\n/g,'\n'); out+=t+' '; }
    out=out.replace(/\s{2,}/g,' ').trim(); out=out.replace(/\s?[\(\[]\d{1,3}[\)\]]/g,'').replace(/\s?\[\s*turn\d+\w+\d+\s*\]/gi,'');
    return out;
  }

  /* -------- WebSpeech (auto/manual support as before) -------- */
  function voiceFor(lang){
    if (!voices.length) return null;
    const exact=voices.find(v=>v.lang.toLowerCase()===lang.toLowerCase()); if (exact) return exact;
    const pre=lang.slice(0,2).toLowerCase(); const pref=voices.find(v=>v.lang.toLowerCase().startsWith(pre));
    return pref || voices.find(v=>v.name===settings.voiceName) || voices[0];
  }
  function playWebSpeech(text, forceNow){
    if (!('speechSynthesis' in window)) return; prewarm();
    if (speechSynthesis.speaking && !forceNow){ speechSynthesis.cancel(); }
    const lang = detectLanguage(text); const v=voiceFor(lang);
    const u = new SpeechSynthesisUtterance(text.slice(0, settings.maxChars));
    if (v) u.voice=v; u.lang=v?.lang||lang; u.rate=settings.rate; u.pitch=settings.pitch; u.volume=settings.volume;
    u.onend=()=>{ stopTimers(); setSpeaking(false); };
    u.onerror=()=>{ stopTimers(); setSpeaking(false); };
    try{
      if (speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    }catch{}
  }

  /* -------- Hotkeys -------- */
  window.addEventListener('keydown',(e)=>{
    if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey){
      if (e.code==='KeyR'){ settings.enabled=!settings.enabled; (enabledEl.checked=settings.enabled); (statusEl.textContent=settings.enabled?'Auto: ON':'Auto: OFF'); save(); e.preventDefault(); }
      else if (e.code==='KeyT'){ $('#j-test').click(); e.preventDefault(); }
    }
  });

  /* -------- Utils -------- */
  function sel(v){ return settings.engine===v?' selected':''; }
  function debounce(fn,ms){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn.apply(this,a),ms); }; }
  function num(v){ return typeof v==='number' && isFinite(v); }

  // Ensure the panel is always visible in Chrome Web App tabs
  function ensurePanelVisibility() {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const panelRect = panel.getBoundingClientRect();

      if (panelRect.right > viewportWidth) {
          panel.style.left = `${viewportWidth - panelRect.width - 16}px`;
          panel.style.right = 'auto';
      }
      if (panelRect.bottom > viewportHeight) {
          panel.style.top = `${viewportHeight - panelRect.height - 16}px`;
          panel.style.bottom = 'auto';
      }

      const miniBtnRect = miniBtn.getBoundingClientRect();
      if (miniBtnRect.right > viewportWidth) {
          miniBtn.style.right = '16px';
      }
      if (miniBtnRect.bottom > viewportHeight) {
          miniBtn.style.bottom = '16px';
      }
  }

  window.addEventListener('resize', ensurePanelVisibility);
  ensurePanelVisibility();
})();
