// Invented sample data for DEMO mode, shaped like the database rows.

const DEMO_COMPANIES = ['النخبوي القابضة', 'النخبوي للتجارة', 'النخبوي للمقاولات', 'النخبوي للضيافة', 'النخبوي للتقنية', 'النخبوي اللوجستية'];
const DEMO_USERS = [
  { id: 'u1', email: 'salman@example.com', full_name: 'سلمان الراشد', role: 'admin' },
  { id: 'u2', email: 'reem@example.com', full_name: 'ريم الحربي', role: 'user' },
  { id: 'u3', email: 'majed@example.com', full_name: 'ماجد السبيعي', role: 'user' },
  { id: 'u4', email: 'lina@example.com', full_name: 'لينا الزهراني', role: 'viewer' },
  { id: 'u5', email: 'turki@example.com', full_name: 'تركي المطيري', role: 'user' }
];
const PROC_VENDORS = [
  ['مكتبة الأفق', 'قرطاسية', 400, 4500], ['مؤسسة النقاء للنظافة', 'مواد نظافة', 600, 6000],
  ['متجر البيانات للتقنية', 'أجهزة كمبيوتر', 3500, 38000], ['مؤسسة الواحة للضيافة', 'ضيافة', 500, 7500],
  ['مصنع الركن للأثاث', 'أثاث', 2500, 26000], ['مطبعة السطر', 'مطبوعات', 700, 9000],
  ['مؤسسة الدرع للسلامة', 'معدات سلامة', 900, 12000], ['متجر الوميض للكهرباء', 'أدوات كهربائية', 500, 8000],
  ['مؤسسة المسار للوازم المكتبية', 'لوازم مكتبية', 300, 5000], ['شركة الندى للمياه', 'مياه وضيافة', 250, 3200]
];
const MAINT_SERVICES = {
  'تكييف': ['مؤسسة النسيم للتبريد', ['تغيير كمبروسر مكيف الدور الثاني', 'تنظيف وصيانة وحدات التكييف', 'تعبئة فريون للمكيفات المركزية']],
  'سباكة': ['مؤسسة الجريان للسباكة', ['إصلاح تسريب دورات المياه', 'تغيير خلاطات المطبخ', 'تسليك شبكة الصرف']],
  'كهرباء': ['شركة التيار للكهرباء', ['تغيير لوحة توزيع فرعية', 'صيانة الإنارة الخارجية', 'فحص المولد الاحتياطي']],
  'نجارة': ['ورشة الخشب الأصيل', ['إصلاح أبواب المكاتب', 'تركيب رفوف المستودع', 'تغيير مقابض الخزائن']],
  'دهانات': ['مؤسسة اللون للدهانات', ['دهان واجهة الاستقبال', 'معالجة رطوبة الجدران', 'دهان غرفة الاجتماعات']],
  'مصاعد': ['شركة الصعود للمصاعد', ['صيانة دورية للمصعد', 'تغيير حبال المصعد', 'إصلاح باب المصعد']]
};
const DEMO_FIRST = '2025-01', DEMO_LAST = '2026-12-10';

// Seeded so the demo looks the same on every load.
function seeded(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = seeded(2026);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const pad2 = (n) => String(n).padStart(2, '0');
const between = (lo, hi) => Math.round(lo + rnd() * (hi - lo));
let demoSeq = 1;
const demoId = (p) => `${p}-${String(demoSeq++).padStart(4, '0')}`;
const by = () => pick(DEMO_USERS.filter(u => u.role !== 'viewer')).id;
const daysBefore = (date) => (Date.parse(DEMO_LAST) - Date.parse(date)) / 86400000;

// Older records are mostly settled; recent ones are more often still open.
function randStatus(list, date){
  const r = rnd(), old = daysBefore(date) > 60;
  const paid = old ? .84 : .5, partial = old ? .93 : .72;
  return r < paid ? list[0] : r < partial ? list[2] : list[1];
}
function monthsOfDemo(){
  const out = [];
  for(let y = Number(DEMO_FIRST.slice(0, 4)), m = Number(DEMO_FIRST.slice(5)); `${y}-${pad2(m)}` <= DEMO_LAST.slice(0, 7); m === 12 ? (y++, m = 1) : m++) out.push([y, m]);
  return out;
}
function dayIn(y, m){
  const last = `${y}-${pad2(m)}` === DEMO_LAST.slice(0, 7) ? Number(DEMO_LAST.slice(8)) : 28;
  return `${y}-${pad2(m)}-${pad2(between(1, last))}`;
}

function demoProcRow(date){
  const [vendor, category, lo, hi] = pick(PROC_VENDORS);
  const amount = between(lo, hi), id = demoId('p');
  return { id, pay_date: date, company: pick(DEMO_COMPANIES), order_no: 'PO-' + (1100 + demoSeq), vendor, category,
    amount, savings: rnd() < .7 ? Math.round(amount * (.03 + rnd() * .09)) : 0,
    pay_method: pick(FIELDS.proc.lists.method), pay_status: randStatus(FIELDS.proc.lists.status, date),
    month_key: date.slice(0, 7), quarter: Math.ceil(Number(date.slice(5, 7)) / 3),
    notes: pick(['', '', '', 'تم الاستلام كاملًا', 'بانتظار الفاتورة الأصلية', 'خصم خاص بعد التفاوض', 'توريد على دفعتين']),
    note_flag: rnd() < .06, created_by: by(), deleted_at: null };
}
function demoMaintRow(date){
  const service = pick(Object.keys(MAINT_SERVICES)), [vendor, statements] = MAINT_SERVICES[service];
  const mb = between(600, 15000), lb = between(300, 6500), save = rnd() < .65, id = demoId('m');
  return { id, work_date: date, company: pick(DEMO_COMPANIES), service_type: service, statement: pick(statements), vendor,
    maint_type: pick(['صيانة وقائية', 'صيانة وقائية', 'صيانة علاجية', 'صيانة طارئة']), invoice_type: pick(FIELDS.maint.lists.invType),
    pay_method: pick(FIELDS.maint.lists.method), pay_status: randStatus(FIELDS.maint.lists.status, date),
    invoice_no: String(3000 + demoSeq), po_no: 'PO-' + (2100 + demoSeq),
    mat_before: mb, mat_after: save ? Math.round(mb * (.88 + rnd() * .1)) : mb,
    labor_before: lb, labor_after: save ? Math.round(lb * (.86 + rnd() * .12)) : lb,
    notes: pick(['', '', 'ضمان سنة على القطع', 'تمت المعاينة قبل التنفيذ', '']),
    month_key: date.slice(0, 7), quarter: Math.ceil(Number(date.slice(5, 7)) / 3), year: date.slice(0, 4),
    created_by: by(), deleted_at: null };
}
function demoAtts(rows, idCol){
  const out = [];
  rows.forEach(r => { if(rnd() < .45) out.push({ id: out.length + 1, [idCol]: r.id, path: `${r.id}/demo.pdf`, name: `فاتورة-${r.id}.pdf`,
    size_bytes: 180000 + Math.floor(rnd() * 900000), uploaded_at: (r.pay_date || r.work_date || '2026-01-15') + 'T09:00:00Z', uploaded_by: r.created_by }); });
  return out;
}

// Payments match each record's status: paid → the full amount (sometimes in instalments), partial → part of it, unpaid → none.
function demoPays(rows, mode){
  const out = [];
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); const s = x.toISOString().slice(0, 10); return s > DEMO_LAST ? DEMO_LAST : s; };
  const add = (r, date, amount) => out.push({ id: 'pay-' + String(out.length + 1).padStart(4, '0'), record_id: r.id, paid_on: date, amount: Math.round(amount * 100) / 100,
    created_by: r.created_by, created_at: date + 'T10:00:00Z' });
  rows.forEach((r, i) => {
    const total = mode === 'proc' ? Number(r.amount) || 0 : (Number(r.mat_after) || 0) + (Number(r.labor_after) || 0);
    const d0 = r.pay_date || r.work_date || '2026-01-15';
    if(r.pay_status === 'تم السداد' && total > 0){
      const parts = i % 6 === 0 ? 3 : i % 4 === 0 ? 2 : 1;
      if(parts === 1) add(r, addDays(d0, 3), total);
      else { const first = Math.round(total / parts); for(let k = 0; k < parts; k++) add(r, addDays(d0, 3 + k * 10), k < parts - 1 ? first : total - first * (parts - 1)); }
    } else if(r.pay_status === 'سداد جزئي' && total > 0){
      const paid = Math.round(total * (mode === 'proc' ? 0.4 : 0.5));
      if(i % 2 === 0){ add(r, addDays(d0, 2), Math.round(paid / 2)); add(r, addDays(d0, 12), paid - Math.round(paid / 2)); }
      else add(r, addDays(d0, 2), paid);
    }
  });
  return out;
}

function buildDemoDb(){
  const payments = [], maintenance = [];
  monthsOfDemo().forEach(([y, m]) => {
    const busy = m === 3 || m === 9 || m === 12 ? 4 : 0;
    for(let i = 0, n = between(9, 15) + busy; i < n; i++) payments.push(demoProcRow(dayIn(y, m)));
    for(let i = 0, n = between(5, 9) + (busy >> 1); i < n; i++) maintenance.push(demoMaintRow(dayIn(y, m)));
  });
  // Maintenance keeps undated records under quarter 0 ("no date") of their year.
  for(let i = 0; i < 2; i++) maintenance.push(Object.assign(demoMaintRow('2026-01-01'), { work_date: null, month_key: '', quarter: 0, year: '2026' }));
  payments.push(Object.assign(demoProcRow('2026-11-24'), { vendor: 'مطبعة السطر', category: 'مطبوعات', amount: 1340, deleted_at: '2026-12-02T13:47:00Z' }));
  payments.push(Object.assign(demoProcRow('2026-10-21'), { vendor: 'مؤسسة الواحة للضيافة', category: 'ضيافة', amount: 3120, deleted_at: '2026-11-03T10:12:00Z' }));
  maintenance.push(Object.assign(demoMaintRow('2026-11-14'), { deleted_at: '2026-11-29T12:40:00Z' }));

  const log = (at, email, action, field, old_value, new_value) => ({ at, actor_email: email, action, field, old_value, new_value });
  return {
    profiles: DEMO_USERS.map(u => ({ ...u })),
    proc: {
      rows: payments, attachments: demoAtts(payments, 'payment_id'), pays: demoPays(payments, 'proc'),
      settings: { active_year: '2026', started_years: [] },
      audit: [
        log('2026-12-10T09:42:00Z', 'reem@example.com', 'insert', null, null, 'مكتبة الأفق · 2,215'),
        log('2026-12-09T16:05:00Z', 'majed@example.com', 'update', 'حالة السداد', 'غير محدد', 'لم يتم السداد'),
        log('2026-12-09T11:30:00Z', 'salman@example.com', 'update', 'المبلغ', '5120', '4975'),
        log('2026-12-07T14:12:00Z', 'turki@example.com', 'update', 'ملاحظات', '', 'بانتظار الفاتورة الأصلية'),
        log('2026-12-04T10:01:00Z', 'reem@example.com', 'insert', null, null, 'متجر البيانات للتقنية · 18,552'),
        log('2026-12-02T13:47:00Z', 'salman@example.com', 'delete', null, 'مطبعة السطر · 1,340', null),
        log('2026-11-27T09:20:00Z', 'majed@example.com', 'update', 'طريقة الدفع', 'نقدي', 'حوالة بنكية'),
        log('2026-11-12T15:33:00Z', 'salman@example.com', 'restore', null, null, 'مؤسسة الواحة للضيافة · 2,860')
      ]
    },
    maint: {
      rows: maintenance, attachments: demoAtts(maintenance, 'maintenance_id'), pays: demoPays(maintenance, 'maint'),
      settings: { active_year: '2026', started_years: [] },
      audit: [
        log('2026-12-08T12:10:00Z', 'majed@example.com', 'insert', null, null, 'مؤسسة النسيم للتبريد · 6,480'),
        log('2026-12-03T09:44:00Z', 'reem@example.com', 'update', 'شغل اليد بعد', '1900', '1750'),
        log('2026-11-30T15:02:00Z', 'salman@example.com', 'update', 'حالة السداد', 'لم يتم السداد', 'تم السداد'),
        log('2026-11-29T12:40:00Z', 'salman@example.com', 'delete', null, 'شركة الصعود للمصاعد', null)
      ]
    }
  };
}

if(typeof module === 'object' && module.exports) module.exports = { buildDemoDb, demoPays, DEMO_USERS };
