S.cache = { audit: null, trash: null, users: null };
S.auditF = { user: '', act: '', from: '', to: '' };
S.expOpen = {};
S.profiles = [];
S.avatars = {};
S.loaded = { proc: false, maint: false };
S.syncAt = { proc: null, maint: null };
S.meBy = {};
S.live = DEMO ? true : null;

const ADMIN_SCREENS = { trash: () => can.admin(), users: () => can.users() };
const NAV = [
  { group: 'العمل اليومي' },
  { go: 'overview', ic: 'grid', label: 'نظرة عامة' },
  { go: 'records', ic: 'list', label: 'العمليات', count: true },
  { go: 'reports', ic: 'chart', label: 'التقارير' },
  { go: 'days', ic: 'calendar', label: 'تقرير أيام محددة' },
  { group: 'الإدارة' },
  { go: 'audit', ic: 'clock', label: 'سجل التغييرات' },
  { go: 'trash', ic: 'trash', label: 'المحذوفات', when: () => can.admin() },
  { go: 'users', ic: 'users', label: 'الموظفون والصلاحيات', when: () => can.users() },
  { act: 'newYear', ic: 'power', label: 'بدء سنة جديدة', when: () => can.year() },
  { act: 'revertYear', ic: 'restore', label: () => 'التراجع لسنة ' + availableYears()[1], when: () => can.year() && canRevert() }
];
function sideNavHTML(){
  return NAV.filter(n => !n.when || n.when()).map(n => {
    if(n.group) return `<div class="side-group">${n.group}</div>`;
    const on = n.go && S.screen === n.go;
    const label = typeof n.label === 'function' ? n.label() : n.label;
    return `<button type="button" class="side-item ${on ? 'on' : ''}" ${n.go ? `data-go="${n.go}"` : `data-act="${n.act}"`} ${on ? 'aria-current="page"' : ''} ${S.sideMini ? `title="${esc(label)}"` : ''}>
      ${icon(n.ic)}<span class="side-txt">${label}</span>${n.count ? `<span class="count${jc()}">${recordRows().length}</span>` : ''}</button>`;
  }).join('');
}

function render(){
  const html = document.documentElement;
  html.dataset.mode = S.mode; html.dataset.theme = S.theme;
  if(ADMIN_SCREENS[S.screen] && !ADMIN_SCREENS[S.screen]()) S.screen = 'overview';
  if(S.loggedIn) saveMe();
  closeCombo(false);
  hideTip();
  document.querySelectorAll('.seg-opt[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
  document.querySelectorAll('[data-role]').forEach(b => b.classList.toggle('on', b.dataset.role === S.me.role));
  document.querySelectorAll('[data-theme-set]').forEach(b => { b.classList.toggle('on', b.dataset.themeSet === S.theme); b.setAttribute('aria-pressed', b.dataset.themeSet === S.theme); });
  document.querySelectorAll('[data-bind=roleName]').forEach(el => el.textContent = ROLE_AR[S.me.role] || 'مستخدم');
  document.querySelectorAll('[data-bind=userName]').forEach(el => el.textContent = S.me.name || S.me.email.split('@')[0]);
  document.querySelectorAll('[data-bind=avatar]').forEach(el => el.innerHTML = avatarInner(S.me.id, S.me.name || S.me.email));
  document.getElementById('sideNav').innerHTML = sideNavHTML();
  document.querySelectorAll('.bnav-item[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === S.screen));
  document.querySelectorAll('.bnav-plus').forEach(b => { b.disabled = !can.add(); });
  document.title = `${M().name} — شركة النخبوي ${yearTitle()}`;

  const a = document.activeElement, scr = document.getElementById('screen');
  const keep = a && scr.contains(a) && (a.id || a.dataset.f) && !a.classList.contains('combo-input') ? { id: a.id, f: a.dataset.f, pos: safeSel(a) } : null;
  scr.innerHTML = SCREENS[S.screen]();
  enhanceAll(scr);
  if(keep){
    const el = (keep.id && document.getElementById(keep.id)) || [...scr.querySelectorAll(`[data-f="${keep.f}"]`)].find(x => x.offsetParent);
    if(el){ el.focus({ preventScroll: true }); try{ if(keep.pos != null) el.setSelectionRange(keep.pos, keep.pos); }catch(e){} }
  }
  fitCharts();
}
function safeSel(el){ try{ return el.selectionStart; }catch(e){ return null; } }
function fitCharts(){
  document.querySelectorAll('.bars').forEach(b => {
    const col = b.querySelector('.bar-col'); if(!col) return;
    const short = window.innerWidth >= 900 && col.getBoundingClientRect().width < (S.allYears ? 70 : 46);
    b.querySelectorAll('.bar-lbl').forEach(l => { l.textContent = short ? l.dataset.short : l.dataset.full; });
  });
}
let resizeRaf = 0;
window.addEventListener('resize', () => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(fitCharts); });

async function loadCache(name){
  const m = S.mode;
  if(name === 'audit'){ const r = await Store.audit(m, S.auditPage || 1, S.auditF); if(S.mode !== m) return; S.cache.audit = r ? r.list : []; S.auditTotal = r ? r.total : 0; }
  if(name === 'trash'){ const list = (await Store.deleted(m)) || []; if(S.mode !== m) return; S.cache.trash = list; }
  if(name === 'users'){ try{ S.cache.users = await Store.users(); }catch(e){ S.cache.users = { error: e.message }; } }
}
const screenKey = () => 'nukhbawi_screen_' + S.mode;
function rememberScreen(){ try{ sessionStorage.setItem(screenKey(), S.screen); }catch(e){} }
const NEEDS_CACHE = ['audit', 'trash', 'users'];
const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function screenEnter(){
  const el = document.getElementById('screen');
  if(calmMotion.matches || document.hidden || !el.animate) return;
  el.getAnimations().forEach(a => a.cancel());
  const anim = el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2, .7, .3, 1)' });
  setTimeout(() => { if(anim.playState === 'running') anim.cancel(); }, 400);
}
async function go(screen){
  S.screen = screen; rememberScreen();
  if(screen === 'audit') S.auditPage = 1;
  if(document.querySelector('[data-overlay]')) closeModal();
  render(); screenEnter(); window.scrollTo(0, 0); document.getElementById('screen').focus({ preventScroll: true });
  if(NEEDS_CACHE.includes(screen)){ const m = S.mode; await loadCache(screen); if(S.screen === screen && S.mode === m) render(); }
}

async function reloadMode(){
  const m = S.mode, at = await Store.syncPoint(m), r = await Store.load(m);
  if(!r) return false;
  S.syncAt[m] = at || null;
  const added = new Set(S.data[m].filter(x => x._custom).map(x => x._id));
  S.data[m] = r.records.map(x => added.has(x._id) ? Object.assign(x, { _custom: true }) : x);
  S.settings[m] = r.settings; S.attCount[m] = r.attCount; S.loaded[m] = true;
  return true;
}
const CACHE_VERSION = 2;
const cacheKey = () => (S.mode === 'proc' ? 'procurement:' : 'maintenance:') + S.me.id;
function saveLocalCopy(){
  if(!window.AppCache || !S.loggedIn) return;
  AppCache.set(cacheKey(), CACHE_VERSION, {
    records: rows().map(r => r._custom ? Object.assign({}, r, { _custom: false }) : r),
    attCount: S.attCount[S.mode], settings: S.settings[S.mode]
  });
}
window.addEventListener('pagehide', saveLocalCopy);
let panelKeep = null;
function panelRemember(){ const b = document.querySelector('[data-overlay] .modal-b'); panelKeep = b ? { b, top: b.scrollTop } : null; }
function panelRestore(){
  const k = panelKeep; if(!k || !k.b.isConnected) return;
  [0, 80, 300].forEach(ms => setTimeout(() => { if(panelKeep === k && k.b.isConnected) k.b.scrollTop = k.top; }, ms));
  setTimeout(() => { if(panelKeep === k) panelKeep = null; }, 350);
}
window.addEventListener('blur', panelRemember);
window.addEventListener('focus', panelRestore);
document.addEventListener('visibilitychange', () => { if(document.hidden) panelRemember(); else panelRestore(); });
let hiddenSince = 0;
document.addEventListener('visibilitychange', () => {
  if(document.hidden){ saveLocalCopy(); hiddenSince = Date.now(); return; }
  const away = hiddenSince ? Date.now() - hiddenSince : 0; hiddenSince = 0;
  if(S.loggedIn && !DEMO && (!realtimeOk || away > 120000)) syncChanges().catch(() => {});
});
function pickYear(){
  const active = String(S.settings[S.mode].activeYear);
  const withData = [...new Set(rows().map(yearOf).filter(Boolean))].sort();
  S.year = (!rows().length || withData.includes(active)) ? active : withData[withData.length - 1];
}
async function refreshInBackground(){
  const m = S.mode, before = JSON.stringify([S.settings[m], rows().length, S.attCount[m]]), beforeRecs = rows().slice();
  if(!(await reloadMode()) || S.mode !== m) return;
  const changed = before !== JSON.stringify([S.settings[m], rows().length, S.attCount[m]]) ||
    rows().some((r, i) => !beforeRecs[i] || JSON.stringify(r) !== JSON.stringify(beforeRecs[i]));
  if(changed) refreshFromRealtime();
  saveLocalCopy();
}
const syncBusy = { proc: false, maint: false };
async function syncChanges(){
  const m = S.mode;
  if(!S.syncAt[m]) return refreshInBackground();
  if(syncBusy[m]) return;
  syncBusy[m] = true;
  try{
    const ch = await Store.changes(m, S.syncAt[m]);
    if(!ch) return;
    if(ch.full) return await refreshInBackground();
    const pic = () => JSON.stringify([ch.ids.map(id => [S.data[m].find(r => r._id === id) || null, S.attCount[m][id] || 0]), S.settings[m]]);
    const before = pic();
    if(ch.ids.length){ const r = mergeChanges(m, S.data[m], S.attCount[m], ch); S.data[m] = r.records; S.attCount[m] = r.attCount; }
    S.settings[m] = ch.settings; S.syncAt[m] = { since: ch.since, seen: ch.seen };
    if(before !== pic() && S.mode === m){ refreshFromRealtime(); saveLocalCopy(); }
  } finally { syncBusy[m] = false; }
}
async function refreshPeople(){
  const profiles = await Store.profiles();
  S.profiles = profiles; S.avatars = await Store.avatarUrls(profiles);
  const mine = profiles.find(x => x.id === S.me.id);
  if(mine && mine.full_name != null) S.me.name = mine.full_name;
  refreshFromRealtime();
}
let rtTimer = null;
function refreshFromRealtime(){ clearTimeout(rtTimer); rtTimer = setTimeout(() => { try{ render(); }catch(e){ console.error(e); } }, 150); }

function dashboardUrl(m){
  const file = location.protocol === 'file:';
  return SITE_ROOT + (m === 'maint' ? (file ? 'maintenance/index.html' : 'maintenance/') : (file ? 'index.html' : ''));
}
let switching = false;
async function setMode(m, fromHistory){
  if(m === S.mode || switching) return;
  switching = true;
  try{
    if(S.loggedIn) saveLocalCopy();
    if(!fromHistory){ try{ history.pushState({ mode: m }, '', dashboardUrl(m)); }catch(e){ location.href = dashboardUrl(m); return; } }
    if(document.querySelector('[data-overlay]')) closeModal();
    closeColPop(); closeSelPop(false);
    const samePage = S.loggedIn ? S.screen : null;
    S.mode = m; document.documentElement.dataset.page = m;
    if(samePage){ try{ sessionStorage.setItem(screenKey(), samePage); }catch(e){} }
    Object.assign(S, { quarters: [], repf: {}, period: { from: '', to: '' }, colf: {}, sort: null, f: blankFilters(), page: 1, daysSel: [], calMonth: TODAY.slice(0, 7), allYears: false, auditPage: 1, auditF: { user: '', act: '', from: '', to: '' }, expOpen: {} });
    S.cache = { audit: null, trash: null, users: S.cache.users };
    if(!S.loggedIn){ syncLogin(); return; }
    await openDashboard();
  } finally { switching = false; }
}
window.addEventListener('popstate', () => setMode(/\/maintenance(\/|\/index\.html)?$/.test(location.pathname) ? 'maint' : 'proc', true));
function applySide(){
  document.documentElement.classList.toggle('side-mini', !!S.sideMini);
  const b = document.getElementById('sideToggle');
  if(b){ const l = S.sideMini ? 'توسيع القائمة' : 'طيّ القائمة'; b.setAttribute('aria-expanded', String(!S.sideMini)); b.setAttribute('aria-label', l); b.title = l; }
}
function toggleSide(){
  S.sideMini = !S.sideMini;
  try{ localStorage.setItem('nukhbawi_side_mini', S.sideMini ? '1' : '0'); }catch(e){}
  applySide(); render();
}
function setTheme(t){
  S.theme = t;
  try{ localStorage.setItem('nukhbawi_theme', t); }catch(e){}
  render();
}
async function chooseYear(v){
  S.quarters = []; S.page = 1;
  if(v === ALL_YEARS){ S.allYears = true; }
  else {
    S.allYears = false; S.year = v;
    S.settings[S.mode].activeYear = v;
    await Store.saveSettings(S.mode, S.settings[S.mode]);
  }
  render(); saveLocalCopy();
}

const toggle = (arr, v) => { const i = arr.indexOf(v); if(i > -1) arr.splice(i, 1); else arr.push(v); return arr; };
const ACTIONS = {
  add: () => openRecordForm(),
  edit: (d) => openRecordForm(d.id),
  detail: (d) => openDetail(d.id),
  del: (d) => openDelete(d.id),
  atts: (d) => openAtts(d.id),
  flag: (d) => { const r = findRec(d.id); if(!r) return; if(!can.edit()) return showToast('صلاحيتك للاطّلاع فقط'); updateField(r._id, 'flag', !val(r, 'flag')); },
  quarter: (d) => { if(d.v === 'all') S.quarters = []; else toggle(S.quarters, +d.v); S.page = 1; render(); },
  cross: (d) => { const vals = toggle(((S.repf[d.dim] || {}).vals || []).slice(), d.v); if(vals.length) S.repf[d.dim] = { vals }; else delete S.repf[d.dim]; render(); },
  repClear: (d) => { delete S.repf[d.k]; render(); },
  periodClear: () => { S.period = { from: '', to: '' }; render(); },
  colFilter: (d, t) => openColFilter(d.k, t, d.scope),
  clearColf: () => { S.colf = {}; S.sort = null; S.page = 1; closeColPop(); render(); const w = document.getElementById('byFieldWrap'); if(w) w.innerHTML = byFieldHTML(); },
  clearCross: () => { S.repf = {}; S.quarters = []; S.period = { from: '', to: '' }; closeColPop(); render(); const w = document.getElementById('byFieldWrap'); if(w) w.innerHTML = byFieldHTML(w.dataset.scope); },
  repSheet: () => openFilterSheet('rep'),
  periodPreset: (d) => { const p = periodPreset(d.v), on = S.period.from === p.from && S.period.to === p.to; S.period = on ? { from: '', to: '' } : p; render(); },
  page: (d) => { S.page = +d.v; render(); const t = document.querySelector('.tbl-card'); if(t) t.scrollIntoView({ block: 'start' }); },
  filterSheet: () => openFilterSheet(),
  pay: (d) => openQuickPay(d.id),
  pays: (d) => openPayments(d.id),
  sideToggle: toggleSide,
  more: openMore,
  settings: () => { closeModal(); openSettings(); },
  signOut: () => confirmSignOut(),
  excel: openExcel,
  phSearch: async () => { await go('records'); const el = document.getElementById('phSearch'); if(el) el.focus(); },
  day: (d) => { toggle(S.daysSel, d.v); render(); },
  calNav: (d) => { const [y, m] = S.calMonth.split('-').map(Number); const x = new Date(y, m - 1 + Number(d.v), 1); S.calMonth = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; render(); },
  calToday: () => { S.calMonth = TODAY.slice(0, 7); if(!S.daysSel.includes(TODAY)) S.daysSel.push(TODAY); render(); },
  daysClear: () => { S.daysSel = []; render(); },
  daysExport: () => exportDays(S.daysSel),
  restore: (d) => restoreRecord(d.id),
  auditPage: async (d) => { S.auditPage = +d.v; await loadCache('audit'); render(); window.scrollTo(0, 0); },
  auditClear: async () => { S.auditF = { user: '', act: '', from: '', to: '' }; S.auditPage = 1; await loadCache('audit'); render(); },
  userName: (d) => openUserField(d.id, 'name'),
  userPass: (d) => openUserField(d.id, 'pass'),
  userDel: (d) => openUserDelete(d.id),
  newYear: () => { closeModal(); openNewYear(); },
  revertYear: () => { closeModal(); openRevertYear(); }
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-act],.seg-opt[data-mode],[data-role],[data-theme-set]');
  if(t && !t.disabled){
    const d = t.dataset;
    if(d.go){ go(d.go); return; }
    if(d.act && ACTIONS[d.act]){ ACTIONS[d.act](d, t); return; }
    if(d.mode){ setMode(d.mode); return; }
    if(d.role){ Store.setDemoRole(d.role); S.me.role = d.role; render(); showToast(`تعرض الآن اللوحة بدور ${ROLE_AR[d.role]}`); return; }
    if(d.themeSet){ setTheme(d.themeSet); return; }
    return;
  }
  const inControl = e.target.closest('button,select,input,a,label,textarea');
  const editRow = e.target.closest('tr[data-row]');
  if(editRow && !inControl && !String(getSelection()).trim()) return openRecordForm(editRow.dataset.row);
  const logRow = e.target.closest('tr[data-arec]');
  if(logRow && !inControl) return openAuditRecord(logRow.dataset.arec);
  const row = e.target.closest('[data-open]');
  if(row && row.tagName === 'TR' && window.innerWidth >= 900) return;
  if(row && !e.target.closest('button,select,input,a,label,textarea')) openDetail(row.dataset.open);
});
function openAuditRecord(id){
  const r = rows().find(x => String(x._id) === String(id));
  if(!r) return showToast('هذه العملية محذوفة — تجدها في «المحذوفات»');
  return can.edit() ? openRecordForm(r._id) : openDetail(r._id);
}
document.addEventListener('keydown', e => {
  const kRow = e.key === 'Enter' && e.target.matches && e.target.matches('tr[data-row], tr[data-arec]') ? e.target : null;
  if(kRow){ e.preventDefault(); return kRow.dataset.row ? openRecordForm(kRow.dataset.row) : openAuditRecord(kRow.dataset.arec); }
  const row = e.target.closest && e.target.closest('tr[data-open]');
  if(row && e.target === row && window.innerWidth < 900 && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); openDetail(row.dataset.open); }
  if(e.key === 'Enter' && e.target.classList && e.target.classList.contains('cell-text')) e.target.blur();
});

let typeTimer = null;
function applyFilter(el){
  const k = el.dataset.f;
  S.f[k] = el.type === 'checkbox' ? el.checked : el.value;
  S.page = 1;
  if(k === 'search' && S.screen !== 'records') S.screen = 'records';
  render();
}
document.addEventListener('input', e => {
  const el = e.target;
  if(el.dataset.f && (el.type === 'search' || el.type === 'text' || el.type === 'number')){
    clearTimeout(typeTimer); typeTimer = setTimeout(() => applyFilter(el), 220);
  }
});
document.addEventListener('change', async e => {
  const el = e.target, d = el.dataset;
  if(d.f && (el.tagName === 'SELECT' || el.type === 'checkbox')) return applyFilter(el);
  if(d.cell === 'status') return chooseStatus(d.id, el.value);
  if(d.cell){
    if(el.value === '__new__'){
      const v = prompt('اكتب ' + FIELD_AR[d.cell] + ' الجديد:', '');
      if(!v || !v.trim()){ el.value = el.dataset.prev || ''; return; }
      return updateField(d.id, d.cell, v.trim());
    }
    return updateField(d.id, d.cell, el.value);
  }
  if(d.period || (d.auditF && el.type === 'date')){ if(el.dataset.typing) return; return applyDateField(el, el.id); }
  if(d.auditF){ S.auditF[d.auditF] = el.value; S.auditPage = 1; await loadCache('audit'); render(); const n = document.getElementById(el.id); if(n) n.focus({ preventScroll: true }); return; }
  if(d.actChange === 'year') return chooseYear(el.value);
  if(d.actChange === 'userRole'){
    const u = S.cache.users.find(x => x.id === d.id), next = el.value;
    el.disabled = true;
    const { error } = await Store.userRole(d.id, next);
    if(error){ el.value = u.role; el.disabled = false; return showToast(error.message || 'تعذّر تحديث الصلاحية'); }
    await loadCache('users'); render(); showToast(`تم تغيير دور ${esc(u.full_name || u.email)} إلى ${ROLE_AR[next]}`);
  }
  if(d.actChange === 'calMonth'){ S.calMonth = S.calMonth.slice(0, 5) + String(el.value).padStart(2, '0'); render(); }
  if(d.actChange === 'calYear'){ S.calMonth = el.value + S.calMonth.slice(4); render(); }
});
document.addEventListener('toggle', e => { const d = e.target; if(d.matches && d.matches('details[data-exp]')) S.expOpen[d.dataset.exp] = d.open; }, true);
const isDateFilter = (el) => el && el.type === 'date' && el.dataset && (el.dataset.period || el.dataset.auditF);
async function applyDateField(el, focusId){
  const d = el.dataset, store = d.period ? S.period : S.auditF, key = d.period || d.auditF;
  delete el.dataset.typing;
  if(el.value && +el.value.slice(0, 4) < 1900){ el.value = store[key]; return; }
  if(store[key] === el.value) return;
  store[key] = el.value;
  if(!d.period){ S.auditPage = 1; await loadCache('audit'); }
  render();
  const n = focusId && document.getElementById(focusId); if(n) n.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => {
  if(!isDateFilter(e.target)) return;
  if(e.key === 'Enter'){ e.preventDefault(); applyDateField(e.target, e.target.id); }
  else if(e.key !== 'Tab' && e.key !== 'Escape') e.target.dataset.typing = '1';
});
document.addEventListener('pointerdown', e => { if(isDateFilter(e.target)) delete e.target.dataset.typing; }, true);
document.addEventListener('focusout', e => {
  const el = e.target; if(!isDateFilter(el) || !el.dataset.typing) return;
  delete el.dataset.typing;
  const next = e.relatedTarget && e.relatedTarget.id;
  setTimeout(() => { if(el.isConnected) applyDateField(el, next); }, 0);
});
function fillLazy(sel){
  if(!sel || sel.dataset.lazy !== '1') return;
  sel.dataset.lazy = '0';
  const name = sel.dataset.cell, cur = sel.value;
  const opts = uniqSorted(rows().map(r => val(r, name)));
  const list = (cur && !opts.includes(cur)) ? [cur, ...opts] : opts;
  sel.innerHTML = (cur ? '' : '<option value="">—</option>') + list.map(o => `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(o)}</option>`).join('') + '<option value="__new__">➕ قيمة جديدة…</option>';
  sel.value = cur;
}
['mousedown', 'focusin', 'keydown'].forEach(ev => document.addEventListener(ev, e => {
  const sel = e.target.closest && e.target.closest('select[data-lazy="1"]');
  if(sel) fillLazy(sel);
}));
document.addEventListener('focusin', e => {
  const inp = e.target;
  if(!inp.classList || !inp.classList.contains('cell-combo') || inp.dataset.bound || inp.readOnly) return;
  inp.dataset.bound = '1';
  const name = inp.dataset.fieldName;
  attachCombo(inp, () => optsFor(name), v => {
    if(v === (inp.dataset.committed || inp.defaultValue)) return;
    inp.dataset.committed = v;
    updateField(inp.dataset.id, name, v);
  }, true, K(name));
  inp.dispatchEvent(new FocusEvent('focus'));
  hideTip();
});

let measureCtx = null;
function textWidth(text, el){
  if(!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  const cs = getComputedStyle(el); measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  return measureCtx.measureText(text).width;
}
function tipText(el){
  if(el.tagName === 'SELECT'){ const o = el.options[el.selectedIndex], txt = o ? o.text.trim() : ''; return (txt && textWidth(txt, el) > el.clientWidth - 28) ? txt : ''; }
  if(el.tagName === 'INPUT'){ const txt = (el.value || '').trim(); return (txt && (el.scrollWidth > el.clientWidth || textWidth(txt, el) > el.clientWidth - 14)) ? txt : ''; }
  const txt = (el.textContent || '').trim(); return (txt && el.scrollWidth > el.clientWidth + 1) ? txt : '';
}
function showTip(el){
  const txt = tipText(el), tip = document.getElementById('notesTip');
  if(!txt || !tip) return;
  tip.textContent = txt; tip.classList.add('show');
  const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
  let top = r.top - t.height - 10; if(top < 8) top = r.bottom + 10;
  tip.style.top = top + 'px';
  tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - t.width / 2, window.innerWidth - t.width - 8)) + 'px';
}
function hideTip(){ const tip = document.getElementById('notesTip'); if(tip) tip.classList.remove('show'); }
const TIP_SEL = '.tbl-wrap .cell-notes, .tbl-wrap .clip, .tbl-wrap .cell-sel';
document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest(TIP_SEL); if(el && !el.classList.contains('combo-open')) showTip(el); });
document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest(TIP_SEL); if(el && !el.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('mousedown', hideTip);
document.addEventListener('focusin', e => { if(e.target.classList && (e.target.classList.contains('cell-notes') || e.target.classList.contains('cell-combo'))) hideTip(); });

document.addEventListener('submit', async e => {
  if(e.target.id !== 'userForm') return;
  e.preventDefault();
  const f = e.target, msg = document.getElementById('userMsg');
  const email = f.email.value.trim(), pass = f.pass.value;
  if(!/^\S+@\S+\.\S+$/.test(email)){ msg.className = 'form-msg'; msg.textContent = 'اكتب بريدًا إلكترونيًا صحيحًا.'; return; }
  if(pass.length < 8){ msg.className = 'form-msg'; msg.textContent = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'; return; }
  const { error } = await Store.userCreate({ email, password: pass, fullName: f.name.value.trim(), role: f.role.value });
  if(error){ msg.className = 'form-msg'; msg.textContent = error.message || 'تعذّر الإضافة'; return; }
  await loadCache('users'); render(); showToast(`تمت إضافة ${esc(email)}`);
});

let realtimeOk = false, wasDown = false, pendingChanges = [], changeTimer = null;
function boldChanged(ids){
  S.justChanged = { ids: new Set(ids), until: Date.now() + 5000 };
  render();
  setTimeout(() => { if(Date.now() >= S.justChanged.until) render(); }, 5050);
}
function noteColleagueChange(row){
  if(!row || !row.actor_email || row.field === 'مرفق') return;
  if(row.actor_email.toLowerCase() === (S.me.email || '').toLowerCase()) return;
  pendingChanges.push(row);
  clearTimeout(changeTimer); changeTimer = setTimeout(flushChanges, 2500);
}
function flushChanges(){
  const list = pendingChanges; pendingChanges = [];
  const byActor = {};
  list.forEach(ev => {
    const k = ev.actor_email.toLowerCase();
    byActor[k] = byActor[k] || { ids: new Set(), actions: {} };
    const rid = ev.payment_id || ev.record_id; if(rid) byActor[k].ids.add(rid);
    byActor[k].actions[ev.action] = (byActor[k].actions[ev.action] || 0) + 1;
  });
  const parts = Object.keys(byActor).map(who => {
    const a = byActor[who], name = userName(who) !== '—' ? userName(who) : (who.split('@')[0] || 'زميل');
    const n = a.ids.size || Object.values(a.actions).reduce((x, y) => x + y, 0);
    return `<span class="who">${avatarHTML(who, 'av-sm', name)}<b>${esc(name)}</b></span>: ${Object.keys(a.actions).map(k => ACT_LABEL[k] || k).join(' و')} <b>${n}</b> ${n === 1 ? 'عملية' : 'عمليات'}`;
  });
  if(parts.length) showToast(parts.join(' · '), 5000);
  const ids = []; Object.values(byActor).forEach(a => a.ids.forEach(id => ids.push(id)));
  boldChanged(ids);
}
function simulateColleague(){
  if(!S.loggedIn || !DEMO) return;
  const { rec, email } = Store.colleagueAdds(S.mode);
  rows().push(rec);
  noteColleagueChange({ actor_email: email, action: 'insert', record_id: rec._id });
}
function upsertLocal(row){
  const rec = Store.rowToRecord(S.mode, row), i = rows().findIndex(r => r._id === rec._id);
  if(i === -1){
    rows().push(rec);
    const m = S.mode; Store.payList(m, rec._id).then(list => { if(list.length && S.mode === m){ setPays(rec, list); refreshFromRealtime(); } }).catch(() => {});
    return true;
  }
  const old = rows()[i];
  setPays(rec, old._pays);
  if(Object.keys(rec).every(k => rec[k] === old[k])) return false;
  rec._custom = old._custom; S.data[S.mode][i] = rec; return true;
}
function removeLocal(id){ const n = rows().length; S.data[S.mode] = rows().filter(r => r._id !== id); return rows().length !== n; }
const later = {};
const laterLoad = (name) => { if(S.screen !== name) return; clearTimeout(later[name]); later[name] = setTimeout(async () => { const m = S.mode; await loadCache(name); if(S.screen === name && S.mode === m) render(); }, 400); };
let pollTimer = null, peopleTimer = null, photoTimer = null;
function startLive(){
  if(DEMO){ clearTimeout(startLive.t); startLive.t = setTimeout(simulateColleague, 25000); return; }
  realtimeOk = false; wasDown = false;
  Store.subscribe(S.mode, {
    row(type, n, o){
      let changed = false;
      if(type === 'INSERT'){ if(!n.deleted_at) changed = upsertLocal(n); }
      else if(type === 'UPDATE') changed = n.deleted_at ? removeLocal(n.id) : upsertLocal(n);
      else if(type === 'DELETE') changed = removeLocal(o.id);
      if(changed) refreshFromRealtime();
      if(type !== 'INSERT') laterLoad('trash');
    },
    async settings(){
      const y = S.year;
      S.settings[S.mode] = await Store.loadSettings(S.mode);
      if(S.mode === 'maint' && S.settings[S.mode].activeYear !== y) S.quarters = [];
      refreshFromRealtime();
    },
    att(type, row){
      const id = row && row[F().idCol];
      if(!id){ syncChanges().catch(() => {}); if(S.attOpen && document.getElementById('attList')) S.attOpen.refresh(); return; }
      const d = type === 'INSERT' ? 1 : type === 'DELETE' ? -1 : 0;
      S.attCount[S.mode][id] = Math.max(0, (S.attCount[S.mode][id] || 0) + d);
      refreshFromRealtime();
      if(S.attOpen && S.attOpen.id === id && document.getElementById('attList')) S.attOpen.refresh();
    },
    log(row){ noteColleagueChange(row); laterLoad('audit'); },
    async pay(recordId, payId){
      const r = recordId ? findRec(recordId) : rows().find(x => paysOf(x).some(p => String(p.id) === String(payId)));
      if(!r) return;
      setPays(r, await Store.payList(S.mode, r._id)); refreshFromRealtime();
      if(S.paysOpen && S.paysOpen.id === r._id && S.paysOpen.box.isConnected) S.paysOpen.redraw();
    },
    profile(type, n, o){
      const row = n || o || {};
      if(row.id === S.me.id && type === 'UPDATE' && n.role !== S.me.role){ showToast('تغيّرت صلاحيتك — يُعاد تحميل اللوحة'); setTimeout(() => location.reload(), 1500); return; }
      if(row.id === S.me.id && type === 'DELETE'){ location.reload(); return; }
      clearTimeout(peopleTimer); peopleTimer = setTimeout(() => refreshPeople().catch(() => {}), 300);
      laterLoad('users');
    },
    admins(uid){ if(uid === S.me.id){ showToast('تغيّرت صلاحيتك — يُعاد تحميل اللوحة'); setTimeout(() => location.reload(), 1500); } },
    status(on){
      realtimeOk = on; S.live = on; if(S.loggedIn) refreshFromRealtime();
      if(on && wasDown){ wasDown = false; syncChanges().catch(() => {}); refreshPeople().catch(() => {}); }
      if(!on) wasDown = true;
    }
  });
  if(!photoTimer) photoTimer = setInterval(() => { if(S.loggedIn) refreshPeople().catch(() => {}); }, 45 * 60 * 1000);
  if(!pollTimer) pollTimer = setInterval(() => {
    if(realtimeOk || !S.loggedIn || document.hidden) return;
    syncChanges().catch(() => {});
    if(NEEDS_CACHE.includes(S.screen)) laterLoad(S.screen);
  }, 25000);
}

document.getElementById('simColleague').onclick = simulateColleague;
document.getElementById('clientToggle').onclick = function(){
  const body = document.getElementById('clientBody'), open = body.hidden;
  body.hidden = !open; this.setAttribute('aria-expanded', open);
  this.textContent = open ? 'إخفاء' : 'عرض العميل';
};

function showLogin(which){
  document.documentElement.removeAttribute('data-boot');
  try{ sessionStorage.removeItem(ME_KEY); }catch(e){}
  document.getElementById('app').hidden = true;
  document.getElementById('login').hidden = false;
  ['login', 'reset', 'newPass'].forEach(k => document.getElementById(k + 'Form').hidden = k !== which);
  document.getElementById('loginTitle').textContent = which === 'login' ? 'تسجيل الدخول' : which === 'reset' ? 'استرجاع كلمة المرور' : 'كلمة مرور جديدة';
  syncLogin();
}
function syncLogin(){
  document.documentElement.dataset.mode = S.mode; document.documentElement.dataset.theme = S.theme;
  document.querySelectorAll('.seg-opt[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
  document.querySelectorAll('[data-role]').forEach(b => b.classList.toggle('on', b.dataset.role === S.me.role));
  document.querySelectorAll('[data-theme-set]').forEach(b => b.classList.toggle('on', b.dataset.themeSet === S.theme));
}
const ME_KEY = 'nukhbawi_me';
function saveMe(){ try{ sessionStorage.setItem(ME_KEY, JSON.stringify({ me: S.me, profiles: S.profiles, avatars: S.avatars })); }catch(e){} }
async function enterApp(){
  const meP = Store.loadMe(S.mode), profP = Store.profiles();
  let known = null; try{ known = JSON.parse(sessionStorage.getItem(ME_KEY) || 'null'); }catch(e){}
  if(known && known.me){ S.me = known.me; S.profiles = known.profiles || []; S.avatars = known.avatars || {}; }
  else { S.me = await meP; S.profiles = await profP; S.avatars = await Store.avatarUrls(S.profiles); }
  S.meBy[S.mode] = S.me;
  S.loggedIn = true;
  await openDashboard();
  performance.mark('app-ready');
  if(known && known.me){
    const me = await meP, profiles = await profP;
    if(me.id !== known.me.id){ try{ sessionStorage.removeItem(ME_KEY); }catch(e){} location.reload(); return; }
    S.meBy[PAGE_MODE] = me; if(S.mode === PAGE_MODE) S.me = me;
    S.profiles = profiles; S.avatars = await Store.avatarUrls(profiles); render();
  }
  saveMe();
}
async function openDashboard(){
  const m = S.mode;
  if(S.meBy[m]) S.me = S.meBy[m];
  else { S.me = Object.assign({}, S.me, { maintAdmin: false }); S.meBy[m] = S.me = await Store.loadMe(m); }
  let fresh = false;
  if(!S.loaded[m]){
    const copy = window.AppCache ? await AppCache.get(cacheKey(), CACHE_VERSION) : null;
    if(copy && Array.isArray(copy.records)){
      S.data[m] = copy.records; S.attCount[m] = copy.attCount || {};
      S.settings[m] = Object.assign({ activeYear: '2026', startedYears: [], hiddenValues: [] }, copy.settings || {});
      S.loaded[m] = true;
    } else { await reloadMode(); fresh = true; }
  }
  if(S.mode !== m) return;
  pickYear();
  try{ S.screen = sessionStorage.getItem(screenKey()) || 'overview'; }catch(e){ S.screen = 'overview'; }
  if(!SCREENS[S.screen]) S.screen = 'overview';
  document.getElementById('login').hidden = true;
  document.getElementById('app').hidden = false;
  document.documentElement.removeAttribute('data-boot');
  render(); screenEnter(); window.scrollTo(0, 0);
  startLive();
  if(NEEDS_CACHE.includes(S.screen)){ await loadCache(S.screen); if(S.mode === m) render(); }
  if(fresh) saveLocalCopy(); else (S.syncAt[m] ? syncChanges() : refreshInBackground()).catch(() => {});
}
const setMsg = (id, t, ok) => { const el = document.getElementById(id); el.className = 'form-msg' + (ok ? ' ok' : ''); el.textContent = t; };
document.getElementById('loginForm').onsubmit = async (e) => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim(), pass = document.getElementById('loginPass').value;
  if(!email || !pass) return setMsg('loginMsg', 'أدخل البريد وكلمة المرور');
  const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
  const { error } = await Store.signIn(email, pass);
  btn.disabled = false;
  if(error) return setMsg('loginMsg', 'تعذّر تسجيل الدخول — تحقّق من البريد وكلمة المرور');
  setMsg('loginMsg', '');
  if(!DEMO){ location.reload(); return; }
  enterApp();
};
document.getElementById('forgotBtn').onclick = () => { document.getElementById('resetEmail').value = document.getElementById('loginEmail').value.trim(); setMsg('resetMsg', ''); showLogin('reset'); document.getElementById('resetEmail').focus(); };
document.getElementById('resetBack').onclick = () => showLogin('login');
document.getElementById('resetForm').onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  if(btn.disabled) return;
  const email = document.getElementById('resetEmail').value.trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg('resetMsg', 'أدخل بريدًا إلكترونيًا صحيحًا');
  btn.disabled = true; setMsg('resetMsg', 'جارِ الإرسال…', true);
  const { error } = await Store.sendReset(email);
  if(error && /rate|limit|seconds/i.test(error.message || '')) setMsg('resetMsg', 'طلبات كثيرة خلال وقت قصير — انتظر قليلًا ثم حاول مجددًا');
  else setMsg('resetMsg', 'إذا كان البريد مسجّلًا لدينا فسيصلك رابط الاسترجاع خلال دقائق. تحقّق من البريد غير المرغوب أيضًا.', true);
  if(DEMO) document.getElementById('openNewPass').hidden = false;
  let left = 60; const label = btn.textContent;
  const t = setInterval(() => { btn.textContent = `إعادة الإرسال بعد ${left--} ث`; if(left < 0){ clearInterval(t); btn.textContent = label; btn.disabled = false; } }, 1000);
};
document.getElementById('openNewPass').onclick = () => showLogin('newPass');
document.getElementById('newPassForm').onsubmit = async (e) => {
  e.preventDefault();
  const a = document.getElementById('newPass1').value, b = document.getElementById('newPass2').value, btn = e.target.querySelector('button[type=submit]');
  if(a.length < 8) return setMsg('newPassMsg', 'كلمة المرور 8 أحرف على الأقل');
  if(a !== b) return setMsg('newPassMsg', 'كلمتا المرور غير متطابقتين');
  btn.disabled = true; setMsg('newPassMsg', 'جارِ الحفظ…', true);
  const { error } = await Store.setNewPassword(a);
  if(error){
    btn.disabled = false;
    return setMsg('newPassMsg', /different|same/i.test(error.message || '') ? 'اختر كلمة مرور مختلفة عن السابقة' : 'تعذّر الحفظ — اطلب رابطًا جديدًا وحاول مرة أخرى');
  }
  setMsg('newPassMsg', 'تم تغيير كلمة المرور ✓', true);
  if(!DEMO){ setTimeout(() => location.reload(), 900); return; }
  enterApp();
};

(async function boot(){
  document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon, 22); });
  try{ S.theme = localStorage.getItem('nukhbawi_theme') === 'dark' ? 'dark' : 'light'; }catch(e){}
  try{ S.sideMini = localStorage.getItem('nukhbawi_side_mini') === '1'; }catch(e){}
  applySide();
  document.getElementById('client').hidden = !DEMO;
  document.getElementById('demoNote').hidden = !DEMO;
  syncLogin();
  if(!DEMO){
    const hash = new URLSearchParams(location.hash.slice(1));
    const recovery = hash.get('type') === 'recovery', recoveryError = hash.get('error_code') || hash.get('error');
    const clearHash = () => history.replaceState(null, '', location.pathname + location.search);
    await loadScript('vendor/supabase-js-2.45.0/supabase.js');
    const session = await Store.init();
    if(recoveryError){ clearHash(); showLogin('reset'); setMsg('resetMsg', 'رابط الاسترجاع منتهي الصلاحية أو استُخدم من قبل — اطلب رابطًا جديدًا.'); return; }
    if(recovery){ clearHash(); if(!session){ showLogin('reset'); setMsg('resetMsg', 'تعذّر التحقق من الرابط — اطلب رابطًا جديدًا.'); return; } showLogin('newPass'); return; }
    if(!session){ try{ window.AppCache && AppCache.clearAll(); }catch(e){} showLogin('login'); return; }
    Store.onAuthChange(event => {
      if(S.signingOut) return;
      if(event === 'SIGNED_OUT' || event === 'TOKEN_REFRESH_FAILED'){
        try{ window.AppCache && AppCache.clearAll(); }catch(e){}
        showToast('انتهت الجلسة — أعد تسجيل الدخول'); setTimeout(() => location.reload(), 1800);
      }
    });
    enterApp(); return;
  }
  if(await Store.init()){ enterApp(); return; }
  showLogin('login');
})();
