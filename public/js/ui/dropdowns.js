let comboState = null;
const comboPanel = () => document.getElementById('comboPanel');

function closeCombo(commit){
  if(!comboState) return;
  const st = comboState;
  comboState = null;
  comboPanel().hidden = true;
  comboPanel().innerHTML = '';
  st.input.classList.remove('combo-open');
  if(commit) st.commit(st.input.value.trim());
  else st.restore();
}

function usageMap(field){
  const m = Object.create(null);
  rows().forEach(r => { const k = r[field] || ''; m[k] = (m[k] || 0) + 1; });
  return m;
}

function comboRender(){
  if(!comboState) return;
  const st = comboState, panel = comboPanel();
  const q = st.query.trim().toLowerCase();
  const list = q ? st.options.filter(o => o.toLowerCase().includes(q)) : st.options.slice();
  st.shown = list;
  if(st.active >= list.length) st.active = list.length - 1;
  if(st.active < 0 && list.length) st.active = 0;
  const canAddNew = (typeof st.allowNew === 'function') ? st.allowNew() : (st.allowNew !== false);
  const isNew = q && canAddNew && !st.options.some(o => o.toLowerCase() === q);
  const use = st.field ? usageMap(st.field) : null;
  panel.innerHTML =
    list.map((o, i) => {
      const n = (use && !st.placeholders.includes(o)) ? (use[o] || 0) : null;
      const badge = n === null ? ''
        : n > 0 ? `<span class="combo-count">${n}</span>`
        : (S.me.role !== 'viewer' ? `<button type="button" class="combo-del" data-del="${i}" title="غير مستخدمة في أي عملية — احذفها من القائمة" aria-label="احذف ${esc(o)} من القائمة">${icon('trash', 14)}</button>` : '');
      return `<div class="combo-opt${i === st.active ? ' active' : ''}" data-i="${i}" role="option">${badge}<span class="combo-txt">${esc(o)}</span></div>`;
    }).join('') +
    (isNew ? `<div class="combo-opt combo-new" data-new="1" role="option">➕ إضافة «${esc(st.query.trim())}» كقيمة جديدة</div>` : '') +
    (!list.length && !isNew ? `<div class="combo-empty">لا نتائج</div>` : '');
  panel.querySelectorAll('.combo-del').forEach(btn => {
    btn.addEventListener('mousedown', ev => {
      ev.preventDefault(); ev.stopPropagation();
      const v = st.shown[+btn.dataset.del];
      if(!confirm('حذف «' + v + '» من قائمة ' + st.field + '؟')) return;
      hideListValue(st.field, v);
      st.options = st.options.filter(o => o !== v);
      comboRender();
      showToast('حُذفت «' + esc(v) + '» من قائمة ' + st.field);
    });
  });
  panel.querySelectorAll('.combo-opt').forEach(el => {
    el.addEventListener('mousedown', ev => {
      ev.preventDefault();
      st.input.value = el.dataset.new ? st.query.trim() : st.shown[+el.dataset.i];
      closeCombo(true);
    });
  });
  const act = panel.querySelector('.combo-opt.active');
  if(act && act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
}

function positionCombo(input){
  const panel = comboPanel(), r = input.getBoundingClientRect();
  panel.style.minWidth = Math.max(r.width, 170) + 'px';
  panel.hidden = false;
  const h = panel.offsetHeight;
  let top = r.bottom + 4;
  if(top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
  panel.style.top = top + 'px';
  panel.style.left = Math.max(8, Math.min(r.left, window.innerWidth - panel.offsetWidth - 8)) + 'px';
}

function openCombo(input, getOptions, commit, restore, allowNew, field, placeholders){
  if(comboState && comboState.input === input) return;
  closeCombo(false);
  comboState = { input, options: getOptions(), commit, restore,
    field: (typeof field === 'function' ? field() : field) || null,
    placeholders: (typeof placeholders === 'function' ? placeholders() : placeholders) || [],
    active: -1, shown: [], query: '', allowNew: allowNew === undefined ? true : allowNew };
  input.classList.add('combo-open');
  if(input.select) input.select();
  comboRender();
  positionCombo(input);
}

function attachCombo(input, getOptions, commit, allowNew, field, placeholders){
  const restore = () => { input.value = input.dataset.prev || ''; };
  const open = () => openCombo(input, getOptions, v => { input.dataset.prev = v; commit(v); }, restore, allowNew, field, placeholders);
  input.addEventListener('focus', open);
  input.addEventListener('mousedown', () => setTimeout(open, 0));
  input.addEventListener('input', () => {
    if(!comboState || comboState.input !== input) open();
    if(!comboState) return;
    comboState.query = input.value; comboState.active = 0;
    comboRender(); positionCombo(input);
  });
  input.addEventListener('keydown', e => {
    if(!comboState || comboState.input !== input){ if(e.key === 'ArrowDown') open(); return; }
    const st = comboState;
    if(e.key === 'ArrowDown'){ e.preventDefault(); st.active = Math.min(st.active + 1, st.shown.length - 1); comboRender(); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); st.active = Math.max(st.active - 1, 0); comboRender(); }
    else if(e.key === 'Enter'){ e.preventDefault(); if(st.active >= 0 && st.shown[st.active]) input.value = st.shown[st.active]; closeCombo(true); }
    else if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); closeCombo(false); input.blur(); }
  });
  input.addEventListener('blur', () => { setTimeout(() => { if(comboState && comboState.input === input) closeCombo(true); }, 120); });
}
window.addEventListener('scroll', e => {
  if(!comboState) return;
  if(e.target === comboPanel() || (e.target.contains && comboPanel().contains(e.target))) return;
  const r = comboState.input.getBoundingClientRect();
  if(r.bottom < 0 || r.top > window.innerHeight) closeCombo(false); else positionCombo(comboState.input);
}, true);
window.addEventListener('resize', () => { if(comboState) positionCombo(comboState.input); });

function enhanceSelect(sel){
  if(!sel || sel.dataset.combo) return;
  sel.dataset.combo = '1';
  const wrap = document.createElement('span');
  wrap.className = 'combo-wrap';
  sel.parentNode.insertBefore(wrap, sel);
  wrap.appendChild(sel);
  const inp = document.createElement('input');
  inp.type = 'text'; inp.className = 'combo-input'; inp.autocomplete = 'off';
  inp.placeholder = 'اكتب للبحث أو اضغط للاختيار';
  inp.setAttribute('aria-label', sel.getAttribute('aria-label') || (sel.closest('label') && sel.closest('label').firstElementChild ? sel.closest('label').firstElementChild.textContent.trim() : ''));
  wrap.appendChild(inp);
  sel.classList.add('combo-hidden');
  sel.tabIndex = -1;
  const opts = () => [...sel.options].filter(o => o.value !== '__new__').map(o => o.textContent);
  const allowsNew = () => [...sel.options].some(o => o.value === '__new__');
  const label = () => { const o = sel.options[sel.selectedIndex]; return o ? o.textContent : ''; };
  sel._comboSync = () => { inp.value = label(); inp.dataset.prev = inp.value; };
  sel._comboSync();
  attachCombo(inp, opts, v => {
    const hit = [...sel.options].find(o => o.textContent === v && o.value !== '__new__');
    if(hit) sel.value = hit.value;
    else if(v && allowsNew()){
      const o = document.createElement('option'); o.value = v; o.textContent = v; o.selected = true;
      sel.insertBefore(o, sel.firstChild); sel.value = v;
    }
    else if(!v) sel.selectedIndex = 0;
    else { sel._comboSync(); return; }
    sel._comboSync();
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }, allowsNew, () => sel.dataset.field || null,
     () => [...sel.options].filter(o => o.value === '' || o.value === 'all').map(o => o.textContent));
}
function enhanceAll(root){
  if(S.mode !== 'maint') return;
  (root || document).querySelectorAll('select[data-field]').forEach(enhanceSelect);
}

let selState = null;
function selPopEl(){
  let p = document.getElementById('selPop');
  if(!p){ p = document.createElement('div'); p.id = 'selPop'; p.className = 'selpop'; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'اختيار من القائمة'); document.body.appendChild(p); }
  return p;
}
function closeSelPop(focusBack){
  if(!selState) return;
  const sel = selLive();
  selState = null;
  const p = selPopEl(); p.hidden = true; p.innerHTML = '';
  if(focusBack && sel && !isTouchUI()) sel.focus({ preventScroll: true });
}
function selLive(){
  const st = selState; if(!st) return null;
  if(st.sel.isConnected) return st.sel;
  const k = st.key, q = k.id ? '#' + CSS.escape(k.id)
    : k.cell ? `select[data-cell="${k.cell}"][data-id="${CSS.escape(k.rid || '')}"]`
    : k.f ? `select[data-f="${k.f}"]`
    : k.ac ? `select[data-act-change="${k.ac}"]${k.rid ? `[data-id="${CSS.escape(k.rid)}"]` : ''}` : null;
  const found = q ? [...document.querySelectorAll(q)].find(x => x.offsetParent) : null;
  if(found) st.sel = found;
  return found || null;
}
function selDraw(){
  const st = selState; if(!st) return;
  const q = st.q.trim().toLowerCase();
  st.shown = q ? st.opts.filter(o => o.t.toLowerCase().includes(q)) : st.opts;
  if(st.active >= st.shown.length) st.active = st.shown.length - 1;
  if(st.active < 0 && st.shown.length) st.active = 0;
  const list = selPopEl().querySelector('.selpop-list');
  list.innerHTML = st.shown.map((o, i) => `<button type="button" class="selpop-opt${i === st.active ? ' active' : ''}${o.v === st.cur ? ' cur' : ''}" role="option" aria-selected="${o.v === st.cur}" data-i="${i}">${esc(o.t)}</button>`).join('')
    || '<div class="selpop-empty">لا نتائج</div>';
  const a = list.querySelector('.selpop-opt.active'); if(a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
}
function selChoose(i){
  const st = selState, o = st && st.shown[i], sel = selLive();
  if(!o || !sel) return closeSelPop(false);
  closeSelPop(true);
  if(sel.value === o.v) return;
  sel.value = o.v;
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}
function openSelPop(sel, typed){
  if(!sel || sel.disabled || sel.classList.contains('combo-hidden')) return;
  if(typeof fillLazy === 'function') fillLazy(sel);
  closeCombo(false); closeSelPop(false);
  if(typeof hideTip === 'function') hideTip();
  const d = sel.dataset, opts = [...sel.options].filter(o => !o.disabled).map(o => ({ v: o.value, t: o.textContent.trim() || '—' }));
  selState = { sel, opts, shown: opts, q: typed || '', cur: sel.value, active: Math.max(0, opts.findIndex(o => o.v === sel.value)),
    key: { id: sel.id, cell: d.cell, rid: d.id, f: d.f, ac: d.actChange } };
  const p = selPopEl();
  p.innerHTML = `<input type="search" class="selpop-q" placeholder="بحث" aria-label="بحث في القائمة" autocomplete="off"><div class="selpop-list" role="listbox"></div>`;
  p.hidden = false;
  const inp = p.querySelector('.selpop-q'); inp.value = selState.q;
  selDraw();
  if(window.innerWidth >= 900){
    const r = sel.getBoundingClientRect();
    p.style.width = Math.min(360, Math.max(r.width, 200)) + 'px';
    let top = r.bottom + 4; if(top + p.offsetHeight > window.innerHeight - 8) top = Math.max(8, r.top - p.offsetHeight - 4);
    p.style.top = top + 'px';
    p.style.left = Math.max(8, Math.min(r.right - p.offsetWidth, window.innerWidth - p.offsetWidth - 8)) + 'px';
  } else { p.style.width = ''; p.style.top = ''; p.style.left = ''; }
  inp.focus({ preventScroll: true });
}
(function wireSelPop(){
  const isList = (el) => el && el.tagName === 'SELECT' && !el.classList.contains('combo-hidden') && !el.disabled;
  document.addEventListener('mousedown', e => {
    const p = document.getElementById('selPop');
    if(selState && p && !p.contains(e.target) && e.target !== selState.sel) closeSelPop(false);
    const sel = e.target.closest && e.target.closest('select');
    if(!isList(sel) || e.button !== 0) return;
    e.preventDefault();
    if(selState && selState.sel === sel) closeSelPop(true); else openSelPop(sel);
  }, true);
  let moved = false, tx = 0, ty = 0;
  document.addEventListener('touchstart', (e) => { moved = false; const t = e.touches[0]; if(t){ tx = t.clientX; ty = t.clientY; } }, { passive: true, capture: true });
  document.addEventListener('touchmove', (e) => { const t = e.touches[0]; if(!t || Math.abs(t.clientX - tx) > 10 || Math.abs(t.clientY - ty) > 10) moved = true; }, { passive: true, capture: true });
  document.addEventListener('touchend', e => {
    const sel = e.target.closest && e.target.closest('select');
    if(!isList(sel) || moved) return;
    e.preventDefault(); openSelPop(sel);
  }, { passive: false, capture: true });
  document.addEventListener('keydown', e => {
    const sel = e.target;
    if(isList(sel) && !e.ctrlKey && !e.metaKey && !e.altKey){
      const printable = e.key.length === 1 && e.key !== ' ';
      if(['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key) || printable){ e.preventDefault(); openSelPop(sel, printable ? e.key : ''); }
      return;
    }
    const p = document.getElementById('selPop');
    if(!selState || !p || !p.contains(e.target)) return;
    const st = selState;
    if(e.key === 'ArrowDown'){ e.preventDefault(); st.active = Math.min(st.active + 1, st.shown.length - 1); selDraw(); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); st.active = Math.max(st.active - 1, 0); selDraw(); }
    else if(e.key === 'Enter'){ e.preventDefault(); selChoose(st.active); }
    else if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); closeSelPop(true); }
    else if(e.key === 'Tab') closeSelPop(true);
  }, true);
  document.addEventListener('input', e => {
    if(!selState || !e.target.classList || !e.target.classList.contains('selpop-q')) return;
    selState.q = e.target.value; selState.active = 0; selDraw();
  });
  document.addEventListener('click', e => {
    const o = e.target.closest && e.target.closest('.selpop-opt');
    if(o && selState) selChoose(+o.dataset.i);
  });
  window.addEventListener('resize', () => closeSelPop(false));
})();
