let lastFocus = null;
function openModal({ title, body, foot, cls, onMount }){
  lastFocus = document.activeElement;
  closeCombo(false);
  const root = document.getElementById('modalRoot');
  const drawer = (cls || '').includes('drawer');
  root.innerHTML = `<div class="overlay ${drawer ? 'drawer-ov' : ''}" data-overlay>
    <div class="modal ${cls || ''}" role="dialog" aria-modal="true" aria-labelledby="mTitle">
      ${(cls || '').includes('sheet') ? '<div class="sheet-grab ph-only" aria-hidden="true"></div>' : ''}
      <div class="modal-h"><h2 id="mTitle">${title}</h2><button type="button" class="icon-btn" data-close aria-label="إغلاق">${icon('x')}</button></div>
      <div class="modal-b">${body}</div>
      ${foot ? `<div class="modal-f">${foot}</div>` : ''}
    </div></div>`;
  const ov = root.firstElementChild;
  ov.addEventListener('click', e => { if(e.target === ov || e.target.closest('[data-close]')) closeModal(); });
  enhanceAll(ov);
  if(onMount) onMount(ov);
  if(isTouchUI()){
    const box = ov.querySelector('.modal'), b = ov.querySelector('.modal-b');
    box.tabIndex = -1; box.focus({ preventScroll: true }); b.scrollTop = 0;
    return;
  }
  const first = ov.querySelector('.modal-b input:not([type=hidden]):not([readonly]), .modal-b select:not(.combo-hidden), .modal-b button') || ov.querySelector('[data-close]');
  if(first && !first.classList.contains('combo-input')) first.focus();
}
const isTouchUI = () => window.innerWidth < 900 || window.matchMedia('(pointer: coarse)').matches;
function closeModal(){
  closeCombo(false); closeSelPop(false);
  document.getElementById('modalRoot').innerHTML = '';
  if(lastFocus && document.body.contains(lastFocus) && !(isTouchUI() && lastFocus.matches('input, select, textarea'))) lastFocus.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => { if(e.key === 'Escape' && document.querySelector('[data-overlay]') && !comboState) closeModal(); });
const confirmBox = (title, html, okLabel, danger) => new Promise(res => {
  openModal({ title, body: html,
    foot: `<button type="button" class="btn btn-ghost" data-close>إلغاء</button><button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cOk">${okLabel}</button>`,
    onMount(ov){ ov.querySelector('#cOk').onclick = () => { closeModal(); res(true); }; ov.addEventListener('click', e => { if(e.target === ov || e.target.closest('[data-close]')) res(false); }); } });
});

function listSelect(name, opts, cur, field){
  const list = (cur && !opts.includes(cur)) ? [cur, ...opts] : opts;
  return `<select name="${name}" ${field ? `data-field="${esc(field)}"` : ''} data-newable="1" data-prev="${esc(cur || '')}">
    ${cur && !field ? '' : '<option value="">—</option>'}${list.map(o => `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(o)}</option>`).join('')}
    <option value="__new__">➕ قيمة جديدة…</option></select>`;
}
function mountPays(box, o){
  let editing = null;
  const draw = () => {
    const list = o.list().slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const paid = list.reduce((s, p) => s + (Number(p.amount) || 0), 0), total = o.total(), rest = total - paid;
    const st = o.status ? statusLabel(o.status()) : statusFrom(list.length, paid, total);
    const row = (p) => editing === p.id
      ? `<tr class="pay-edit"><td colspan="2"><div class="pay-inputs"><input type="date" data-pay-date value="${esc(p.date || TODAY)}" aria-label="تاريخ الدفعة">
            <input type="number" step="0.01" min="0" inputmode="decimal" data-pay-amt value="${p.amount}" placeholder="0.00" aria-label="مبلغ الدفعة"></div></td><td class="pay-acts">
          <button type="button" class="btn btn-primary btn-sm" data-pay="save" data-id="${esc(p.id)}">حفظ</button><button type="button" class="btn btn-ghost btn-sm" data-pay="cancel">إلغاء</button></td></tr>`
      : `<tr><td class="num">${esc(p.date || '—')}</td><td class="amt">${money(p.amount)}</td><td class="pay-acts">${o.canEdit ? `
          <button type="button" class="icon-btn" data-pay="edit" data-id="${esc(p.id)}" aria-label="تعديل الدفعة ${esc(payLine(p))}">${icon('edit', 16)}</button>
          <button type="button" class="icon-btn danger" data-pay="del" data-id="${esc(p.id)}" aria-label="حذف الدفعة ${esc(payLine(p))}">${icon('trash', 16)}</button>` : ''}</td></tr>`;
    box.innerHTML = `<div class="pays-h"><b>الدفعات</b><span class="pill ${statusCls(st)}">${st}</span></div>
      ${list.length ? `<table class="pays-tbl"><thead><tr><th>التاريخ</th><th>المبلغ</th><th><span class="sr-only">إجراءات</span></th></tr></thead>
        <tbody>${list.map(row).join('')}</tbody><tfoot><tr><th>الإجمالي</th><td class="amt">${money(paid)}</td><td></td></tr></tfoot></table>`
        : '<p class="hint">لا توجد دفعات بعد.</p>'}
      <div class="pays-sum"><span>المدفوع <b>${money(paid)}</b></span><span>المتبقي ${restSpan(rest)}</span></div>
      <p class="form-msg" data-pay-msg role="alert"></p>`;
  };
  const after = (ok) => { if(ok) editing = null; draw(); if(ok && o.onChange) o.onChange(); };
  if(o.canEdit) box.addEventListener('click', async e => {
    const b = e.target.closest('[data-pay]'); if(!b) return;
    const act = b.dataset.pay, p = o.list().find(x => String(x.id) === b.dataset.id);
    if(act === 'cancel'){ editing = null; return draw(); }
    if(act === 'edit'){ editing = p.id; draw(); const a = box.querySelector('[data-pay-amt]'); if(a) a.focus(); return; }
    if(act === 'del'){ if(!p || !confirm(`حذف الدفعة ${payLine(p)}؟`)) return; b.disabled = true; return after(await o.del(p.id)); }
    if(act === 'save'){
      const scope = b.closest('.pay-edit'), date = scope.querySelector('[data-pay-date]').value, amount = parseFloat(scope.querySelector('[data-pay-amt]').value), msg = box.querySelector('[data-pay-msg]');
      if(!date){ msg.textContent = 'اختر تاريخ الدفعة'; return; }
      if(!(amount > 0)){ msg.textContent = 'أدخل مبلغ الدفعة — رقم أكبر من 0'; return; }
      b.disabled = true; return after(await o.edit(p.id, { date, amount: Math.round(amount * 100) / 100 }));
    }
  });
  box.addEventListener('keydown', e => {
    if(e.key !== 'Enter' || !e.target.matches('[data-pay-date], [data-pay-amt]')) return;
    e.preventDefault(); const sv = box.querySelector('[data-pay="save"]'); if(sv) sv.click();
  });
  draw();
  if(o.rid) S.paysOpen = { id: o.rid, box, redraw(){ draw(); if(o.onChange) o.onChange(); } };
  return { draw };
}
function openQuickPay(id){
  const r = findRec(id); if(!r) return;
  if(!can.edit()) return showToast('صلاحيتك للاطّلاع فقط');
  openModal({ title: 'سداد',
    body: `<p class="note">${esc(val(r, 'vendor') || '—')} · المتبقي ${restSpan(remainingOf(r))}</p>
      <form id="qpForm" class="form-grid" novalidate>
        <label class="fld"><span>المبلغ ${SAR} <span class="req" aria-hidden="true">*</span></span><input type="number" step="0.01" min="0" inputmode="decimal" name="amount" placeholder="0.00" required></label>
        <label class="fld"><span>تاريخ السداد</span><input type="date" name="date" value="${TODAY}"></label>
      </form><p class="form-msg" id="qpMsg" role="alert"></p>`,
    foot: `<button type="button" class="btn btn-ghost" data-close>إلغاء</button><button type="button" class="btn btn-ghost qp-full" id="qpFull" ${remainingOf(r) > 0 ? '' : 'disabled'}>سداد كامل</button><button type="submit" form="qpForm" class="btn btn-primary" id="qpSave">حفظ</button>`,
    onMount(ov){
      const f = ov.querySelector('#qpForm'), msg = ov.querySelector('#qpMsg');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const amount = Math.round(parseFloat(f.amount.value) * 100) / 100, date = f.date.value || TODAY;
        if(!(amount > 0)){ msg.textContent = 'أدخل المبلغ — رقم أكبر من 0'; f.amount.focus(); return; }
        ov.querySelector('#qpSave').disabled = true;
        if(await payAdd(r, { date, amount })) closeModal(); else ov.querySelector('#qpSave').disabled = false;
      };
      const full = ov.querySelector('#qpFull');
      full.onclick = async () => {
        const amount = Math.round(remainingOf(r) * 100) / 100; if(!(amount > 0)) return;
        full.disabled = true;
        if(await payAdd(r, { date: f.date.value || TODAY, amount })) closeModal(); else full.disabled = false;
      };
    } });
}
function openPayments(id){
  const r = findRec(id); if(!r) return;
  const det = document.querySelector('[data-overlay] #detPays');
  if(det && S.paysOpen && S.paysOpen.id === id){ det.scrollIntoView({ block: 'nearest' }); det.classList.remove('flash'); void det.offsetWidth; det.classList.add('flash'); return; }
  openModal({ title: 'دفعات العملية',
    body: `<p class="note">${esc(val(r, 'vendor') || '—')} · ${esc(val(r, 'company') || '—')} · ${money(cost(r))}</p><div class="pays" id="payWin"></div>`,
    foot: '<button type="button" class="btn btn-primary" data-close>إغلاق</button>',
    onMount(ov){ mountPays(ov.querySelector('#payWin'), payOps(r)); } });
}
const payOps = (r) => ({ rid: r._id, list: () => paysOf(r), total: () => cost(r), status: () => val(r, 'status'), canEdit: can.edit(), edit: (id, p) => payEdit(r, id, p), del: (id) => payDel(r, id) });
function formTotal(form){
  const n = (k) => parseFloat(form[k].value) || 0;
  if(S.mode === 'proc') return n('amount');
  return (form.matAfter.value ? n('matAfter') : n('matBefore')) + (form.labAfter.value ? n('labAfter') : n('labBefore'));
}

function fieldsFor(r){
  const v = (n) => r ? esc(val(r, n)) : '';
  const opt = (list, cur, lf) => [...new Set([...list, cur].filter(x => x != null && x !== ''))].map(x => `<option value="${esc(x)}" ${x === cur ? 'selected' : ''}>${esc(lf ? lf(x) : x)}</option>`).join('');
  const sarLbl = (t) => `${t} ${SAR}`;
  if(S.mode === 'proc'){
    const req = !r ? ' <span class="req" aria-hidden="true">*</span>' : '';
    const dl = (id, list) => `<datalist id="${id}">${list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
    const company = r ? listSelect('company', uniqSorted(rows().map(x => val(x, 'company'))), val(r, 'company'))
                      : `<input type="text" name="company" list="dlCompany" placeholder="مثال: النخبوي للتجارة" required>`;
    const vendor = r ? listSelect('vendor', uniqSorted(rows().map(x => val(x, 'vendor'))), val(r, 'vendor'))
                     : `<input type="text" name="vendor" list="dlVendor" placeholder="اختر أو اكتب موردًا جديدًا">`;
    const cat = r ? listSelect('cat', uniqSorted(rows().map(x => val(x, 'cat'))), val(r, 'cat'))
                  : `<input type="text" name="cat" list="dlCat" placeholder="اختر أو اكتب فئة جديدة">`;
    return `
    <label class="fld"><span>التاريخ${req || (r ? ' <span class="req" aria-hidden="true">*</span>' : '')}</span><input type="date" name="date" value="${r ? v('date') : defaultDate()}" required></label>
    <label class="fld"><span>الشركة${req}</span>${company}</label>
    <label class="fld"><span>رقم الطلب${req}</span><input type="text" name="order" value="${v('order')}" placeholder="مثال: PO-1024"></label>
    <label class="fld"><span>المورد</span>${vendor}</label>
    <label class="fld"><span>الفئة</span>${cat}</label>
    <label class="fld"><span>${sarLbl('المبلغ')}${req}</span><input type="number" step="0.01" inputmode="decimal" name="amount" value="${r ? val(r, 'amount') : ''}" placeholder="0.00"></label>
    <label class="fld"><span>${sarLbl('التوفير')}</span><input type="number" step="0.01" inputmode="decimal" name="savings" value="${r ? val(r, 'savings') : ''}" placeholder="0.00"></label>
    <label class="fld"><span>طريقة الدفع</span><select name="method">${opt(optionList('method'), r ? val(r, 'method') : '')}</select></label>
    <label class="fld"><span>ملاحظات</span><input type="text" name="notes" value="${v('notes')}" placeholder="ملاحظات"></label>
    ${r ? '<div class="full pays" id="fPays"></div>' : ''}
    ${r ? '' : dl('dlCompany', companies()) + dl('dlVendor', uniqSorted(rows().map(x => val(x, 'vendor')))) + dl('dlCat', dataValues('cat'))}`;
  }
  const L = (name) => listSelect(name, optsFor(name), r ? (val(r, name) || '') : '', K(name));
  const mReq = !r ? ' <span class="req" aria-hidden="true">*</span>' : '';
  return `
    <label class="fld"><span>التاريخ${mReq}</span><input type="date" name="date" value="${r ? v('date') : defaultDate()}"></label>
    <label class="fld"><span>الشركة${mReq}</span>${L('company')}</label>
    <label class="fld"><span>رقم الطلب (PO)</span><input type="text" name="order" value="${v('order')}" placeholder="${r ? '' : 'مثال: PO-1042'}"></label>
    <label class="fld"><span>نوع الصيانة</span>${L('maint')}</label>
    <label class="fld"><span>نوع الخدمة</span>${L('service')}</label>
    <label class="fld"><span>البيان</span><input type="text" name="statement" value="${v('statement')}" placeholder="${r ? '' : 'وصف مختصر للعملية'}"></label>
    <label class="fld"><span>اسم المورد</span>${L('vendor')}</label>
    <label class="fld"><span>رقم الفاتورة</span><input type="text" name="invNo" value="${v('invNo')}" placeholder="${r ? '' : 'مثال: 125'}"></label>
    <label class="fld"><span>نوع الفاتورة</span>${L('invType')}</label>
    <label class="fld"><span>طريقة الدفع</span>${L('method')}</label>
    <div class="form-sec">المبالغ${mReq}${!r ? ' (مبلغ واحد على الأقل)' : ''} — التوفير يُحسب تلقائيًا: قبل − بعد</div>
    <label class="fld"><span>${sarLbl('مبلغ المواد قبل التوفير')}</span><input type="number" step="0.01" inputmode="decimal" name="matBefore" value="${r ? val(r, 'matBefore') : ''}" placeholder="0.00"></label>
    <label class="fld"><span>${sarLbl('مبلغ المواد بعد التوفير')}</span><input type="number" step="0.01" inputmode="decimal" name="matAfter" value="${r ? val(r, 'matAfter') : ''}" placeholder="0.00"></label>
    <label class="fld"><span>${sarLbl('شغل اليد قبل التوفير')}</span><input type="number" step="0.01" inputmode="decimal" name="labBefore" value="${r ? val(r, 'labBefore') : ''}" placeholder="0.00"></label>
    <label class="fld"><span>${sarLbl('شغل اليد بعد التوفير')}</span><input type="number" step="0.01" inputmode="decimal" name="labAfter" value="${r ? val(r, 'labAfter') : ''}" placeholder="0.00"></label>
    <label class="fld full"><span>ملاحظات</span><input type="text" name="notes" value="${v('notes')}" placeholder="ملاحظات"></label>
    ${r ? '<div class="full pays" id="fPays"></div>' : ''}`;
}
const defaultDate = () => TODAY.slice(0, 4) === S.year ? TODAY : `${S.year}-01-01`;
const NUM_NAMES = ['amount', 'savings', 'matBefore', 'matAfter', 'labBefore', 'labAfter'];
function readForm(form){
  const o = {};
  new FormData(form).forEach((v, name) => { if(K(name)) o[K(name)] = NUM_NAMES.includes(name) ? (parseFloat(v) || 0) : (v === '__new__' ? '' : String(v).trim()); });
  if(S.mode === 'maint') snapRow(o);
  return withDateParts(o, S.mode, S.year);
}
function calcText(form){
  if(S.mode !== 'maint') return '';
  const n = (k) => parseFloat(form[k].value) || 0;
  return `التوفير المحسوب: مواد ${fmt(n('matBefore') - n('matAfter'))} ريال · شغل يد ${fmt(n('labBefore') - n('labAfter'))} ريال · الإجمالي بعد التوفير ${fmt(n('matAfter') + n('labAfter'))} ريال`;
}
function wireNewValue(root){
  root.querySelectorAll('select[data-newable]:not([data-field])').forEach(el => {
    el.addEventListener('change', () => {
      if(el.value === '__new__'){
        const v = prompt('اكتب القيمة الجديدة:', '');
        if(v && v.trim()){
          const o = document.createElement('option'); o.value = v.trim(); o.textContent = v.trim(); o.selected = true;
          el.insertBefore(o, el.firstChild); el.value = v.trim();
        } else el.value = el.dataset.prev || '';
      }
      el.dataset.prev = el.value;
    });
  });
}
const ATT_ALLOWED_EXT = /\.(pdf|png|jpe?g|webp|gif|heic|heif|docx?|xlsx?)$/i;
function attReject(f){
  if(S.mode !== 'maint') return f.size > 10 * 1024 * 1024 ? `«${f.name}» حجمه ${(f.size / 1048576).toFixed(1)} ميجابايت والحد 10` : null;
  const nice = String(f.name || '').replace(/[\u0000-\u001F\u007F]/g, '').replace(/[‎‏‪-‮⁦-⁩]/g, '').trim().slice(0, 120) || 'ملف';
  if(f.size === 0) return `«${nice}» ملف فارغ`;
  if(f.size > 10 * 1024 * 1024) return `«${nice}» حجمه ${(f.size / 1048576).toFixed(1)} م.ب والحد 10`;
  const ext = (f.name.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0];
  if(!ATT_ALLOWED_EXT.test(ext) && !String(f.type || '').startsWith('image/')) return `«${nice}» نوع غير مدعوم — المسموح PDF وصور ومستندات Word/Excel`;
  return null;
}

function openRecordForm(id){
  const r = id ? findRec(id) : null;
  if(S.me.role === 'viewer') return showToast('صلاحيتك للاطّلاع فقط');
  if(!r && !can.add()) return showToast('هذه سنة مؤرشفة — اختر أحدث سنة للإضافة والتعديل');
  let files = [];
  const attBlock = r ? '' : `<div class="full">
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon('clip', 18)} إرفاق ملفات<input type="file" id="fFiles" multiple accept="${S.mode === 'maint' ? '.pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.doc,.docx,.xls,.xlsx,image/*,application/pdf' : '.pdf,image/*,.doc,.docx,.xls,.xlsx'}" hidden></label>
      <span class="hint">اختياري — ${S.mode === 'proc' ? 'فواتير أو مستندات' : 'الفاتورة أو أمر الشراء أو صورة العمل'} (حتى 10 ميجابايت للملف). تُرفع بعد حفظ العملية.</span></div>
    <div class="att-list" id="fFileList"></div></div>`;
  openModal({
    title: r ? 'تعديل العملية' : `إضافة ${M().noun} جديدة`,
    cls: r ? 'wide full' : 'drawer',
    body: `${!r && S.mode === 'maint' ? '<p class="note">المطلوب: التاريخ واسم الشركة ومبلغ واحد على الأقل — وباقي الحقول يمكن إكمالها لاحقًا بالضغط على العملية.</p>' : ''}
      <form class="form-grid" id="recForm" novalidate>${fieldsFor(r)}${attBlock}</form>`,
    foot: `<span class="calc" id="fCalc">${S.mode === 'maint' ? 'التوفير يُحسب تلقائيًا: قبل − بعد' : ''}</span><span class="form-msg" id="fErr" role="alert"></span><span class="spacer"></span>
      <button type="button" class="btn btn-ghost" data-close>إلغاء</button>
      <button type="submit" form="recForm" class="btn btn-primary" id="fSave">${r ? 'حفظ التعديلات' : 'حفظ العملية'}</button>`,
    onMount(ov){
      const form = ov.querySelector('#recForm'), calc = ov.querySelector('#fCalc'), err = ov.querySelector('#fErr'), save = ov.querySelector('#fSave');
      wireNewValue(form);
      const pays = r ? mountPays(form.querySelector('#fPays'), { list: () => paysOf(r), total: () => formTotal(form), status: () => val(r, 'status'), canEdit: false }) : null;
      const upd = (e) => {
        if(pays && (!e || ['amount', 'matBefore', 'matAfter', 'labBefore', 'labAfter'].includes(e.target.name))) pays.draw();
        if(S.mode === 'maint' && (!e || ['matBefore', 'matAfter', 'labBefore', 'labAfter'].includes(e.target.name))) calc.textContent = calcText(form);
        if(e && save.dataset.force){ delete save.dataset.force; err.textContent = ''; }
      };
      form.addEventListener('input', upd); form.addEventListener('change', upd);
      if(S.mode === 'maint') upd();
      const fi = ov.querySelector('#fFiles');
      const drawFiles = () => {
        ov.querySelector('#fFileList').innerHTML = files.map((f, i) => `<div class="att-row">${icon('file', 18)}<span class="grow">${esc(f.name)}</span><small>${(f.size / 1048576).toFixed(1)} م.ب</small>
          <button type="button" class="icon-btn danger" data-rm="${i}" aria-label="إزالة ${esc(f.name)}">${icon('x', 16)}</button></div>`).join('');
      };
      if(fi){
        fi.addEventListener('change', () => {
          const picked = [...fi.files], rejected = [];
          picked.forEach(f => { const why = attReject(f); if(why) rejected.push(why); else if(!files.some(x => x.name === f.name && x.size === f.size)) files.push(f); });
          if(rejected.length) err.textContent = S.mode === 'maint' ? rejected[0] : `تُجوهل ${rejected.length} ملف — الحد 10 ميجابايت للملف`;
          fi.value = ''; drawFiles();
        });
        ov.querySelector('#fFileList').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if(b && confirm(`إزالة الملف «${files[+b.dataset.rm].name}» من القائمة؟`)){ files.splice(+b.dataset.rm, 1); drawFiles(); } });
      }
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const o = readForm(form);
        if(!r) o[K('status')] = UNPAID;
        if(S.mode === 'proc' && !r && (!o[K('date')] || !o[K('company')] || !o[K('order')] || !(o[K('amount')] > 0))){
          err.textContent = 'الرجاء تعبئة الحقول المعلّمة بنجمة (*)'; return;
        }
        if(S.mode === 'proc' && r && !o[K('date')]){ showToast('التاريخ مطلوب'); return; }
        if(S.mode === 'maint' && !r){
          const oneAmount = ['matBefore', 'matAfter', 'labBefore', 'labAfter'].some(n => Number(o[K(n)]) > 0);
          if(!o[K('date')] || !o[K('company')] || !oneAmount){ err.textContent = 'الرجاء تعبئة الحقول المعلّمة بنجمة (*): التاريخ، الشركة، ومبلغ واحد على الأقل'; return; }
          const dup = !save.dataset.force && findDuplicate(o);
          if(dup){
            err.textContent = 'تبدو مكررة: عملية بنفس التاريخ والمورد' + (o['رقم الفاتورة'] ? ' ورقم الفاتورة' : ' والمبلغ') + ' موجودة أصلًا. اضغط «حفظ العملية» مرة أخرى للتأكيد.';
            save.dataset.force = '1'; return;
          }
        }
        save.disabled = true;
        const okDone = r ? await saveEdit(r, o) : await saveAdd(o, files);
        if(okDone) closeModal(); else save.disabled = false;
      });
    }
  });
}
async function saveAdd(o, files){
  const rec = await Store.insert(S.mode, o);
  if(!rec) return false;
  rec._custom = true;
  rows().push(rec);
  let attMsg = '';
  if(files.length){
    const { done, fail, lastErr } = await Store.attUpload(S.mode, rec._id, files);
    S.attCount[S.mode][rec._id] = done;
    attMsg = fail ? ` — رُفع ${done} من ${files.length} مرفق، وفشل ${fail}: ${lastErr}` : ` مع ${done} ${done === 1 ? 'مرفق' : 'مرفقات'}`;
  }
  render(); saveLocalCopy();
  showToast(`تمت إضافة العملية${attMsg}`);
  return true;
}
async function saveEdit(r, o){
  const snap = { ...r };
  const changed = Object.keys(o).filter(k => String(r[k] == null ? '' : r[k]) !== String(o[k] == null ? '' : o[k]));
  if(!changed.length){ showToast('لا توجد تغييرات'); return true; }
  const patch = {}; changed.forEach(k => patch[k] = o[k]);
  if(!(await Store.update(S.mode, r._id, patch))) return false;
  Object.assign(r, patch);
  if(paysOf(r).length) await syncStatus(r);
  render(); saveLocalCopy();
  toastUndo(`تم حفظ التعديلات (${changed.length})`, async () => {
    const back = {}; changed.forEach(k => back[k] = snap[k]);
    if(await Store.update(S.mode, r._id, back)){ Object.assign(r, back); if(paysOf(r).length) await syncStatus(r); render(); }
  });
  return true;
}

function openDetail(id){
  const r = findRec(id); if(!r) return;
  const item = (l, v, wide) => `<div class="${wide ? 'wide' : ''}"><dt>${l}</dt><dd>${v || '—'}</dd></div>`;
  const liveItem = (k, l, v) => `<div><dt>${l}</dt><dd data-live="${k}">${v}</dd></div>`;
  const maint = S.mode === 'maint';
  const fields = maint ? [
    item('التاريخ', dateCell(val(r, 'date'))), item('الشركة', esc(val(r, 'company'))), item('رقم الطلب', esc(val(r, 'order'))),
    item('اسم المورد', esc(val(r, 'vendor'))), item('نوع الخدمة', esc(val(r, 'service'))), item('نوع الصيانة', esc(val(r, 'maint'))),
    item('البيان', esc(val(r, 'statement')), true), item('رقم الفاتورة', esc(val(r, 'invNo'))), item('نوع الفاتورة', esc(val(r, 'invType'))),
    item('مبلغ المواد قبل التوفير', money(val(r, 'matBefore'))), item('مبلغ المواد بعد التوفير', money(val(r, 'matAfter'))),
    item('شغل اليد قبل التوفير', money(val(r, 'labBefore'))), item('شغل اليد بعد التوفير', money(val(r, 'labAfter'))),
    item('إجمالي توفير المواد', money(val(r, 'matBefore') - val(r, 'matAfter'))), item('إجمالي توفير شغل اليد', money(val(r, 'labBefore') - val(r, 'labAfter'))),
    item('الإجمالي بعد التوفير', money(cost(r))), liveItem('paid', 'المدفوع', money(paidOf(r))), liveItem('rest', 'المتبقي', remainingCell(r)),
    item('الشهر', monthName(r)), item('الربع', QUARTER_AR[quarterOf(r)]),
    item('أضيف بواسطة', esc(userName(val(r, 'by'))))
  ] : [
    item('التاريخ', dateCell(val(r, 'date'))), item('الشركة', esc(val(r, 'company'))), item('رقم الطلب', esc(val(r, 'order'))),
    item('المورد', esc(val(r, 'vendor'))), item('الفئة', esc(val(r, 'cat'))), item('المبلغ', money(val(r, 'amount'))),
    item('التوفير', money(val(r, 'savings') || 0)), liveItem('paid', 'المدفوع', money(paidOf(r))), liveItem('rest', 'المتبقي', remainingCell(r)),
    item('الشهر', monthName(r)), item('الربع', QUARTER_AR[quarterOf(r)]),
    item('أضيف بواسطة', esc(userName(val(r, 'by'))))
  ];
  openModal({ title: esc(val(r, 'vendor')) || 'تفاصيل العملية', cls: 'drawer',
    body: `<dl class="dl">${fields.join('')}</dl>
      <div class="form-grid" style="margin-bottom:14px">
        <div class="fld"><span>حالة السداد</span><span data-live="status">${statusCell(r)}</span></div>
        <div class="fld"><span>طريقة الدفع</span>${selCell(r, 'method', maint ? optsFor('method') : optionList('method'))}</div>
        <div class="fld full"><span>الملاحظات</span>${noteCell(r)}</div>
      </div>
      <div class="pays" id="detPays"></div>
      <div class="detail-tools">${attCell(r)} <span class="hint">المرفقات</span></div>`,
    onMount(ov){
      mountPays(ov.querySelector('#detPays'), Object.assign(payOps(r), { onChange(){
        const set = (k, h) => { const el = ov.querySelector(`[data-live="${k}"]`); if(el) el.innerHTML = h; };
        set('paid', money(paidOf(r))); set('rest', remainingCell(r)); set('status', statusCell(r));
      } }));
    },
    foot: `${can.del() ? `<button type="button" class="btn btn-ghost" style="color:var(--danger)" data-act="del" data-id="${r._id}">${icon('trash', 18)} حذف</button>` : ''}<span class="spacer"></span>
      <button type="button" class="btn btn-ghost" data-close>إغلاق</button>
      ${can.edit() ? `<button type="button" class="btn btn-primary" data-act="edit" data-id="${r._id}">${icon('edit', 18)} تعديل</button>` : ''}` });
}

async function openDelete(id){
  const r = findRec(id);
  if(!r || !can.del()){ if(r) showToast('الحذف للمدير فقط'); return; }
  const details = S.mode === 'proc'
    ? `<b>${esc(val(r, 'date'))}</b> · ${esc(val(r, 'company') || '—')} · ${esc(val(r, 'vendor') || '—')}<br>المبلغ: <b>${money(val(r, 'amount'))}</b>${val(r, 'order') ? ' · رقم الطلب: ' + esc(val(r, 'order')) : ''}`
    : `<b>${esc(val(r, 'date') || 'بدون تاريخ')}</b> · ${esc(val(r, 'company') || '—')} · ${esc(val(r, 'maint') || '—')}<br>الإجمالي: <b>${money(cost(r))}</b>${val(r, 'invNo') ? ' · رقم الفاتورة: ' + esc(val(r, 'invNo')) : ''}${val(r, 'order') ? ' · رقم الطلب: ' + esc(val(r, 'order')) : ''}`;
  const yes = await confirmBox('تأكيد الحذف', `<p>سيتم حذف هذه العملية من اللوحة. يمكنك استرجاعها في أي وقت من «المحذوفات».</p><div class="detail-box">${details}</div>`, 'تأكيد الحذف', true);
  if(!yes || !(await Store.remove(S.mode, id))) return;
  S.data[S.mode] = rows().filter(x => x !== r);
  render(); saveLocalCopy();
  toastUndo('تم الحذف — يمكن استرجاعها من «المحذوفات»', async () => {
    if(await Store.restore(S.mode, id)){ rows().push(r); render(); }
  });
}
async function restoreRecord(id){
  if(!can.del() || !(await Store.restore(S.mode, id))) return;
  await reloadMode();
  S.cache.trash = await Store.deleted(S.mode);
  render(); showToast('تم استرجاع العملية');
}

const canDeleteAtt = (a) => can.del() || (S.mode === 'maint' && S.me.role !== 'viewer' && a.uploaded_by === S.me.id);
async function downloadAtt(a){
  const res = await Store.attDownload(S.mode, a);
  if(!res){ showToast(DEMO ? 'ملف تجريبي — لا يوجد محتوى للتحميل في وضع العرض' : 'تعذّر تحميل الملف'); return; }
  const url = typeof res === 'string' ? res : URL.createObjectURL(res);
  const link = document.createElement('a'); link.href = url; link.download = a.name || 'attachment';
  document.body.appendChild(link); link.click(); link.remove();
  if(typeof res !== 'string') setTimeout(() => URL.revokeObjectURL(url), 5000);
}
async function openAtts(id){
  const r = findRec(id);
  let list = [], cur = 0;
  const draw = async (ov) => {
    const f = list[cur], box = ov.querySelector('#attPrev');
    if(!f){ box.innerHTML = `${icon('clip')}<b>لا توجد مرفقات بعد</b><span class="hint">${can.edit() ? (S.mode === 'maint' ? 'أضف الفاتورة أو أمر الشراء أو صورة العمل، أو اسحب الملف إلى هنا.' : 'أضف فاتورة أو صورة بالزر في الأسفل.') : 'لا يمكن للمطّلع إضافة مرفقات.'}</span>`; }
    else {
      const url = await Store.attUrl(S.mode, f.path, f);
      box.innerHTML = url && /\.(png|jpe?g|gif|webp|bmp)$/i.test(f.name) ? `<img src="${url}" alt="${esc(f.name)}" style="max-width:100%;max-height:100%;border-radius:10px">`
        : url && /\.pdf$/i.test(f.name) ? `<iframe src="${url}" title="${esc(f.name)}" style="width:100%;height:100%;border:0;border-radius:10px"></iframe>`
        : `${icon('file')}<b>${esc(f.name)}</b><span class="hint">${url ? 'مستندات Word و Excel لا تُعرض داخل المتصفح — استخدم زر التحميل.' : (DEMO ? 'وضع العرض: معاينة الملف تظهر هنا للملفات المرفوعة الآن' : 'لا يمكن معاينته — استخدم التحميل')} (${Math.round(f.size_bytes / 1024)} ك.ب)</span>`;
    }
    ov.querySelector('#attList').innerHTML = list.map((a, i) => `<div class="att-row">${icon('file', 18)}
      <button type="button" class="link-btn grow" style="text-align:start;min-height:36px;padding:0" data-view="${i}">${esc(a.name)}</button><small>${Math.round(a.size_bytes / 1024)} ك.ب</small>
      <button type="button" class="btn btn-ghost btn-sm" data-dl="${i}">تحميل</button>
      ${canDeleteAtt(a) ? `<button type="button" class="icon-btn danger" data-rm="${i}" aria-label="حذف المرفق ${esc(a.name)}">${icon('trash', 16)}</button>` : ''}</div>`).join('');
  };
  const refresh = async (ov) => { list = await Store.attList(S.mode, id); S.attCount[S.mode][id] = list.length; await draw(ov); render(); };
  const upload = async (ov, picked) => {
    const msg = ov.querySelector('#attMsg');
    if(!can.edit()){ msg.className = 'form-msg'; msg.textContent = 'صلاحيتك للاطّلاع فقط'; return; }
    const rejected = [], ok = [];
    picked.forEach(f => { const why = attReject(f); if(why) rejected.push(why); else ok.push(f); });
    if(!ok.length){ msg.className = 'form-msg'; msg.textContent = rejected[0] || ''; return; }
    msg.className = 'form-msg ok'; msg.textContent = 'جارِ الرفع…';
    const { done, fail, lastErr } = await Store.attUpload(S.mode, id, ok);
    const failN = fail + rejected.length, why = lastErr || rejected[0];
    msg.className = failN ? 'form-msg' : 'form-msg ok';
    msg.textContent = failN ? `تم رفع ${done} · فشل ${failN}: ${why}` : `تم رفع ${done} ${done === 1 ? 'مرفق' : 'مرفقات'}`;
    cur = Math.max(0, list.length + done - 1); await refresh(ov);
  };
  openModal({
    title: 'مرفقات العملية', cls: 'wide',
    body: `<p class="note">${esc(val(r, 'vendor'))} · ${esc(val(r, 'date') || 'بدون تاريخ')} · ${money(cost(r))}${S.mode === 'maint' && val(r, 'invNo') ? ' · فاتورة ' + esc(val(r, 'invNo')) : ''}</p>
      <div class="att-preview" id="attPrev">جارِ التحميل…</div><div class="att-list" id="attList"></div><p class="form-msg" id="attMsg" role="status"></p>`,
    foot: `${can.edit() ? `<label class="btn btn-ghost" style="cursor:pointer">${icon('clip', 18)} إضافة مرفق<input type="file" id="attIn" multiple hidden accept="${S.mode === 'maint' ? '.pdf,.png,.jpg,.jpeg,.webp,.gif,.heic,.doc,.docx,.xls,.xlsx,image/*,application/pdf' : '.pdf,image/*,.doc,.docx,.xls,.xlsx'}"></label>
      <span class="hint">PDF أو صورة أو مستند Word/Excel — حتى 10 ميجابايت للملف. الأسماء العربية مدعومة.</span>` : ''}<span class="spacer"></span><button type="button" class="btn btn-ghost" data-close>إغلاق</button>`,
    onMount(ov){
      S.attOpen = { id, refresh: () => refresh(ov) };
      refresh(ov);
      ov.querySelector('#attList').addEventListener('click', async e => {
        const v = e.target.closest('[data-view]'), rm = e.target.closest('[data-rm]'), dl = e.target.closest('[data-dl]');
        if(v){ cur = +v.dataset.view; draw(ov); }
        if(dl) downloadAtt(list[+dl.dataset.dl]);
        if(rm){
          const gone = list[+rm.dataset.rm];
          if(!confirm('حذف هذا المرفق نهائيًا؟') || !(await Store.attRemove(S.mode, gone))) return;
          cur = 0; await refresh(ov);
          showToast('تم حذف المرفق');
        }
      });
      const inp = ov.querySelector('#attIn');
      if(inp) inp.addEventListener('change', async () => { const picked = [...inp.files]; inp.value = ''; await upload(ov, picked); });
      if(S.mode === 'maint' && can.edit()){
        const box = ov.querySelector('#attPrev');
        box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('drag'); });
        box.addEventListener('dragleave', () => box.classList.remove('drag'));
        box.addEventListener('drop', async e => { e.preventDefault(); box.classList.remove('drag'); await upload(ov, [...(e.dataTransfer.files || [])]); });
      }
    }
  });
}

function openExcel(){
  const byDate = (a, b) => { const x = val(a, 'date') || '', y = val(b, 'date') || ''; return x === y ? 0 : !x ? 1 : !y ? -1 : (x < y ? -1 : 1); };
  const filtered = overviewRows().sort(byDate), all = scopeRows().sort(byDate);
  openModal({
    title: 'التصدير إلى Excel',
    body: `<p class="note">اختر العمليات التي تريد تصديرها. الملف بنفس تنسيق التقرير الحالي (الشعارات وأوراق التجميع).</p>
      <div class="sheet-list" role="radiogroup">
        <label class="chk"><input type="radio" name="xs" value="f" checked> العمليات حسب فلاتر التقرير (${filtered.length})</label>
        <label class="chk"><input type="radio" name="xs" value="a"> كل عمليات ${S.allYears ? 'كل السنوات' : 'سنة ' + S.year} (${all.length})</label></div>`,
    foot: `<button type="button" class="btn btn-ghost" data-close>إلغاء</button><button type="button" class="btn btn-primary" id="xOk">${icon('download', 18)} تصدير</button>`,
    onMount(ov){ ov.querySelector('#xOk').onclick = async () => {
      const allYear = ov.querySelector('input[name=xs]:checked').value === 'a';
      closeModal(); await exportToExcel(allYear ? all : filtered, allYear ? { filterSummary: 'كل عمليات ' + (S.allYears ? 'كل السنوات' : 'سنة ' + S.year), reportName: (S.mode === 'proc' ? 'تقرير مشتريات ' : 'تقرير صيانة ') + 'شركة النخبوي' + (S.allYears ? ' لجميع السنوات' : ' - ' + S.year) } : {});
    }; }
  });
}

function byFieldHTML(scope){
  if(scope === 'rep') return `<div class="sheet-list" id="byField">${colDefs().map(d => `<button type="button" class="sheet-item${S.repf[d.k] ? ' on' : ''}" data-act="colFilter" data-scope="rep" data-k="${d.k}">${icon('filter')}<span>${esc(d.label)}</span>${S.repf[d.k] ? '<span class="end">مفعّل</span>' : ''}</button>`).join('')}</div>
    ${Object.keys(S.repf).length ? '<button type="button" class="link-btn" data-act="clearCross">مسح فلاتر التقرير</button>' : ''}`;
  return `<div class="sheet-list" id="byField">${colDefs().map(d => `<button type="button" class="sheet-item${S.colf[d.k] ? ' on' : ''}" data-act="colFilter" data-k="${d.k}">${icon('filter')}<span>${esc(d.label)}</span>${S.colf[d.k] ? '<span class="end">مفعّل</span>' : S.sort && S.sort.k === d.k ? '<span class="end">مرتّب</span>' : ''}</button>`).join('')}</div>
    ${anyColf() || S.sort ? '<button type="button" class="link-btn" data-act="clearColf">مسح الفلاتر</button>' : ''}`;
}
function openFilterSheet(scope){
  const rep = scope === 'rep';
  openModal({ title: rep ? 'فلاتر التقرير' : 'الفلاتر', cls: 'sheet', body: `<div id="byFieldWrap" data-scope="${rep ? 'rep' : ''}">${byFieldHTML(scope)}</div>`, foot: `<button type="button" class="btn btn-primary" data-close>عرض النتائج</button>` });
}

function closeColPop(){ const p = document.getElementById('colPop'); if(p){ p.hidden = true; p.innerHTML = ''; } }
function openColFilter(k, anchor, scope){
  const rep = scope === 'rep', store = rep ? S.repf : S.colf;
  const d = colDef(k), pop = document.getElementById('colPop'), f = store[k];
  const base = rep ? reportRows(k) : recordRows(k);
  const SORTS = { num: [[-1, 'الأعلى أولًا'], [1, 'الأقل أولًا']], date: [[-1, 'الأحدث أولًا'], [1, 'الأقدم أولًا']], list: [[1, 'أ–ي'], [-1, 'ي–أ']], empty: [[1, 'أ–ي'], [-1, 'ي–أ']] };
  const sortOn = (dir) => S.sort && S.sort.k === k && S.sort.dir === dir;
  const sorts = rep ? '' : `<div class="colpop-sort" role="group" aria-label="ترتيب ${esc(d.label)}">${SORTS[d.t].map(([dir, l]) =>
    `<button type="button" class="colpop-opt${sortOn(dir) ? ' on' : ''}" data-colpop-sort="${dir}" aria-pressed="${sortOn(dir)}">${l}</button>`).join('')}</div>`;
  const checks = (items, chosen, withSearch) => `
    ${withSearch ? `<input type="search" class="colpop-search" placeholder="ابحث في ${esc(d.label)}" aria-label="ابحث في قيم ${esc(d.label)}">` : ''}
    ${items.length > 2 ? '<label class="chk colpop-all"><input type="checkbox" data-colpop="all"> تحديد الكل</label>' : ''}
    <div class="colpop-list" role="group" aria-label="قيم ${esc(d.label)}">${items.map(([v, l, n]) =>
      `<label class="chk colpop-item"><input type="checkbox" value="${esc(v)}" ${chosen(v) ? 'checked' : ''}><span class="grow">${esc(l)}</span><small>${n}</small></label>`).join('')}</div>`;
  const count = (fn) => { const m = new Map(); base.forEach(r => { const v = fn(r); m.set(v, (m.get(v) || 0) + 1); }); return m; };
  let body, items = [];
  if(d.t === 'num'){
    body = `<div class="colpop-range"><label class="sr-only" for="cpMin">من</label><input id="cpMin" type="number" inputmode="decimal" placeholder="من" value="${f && f.min != null ? f.min : ''}">
      <span aria-hidden="true">–</span><label class="sr-only" for="cpMax">إلى</label><input id="cpMax" type="number" inputmode="decimal" placeholder="إلى" value="${f && f.max != null ? f.max : ''}"></div>
      ${['savings', 'matSave', 'labSave'].includes(k) ? `<label class="chk"><input type="checkbox" id="cpSaved" ${f && f.saved ? 'checked' : ''}> فيها توفير فقط</label>` : ''}`;
  } else if(d.t === 'empty'){
    const m = count(r => d.v(r) === '' ? 'empty' : 'filled');
    items = [['empty', '(فارغ)', m.get('empty') || 0], ['filled', 'غير فارغ', m.get('filled') || 0]];
    body = checks(items, v => !f || f.keep === v, false);
  } else if(d.t === 'date'){
    const m = count(r => monthOf(r));
    const months = [...m.keys()].filter(v => v !== '').sort();
    items = months.map(v => [v, MONTHS[+v - 1], m.get(v)]).concat([['', '(فارغ)', m.get('') || 0]]);
    body = checks(items, v => !f || f.months.includes(v), true);
  } else {
    const m = count(r => d.v(r));
    const vals = [...m.keys()].filter(v => v !== '');
    const nOf = d.n ? new Map(base.map(r => [d.v(r), d.n(r)])) : null;
    vals.sort((a, b) => nOf ? nOf.get(a) - nOf.get(b) : a.localeCompare(b, 'ar', { numeric: true }));
    items = vals.map(v => [v, v, m.get(v)]).concat([['', '(فارغ)', m.get('') || 0]]);
    body = checks(items, v => !f || f.vals.includes(v), true);
  }
  pop.innerHTML = `<div class="colpop-h"><b>${esc(d.label)}</b><button type="button" class="icon-btn" data-colpop="close" aria-label="إغلاق">${icon('x', 18)}</button></div>
    ${sorts}<div class="colpop-sub">تصفية ${esc(d.label)}</div>${body}
    <p class="form-msg" data-colpop="msg" role="alert"></p>
    <div class="colpop-f"><button type="button" class="btn btn-ghost btn-sm" data-colpop="close">إلغاء</button><button type="button" class="btn btn-primary btn-sm" data-colpop="apply">تطبيق</button></div>`;
  pop.hidden = false;
  const msg = (t) => { pop.querySelector('[data-colpop=msg]').textContent = t; };
  const done = () => { S.page = 1; closeColPop(); render(); const wrap = document.getElementById('byFieldWrap'); if(wrap) wrap.innerHTML = byFieldHTML(wrap.dataset.scope); };
  pop.querySelectorAll('[data-colpop-sort]').forEach(b => b.onclick = () => {
    const dir = +b.dataset.colpopSort; S.sort = sortOn(dir) ? null : { k, dir }; done();
  });
  const boxes = () => [...pop.querySelectorAll('.colpop-list input')];
  const all = pop.querySelector('[data-colpop=all]');
  const visible = () => boxes().filter(b => !b.closest('.colpop-item').hidden);
  const syncAll = () => { if(!all) return; const v = visible(); all.checked = v.length > 0 && v.every(b => b.checked); all.indeterminate = !all.checked && v.some(b => b.checked); };
  syncAll();
  const search = pop.querySelector('.colpop-search');
  if(search) search.addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    pop.querySelectorAll('.colpop-item').forEach(it => { it.hidden = q && !it.textContent.toLowerCase().includes(q); });
    syncAll();
  });
  if(all) all.addEventListener('change', () => { visible().forEach(b => { b.checked = all.checked; }); syncAll(); });
  const list = pop.querySelector('.colpop-list'); if(list) list.addEventListener('change', syncAll);
  pop.querySelectorAll('[data-colpop=close]').forEach(b => b.onclick = closeColPop);
  pop.querySelector('[data-colpop=apply]').onclick = () => {
    if(d.t === 'num'){
      const num = (id) => { const v = pop.querySelector(id).value.trim(); return v === '' ? null : Number(v); };
      const min = num('#cpMin'), max = num('#cpMax'), sv = pop.querySelector('#cpSaved'), saved = !!(sv && sv.checked);
      if(min != null && max != null && min > max) return msg('«من» يجب أن يكون أقل من «إلى» أو يساويه');
      if(min == null && max == null && !saved) delete store[k]; else store[k] = { min, max, saved };
      return done();
    }
    const picked = boxes().filter(b => b.checked).map(b => b.value);
    if(!picked.length) return msg('اختر قيمة واحدة على الأقل');
    if(picked.length === items.length) delete store[k];
    else store[k] = d.t === 'empty' ? { keep: picked[0] } : d.t === 'date' ? { months: picked } : { vals: picked };
    done();
  };
  if(anchor && window.innerWidth >= 900){
    const r = anchor.getBoundingClientRect();
    pop.style.top = Math.max(8, Math.min(r.bottom + 6, window.innerHeight - pop.offsetHeight - 8)) + 'px';
    pop.style.left = Math.max(8, Math.min(r.left - pop.offsetWidth + r.width, window.innerWidth - pop.offsetWidth - 8)) + 'px';
  } else { pop.style.top = ''; pop.style.left = ''; }
  (search || pop.querySelector('.colpop-opt, input')).focus();
}
document.addEventListener('mousedown', e => {
  const pop = document.getElementById('colPop');
  if(pop && !pop.hidden && !pop.contains(e.target) && !e.target.closest('[data-act=colFilter]')) closeColPop();
});
document.addEventListener('keydown', e => { const pop = document.getElementById('colPop'); if(e.key === 'Escape' && pop && !pop.hidden){ e.stopPropagation(); closeColPop(); } }, true);
function openMore(){
  const item = (attrs, ic, label, extra) => `<button type="button" class="sheet-item" ${attrs}>${icon(ic)}<span>${label}</span>${extra != null ? `<span class="end">${extra}</span>` : ''}</button>`;
  openModal({ title: 'المزيد', cls: 'sheet', body: `<div class="sheet-list">
    ${item('data-go="audit"', 'clock', 'سجل التغييرات')}
    ${can.admin() ? item('data-go="trash"', 'trash', 'المحذوفات') : ''}
    ${can.users() ? item('data-go="users"', 'users', 'الموظفون والصلاحيات') : ''}
    ${item('data-go="days"', 'calendar', 'تقرير أيام محددة')}
    ${can.year() ? item('data-act="newYear"', 'power', 'بدء سنة جديدة') : ''}
    ${can.year() && canRevert() ? item('data-act="revertYear"', 'restore', 'التراجع لسنة ' + availableYears()[1]) : ''}
    ${item('data-act="settings"', 'gear', 'الإعدادات')}
  </div>` });
}

function openSettings(){
  openModal({ title: 'الإعدادات', cls: 'drawer',
    body: `
      <section class="set-sec" aria-labelledby="setLook"><h3 id="setLook">المظهر</h3><p class="note">يُحفظ اختيارك على هذا الجهاز.</p>
        <div class="seg seg-theme" role="group" aria-label="الوضع">
          <button type="button" class="seg-opt ${S.theme === 'light' ? 'on' : ''}" data-theme-set="light" aria-pressed="${S.theme === 'light'}">${icon('sun', 18)} فاتح</button>
          <button type="button" class="seg-opt ${S.theme === 'dark' ? 'on' : ''}" data-theme-set="dark" aria-pressed="${S.theme === 'dark'}">${icon('moon', 18)} داكن</button></div></section>
      <section class="set-sec" aria-labelledby="setAcc"><h3 id="setAcc">حسابي</h3>
        <div class="set-me"><span id="setAvatar">${avatarHTML(S.me.id, 'av-lg', S.me.name || S.me.email)}</span>
          <p class="note">${esc(S.me.email)} · ${ROLE_AR[S.me.role] || 'مستخدم'}${DEMO ? ' · <span class="demo-badge">وضع العرض</span>' : ''}</p></div>
        <div class="set-acts">
          <button type="button" class="btn btn-ghost" data-set-open="setName" aria-expanded="false" aria-controls="setName">تعديل الاسم</button>
          <button type="button" class="btn btn-ghost" data-set-open="setPass" aria-expanded="false" aria-controls="setPass">تغيير كلمة المرور</button>
          <label class="btn btn-ghost" style="cursor:pointer">تغيير الصورة<input type="file" id="setPhoto" accept="image/jpeg,image/png,image/webp" hidden></label>
          <button type="button" class="btn btn-ghost" id="setPhotoDel" ${S.avatars && S.avatars[S.me.id] ? '' : 'hidden'}>إزالة الصورة</button>
        </div>
        <p class="form-msg" id="setPhotoMsg" role="status"></p>
        <form id="setName" class="set-form" novalidate hidden>
          <label class="fld"><span>الاسم الظاهر</span><input type="text" name="name" value="${esc(S.me.name)}" autocomplete="name" required></label>
          <div><button type="submit" class="btn btn-primary">حفظ</button></div>
          <p class="form-msg" id="setNameMsg" role="status"></p></form>
        <form id="setPass" class="set-form" novalidate hidden>
          <input type="text" name="username" value="${esc(S.me.email)}" autocomplete="username" hidden>
          <label class="fld"><span>كلمة المرور الحالية</span><input type="password" name="cur" autocomplete="current-password" required></label>
          <label class="fld"><span>كلمة المرور الجديدة</span><input type="password" name="p1" autocomplete="new-password" placeholder="8 أحرف على الأقل" required></label>
          <label class="fld"><span>تأكيد كلمة المرور الجديدة</span><input type="password" name="p2" autocomplete="new-password" required></label>
          <div><button type="submit" class="btn btn-primary">تغيير</button></div>
          <p class="form-msg" id="setPassMsg" role="status"></p></form>
      </section>`,
    foot: `<button type="button" class="btn btn-signout" data-act="signOut">${icon('logout', 18)} تسجيل الخروج</button>`,
    onMount(ov){
      const say = (el, t, ok) => { el.className = 'form-msg' + (ok ? ' ok' : ''); el.textContent = t; };
      const photoMsg = ov.querySelector('#setPhotoMsg'), delBtn = ov.querySelector('#setPhotoDel');
      const showPhoto = () => { ov.querySelector('#setAvatar').innerHTML = avatarHTML(S.me.id, 'av-lg', S.me.name || S.me.email); delBtn.hidden = !(S.avatars && S.avatars[S.me.id]); render(); };
      ov.querySelector('#setPhoto').addEventListener('change', async (e) => {
        const file = e.target.files[0]; e.target.value = '';
        if(!file) return;
        if(!/^image\/(jpeg|png|webp)$/.test(file.type)) return say(photoMsg, 'اختر صورة بصيغة JPG أو PNG أو WEBP.');
        say(photoMsg, 'جارِ رفع الصورة…', true);
        let blob; try{ blob = await shrinkPhoto(file); }catch(err){ return say(photoMsg, 'تعذّرت قراءة الصورة.'); }
        const res = await Store.avatarSet(blob, myAvatarPath());
        if(res.error) return say(photoMsg, 'تعذّر حفظ الصورة.');
        setMyAvatar(res.path, res.url); showPhoto(); say(photoMsg, 'تم تغيير الصورة', true);
      });
      delBtn.onclick = async () => {
        if(!confirm('حذف صورتك الشخصية؟')) return;
        const res = await Store.avatarRemove(myAvatarPath());
        if(res.error) return say(photoMsg, 'تعذّرت إزالة الصورة.');
        setMyAvatar(null, null); showPhoto(); say(photoMsg, 'تمت إزالة الصورة', true);
      };
      ov.querySelectorAll('[data-set-open]').forEach(b => b.onclick = () => {
        const open = b.getAttribute('aria-expanded') !== 'true';
        ov.querySelectorAll('[data-set-open]').forEach(x => { const on = open && x === b; x.setAttribute('aria-expanded', String(on)); ov.querySelector('#' + x.dataset.setOpen).hidden = !on; });
        if(open){ const first = ov.querySelector('#' + b.dataset.setOpen + ' input:not([hidden])'); if(first) first.focus(); }
      });
      ov.querySelector('#setName').onsubmit = async (e) => {
        e.preventDefault();
        const name = e.target.name.value.trim(), msg = ov.querySelector('#setNameMsg');
        if(!name) return say(msg, 'اكتب اسمًا.');
        const { error } = await Store.updateMyName(name);
        if(error) return say(msg, 'تعذّر حفظ الاسم.');
        S.me.name = name; render(); say(msg, 'تم حفظ الاسم', true);
      };
      ov.querySelector('#setPass').onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target, msg = ov.querySelector('#setPassMsg');
        if(!f.cur.value) return say(msg, 'اكتب كلمة المرور الحالية.');
        if(f.p1.value.length < 8) return say(msg, 'كلمة المرور الجديدة 8 أحرف على الأقل.');
        if(f.p1.value !== f.p2.value) return say(msg, 'كلمتا المرور غير متطابقتين.');
        if(f.p1.value === f.cur.value) return say(msg, 'اختر كلمة مرور مختلفة عن الحالية.');
        say(msg, 'جارِ الحفظ…', true);
        const { error } = await Store.changePassword(f.cur.value, f.p1.value);
        if(error) return say(msg, error.message === 'wrong' ? 'كلمة المرور الحالية غير صحيحة.' : 'تعذّر تغيير كلمة المرور.');
        f.reset(); say(msg, 'تم تغيير كلمة المرور', true);
      };
    } });
}
async function shrinkPhoto(file){
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
  c.width = c.height = 256;
  c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
  URL.revokeObjectURL(img.src);
  let blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.85));
  if(!blob || blob.type !== 'image/webp') blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
  if(!blob) throw new Error('resize');
  return blob;
}
const myAvatarPath = () => { const p = profileOf(S.me.id); return p ? p.avatar_path || null : null; };
function setMyAvatar(path, url){
  const p = profileOf(S.me.id); if(p) p.avatar_path = path;
  S.avatars = Object.assign({}, S.avatars); if(url) S.avatars[S.me.id] = url; else delete S.avatars[S.me.id];
}
async function confirmSignOut(){
  if(!(await confirmBox('تسجيل الخروج', '<p>هل تريد تسجيل الخروج من اللوحة؟</p>', 'تسجيل الخروج', true))) return;
  S.signingOut = true;
  try{ if(window.AppCache) await AppCache.clearAll(); }catch(e){}
  await Store.signOut();
  if(!DEMO){ location.reload(); return; }
  S.loggedIn = false; showLogin('login');
}

async function openNewYear(){
  if(!can.year()) return;
  const from = latestYear(), to = String(+from + 1);
  const yes = await confirmBox('بدء سنة جديدة', `<p>سيتم إغلاق سنة <b>${from}</b> ونقلها إلى الأرشيف، وبدء سنة <b>${to}</b> فارغة تمامًا (كل الأرباع والعمليات تبدأ من الصفر).</p>
      <p class="note">لا يُحذف أي شيء — تبقى عمليات السنوات السابقة محفوظة ويمكنك عرضها في أي وقت من قائمة «السنة» بالأعلى.</p>`, 'تأكيد وبدء السنة الجديدة');
  if(!yes) return;
  const st = S.settings[S.mode];
  if(!st.startedYears.includes(to)) st.startedYears.push(to);
  st.activeYear = to; S.year = to; S.allYears = false; S.quarters = [];
  await Store.saveSettings(S.mode, st);
  render(); saveLocalCopy(); showToast('تم بدء سنة ' + to + ' — السنة السابقة محفوظة في الأرشيف');
}
async function openRevertYear(){
  if(!can.year() || !canRevert()) return;
  const leaving = latestYear(), back = availableYears()[1];
  const yes = await confirmBox('التراجع للسنة السابقة', `<p>سيتم إلغاء سنة <b>${leaving}</b> (لا توجد فيها عمليات) والرجوع إلى سنة <b>${back}</b>.</p>`, 'تأكيد التراجع');
  if(!yes) return;
  const st = S.settings[S.mode];
  st.startedYears = st.startedYears.filter(y => String(y) !== leaving); st.activeYear = back; S.year = back; S.quarters = [];
  await Store.saveSettings(S.mode, st);
  render(); saveLocalCopy(); showToast('تم الرجوع لسنة ' + back + ' — يمكنك الآن الإضافة والتعديل فيها');
}

function openUserField(id, kind){
  const u = S.cache.users.find(x => x.id === id), isName = kind === 'name';
  openModal({ title: isName ? 'تعديل الاسم' : `كلمة مرور جديدة — ${esc(u.email)}`,
    body: `<form id="uf" novalidate><label class="fld"><span>${isName ? 'الاسم' : 'كلمة المرور الجديدة'}</span>
      <input type="${isName ? 'text' : 'password'}" name="v" value="${isName ? esc(u.full_name) : ''}" placeholder="${isName ? 'الاسم الكامل' : '8 أحرف على الأقل'}" autocomplete="${isName ? 'off' : 'new-password'}"></label>
      <p class="form-msg" id="ufMsg" role="alert"></p></form>`,
    foot: `<button type="button" class="btn btn-ghost" data-close>إلغاء</button><button type="submit" form="uf" class="btn btn-primary">حفظ</button>`,
    onMount(ov){ ov.querySelector('#uf').onsubmit = async (e) => {
      e.preventDefault();
      const v = e.target.v.value.trim(), msg = ov.querySelector('#ufMsg');
      if(!isName && v.length < 8){ msg.textContent = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'; return; }
      const { error } = isName ? await Store.userName(id, v) : await Store.userPassword(id, v);
      if(error){ msg.textContent = error.message || 'تعذّر الحفظ'; return; }
      closeModal(); await loadCache('users'); render(); showToast(isName ? 'تم حفظ الاسم' : 'تم تغيير كلمة المرور');
    }; } });
}
async function openUserDelete(id){
  const u = S.cache.users.find(x => x.id === id);
  if(!(await confirmBox('حذف الموظف', `<p>سيُحذف حساب <b>${esc(u.full_name || u.email)}</b> ولن يتمكن من الدخول.</p>`, 'حذف', true))) return;
  const r = await Store.userDelete(id);
  if(r.error){ showToast(r.error.message || 'تعذّر الحذف'); return; }
  await loadCache('users'); render();
  showToast('تم حذف الحساب');
}
