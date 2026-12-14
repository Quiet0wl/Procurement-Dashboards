const ALL_YEARS = '__all__';
function yearSelect(){
  const ys = availableYears();
  return `<label class="sr-only" for="yearSel">السنة</label>
    <select id="yearSel" class="year-sel" data-act-change="year">${ys.map(y => `<option value="${y}" ${!S.allYears && y === S.year ? 'selected' : ''}>${y}${y !== ys[0] ? ' — أرشيف' : ''}</option>`).join('')}
      <option value="${ALL_YEARS}" ${S.allYears ? 'selected' : ''}>كل السنوات</option></select>`;
}
const yearTitle = () => S.allYears ? 'كل السنوات' : S.year;
function liveLine(){ return `<div class="live"><span class="live-dot" id="liveDot">${S.live === false ? '○' : '●'}</span> ${S.live === false ? 'غير متصل' : 'مباشر'} · آخر تحديث ${S.lastSync || 'قبل دقيقة'}</div>`; }
function pageHead(title, opts){
  const o = opts || {};
  return `<header class="phead">
    <div class="phead-title"><h1>${title} — ${yearTitle()}</h1>${liveLine()}</div>
    <div class="phead-tools">
      ${o.search ? `<div class="search dk-only">${icon('search', 18)}
        <label class="sr-only" for="gSearch">بحث</label>
        <input type="search" id="gSearch" data-f="search" placeholder="${o.searchIn ? searchPh() : M().search}" value="${esc(S.f.search)}"></div>` : ''}
      ${o.searchIn ? `<span class="dk-only">${searchInSelect('gSearchIn')}</span>` : ''}
      ${o.excel ? `<button type="button" class="btn btn-ghost" data-act="excel">${icon('download', 18)} تصدير إلى Excel</button>` : ''}
      ${yearSelect()}
      ${can.add() ? `<button type="button" class="btn btn-primary" data-act="add">+ ${M().add}</button>` : ''}
    </div>
  </header>`;
}
function searchInSelect(id){
  return `<label class="search-in"><span>ابحث في</span><select id="${id}" data-f="searchIn">
    <option value="all" ${S.f.searchIn === 'all' ? 'selected' : ''}>الكل</option>${colDefs().map(d => `<option value="${d.k}" ${S.f.searchIn === d.k ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select></label>`;
}
const searchPh = () => S.f.searchIn === 'all' ? 'ابحث في كل الحقول' : 'ابحث في ' + colDef(S.f.searchIn).label;
function quarterTabs(){
  const opts = [['all', 'كل السنة'], ['1', 'الربع الأول'], ['2', 'الربع الثاني'], ['3', 'الربع الثالث'], ['4', 'الربع الرابع']];
  return `<div class="qtabs" role="group" aria-label="الأرباع">${opts.map(([v, l]) => {
    const on = v === 'all' ? !S.quarters.length : S.quarters.includes(+v);
    const short = v === 'all' ? 'السنة' : l.replace('الربع ', '');
    return `<button type="button" class="qtab ${on ? 'on' : ''}" data-act="quarter" data-v="${v}" aria-pressed="${on}" aria-label="${l}"><span class="q-full">${l}</span><span class="q-short" aria-hidden="true">${short}</span></button>`;
  }).join('')}</div>`;
}
function crossChips(){
  const chip = (attrs, label, text) => `<button type="button" class="chip" ${attrs} aria-label="إزالة ${esc(label)}: ${esc(text)}">${esc(label)}: <b>${esc(text)}</b>${icon('x')}</button>`;
  let html = Object.keys(S.repf).map(k => chip(`data-act="repClear" data-k="${k}"`, colDef(k).label, colfText(k, S.repf))).join('');
  html += S.quarters.map(q => chip(`data-act="quarter" data-v="${q}"`, 'الربع', QUARTER_AR[q])).join('');
  if(S.period.from || S.period.to) html += chip('data-act="periodClear"', 'الفترة', periodText());
  if(!html) return '';
  return `<div class="cross-chips">${html}<button type="button" class="link-btn" data-act="clearCross" aria-label="مسح فلاتر التقرير"><span class="q-full">مسح فلاتر التقرير</span><span class="q-short" aria-hidden="true">مسح</span></button></div>`;
}
function emptyYear(){
  return scopeRows().length ? '' : `<div class="empty-year"><b>سنة ${S.year} جديدة — لا توجد عمليات بعد</b>
    <p>أضف أول ${M().noun} بزر «+ ${M().add}»، أو ارجع لسنة سابقة من قائمة السنة لعرض الأرشيف.</p></div>`;
}
const userName = (id) => { const p = (S.profiles || []).find(x => x.id === id || (x.email && x.email.toLowerCase() === String(id).toLowerCase())); return p ? (p.full_name || p.email.split('@')[0]) : '—'; };
const jc = () => Date.now() < S.justChanged.until ? ' just-changed' : '';

function kpis(t, list){
  const perQ = list ? [1, 2, 3, 4].map(q => `${QUARTER_AR[q]}: ${list.filter(r => quarterOf(r) === q).length}`).join(' · ') : '&nbsp;';
  const maint = S.mode === 'maint';
  return `<section class="kpis" aria-label="المؤشرات">
    <div class="card kpi"><div class="kpi-lbl">${M().spend}</div><div class="kpi-val${jc()}">${money(t.cost)}</div>
      <div class="kpi-sub">${maint ? `مواد ${money(t.mat)} · شغل يد ${money(t.lab)}` : `${t.count} عملية`}</div></div>
    <div class="card kpi"><div class="kpi-lbl">إجمالي التوفير</div><div class="kpi-val save${jc()}">${money(t.saved)}</div>
      <div class="kpi-sub">${maint ? `مواد ${money(t.savMat)} · شغل يد ${money(t.savLab)}` : `في ${t.savedCount} عملية`}</div></div>
    <div class="card kpi"><div class="kpi-lbl">نسبة التوفير</div><div class="kpi-val num${jc()}">${pct1(t.saved, maint ? t.before : t.cost)}%</div>
      <div class="kpi-sub">${M().ringOf}</div></div>
    <div class="card kpi"><div class="kpi-lbl">عدد العمليات</div><div class="kpi-val num${jc()}">${t.count}</div>
      <div class="kpi-sub">${perQ}</div></div>
  </section>`;
}

const MONTHS_SHORT = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
function shortAmt(n){
  n = Math.round(Number(n) || 0);
  const a = Math.abs(n), one = (x) => x.toFixed(1).replace(/\.0$/, '');
  return a >= 1e6 ? one(n / 1e6) + 'M' : a >= 1e4 ? Math.round(n / 1e3) + 'K' : a >= 1e3 ? one(n / 1e3) + 'K' : String(n);
}
function chartScale(totals){
  const nz = totals.filter(v => v > 0).sort((a, b) => a - b), max = nz.length ? nz[nz.length - 1] : 1;
  if(nz.length < 3) return { max, cut: false };
  const mid = nz[Math.floor((nz.length - 1) / 2)], usual = nz.filter(v => v <= mid * 3), top = usual[usual.length - 1], big = nz.length - usual.length;
  if(!big || big > Math.max(1, Math.floor(nz.length / 4)) || max < top * 1.6) return { max, cut: false };
  return { max: top * 1.15, cut: true };
}
function monthlyChart(list, display){
  const maint = S.mode === 'maint';
  const keyOf = (r) => S.allYears ? String(val(r, 'monthKey') || '').slice(0, 7) : monthOf(r);
  let keys;
  if(S.allYears) keys = [...new Set(list.map(keyOf).filter(Boolean))].sort();
  else { const last = S.year === TODAY.slice(0, 4) ? Number(TODAY.slice(5, 7)) : 12; keys = Array.from({ length: last }, (_, i) => String(i + 1).padStart(2, '0')); }
  const buckets = keys.map(k => ({ k, rs: list.filter(r => keyOf(r) === k) }));
  const undated = list.filter(r => !keyOf(r));
  if(maint && undated.length) buckets.push({ k: '', rs: undated });
  const cols = buckets.map(b => {
    const mm = b.k ? (S.allYears ? b.k.slice(5, 7) : b.k) : '';
    const name = b.k ? MONTHS[+mm - 1] + (S.allYears ? ' ' + b.k.slice(0, 4) : '') : 'بدون تاريخ';
    const short = b.k ? MONTHS_SHORT[+mm - 1] + (S.allYears ? ' ' + b.k.slice(2, 4) : '') : 'بدون';
    const q = b.k ? Math.ceil(+mm / 3) : 0;
    return { name, short, q, n: b.rs.length,
      cost: b.rs.reduce((s, r) => s + cost(r), 0), saved: b.rs.reduce((s, r) => s + saved(r), 0),
      mat: maint ? b.rs.reduce((s, r) => s + val(r, 'matAfter'), 0) : 0, lab: maint ? b.rs.reduce((s, r) => s + val(r, 'labAfter'), 0) : 0 };
  });
  const scale = chartScale(cols.map(c => c.cost + c.saved));
  const qs = display ? [] : S.quarters;
  const legend = maint
    ? `<span><i style="background:var(--bar1)"></i>تكلفة المواد</span><span><i style="background:var(--bar1-2)"></i>تكلفة شغل اليد</span><span><i style="background:var(--bar2)"></i>التوفير</span>`
    : `<span><i style="background:var(--bar1)"></i>${M().spendLegend}</span><span><i style="background:var(--bar2)"></i>التوفير</span>`;
  return `<div class="card chart-card">
    <div class="card-h"><h2>${M().chartTitle}</h2><div class="legend">${legend}</div></div>
    <div class="bars${S.allYears ? ' wide' : ''}" role="list">${cols.map(c => {
      const dim = qs.length && !qs.includes(c.q), total = c.cost + c.saved, broken = scale.cut && total > scale.max;
      const k = total > 0 ? Math.min(1, total / scale.max) / total : 0, part = (v) => `style="--r:${(v * k).toFixed(4)}"`;
      const tip = maint ? `تكلفة المواد: ${money(c.mat)}<br>تكلفة شغل اليد: ${money(c.lab)}` : `${M().spendLegend}: ${money(c.cost)}`;
      const aria = maint ? `${c.name}: تكلفة المواد ${fmt(c.mat)} ريال، تكلفة شغل اليد ${fmt(c.lab)} ريال، التوفير ${fmt(c.saved)} ريال`
                         : `${c.name}: ${M().spendLegend} ${fmt(c.cost)} ريال، التوفير ${fmt(c.saved)} ريال`;
      const stack = (maint
        ? `<div class="bar-spend" ${part(c.mat)}></div>${c.lab > 0 ? `<div class="bar-lab" ${part(c.lab)}></div>` : ''}`
        : `<div class="bar-spend" ${part(c.cost)}></div>`) + (c.saved > 0 ? `<div class="bar-save" ${part(c.saved)}></div>` : '');
      return `<div class="bar-col${dim ? ' dim' : ''}${total > 0 ? '' : ' zero'}${broken ? ' brk' : ''}" role="listitem" tabindex="0" aria-label="${aria}">
        <span class="tip">${c.name}${S.allYears || !c.q ? '' : ' ' + S.year}<br>${tip}<br>التوفير: ${money(c.saved)}<br>${c.n} عملية</span>
        <div class="bar-stack"><span class="bar-val num"${broken ? ' title="العمود مقطوع: المبلغ أكبر من مقياس المخطط"' : ''}>${shortAmt(c.cost)}</span>${broken ? '<i class="bar-break" aria-hidden="true"></i>' : ''}${stack}</div>
        <div class="bar-lbl" data-full="${c.name}" data-short="${c.short}">${c.name}</div></div>`;
    }).join('')}</div>
  </div>`;
}

function hbars(dim, display, hideZero){
  const list = display ? scopeRows() : crossRows(dim), sums = {}, raw = {}, cd = dim === 'quarter' ? null : colDef(dim);
  list.forEach(r => { const k = dimVal(r, dim); sums[k] = (sums[k] || 0) + cost(r); if(cd) raw[k] = cd.v(r); });
  const total = Object.values(sums).reduce((a, b) => a + b, 0) || 1;
  let entries;
  if(dim === 'quarter'){
    entries = [1, 2, 3, 4].map(q => [QUARTER_AR[q], sums[QUARTER_AR[q]] || 0, q]);
    if(S.mode === 'maint' && sums[QUARTER_AR[0]]) entries.push([QUARTER_AR[0], sums[QUARTER_AR[0]], 0]);
  } else if(dim === 'company') entries = sortCompanies(Object.keys(sums)).map(k => [k, sums[k]]);
  else entries = Object.entries(sums).sort((a, b) => b[1] - a[1]);
  const picked = display ? [] : dim === 'quarter' ? S.quarters.map(q => QUARTER_AR[q]) : ((S.repf[dim] || {}).vals || []);
  const values = entries.map(e => e[1]);
  return `<div class="hbars">${entries.map(([k, v, q]) => {
    const p = Math.round(v / total * 100), on = picked.includes(dim === 'quarter' ? k : raw[k]);
    if(hideZero && !p && !on) return '';
    if(display) return `<div class="hbar hbar-static">
      <div class="hbar-top"><span class="hbar-name">${esc(k)}</span><span class="hbar-val">${p}%</span></div>
      <div class="hbar-track"><div class="hbar-fill" style="width:${p}%;background:${shadeFor(v, values)}"></div></div></div>`;
    const attrs = dim === 'quarter' ? `data-act="quarter" data-v="${q}"` : `data-act="cross" data-dim="${dim}" data-v="${esc(raw[k])}"`;
    return `<button type="button" class="hbar ${on ? 'on' : picked.length ? 'dim' : ''}" ${attrs} aria-pressed="${on}">
      <div class="hbar-top"><span class="hbar-name">${esc(k)}</span><span class="hbar-val">${p}%</span></div>
      <div class="hbar-track"><div class="hbar-fill" style="width:${p}%;background:${shadeFor(v, values)}"></div></div></button>`;
  }).join('')}</div>`;
}
function companyCard(display){
  if(display) return `<div class="card flex-card"><div class="card-h"><h2>حسب الشركة</h2></div>${hbars('company', true)}</div>`;
  return `<div class="card flex-card"><div class="card-h"><h2>حسب الشركة</h2>
      ${S.repf.company ? '<button type="button" class="link-btn" data-act="repClear" data-k="company" style="min-height:32px;padding:0">مسح التحديد</button>' : ''}</div>
    ${hbars('company')}<div class="card-foot-note">اضغط على أي شركة لتصفية الصفحة كلها</div></div>`;
}
function ringCard(t){
  const maint = S.mode === 'maint', base = maint ? t.before : t.cost;
  const p = base ? t.saved / base * 100 : 0;
  const C = 2 * Math.PI * 70, off = C - Math.min(p, 100) / 100 * C;
  return `<div class="card"><div class="card-h"><h2>نسبة التوفير الإجمالية</h2></div>
    <p class="note">${M().ringNote}</p>
    <div class="ring-wrap"><svg width="170" height="170" viewBox="0 0 170 170" aria-hidden="true">
      <circle cx="85" cy="85" r="70" fill="none" stroke="var(--track)" stroke-width="14"/>
      <circle cx="85" cy="85" r="70" fill="none" stroke="var(--bar1)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${off}"/></svg>
      <div class="ring-c"><div class="ring-pct num">${p.toFixed(1)}%</div><div class="ring-lbl">${M().ringOf}</div></div></div>
    <p class="note" style="text-align:center">${money(t.saved)} موفّرة من أصل ${money(base)}</p>
    <div class="ring-facts">
      <div>${M().avg}<b>${money(t.count ? t.cost / t.count : 0)}</b></div>
      <div>${maint ? 'التكلفة قبل التوفير' : 'عمليات فيها توفير'}<b>${maint ? money(t.before) : t.savedCount + ' من ' + t.count}</b></div>
    </div></div>`;
}
function explorerCard(){
  const head = `<div class="card-h"><h2>فلتر تفاعلي</h2><span class="card-note">اضغط على أي قيمة لتصفية اللوحة، واضغطها مرة أخرى للإلغاء</span></div>`;
  if(window.innerWidth >= 900) return `<div class="card">${head}
    <div class="explorer">${M().dims.map(([d, l]) => `<div><h3>${l}</h3>${hbars(d)}</div>`).join('')}</div></div>`;
  const picked = (d) => d === 'quarter' ? S.quarters.length : ((S.repf[d] || {}).vals || []).length;
  const secBody = (d) => { const h = hbars(d, false, true); return h.includes('class="hbar ') ? h : '<p class="hint exp-none">لا توجد قيم ضمن الفلاتر الحالية.</p>'; };
  return `<div class="card">${head}<div class="exp-list">${M().dims.map(([d, l]) => `<details class="exp-sec" data-exp="${d}" ${S.expOpen[d] ? 'open' : ''}>
      <summary><span>${l}</span>${picked(d) ? `<b class="exp-n">${picked(d)}</b>` : ''}${icon('chevron', 18)}</summary>${secBody(d)}</details>`).join('')}</div></div>`;
}

function selCell(r, name, list){
  const cur = val(r, name), opts = [...new Set([...list, cur].filter(Boolean))];
  return `<label class="sr-only" for="${name}-${r._id}">${FIELD_AR[name]}</label><select id="${name}-${r._id}" class="cell-sel ${name === 'status' ? statusCls(cur) : ''}" data-cell="${name}" data-id="${r._id}" ${can.edit() ? '' : 'disabled'}>${opts.map(v => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(name === 'status' ? statusLabel(v) : v)}</option>`).join('')}</select>`;
}
function lazyCell(r, name){
  const cur = val(r, name) || '';
  return `<label class="sr-only" for="${name}-${r._id}">${FIELD_AR[name]}</label><select id="${name}-${r._id}" class="cell-sel clip" data-cell="${name}" data-lazy="1" data-id="${r._id}" data-prev="${esc(cur)}" ${can.edit() ? '' : 'disabled'}>${cur ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : '<option value="" selected>—</option>'}</select>`;
}
function comboCell(r, name){
  const cur = val(r, name) || '';
  return `<input type="text" class="cell-sel cell-combo" data-field-name="${name}" data-id="${r._id}" value="${esc(name === 'status' && !cur ? '' : cur)}" data-prev="${esc(cur)}" aria-label="${FIELD_AR[name]}" placeholder="—" autocomplete="off" ${can.edit() ? '' : 'readonly'}>`;
}
function textCell(r, name){
  return `<input type="text" class="cell-sel cell-text" data-cell="${name}" data-id="${r._id}" value="${esc(val(r, name))}" aria-label="${FIELD_AR[name]}" placeholder="—" ${can.edit() ? '' : 'readonly'}>`;
}
function noteCell(r){
  const ro = !can.edit(), flag = F().hasFlag && val(r, 'flag');
  return `<div class="note-wrap ${flag ? 'flagged' : ''}">
    <label class="sr-only" for="n-${r._id}">ملاحظات</label>
    <input type="text" id="n-${r._id}" class="cell-notes" data-cell="notes" data-id="${r._id}" value="${esc(val(r, 'notes'))}" placeholder="—" ${ro ? 'readonly' : ''}>
    ${F().hasFlag ? `<button type="button" class="icon-btn flag-btn ${flag ? 'on' : ''}" data-act="flag" data-id="${r._id}" aria-label="${flag ? 'إلغاء التمييز' : 'تمييز الملاحظة للانتباه'}" ${ro ? 'disabled' : ''}>${icon('star', 18)}</button>` : ''}</div>`;
}
function attCell(r){
  const n = S.attCount[S.mode][r._id] || 0;
  return n ? `<button type="button" class="att-btn has" data-act="atts" data-id="${r._id}" aria-label="عرض المرفقات (${n})">${icon('clip', 16)}${n}</button>`
    : `<button type="button" class="att-btn" data-act="atts" data-id="${r._id}" aria-label="إرفاق ملف" ${can.edit() ? '' : 'disabled'}>${icon('plus', 16)}</button>`;
}
const payBtn = (r) => can.edit() && val(r, 'status') !== PAID
  ? `<button type="button" class="pay-btn" data-act="pay" data-id="${r._id}" aria-label="سداد ${esc(val(r, 'vendor') || '')}">سداد</button>` : '';
const statusBtn = (r, cls) => { const s = val(r, 'status');
  return `<button type="button" class="${cls} st-open ${statusCls(s)}" data-act="pays" data-id="${r._id}" aria-label="دفعات العملية — ${esc(statusLabel(s))}" title="عرض الدفعات">${esc(statusLabel(s))}</button>`; };
function statusSel(r){
  const cur = val(r, 'status') || '', known = [PAID, UNPAID, PARTIAL];
  const unk = known.includes(cur) ? (S.mode === 'proc' ? 'غير محدد' : '') : cur;
  return `<label class="sr-only" for="status-${r._id}">حالة السداد</label><select id="status-${r._id}" class="cell-sel st-sel ${statusCls(cur)}" data-cell="status" data-id="${r._id}">${
    [...known, unk].map(v => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(statusLabel(v))}</option>`).join('')}</select>`;
}
const statusCell = (r) => `<div class="st-cell">${can.edit() ? statusSel(r) : statusBtn(r, 'pill')}${payBtn(r)}</div>`;
const restBtn = (r) => `<button type="button" class="rest-open" data-act="pays" data-id="${r._id}" aria-label="دفعات العملية — المتبقي" title="عرض الدفعات">${remainingCell(r)}</button>`;
function actCell(r){
  return `<div class="acts">${can.del() ? `<button type="button" class="icon-btn danger" data-act="del" data-id="${r._id}" aria-label="حذف">${icon('trash', 18)}</button>` : ''}</div>`;
}
const companyCell = (r) => `${r._custom ? '<span class="pill st-unk badge-added">مُضاف</span> ' : ''}<span class="clip">${esc(val(r, 'company') || '—')}</span>`;
const saveCell = (n) => (Number(n) || 0) > 0 ? `<span style="color:var(--save);font-weight:600">${money(n)}</span>` : money(0);
const restSpan = (n) => `<span style="color:var(${Math.round(n * 100) !== 0 ? '--danger' : '--save'});font-weight:600">${money(n)}</span>`;
const remainingCell = (r) => restSpan(remainingDue(r));
function colBtn(k){
  const d = colDef(k), on = !!S.colf[k];
  return `<button type="button" class="colf-btn${on ? ' on' : ''}" data-act="colFilter" data-k="${k}" aria-pressed="${on}" aria-label="ترتيب وتصفية عمود ${esc(d.label)}" title="ترتيب وتصفية عمود ${esc(d.label)}">${icon('filter', 14)}</button>`;
}
const monthName = (r) => monthOf(r) ? MONTHS[+monthOf(r) - 1] : '—';

function recordColumns(){
  if(S.mode === 'proc') return [
    { k: 'date', h: 'التاريخ', p: 1, c: r => dateCell(val(r, 'date')) },
    { k: 'company', h: 'الشركة', p: 1, c: companyCell },
    { k: 'order', h: 'رقم الطلب', p: 1, c: r => `<span class="num clip clip-order">${esc(val(r, 'order') || '—')}</span>` },
    { k: 'vendor', h: 'المورد', p: 1, c: r => lazyCell(r, 'vendor') },
    { k: 'cat', h: 'الفئة', p: 1, c: r => lazyCell(r, 'cat') },
    { k: 'amount', h: 'المبلغ', p: 1, cls: 'amt', c: r => money(val(r, 'amount')) },
    { k: 'savings', h: 'التوفير', p: 1, c: r => saveCell(val(r, 'savings')) },
    { k: 'method', h: 'طريقة الدفع', p: 1, c: r => selCell(r, 'method', optionList('method')) },
    { k: 'status', h: 'حالة السداد', p: 1, c: statusCell },
    { k: 'remaining', h: 'المتبقي', p: 1, cls: 'amt', c: restBtn },
    { k: 'atts', h: 'المرفق', p: 1, c: attCell },
    { k: 'notes', h: 'ملاحظات', p: 1, cls: 'c-notes', c: noteCell },
    { k: 'month', h: 'الشهر', p: 4, c: monthName },
    { k: 'quarter', h: 'الربع', p: 4, c: r => QUARTER_AR[quarterOf(r)] },
    { k: 'by', h: 'أضيف بواسطة', p: 4, c: r => esc(userName(val(r, 'by'))) },
    { h: '<span class="sr-only">الإجراءات</span>', p: 1, c: actCell }
  ];
  return [
    { k: 'date', h: 'التاريخ', p: 1, c: r => dateCell(val(r, 'date')) },
    { k: 'company', h: 'اسم الشركة', p: 1, c: r => `${r._custom ? '<span class="pill st-unk badge-added">مُضاف</span> ' : ''}${comboCell(r, 'company')}` },
    { k: 'service', h: 'نوع الخدمة', p: 1, c: r => comboCell(r, 'service') },
    { k: 'statement', h: 'البيان', p: 1, c: r => textCell(r, 'statement') },
    { k: 'maint', h: 'نوع الصيانة', p: 1, c: r => comboCell(r, 'maint') },
    { k: 'vendor', h: 'اسم المورد', p: 1, c: r => comboCell(r, 'vendor') },
    { k: 'invNo', h: 'رقم الفاتورة', p: 1, c: r => `<span class="num">${esc(val(r, 'invNo') || '—')}</span>` },
    { k: 'order', h: 'رقم الطلب', p: 1, c: r => `<span class="num">${esc(val(r, 'order') || '—')}</span>` },
    { k: 'matAfter', h: 'مبلغ المواد بعد التوفير', p: 1, cls: 'amt', c: r => money(val(r, 'matAfter')) },
    { k: 'matBefore', h: 'مبلغ المواد قبل التوفير', p: 1, cls: 'amt', c: r => money(val(r, 'matBefore')) },
    { k: 'labAfter', h: 'شغل اليد بعد التوفير', p: 1, cls: 'amt', c: r => money(val(r, 'labAfter')) },
    { k: 'labBefore', h: 'شغل اليد قبل التوفير', p: 1, cls: 'amt', c: r => money(val(r, 'labBefore')) },
    { k: 'method', h: 'طريقة الدفع', p: 1, c: r => comboCell(r, 'method') },
    { k: 'status', h: 'حالة السداد', p: 1, c: statusCell },
    { k: 'remaining', h: 'المتبقي', p: 1, cls: 'amt', c: restBtn },
    { k: 'invType', h: 'نوع الفاتورة', p: 1, c: r => comboCell(r, 'invType') },
    { k: 'notes', h: 'الملاحظات', p: 1, c: noteCell },
    { k: 'matSave', h: 'إجمالي توفير المواد', p: 1, c: r => saveCell(val(r, 'matBefore') - val(r, 'matAfter')) },
    { k: 'labSave', h: 'إجمالي توفير شغل اليد', p: 1, c: r => saveCell(val(r, 'labBefore') - val(r, 'labAfter')) },
    { k: 'atts', h: 'المرفق', p: 1, c: attCell },
    { h: '<span class="sr-only">الإجراءات</span>', p: 1, c: actCell }
  ];
}
function latestColumns(){
  return [
    { h: 'التاريخ', p: 1, c: r => dateCell(val(r, 'date')) },
    { h: 'الشركة', p: 1, c: r => esc(val(r, 'company')) },
    { h: 'رقم الطلب', p: 2, c: r => `<span class="num">${esc(val(r, 'order'))}</span>` },
    { h: 'المورد', p: 1, c: r => esc(val(r, 'vendor')) },
    { h: M().subLbl, p: 1, c: r => esc(subOf(r)) },
    { h: 'طريقة الدفع', p: 2, c: r => esc(val(r, 'method')) },
    { h: 'التوفير', p: 3, c: r => saveCell(saved(r)) },
    { h: 'أضيف بواسطة', p: 3, c: r => esc(userName(val(r, 'by'))) },
    { h: M().costLbl, p: 1, cls: 'amt', c: r => money(cost(r)) },
    { h: 'الحالة', p: 1, c: r => pill(val(r, 'status')) }
  ];
}
function table(cols, list, rowEdit){
  const bold = Date.now() < S.justChanged.until ? S.justChanged.ids : null, canRow = rowEdit && can.edit();
  const phone = window.innerWidth < 900;
  return `<table><thead><tr>${cols.map(c => `<th class="c-p${c.p}">${c.k ? `<span class="th-in"><span>${c.h}</span>${colBtn(c.k)}</span>` : c.h}</th>`).join('')}</tr></thead>
    <tbody>${list.map(r => `<tr class="${phone ? 'row-open' : canRow ? 'row-edit' : ''}${bold && bold.has(r._id) ? ' just-changed' : ''}" ${phone ? `tabindex="0" data-open="${r._id}" aria-label="${esc(val(r, 'vendor'))} — اضغط لعرض كل التفاصيل"` : canRow ? `tabindex="0" data-row="${r._id}" aria-label="${esc(val(r, 'vendor') || val(r, 'company') || '')} — اضغط لتعديل العملية"` : ''}>${cols.map(c =>
      `<td class="c-p${c.p} ${c.cls || ''}">${c.c(r)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function latestTable(list){
  return `<div class="card tbl-card"><div class="card-h"><h2>آخر العمليات</h2>
    <button type="button" class="view-all" data-go="records">عرض كل العمليات ←</button></div>
    ${list.length ? `<div class="tbl-wrap">${table(latestColumns(), list.slice(0, 5))}</div>`
      : '<div class="empty"><b>لا توجد عمليات</b>غيّر الربع أو التحديد لعرض عمليات.</div>'}</div>`;
}
function recordCard(r, tools){
  const ro = !can.edit(), flag = F().hasFlag && val(r, 'flag');
  return `<article class="rcard${S.justChanged.ids.has(r._id) && Date.now() < S.justChanged.until ? ' just-changed' : ''}" data-open="${r._id}">
    <span class="initial ini-${compIdx(val(r, 'company'))}" aria-label="${esc(val(r, 'company'))}">${initial(val(r, 'company'))}</span>
    <div class="rc-body">
      <div class="rc-top"><span class="rc-vendor">${r._custom ? '<span class="pill st-unk badge-added">مُضاف</span> ' : ''}${esc(val(r, 'vendor'))}</span><span class="rc-amt">${money(cost(r))}</span></div>
      <div class="rc-bot"><span>${dateRel(val(r, 'date'))} · ${esc(subOf(r))}</span>${statusBtn(r, 'rc-st')}</div>
      ${tools ? `
        ${S.mode === 'maint' && val(r, 'statement') ? `<div class="rc-bot"><span>${esc(val(r, 'statement'))}</span></div>` : ''}
        <div class="rc-bot"><span>${paysOf(r).length ? `المدفوع ${money(paidOf(r))}` : ''}</span><span>المتبقي ${remainingCell(r)}</span></div>
        ${val(r, 'notes') ? `<div class="rc-note ${flag ? 'flagged' : ''}">${flag ? '★ ' : ''}${esc(val(r, 'notes'))}</div>` : ''}
        <div class="rc-tools">
          ${payBtn(r)}<span class="grow"></span>
          ${F().hasFlag ? `<button type="button" class="icon-btn flag-btn ${flag ? 'on' : ''}" data-act="flag" data-id="${r._id}" aria-label="${flag ? 'إلغاء التمييز' : 'تمييز الملاحظة للانتباه'}" ${ro ? 'disabled' : ''}>${icon('star')}</button>` : ''}
          <button type="button" class="icon-btn" data-act="atts" data-id="${r._id}" aria-label="المرفقات (${S.attCount[S.mode][r._id] || 0})">${icon('clip')}</button>
          ${can.edit() ? `<button type="button" class="icon-btn" data-act="edit" data-id="${r._id}" aria-label="تعديل">${icon('edit')}</button>` : ''}
          ${can.del() ? `<button type="button" class="icon-btn danger" data-act="del" data-id="${r._id}" aria-label="حذف">${icon('trash')}</button>` : ''}
        </div>` : ''}
    </div></article>`;
}

function scrOverview(){
  const list = scopeRows(), all = list;
  const monthKey = TODAY.slice(0, 7), mName = MONTHS[Number(TODAY.slice(5, 7)) - 1];
  const current = !S.allYears && S.year === TODAY.slice(0, 4);
  const ht = totals(current ? all.filter(r => String(val(r, 'date') || '').startsWith(monthKey)) : all);
  const latest = list.slice().sort((a, b) => String(val(b, 'date') || '').localeCompare(String(val(a, 'date') || '')));
  const phone = `<div class="ph-only">
    <header class="ph-head">
      <div class="ph-who">${avatarHTML(S.me.id, 'ph-avatar', S.me.name || S.me.email)}<div><div class="ph-greet">${new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير'}</div><h1 class="ph-name">${esc(S.me.name || 'مرحبًا')}</h1></div></div>
      <div class="seg seg-ph" role="group" aria-label="اختر اللوحة">
        <button type="button" class="seg-opt ${S.mode === 'proc' ? 'on' : ''}" data-mode="proc">المشتريات</button>
        <button type="button" class="seg-opt ${S.mode === 'maint' ? 'on' : ''}" data-mode="maint">الصيانة</button></div>
    </header>
    <section class="hero" aria-label="ملخص الشهر">
      <div class="hero-top"><span>${M().heroWord} ${current ? mName : (S.allYears ? 'كل السنوات' : 'سنة ' + S.year)}</span><span class="hero-live">${S.live === false ? '○ غير متصل' : '● مباشر'}</span></div>
      <div class="hero-amt${jc()}">${money(ht.cost)}</div>
      <div class="hero-tiles">
        <div class="hero-tile"><span>التوفير</span><b class="t-save">${money(ht.saved)}</b></div>
        <div class="hero-tile"><span>لم يتم السداد</span><b class="t-pend">${ht.pending} ${ht.pending === 1 ? 'عملية' : 'عمليات'}</b></div>
      </div>
    </section>
    <nav class="quick" aria-label="إجراءات سريعة">
      <button type="button" data-act="add" ${can.edit() ? '' : 'disabled'}>${icon('plus', 22)}إضافة</button>
      <button type="button" data-act="phSearch">${icon('search', 22)}بحث</button>
      <button type="button" data-go="days">${icon('calendar', 22)}تقرير أيام</button>
    </nav>
    <div class="sec-h"><h2>آخر العمليات</h2><button type="button" class="view-all" data-go="records">الكل</button></div>
    <div class="rcards">${latest.slice(0, 5).map(r => recordCard(r, false)).join('') || '<div class="empty"><b>لا توجد عمليات بعد</b>ابدأ بزر الإضافة</div>'}</div>
  </div>`;
  const t = totals(list);
  const desk = `<div class="dk-only">${pageHead('نظرة عامة')}${emptyYear()}${kpis(t, list)}
    <div class="row-2-1">${monthlyChart(list, true)}${companyCard(true)}</div>${latestTable(latest)}</div>`;
  return desk + phone;
}

function reportFilters(){
  const one = (d) => { const on = !!S.repf[d.k];
    return `<button type="button" class="rep-f${on ? ' on' : ''}" data-act="colFilter" data-scope="rep" data-k="${d.k}" aria-pressed="${on}" aria-label="تصفية التقرير حسب ${esc(d.label)}">${icon('filter', 14)}<span>${esc(d.label)}</span></button>`; };
  const n = repFilterCount();
  const preset = (v, l) => { const p = periodPreset(v), on = S.period.from === p.from && S.period.to === p.to;
    return `<button type="button" class="rep-f${on ? ' on' : ''}" data-act="periodPreset" data-v="${v}" aria-pressed="${on}">${l}</button>`; };
  return `<section class="card rep-filters" aria-label="فلاتر التقرير"><div class="card-h"><h2>فلاتر التقرير</h2>
      <span class="card-note${jc()}">${resultLine(overviewRows())}</span></div>
    <button type="button" class="btn btn-ghost rep-sheet-btn ph-only" data-act="repSheet">${icon('filter', 18)} فلاتر التقرير${n ? ` (${n})` : ''}</button>
    <div class="rep-period"><label class="fld"><span>من تاريخ</span><input type="date" id="repFrom" data-period="from" value="${esc(S.period.from)}" max="${esc(S.period.to)}"></label>
      <label class="fld"><span>إلى تاريخ</span><input type="date" id="repTo" data-period="to" value="${esc(S.period.to)}" min="${esc(S.period.from)}"></label></div>
    <div class="rep-presets ph-only" role="group" aria-label="فترات جاهزة">${preset('month', 'هذا الشهر')}${preset('3m', 'آخر 3 أشهر')}${preset('year', 'هذه السنة')}</div>
    <div class="rep-fields" role="group" aria-label="حقول التصفية">${colDefs().map(one).join('')}</div></section>`;
}
const repFilterCount = () => Object.keys(S.repf).length + S.quarters.length + (S.period.from || S.period.to ? 1 : 0);
function periodPreset(v){
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const t = parseDate(TODAY), y = t.getFullYear(), m = t.getMonth();
  if(v === 'month') return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
  if(v === '3m') return { from: iso(new Date(y, m - 3, t.getDate() + 1)), to: TODAY };
  const yr = S.allYears ? y : +S.year; return { from: `${yr}-01-01`, to: `${yr}-12-31` };
}
function scrReports(){
  const list = overviewRows(), t = totals(list);
  return `<div class="rep-page">${pageHead('التقارير', { excel: true })}${quarterTabs()}${emptyYear()}${reportFilters()}${crossChips()}${kpis(t)}
    <div class="row-2-1">${monthlyChart(chartRows())}${companyCard()}</div>
    <div class="row-1-2">${ringCard(t)}${explorerCard()}</div>
    <div class="rep-export ph-only"><button type="button" class="btn btn-primary" data-act="excel">${icon('download', 18)} تصدير إلى Excel</button></div></div>`;
}

const PER_PAGE = 50;
const activeFilterCount = () => Object.keys(S.colf).length;
const clearColfBtn = () => `<button type="button" class="btn btn-ghost btn-sm" data-act="clearColf" ${anyColf() || S.sort ? '' : 'disabled'}>${icon('x', 16)} مسح الفلاتر</button>`;
function resultLine(list){ const t = totals(list); return `${list.length} عملية · ${money(t.cost)} · توفير ${money(t.saved)}`; }
function pagerHTML(total){
  const pages = Math.max(1, Math.ceil(total / PER_PAGE)), cur = S.page, from = (cur - 1) * PER_PAGE;
  const btn = (label, page, cls, off) => `<button type="button" class="${cls || ''}" data-act="page" data-v="${page}" ${off ? 'disabled' : ''} ${cls === 'on' ? 'aria-current="page"' : ''}>${label}</button>`;
  if(S.mode === 'proc'){
    if(pages <= 1) return '';
    const set = new Set([1, pages, cur - 1, cur, cur + 1]);
    if(cur <= 3) [2, 3, 4].forEach(n => set.add(n));
    if(cur >= pages - 2) [pages - 1, pages - 2, pages - 3].forEach(n => set.add(n));
    const list = [...set].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
    let nums = ''; list.forEach((n, i) => { if(i && n - list[i - 1] > 1) nums += '<span class="pg-gap">…</span>'; nums += btn(n, n, n === cur ? 'on' : ''); });
    return `<nav class="pager" aria-label="صفحات الجدول"><span class="pg-info">${from + 1}–${Math.min(cur * PER_PAGE, total)} من ${total}</span>
      ${btn('‹ الأحدث', cur - 1, 'nav', cur === 1)}${nums}${btn('الأقدم ›', cur + 1, 'nav', cur === pages)}</nav>`;
  }
  if(pages <= 1) return `<nav class="pager" aria-label="صفحات الجدول"><span class="pg-info">عرض ${total} عملية</span></nav>`;
  const set = new Set([1, pages]); for(let p = cur - 2; p <= cur + 2; p++) if(p >= 1 && p <= pages) set.add(p);
  const list = [...set].sort((a, b) => a - b);
  let nums = '', prev = 0; list.forEach(p => { if(prev && p - prev > 1) nums += '<span class="pg-gap">…</span>'; nums += btn(p, p, p === cur ? 'on' : ''); prev = p; });
  return `<nav class="pager" aria-label="صفحات الجدول"><span class="pg-info">${from + 1}–${Math.min(cur * PER_PAGE, total)} من ${total} عملية</span>
    ${btn('السابق ›', cur - 1, 'nav', cur === 1)}${nums}${btn('‹ التالي', cur + 1, 'nav', cur === pages)}</nav>`;
}
function scrRecords(){
  const list = recordRows();
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  if(S.page > pages) S.page = pages;
  const page = list.slice((S.page - 1) * PER_PAGE, S.page * PER_PAGE);
  const n = activeFilterCount();
  const emptyMsg = `<div class="empty"><b>لا توجد عمليات مطابقة — السجل فارغ لهذه الفلاتر</b>جرّب «مسح الفلاتر» أو اختيار سنة أخرى.</div>`;
  return `${pageHead('العمليات', { search: true, searchIn: true })}
    <section class="card tbl-card rec-card dk-only" aria-label="سجل العمليات"><div class="card-h"><h2>${S.mode === 'proc' ? 'سجل العمليات التفصيلي' : 'سجل عمليات الصيانة التفصيلي'}</h2>
      <div class="tbl-tools"><span class="card-note ${jc().trim()}">${resultLine(list)}</span>${clearColfBtn()}
        <button type="button" class="btn btn-ghost btn-sm" data-go="days">${icon('calendar', 18)} تقرير أيام محددة</button>
        <button type="button" class="btn btn-ghost btn-sm" data-go="reports">${icon('download', 18)} تصدير إلى Excel</button></div></div>
      ${list.length ? `<div class="tbl-wrap">${table(recordColumns(), page, true)}</div>${pagerHTML(list.length)}` : emptyMsg}</section>
    <div class="ph-only">
      <div class="ph-search">
        <div class="search">${icon('search', 18)}<label class="sr-only" for="phSearch">بحث</label>
          <input type="search" id="phSearch" data-f="search" placeholder="${searchPh()}" value="${esc(S.f.search)}"></div>
        ${searchInSelect('phSearchIn')}
      </div>
      <div class="ph-tools">
        <button type="button" class="btn btn-ghost btn-sm" data-act="filterSheet">${icon('filter', 18)} الفلاتر${n ? ` (${n})` : ''}</button>
        ${clearColfBtn()}
        <button type="button" class="icon-btn" style="border:1px solid var(--line);background:var(--surface);margin-inline-start:auto" data-go="reports" aria-label="تصدير إلى Excel من التقارير">${icon('download')}</button>
      </div>
      <p class="note">${resultLine(list)}</p>
      <div class="rcards">${page.map(r => recordCard(r, true)).join('') || emptyMsg}</div>${pagerHTML(list.length)}
    </div>`;
}

function scrDays(){
  const [y, m] = S.calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay(), dim = new Date(y, m, 0).getDate();
  const counts = {};
  rows().forEach(r => { const d = val(r, 'date'); if(d) counts[d] = (counts[d] || 0) + 1; });
  const cells = [];
  for(let i = 0; i < first; i++) cells.push('<span class="cal-pad"></span>');
  for(let d = 1; d <= dim; d++){
    const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, c = counts[key] || 0, on = S.daysSel.includes(key);
    cells.push(`<button type="button" class="cal-day ${c ? 'has' : ''} ${on ? 'on' : ''} ${key === TODAY ? 'today' : ''}" data-act="day" data-v="${key}" aria-pressed="${on}" aria-label="${dateLong(key)}${c ? '، ' + c + ' عملية' : ''}">${d}${c ? `<small>${c}</small>` : ''}</button>`);
  }
  const sel = rows().filter(r => S.daysSel.includes(val(r, 'date'))).sort((a, b) => String(val(a, 'date')).localeCompare(String(val(b, 'date')))), t = totals(sel);
  const thisYear = +TODAY.slice(0, 4);
  let minYear = thisYear; Object.keys(counts).forEach(d => { const yy = +d.slice(0, 4); if(yy && yy < minYear) minYear = yy; });
  const years = []; for(let yy = thisYear + 1; yy >= minYear; yy--) years.push(yy);
  if(!years.includes(y)) years.push(y);
  return `${pageHead('تقرير أيام محددة')}
  <div class="row-2-1">
    <section class="card" aria-label="التقويم">
      <p class="note">اختر يومًا واحدًا أو عدة أيام من التقويم. الأيام التي فيها عمليات تظهر بإطار ورقم. التقرير يشمل كل عمليات الأيام المختارة بغض النظر عن الفلاتر الحالية.</p>
      <div class="cal-head">
        <button type="button" class="icon-btn" data-act="calNav" data-v="-1" aria-label="الشهر السابق">${icon('chevR')}</button>
        <div class="grow"><label class="sr-only" for="calM">الشهر</label><select id="calM" data-act-change="calMonth">${MONTHS.map((n, i) => `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <label class="sr-only" for="calY">السنة</label><select id="calY" data-act-change="calYear">${years.map(v => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <button type="button" class="icon-btn" data-act="calNav" data-v="1" aria-label="الشهر التالي">${icon('chevL')}</button>
      </div>
      <div class="cal-grid">${['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].map(n => `<span class="cal-name">${n}</span>`).join('')}${cells.join('')}</div>
      <div class="filters-actions"><span class="hint">اضغط على أي يوم لاختياره، واضغطه مرة أخرى لإلغائه.</span>
        <button type="button" class="btn btn-ghost btn-sm" data-act="calToday" style="margin-inline-start:auto">اليوم</button></div>
    </section>
    <section class="card flex-card" aria-label="ملخص الأيام المختارة">
      <div class="card-h"><h2>الأيام المختارة</h2><span class="card-note">${S.daysSel.length} يوم</span></div>
      <div class="cross-chips">${S.daysSel.slice().sort().map(d => `<button type="button" class="chip" data-act="day" data-v="${d}" aria-label="إزالة ${dateLong(d)}">${dateLong(d)}${icon('x')}</button>`).join('') || '<span class="hint">لم تختر أي يوم بعد.</span>'}</div>
      <div class="days-sum"><div>العمليات<b>${t.count}</b></div><div>${S.mode === 'proc' ? 'المصروفات' : 'التكلفة'}<b>${money(t.cost)}</b></div><div>التوفير<b>${money(t.saved)}</b></div></div>
      <div class="filters-actions" style="margin-top:auto;padding-top:16px">
        <button type="button" class="btn btn-ghost" data-act="daysClear" ${S.daysSel.length ? '' : 'disabled'}>مسح الكل</button>
        <button type="button" class="btn btn-primary" data-act="daysExport" ${t.count ? '' : 'disabled'}>${icon('download', 18)} تصدير Excel</button>
      </div>
    </section>
  </div>
  ${sel.length ? `<section class="card tbl-card"><div class="card-h"><h2>عمليات الأيام المختارة</h2></div><div class="tbl-wrap dk-only">${table(latestColumns(), sel)}</div>
    <div class="rcards ph-only">${sel.map(r => recordCard(r, false)).join('')}</div></section>` : ''}`;
}

const ACT_LABEL = { insert: 'إضافة', update: 'تعديل', delete: 'حذف', restore: 'استرجاع' };
const stamp = (iso) => { if(!iso) return ''; const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const payAct = (a) => a.field !== 'دفعة' ? null : !a.old_value ? 'سداد' : !a.new_value ? 'إلغاء سداد' : 'تعديل دفعة';
const actLabel = (a) => payAct(a) || ACT_LABEL[a.action] || a.action;
const actClass = (a) => { const p = payAct(a); return p === 'سداد' ? 'st-paid' : p === 'إلغاء سداد' ? 'st-pend' : a.action === 'delete' ? 'st-pend' : a.action === 'insert' || a.action === 'restore' ? 'st-paid' : 'st-unk'; };
function auditRec(a){
  const id = a.record_id != null ? a.record_id : a.payment_id;
  const r = id == null ? null : rows().find(x => String(x._id) === String(id));
  const text = r ? [val(r, 'vendor') || val(r, 'company') || '—', val(r, 'order'), val(r, 'date')].filter(Boolean).join(' · ')
    : a.action === 'delete' && a.old_value ? a.old_value + ' (محذوفة)' : id != null ? 'عملية محذوفة' : '—';
  return { id, r, text };
}
const AUDIT_ACTS = [['insert', 'إضافة'], ['update', 'تعديل'], ['delete', 'حذف'], ['restore', 'استرجاع'], ['pay', 'سداد'], ['unpay', 'إلغاء سداد'], ['payedit', 'تعديل دفعة']];
const auditFiltered = () => Object.values(S.auditF).some(Boolean);
function auditFilters(){
  const f = S.auditF, people = (S.profiles || []).filter(p => p.email);
  return `<div class="audit-f" role="group" aria-label="تصفية سجل التغييرات">
    <label class="fld"><span>الموظف</span><select id="auditUser" data-audit-f="user"><option value="">كل الموظفين</option>${people.map(p => `<option value="${esc(p.email)}" ${f.user === p.email ? 'selected' : ''}>${esc(userName(p.email) !== '—' ? userName(p.email) : p.email)}</option>`).join('')}</select></label>
    <label class="fld"><span>الإجراء</span><select id="auditAct" data-audit-f="act"><option value="">كل الإجراءات</option>${AUDIT_ACTS.map(([v, l]) => `<option value="${v}" ${f.act === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="fld"><span>من تاريخ</span><input type="date" id="auditFrom" data-audit-f="from" value="${esc(f.from)}"></label>
    <label class="fld"><span>إلى تاريخ</span><input type="date" id="auditTo" data-audit-f="to" value="${esc(f.to)}"></label>
    <button type="button" class="btn btn-ghost btn-sm" data-act="auditClear" ${auditFiltered() ? '' : 'disabled'}>${icon('x', 16)} مسح الفلاتر</button></div>`;
}
function scrAudit(){
  const list = S.cache.audit;
  const body = list == null ? '<div class="empty">جارِ التحميل…</div>'
    : !list.length ? `<div class="empty"><b>${auditFiltered() ? 'لا توجد تغييرات مطابقة لهذه الفلاتر' : 'لا توجد تغييرات مسجّلة بعد'}</b></div>`
    : `<div class="tbl-wrap"><table class="stack audit-tbl"><thead><tr><th>الوقت</th><th>المستخدم</th><th>الإجراء</th><th>العملية</th><th>الحقل</th><th>قبل</th><th>بعد</th></tr></thead>
  <tbody>${list.map(a => { const rec = auditRec(a);
    return `<tr ${rec.id != null ? `class="row-edit" tabindex="0" data-arec="${esc(rec.id)}" aria-label="${esc(rec.text)} — اضغط لفتح العملية"` : ''}><td data-l="الوقت" class="num" style="white-space:nowrap">${stamp(a.at)}</td><td data-l="المستخدم"><span class="who">${avatarHTML(a.actor_email, 'av-sm', a.actor_email)}${esc(userName(a.actor_email) !== '—' ? userName(a.actor_email) : a.actor_email || '—')}</span></td>
    <td data-l="الإجراء"><span class="pill ${actClass(a)}">${esc(actLabel(a))}</span></td>
    <td data-l="العملية" class="audit-rec">${esc(rec.text)}</td>
    <td data-l="الحقل">${esc(a.field || '—')}</td><td data-l="قبل">${esc(a.old_value || '—')}</td><td data-l="بعد">${esc(a.new_value || '—')}</td></tr>`; }).join('')}</tbody></table></div>`;
  return `${pageHead('سجل التغييرات')}<section class="card"><p class="note">كل التغييرات على العمليات، الأحدث أولًا — من نفّذه ومتى وعلى أي عملية وما القيمة قبل وبعد. اضغط على أي سطر لفتح عمليته.</p>${auditFilters()}${body}${list && list.length ? auditPager() : ''}</section>`;
}
function auditPager(){
  const total = S.auditTotal || 0, cur = S.auditPage || 1, pages = Math.max(1, Math.ceil(total / 50)), from = (cur - 1) * 50;
  const info = `<span class="pg-info">${from + 1}–${Math.min(cur * 50, total)} من ${total} تغيير</span>`;
  if(pages <= 1) return `<nav class="pager" aria-label="صفحات سجل التغييرات">${info}</nav>`;
  const btn = (label, page, cls, off) => `<button type="button" class="${cls || ''}" data-act="auditPage" data-v="${page}" ${off ? 'disabled' : ''} ${cls === 'on' ? 'aria-current="page"' : ''}>${label}</button>`;
  const set = new Set([1, pages]); for(let p = cur - 2; p <= cur + 2; p++) if(p >= 1 && p <= pages) set.add(p);
  let nums = '', prev = 0; [...set].sort((a, b) => a - b).forEach(p => { if(prev && p - prev > 1) nums += '<span class="pg-gap">…</span>'; nums += btn(p, p, p === cur ? 'on' : ''); prev = p; });
  return `<nav class="pager" aria-label="صفحات سجل التغييرات">${info}${btn('السابق ›', cur - 1, 'nav', cur === 1)}${nums}${btn('‹ التالي', cur + 1, 'nav', cur === pages)}</nav>`;
}

function scrTrash(){
  const list = S.cache.trash, maint = S.mode === 'maint';
  const body = list == null ? '<div class="empty">جارِ التحميل…</div>'
    : !list.length ? '<div class="empty"><b>لا توجد عمليات محذوفة</b>أي عملية تحذفها تظهر هنا ويمكن استرجاعها.</div>'
    : `<div class="tbl-wrap"><table class="stack"><thead><tr><th>التاريخ</th><th>الشركة</th>${maint ? '<th>نوع الصيانة</th>' : ''}<th>المورد</th><th>${maint ? 'الإجمالي' : 'المبلغ'}</th><th>تاريخ الحذف</th><th>استرجاع</th></tr></thead>
  <tbody>${list.map(({ rec: r, deletedAt }) => `<tr><td data-l="التاريخ">${dateCell(val(r, 'date'))}</td><td data-l="الشركة">${esc(val(r, 'company'))}</td>${maint ? `<td data-l="نوع الصيانة">${esc(val(r, 'maint'))}</td>` : ''}
    <td data-l="المورد">${esc(val(r, 'vendor'))}</td><td data-l="المبلغ" class="amt">${money(cost(r))}</td><td data-l="تاريخ الحذف" class="num">${stamp(deletedAt)}</td>
    <td data-l="استرجاع"><button type="button" class="btn btn-ghost btn-sm" data-act="restore" data-id="${r._id}" ${can.del() ? '' : 'disabled'}>${icon('restore', 16)} استرجاع</button></td></tr>`).join('')}</tbody></table></div>`;
  return `${pageHead('المحذوفات')}<section class="card"><p class="note">العمليات المحذوفة محفوظة ويمكن استرجاعها في أي وقت. الاسترجاع متاح للمدير فقط.</p>${body}</section>`;
}

function scrUsers(){
  const list = S.cache.users;
  const body = list == null ? '<div class="empty">جارِ التحميل…</div>'
    : list.error ? `<div class="empty"><b>تعذّر تحميل الموظفين</b>${esc(list.error)}</div>`
    : `<div class="tbl-wrap"><table class="stack users-tbl"><thead><tr><th>البريد</th><th>الاسم</th><th>الدور</th><th>الإجراءات</th></tr></thead>
  <tbody>${list.map(u => `<tr><td data-l="البريد">${esc(u.email)}${u.self ? ' <span class="pill st-unk">أنت</span>' : ''}</td><td data-l="الاسم">${esc(u.full_name || '—')}</td>
    <td data-l="الدور"><span class="pill ${u.role === 'admin' ? 'st-paid' : u.role === 'viewer' ? 'st-pend' : 'st-unk'}">${ROLE_AR[u.role] || 'مستخدم'}</span></td>
    <td data-l="الإجراءات"><div style="display:flex;gap:6px;flex-wrap:wrap">${u.self ? '<span class="hint">عدّل حسابك من «الإعدادات»</span>' : `
      <label class="sr-only" for="role-${u.id}">دور ${esc(u.full_name || u.email)}</label>
      <select id="role-${u.id}" class="role-sel" data-act-change="userRole" data-id="${u.id}">${['admin', 'user', 'viewer'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${ROLE_AR[r]}</option>`).join('')}</select>
      <button type="button" class="btn btn-ghost btn-sm" data-act="userName" data-id="${u.id}">تعديل الاسم</button>
      <button type="button" class="btn btn-ghost btn-sm" data-act="userPass" data-id="${u.id}">كلمة مرور</button>
      <button type="button" class="btn btn-ghost btn-sm" data-act="userDel" data-id="${u.id}" style="color:var(--danger)">حذف</button>`}</div></td></tr>`).join('')}</tbody></table></div>`;
  return `${pageHead('الموظفون والصلاحيات')}
  <section class="card" style="margin-bottom:16px" aria-label="إضافة موظف"><div class="card-h"><h2>إضافة موظف</h2>
    <span class="card-note">مدير: كل الصلاحيات · مستخدم: إضافة وتعديل · مطّلع: اطّلاع فقط</span></div>
    <form class="form-grid" id="userForm" novalidate style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
      <label class="fld"><span>البريد الإلكتروني</span><input type="email" name="email" placeholder="name@example.com" required></label>
      <label class="fld"><span>كلمة المرور</span><input type="text" name="pass" placeholder="8 أحرف على الأقل" required></label>
      <label class="fld"><span>الاسم (اختياري)</span><input type="text" name="name" placeholder="الاسم الكامل"></label>
      <label class="fld"><span>الدور</span><select name="role"><option value="viewer" selected>مطّلع</option><option value="user">مستخدم</option><option value="admin">مدير</option></select></label>
      <div class="full" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><button type="submit" class="btn btn-primary">+ إضافة موظف</button><span class="form-msg" id="userMsg" role="status"></span></div>
    </form></section>
  <section class="card">${body}</section>`;
}

const SCREENS = { overview: scrOverview, reports: scrReports, records: scrRecords, days: scrDays, audit: scrAudit, trash: scrTrash, users: scrUsers };
