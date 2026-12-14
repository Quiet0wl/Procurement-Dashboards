// The demo is pinned to a fixed date so its charts and reports always look the same.
const TODAY = DEMO ? '2026-12-10' : new Date().toISOString().slice(0, 10);
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const QUARTER_AR = ['بدون تاريخ', 'الربع الأول', 'الربع الثاني', 'الربع الثالث', 'الربع الرابع'];

const PAGE_MODE = document.documentElement.dataset.page === 'maint' ? 'maint' : 'proc';
const SITE_ROOT = new URL(PAGE_MODE === 'maint' ? '../' : './', location.href.split(/[?#]/)[0]).href;
// Switching dashboards changes the URL without a reload, so assets must keep resolving from the site root.
(function fixBase(){
  let b = document.querySelector('base');
  if(!b){ b = document.createElement('base'); document.head.prepend(b); }
  b.href = SITE_ROOT;
})();

const S = {
  loggedIn: false,
  me: { id: '', email: '', name: '', role: 'admin', maintAdmin: false },
  mode: PAGE_MODE,
  theme: 'light',
  screen: 'overview',
  year: '2026',
  allYears: false,
  quarters: [],
  repf: {},
  period: { from: '', to: '' },
  colf: {},
  sort: null,
  f: null,
  page: 1,
  daysSel: [],
  calMonth: TODAY.slice(0, 7),
  data: { proc: [], maint: [] },
  settings: { proc: { activeYear: '2026', startedYears: [], hiddenValues: [] }, maint: { activeYear: '2026', startedYears: [], hiddenValues: [] } },
  attCount: { proc: {}, maint: {} },
  justChanged: { ids: new Set(), until: 0 }
};
const blankFilters = () => ({ search: '', searchIn: 'all' });
S.f = blankFilters();

const ROLE_AR = { admin: 'مدير', user: 'مستخدم', viewer: 'مطّلع' };
const statusLabel = (s) => s || 'غير محدد';

const MODE = {
  proc: {
    name: 'المشتريات', noun: 'عملية شراء', add: 'عملية شراء جديدة', spend: 'إجمالي المصروفات', heroWord: 'مصروفات',
    chartTitle: 'المصروفات حسب الشهر', spendLegend: 'المصروفات', ringNote: 'التوفير كنسبة من إجمالي المصروفات', ringOf: 'من إجمالي المصروفات',
    avg: 'متوسط قيمة العملية', search: 'ابحث برقم الطلب أو المورد', minLbl: 'أقل مبلغ', maxLbl: 'أعلى مبلغ', costLbl: 'المبلغ', subLbl: 'الفئة',
    dims: [['quarter', 'الربع'], ['cat', 'الفئة'], ['status', 'حالة السداد'], ['method', 'طريقة الدفع']]
  },
  maint: {
    name: 'الصيانة', noun: 'عملية صيانة', add: 'عملية صيانة جديدة', spend: 'إجمالي التكلفة بعد التوفير', heroWord: 'تكاليف',
    chartTitle: 'تكاليف الصيانة حسب الشهر', spendLegend: 'التكلفة', ringNote: 'التوفير كنسبة من التكلفة قبل التوفير', ringOf: 'من التكلفة قبل التوفير',
    avg: 'متوسط تكلفة العملية', search: 'ابحث بالمورد أو البيان أو رقم الفاتورة', minLbl: 'أقل تكلفة', maxLbl: 'أعلى تكلفة', costLbl: 'التكلفة', subLbl: 'نوع الخدمة',
    dims: [['quarter', 'الربع'], ['maint', 'نوع الصيانة'], ['service', 'نوع الخدمة'], ['invType', 'نوع الفاتورة'], ['method', 'طريقة الدفع'], ['status', 'حالة السداد']]
  }
};
const M = () => MODE[S.mode];
const F = () => FIELDS[S.mode];
const K = (name) => FIELDS[S.mode].K[name];
const val = (r, name) => r[K(name)];
const rows = () => S.data[S.mode];
const findRec = (id) => rows().find(r => r._id === id);

const BASE_YEAR = S.mode === 'proc' ? '2026' : TODAY.slice(0, 4);
const yearOf = (r) => S.mode === 'maint' ? String(r['سنة'] || '') : String(val(r, 'monthKey') || val(r, 'date') || '').slice(0, 4);
function availableYears(){
  const st = S.settings[S.mode];
  const set = new Set(rows().map(yearOf).filter(Boolean));
  set.add(BASE_YEAR); set.add(String(st.activeYear)); (st.startedYears || []).forEach(y => set.add(String(y)));
  return [...set].sort().reverse();
}
const latestYear = () => availableYears()[0];
const yearCount = (y) => rows().filter(r => yearOf(r) === y).length;
const isArchive = () => !S.allYears && S.year !== latestYear();
function canRevert(){
  const ys = availableYears(), latest = ys[0], below = ys.length > 1 ? ys[1] : null;
  return !!below && latest !== BASE_YEAR && yearCount(latest) === 0;
}

const can = {
  edit: () => S.me.role !== 'viewer',
  add: () => S.me.role !== 'viewer' && !isArchive() && !S.allYears,
  year: () => S.me.role !== 'viewer' && !isArchive() && !S.allYears,
  del: () => S.me.role === 'admin' || S.me.maintAdmin,
  admin: () => S.me.role === 'admin' || S.me.maintAdmin,
  users: () => S.me.role === 'admin'
};

const SAR = '<svg class="sar" role="img" aria-label="ريال"><use href="#sar-symbol"></use></svg>';
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const money = (n) => `<span class="money">${fmt(n)}${SAR}</span>`;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct1 = (a, b) => b ? (a / b * 100).toFixed(1) : '0.0';
function parseDate(d){ const [y, m, day] = String(d).split('-').map(Number); return new Date(y, m - 1, day); }
function dateLong(d){ if(!d) return ''; const x = parseDate(d); return `${x.getDate()} ${MONTHS[x.getMonth()]}، ${DAYS[x.getDay()]}`; }
function formatDayAr(iso){ if(!iso || iso.length < 10) return iso || ''; const x = parseDate(iso); return `${DAYS[x.getDay()]} ${x.getDate()} ${MONTHS[x.getMonth()]} ${iso.slice(0, 4)}`; }
function dateCell(d){ return d ? `<div class="d-main">${esc(d)}</div><div class="d-sub">${dateLong(d)}</div>` : '<span class="d-sub">بدون تاريخ</span>'; }
function dateRel(d){
  if(!d) return 'بدون تاريخ';
  const diff = Math.round((parseDate(TODAY) - parseDate(d)) / 864e5);
  if(diff === 0) return 'اليوم';
  if(diff === 1) return 'أمس';
  const x = parseDate(d); return `${x.getDate()} ${MONTHS[x.getMonth()]}`;
}
const statusCls = (s) => ({ 'تم السداد': 'st-paid', 'لم يتم السداد': 'st-pend', 'سداد جزئي': 'st-part' }[s] || 'st-unk');
const pill = (s) => `<span class="pill ${statusCls(s)}">${esc(statusLabel(s))}</span>`;
const initial = (c) => String(c || '؟').trim().split(/\s+/).pop().replace(/^(لل|ال)/, '').charAt(0) || '؟';

const arCompare = new Intl.Collator('ar').compare;
const uniqSorted = (values) => [...new Set(values.map(v => (v || '').trim()).filter(Boolean))].sort(arCompare);
const COMPANY_ORDER = ['النخبوي القابضة'];
const companyRank = (n) => { const i = COMPANY_ORDER.indexOf(n); return i === -1 ? COMPANY_ORDER.length : i; };
const sortCompanies = (names) => [...names].sort((a, b) => (companyRank(a) - companyRank(b)) || arCompare(a, b));
const companies = () => sortCompanies([...new Set(rows().map(r => val(r, 'company')).filter(Boolean))]);
const compIdx = (c) => Math.max(0, companies().indexOf(c)) % 3;
const dataValues = (name) => [...new Set(rows().map(r => val(r, name) || 'غير محدد'))];
function optsFor(name){
  const field = K(name);
  const fromData = [...new Set(rows().map(r => String(r[field] || '').trim()).filter(Boolean))];
  const hidden = new Set(S.settings[S.mode].hiddenValues || []);
  const merged = [...new Set([...(F().lists[name] || []), ...fromData])].filter(v => fromData.includes(v) || !hidden.has(field + '|' + v));
  return name === 'company' ? sortCompanies(merged) : merged.sort(arCompare);
}
const optionList = (name) => [...new Set([...(F().lists[name] || []), ...uniqSorted(rows().map(r => val(r, name)))])];
async function hideListValue(field, v){
  if(S.me.role === 'viewer') return;
  const st = S.settings[S.mode];
  st.hiddenValues = [...new Set([...(st.hiddenValues || []), field + '|' + v])];
  await Store.saveHidden(S.mode, st.hiddenValues);
}

const SNAP_NAMES = ['company', 'vendor', 'service', 'maint', 'invType', 'method', 'status'];
function normKey(v){
  return String(v == null ? '' : v)
    .replace(/[ـ]/g, '').replace(/[ً-ْٰ]/g, '').replace(/[​-‏‪-‮]/g, '')
    .replace(/[آأإاٱ]/g, 'ا').replace(/[ى]/g, 'ي').replace(/[ة]/g, 'ه')
    .replace(/[ؤ]/g, 'و').replace(/[ئ]/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase();
}
function snapValue(name, v){
  const t = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  if(!t || S.mode !== 'maint' || !SNAP_NAMES.includes(name)) return t;
  const k = normKey(t), matches = optsFor(name).filter(o => normKey(o) === k);
  if(!matches.length) return t;
  if(matches.length === 1) return matches[0];
  const use = usageMap(K(name));
  return matches.sort((a, b) => (use[b] || 0) - (use[a] || 0) || a.length - b.length || a.localeCompare(b, 'ar'))[0];
}
function snapRow(o){ SNAP_NAMES.forEach(n => { if(K(n) in o) o[K(n)] = snapValue(n, o[K(n)]); }); return o; }
function findDuplicate(d){
  const vendor = (d['اسم المورد'] || '').trim(); if(!vendor) return null;
  const inv = (d['رقم الفاتورة'] || '').trim(), date = d['التاريخ'] || '';
  const amt = (Number(d['مواد بعد']) || 0) + (Number(d['شغل اليد بعد']) || 0);
  return rows().find(r => r['اسم المورد'] === vendor && (r['التاريخ'] || '') === date &&
    (inv ? r['رقم الفاتورة'] === inv : (amt > 0 && (r['مواد بعد'] + r['شغل اليد بعد']) === amt))) || null;
}

const cost   = (r) => S.mode === 'proc' ? val(r, 'amount') : val(r, 'matAfter') + val(r, 'labAfter');
const saved  = (r) => S.mode === 'proc' ? val(r, 'savings') : (val(r, 'matBefore') - val(r, 'matAfter')) + (val(r, 'labBefore') - val(r, 'labAfter'));
const before = (r) => S.mode === 'proc' ? val(r, 'amount') : val(r, 'matBefore') + val(r, 'labBefore');
const monthOf = (r) => String(val(r, 'monthKey') || val(r, 'date') || '').slice(5, 7);
const quarterOf = (r) => S.mode === 'maint' ? (Number(val(r, 'quarter')) || 0) : (Number(val(r, 'quarter')) || 1);
const subOf = (r) => S.mode === 'proc' ? val(r, 'cat') : val(r, 'service');
const PARTIAL = 'سداد جزئي', PAID = 'تم السداد', UNPAID = 'لم يتم السداد';
const paysOf = (r) => r._pays || [];
const paidOf = (r) => paysOf(r).reduce((s, p) => s + (Number(p.amount) || 0), 0);
const remainingOf = (r) => cost(r) - paidOf(r);
const remainingDue = remainingOf;
const statusFrom = (count, sum, total) => !count ? UNPAID : sum >= total ? PAID : PARTIAL;
const statusFor = (r) => statusFrom(paysOf(r).length, paidOf(r), cost(r));
const payLine = (p) => `${p.date || '—'} · ${fmt(p.amount)}`;
function dimVal(r, dim){
  if(dim === 'quarter') return QUARTER_AR[quarterOf(r)];
  if(dim === 'status') return statusLabel(val(r, 'status'));
  return val(r, dim) || 'غير محدد';
}

// Charts are greyscale: the largest value gets the darkest shade.
const SHADES = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'];
const shadeFor = (v, values) => SHADES[Math.min(values.filter(x => x > v).length, SHADES.length - 1)];

const scopeRows = () => S.allYears ? rows().slice() : rows().filter(r => yearOf(r) === S.year);
function passPeriod(r){
  const p = S.period, d = val(r, 'date') || '';
  if(!p.from && !p.to) return true;
  return !!d && (!p.from || d >= p.from) && (!p.to || d <= p.to);
}
const passQuarters = (r, qs) => !qs.length || qs.includes(quarterOf(r));
function passPlain(r){
  const f = S.f, q = f.search.trim().toLowerCase();
  if(!q) return true;
  const d = f.searchIn !== 'all' && colDef(f.searchIn);
  const hay = d ? d.v(r) : Object.keys(F().K).map(n => val(r, n)).join(' ');
  return String(hay).toLowerCase().includes(q);
}
function reportRows(exceptCol, anyQuarter){
  return scopeRows().filter(r => (anyQuarter || passQuarters(r, S.quarters)) && passPeriod(r) && passColf(r, exceptCol, S.repf));
}
function overviewRows(){ return reportRows(); }
function chartRows(){ return reportRows(null, true); }
function crossRows(dim){ return dim === 'quarter' ? reportRows(null, true) : reportRows(dim); }
function recordRows(exceptCol){
  const list = scopeRows().filter(r => passPlain(r) && passColf(r, exceptCol));
  return sortRows(list.sort((a, b) => { const x = val(a, 'date') || '', y = val(b, 'date') || ''; return x === y ? 0 : !x ? 1 : !y ? -1 : (x < y ? 1 : -1); }));
}
function totals(list){
  const t = { count: list.length, cost: 0, saved: 0, before: 0, savedCount: 0, pending: 0, mat: 0, lab: 0, savMat: 0, savLab: 0, matBefore: 0, labBefore: 0 };
  list.forEach(r => {
    t.cost += cost(r); t.saved += saved(r); t.before += before(r);
    if(saved(r) > 0) t.savedCount++;
    const st = val(r, 'status');
    if(st === 'لم يتم السداد' || st === 'سداد جزئي') t.pending++;
    if(S.mode === 'maint'){ t.mat += val(r, 'matAfter'); t.lab += val(r, 'labAfter'); t.matBefore += val(r, 'matBefore'); t.labBefore += val(r, 'labBefore');
      t.savMat += val(r, 'matBefore') - val(r, 'matAfter'); t.savLab += val(r, 'labBefore') - val(r, 'labAfter'); }
  });
  return t;
}
const numTxt = (n) => n == null ? '' : fmt(n);
const COLDEFS = {};
function colDefs(){
  if(COLDEFS[S.mode]) return COLDEFS[S.mode];
  const T = (label, t, v, n) => ({ label, t, v, n });
  const txt = (name) => (r) => val(r, name) || '', numOf = (name) => (r) => Number(val(r, name)) || 0;
  const common = {
    date: T('التاريخ', 'date', txt('date')), company: T(S.mode === 'proc' ? 'الشركة' : 'اسم الشركة', 'list', txt('company')), order: T('رقم الطلب', 'empty', txt('order')),
    vendor: T(S.mode === 'proc' ? 'المورد' : 'اسم المورد', 'list', txt('vendor')), method: T('طريقة الدفع', 'list', txt('method')),
    status: T('حالة السداد', 'list', txt('status')),
    paid: T('المدفوع', 'num', r => numTxt(paidOf(r)), paidOf), remaining: T('المتبقي', 'num', r => numTxt(remainingDue(r)), remainingDue),
    notes: T(S.mode === 'proc' ? 'ملاحظات' : 'الملاحظات', 'empty', txt('notes')),
    atts: T('المرفق', 'empty', r => { const n = S.attCount[S.mode][r._id] || 0; return n ? String(n) : ''; }, r => S.attCount[S.mode][r._id] || 0),
    month: T('الشهر', 'list', r => monthOf(r) ? MONTHS[+monthOf(r) - 1] : '', r => +monthOf(r) || 0),
    quarter: T('الربع', 'list', r => QUARTER_AR[quarterOf(r)], quarterOf),
    by: T('أضيف بواسطة', 'list', r => { const u = userName(val(r, 'by')); return u === '—' ? '' : u; }) };
  const own = S.mode === 'proc'
    ? { cat: T('الفئة', 'list', txt('cat')), amount: T('المبلغ', 'num', r => fmt(val(r, 'amount')), r => Number(val(r, 'amount')) || 0),
        savings: T('التوفير', 'num', r => fmt(val(r, 'savings') || 0), r => Number(val(r, 'savings')) || 0) }
    : { service: T('نوع الخدمة', 'list', txt('service')), statement: T('البيان', 'empty', txt('statement')), maint: T('نوع الصيانة', 'list', txt('maint')),
        invNo: T('رقم الفاتورة', 'empty', txt('invNo')),
        matAfter: T('مبلغ المواد بعد التوفير', 'num', r => fmt(val(r, 'matAfter')), numOf('matAfter')), matBefore: T('مبلغ المواد قبل التوفير', 'num', r => fmt(val(r, 'matBefore')), numOf('matBefore')),
        labAfter: T('شغل اليد بعد التوفير', 'num', r => fmt(val(r, 'labAfter')), numOf('labAfter')), labBefore: T('شغل اليد قبل التوفير', 'num', r => fmt(val(r, 'labBefore')), numOf('labBefore')),
        matSave: T('إجمالي توفير المواد', 'num', r => fmt(val(r, 'matBefore') - val(r, 'matAfter')), r => val(r, 'matBefore') - val(r, 'matAfter')),
        labSave: T('إجمالي توفير شغل اليد', 'num', r => fmt(val(r, 'labBefore') - val(r, 'labAfter')), r => val(r, 'labBefore') - val(r, 'labAfter')),
        invType: T('نوع الفاتورة', 'list', txt('invType')) };
  const order = S.mode === 'proc'
    ? ['date', 'company', 'order', 'vendor', 'cat', 'amount', 'savings', 'method', 'status', 'remaining', 'notes', 'atts', 'month', 'quarter', 'by']
    : ['date', 'company', 'service', 'statement', 'maint', 'vendor', 'invNo', 'order', 'matAfter', 'matBefore', 'labAfter', 'labBefore', 'method', 'status', 'remaining', 'invType', 'notes', 'matSave', 'labSave', 'atts'];
  const all = Object.assign({}, common, own);
  return (COLDEFS[S.mode] = order.map(k => Object.assign({ k }, all[k])));
}
const colDef = (k) => colDefs().find(c => c.k === k);
function passOneCol(d, f, r){
  if(d.t === 'num'){
    const n = d.n(r);
    if(f.saved && !(n > 0)) return false;
    if(f.min != null && !(n != null && n >= f.min)) return false;
    if(f.max != null && !(n != null && n <= f.max)) return false;
    return true;
  }
  if(d.t === 'date') return f.months.includes(monthOf(r));
  if(d.t === 'empty') return (d.v(r) === '') === (f.keep === 'empty');
  return f.vals.includes(d.v(r));
}
function passColf(r, except, store = S.colf){
  const keys = Object.keys(store).filter(k => k !== except);
  return !keys.length || keys.every(k => passOneCol(colDef(k), store[k], r));
}
function colfText(k, store){
  const d = colDef(k), f = store[k];
  if(d.t === 'num') return [f.min != null ? 'من ' + fmt(f.min) : '', f.max != null ? 'إلى ' + fmt(f.max) : '', f.saved ? 'فيها توفير فقط' : ''].filter(Boolean).join(' ');
  if(d.t === 'empty') return f.keep === 'empty' ? '(فارغ)' : 'غير فارغ';
  if(d.t === 'date') return f.months.map(m => m ? MONTHS[+m - 1] : '(فارغ)').join(' + ');
  return f.vals.map(v => v || '(فارغ)').join(' + ');
}
const periodText = () => [S.period.from ? 'من ' + S.period.from : '', S.period.to ? 'إلى ' + S.period.to : ''].filter(Boolean).join(' ');
const anyColf = () => Object.keys(S.colf).length > 0;
function sortRows(list){
  if(!S.sort) return list;
  const d = colDef(S.sort.k), dir = S.sort.dir;
  if(!d) return list;
  const key = d.t === 'date' ? (r => val(r, 'date') || null) : d.n ? (r => d.n(r)) : (r => d.v(r) || null);
  return list.map((r, i) => ({ r, i, v: key(r) })).sort((a, b) => {
    if(a.v == null || b.v == null) return (a.v == null) - (b.v == null) || a.i - b.i;
    const c = typeof a.v === 'number' ? a.v - b.v : String(a.v).localeCompare(String(b.v), 'ar', { numeric: true });
    return c * dir || a.i - b.i;
  }).map(x => x.r);
}

async function syncStatus(r){
  const s = statusFor(r);
  if(val(r, 'status') === s) return true;
  if(!(await Store.update(S.mode, r._id, { [K('status')]: s }))) return false;
  r[K('status')] = s;
  return true;
}
async function chooseStatus(id, next){
  await applyStatusChoice(id, next);
  if(S.paysOpen && S.paysOpen.id === id && S.paysOpen.box.isConnected) S.paysOpen.redraw();
}
async function applyStatusChoice(id, next){
  const r = findRec(id);
  if(!r || !can.edit()){ if(r) showToast('صلاحيتك للاطّلاع فقط'); return render(); }
  if(next === (val(r, 'status') || '')) return render();
  const list = paysOf(r), rest = Math.round(remainingOf(r) * 100) / 100;
  if(next === PAID){
    if(rest > 0){ if(!(await payAdd(r, { date: TODAY, amount: rest }))) render(); return; }
    return updateField(id, 'status', PAID);
  }
  if(next === PARTIAL){
    render();
    if(list.length && rest <= 0){ openPayments(id); return showToast('العملية مسددة بالكامل — عدّل دفعة أو احذفها ليصبح السداد جزئيًا'); }
    return openQuickPay(id);
  }
  if(!list.length) return updateField(id, 'status', next);
  if(!confirm(`سيتم حذف ${list.length === 1 ? 'الدفعة المسجلة' : 'الدفعات المسجلة (' + list.length + ')'} بمجموع ${fmt(paidOf(r))} ريال وتصبح الحالة «${statusLabel(next === 'غير محدد' ? '' : next)}». متابعة؟`)) return render();
  for(const p of list){
    if(!(await Store.payDelete(S.mode, p.id))){ await syncStatus(r); render(); return showToast('تعذّر حذف الدفعات'); }
    setPays(r, paysOf(r).filter(x => x.id !== p.id));
  }
  if(await Store.update(S.mode, r._id, { [K('status')]: next })) r[K('status')] = next;
  render(); saveLocalCopy();
  showToast('تم حذف الدفعات');
}
async function payAdd(r, p){
  const row = await Store.payAdd(S.mode, r._id, p); if(!row) return false;
  setPays(r, [...paysOf(r), row]); await syncStatus(r); render(); saveLocalCopy();
  toastUndo(`تم تسجيل سداد ${fmt(p.amount)} ريال`, async () => { if(!(await payDel(r, row.id, true))) throw new Error('undo failed'); });
  return true;
}
async function payEdit(r, id, p){
  if(!(await Store.payUpdate(S.mode, id, p))) return false;
  setPays(r, paysOf(r).map(x => x.id === id ? Object.assign({}, x, p) : x)); await syncStatus(r); render(); saveLocalCopy(); showToast('تم تعديل الدفعة');
  return true;
}
async function payDel(r, id, quiet){
  if(!(await Store.payDelete(S.mode, id))) return false;
  setPays(r, paysOf(r).filter(x => x.id !== id)); await syncStatus(r); render(); saveLocalCopy();
  if(S.paysOpen && S.paysOpen.id === r._id && S.paysOpen.box.isConnected) S.paysOpen.redraw();
  if(!quiet) showToast('تم حذف الدفعة');
  return true;
}

function profileOf(idOrEmail){
  const k = String(idOrEmail || '').toLowerCase();
  return (S.profiles || []).find(p => p.id === idOrEmail || (p.email && p.email.toLowerCase() === k)) || null;
}
function avatarInner(idOrEmail, fallbackName){
  const p = profileOf(idOrEmail), url = p && S.avatars && S.avatars[p.id];
  if(url) return `<img src="${esc(url)}" alt="">`;
  return esc(String((p && (p.full_name || p.email)) || fallbackName || '؟').trim().charAt(0));
}
const avatarHTML = (idOrEmail, cls, fallbackName) => `<span class="avatar ${cls || ''}" aria-hidden="true">${avatarInner(idOrEmail, fallbackName)}</span>`;

let toastTimer;
function showToast(html, ms, undoFn){
  const el = document.getElementById('toast');
  clearTimeout(toastTimer);
  el.innerHTML = `<span class="t-txt">${html}</span>` +
    (undoFn ? `<button type="button" class="t-undo">${icon('undo', 16)} تراجع</button>` : '') +
    `<button type="button" class="t-x" aria-label="إغلاق التنبيه">${icon('x', 18)}</button>`;
  el.classList.add('show');
  el.querySelector('.t-x').onclick = hideToast;
  if(undoFn){
    const b = el.querySelector('.t-undo');
    b.onclick = async () => {
      b.disabled = true; b.textContent = 'جارِ التراجع…';
      try{ await undoFn(); showToast('تم التراجع', 2600); }catch(e){ console.error(e); showToast('تعذّر التراجع', 2600); }
    };
  }
  toastTimer = setTimeout(hideToast, ms || 2600);
}
function hideToast(){ clearTimeout(toastTimer); document.getElementById('toast').classList.remove('show'); }
const toastUndo = (msg, fn) => showToast(msg, 10000, fn);

const FIELD_AR_ALL = { status: 'حالة السداد', method: 'طريقة الدفع', notes: 'ملاحظات', flag: 'تمييز الملاحظة', vendor: 'اسم المورد', cat: 'الفئة',
  company: 'اسم الشركة', service: 'نوع الخدمة', maint: 'نوع الصيانة', invType: 'نوع الفاتورة', statement: 'البيان' };
const FIELD_AR = new Proxy(FIELD_AR_ALL, { get: (t, k) => (S.mode === 'proc' && k === 'vendor') ? 'المورد' : t[k] });
async function updateField(id, name, value){
  const r = findRec(id);
  if(!r || S.me.role === 'viewer'){ if(S.me.role === 'viewer') showToast('صلاحيتك للاطّلاع فقط'); return; }
  if(name !== 'flag') value = snapValue(name, value);
  if(r[K(name)] === value) return render();
  const patch = { [K(name)]: value };
  const prev = {}; Object.keys(patch).forEach(k => prev[k] = r[k] == null ? null : r[k]);
  const ok = await Store.update(S.mode, id, patch);
  if(!ok) return render();
  Object.assign(r, patch);
  render();
  if(name === 'flag'){ showToast(value ? 'تم تمييز الملاحظة للانتباه' : 'تم إلغاء التمييز'); return; }
  toastUndo(`تم حفظ ${FIELD_AR[name] || 'التعديل'}`, async () => {
    if(await Store.update(S.mode, id, prev)){ Object.assign(r, prev); render(); }
  });
}
