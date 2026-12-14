const EXCELJS_URL = 'vendor/exceljs-4.4.0/exceljs.min.js';
const LOGO_URL = 'js/reports/report-logo.js';

const _loaded = {};
function loadScript(src){
  if(!_loaded[src]) _loaded[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete _loaded[src]; rej(new Error('تعذّر تحميل ' + src)); };
    document.head.appendChild(s);
  });
  return _loaded[src];
}
async function ensureExcelReady(){
  if(!window.ExcelJS) showToast('جارِ تجهيز Excel…');
  await Promise.all([loadScript(EXCELJS_URL), loadScript(LOGO_URL)]);
}

function safeFileName(name){ return name.replace(/\s*\/\s*/g, ' - ').replace(/[\\:*?"<>|]/g, '-').trim(); }

const oneOf = (arr) => (arr && arr.length === 1) ? arr[0] : null;
const allOf = (arr) => (arr && arr.length) ? arr.join(' + ') : null;
function buildFilterSummary(){
  const parts = [];
  parts.push('السنة: ' + yearTitle());
  if(S.quarters.length) parts.push('الربع: ' + S.quarters.slice().sort().map(q => QUARTER_AR[q]).join(' + '));
  if(S.period.from || S.period.to) parts.push('الفترة: ' + periodText());
  Object.keys(S.repf).forEach(k => parts.push(colDef(k).label + ': ' + colfText(k, S.repf)));
  return parts.length > 1 ? parts.join('  |  ') : parts[0] + '  |  بدون فلاتر أخرى';
}
function buildReportName(records){
  let yearSel = S.allYears ? null : S.year;
  if(!yearSel){ const ys = [...new Set(records.map(yearOf).filter(Boolean))]; if(ys.length === 1) yearSel = ys[0]; }
  const qSel = S.quarters.length ? S.quarters.slice().sort().map(q => QUARTER_AR[q]).join(' + ') : null;
  const vals = (k) => (S.repf[k] || {}).vals;
  const mm = oneOf((S.repf.date || {}).months), mSel = mm ? MONTHS[+mm - 1] : oneOf(vals('month'));
  const comp = oneOf(vals('company')), extra = S.mode === 'proc' ? allOf(vals('status')) : allOf(vals('maint'));
  let base = (S.mode === 'proc' ? 'تقرير مشتريات ' : 'تقرير صيانة ') + (comp ? 'شركة ' + comp : 'شركة النخبوي');
  if(!yearSel) base += ' لجميع السنوات';
  const parts = [yearSel, qSel, mSel, extra].filter(Boolean);
  return parts.length ? base + ' - ' + parts.join(' / ') : base;
}

async function exportToExcel(records, opts){
  opts = opts || {};
  try{ await ensureExcelReady(); }catch(e){ showToast(e.message); return; }
  if(!records.length){ showToast('لا توجد عمليات مطابقة للفلاتر الحالية'); return; }
  const reportName = opts.reportName || buildReportName(records);
  const wb = ReportBook.build(ExcelJS, {
    mode: S.mode, records, reportName, filterSummary: opts.filterSummary || buildFilterSummary(), days: opts.days, logo: REPORT_LOGO
  });
  try{
    const buf = await wb.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a'); a.href = url; a.download = `${safeFileName(reportName)}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    showToast(`تم تصدير ${records.length} عملية إلى Excel`);
  }catch(e){ console.error(e); showToast('تعذّر إنشاء ملف Excel'); }
}

async function exportDays(days){
  const recs = rows().filter(r => days.includes(val(r, 'date')));
  const list = days.slice().sort().map(d => `${parseDate(d).getDate()} ${MONTHS[parseDate(d).getMonth()]} ${d.slice(0, 4)}`);
  const reportName = (S.mode === 'proc' ? 'تقرير مشتريات' : 'تقرير صيانة') + ' شركة النخبوي - ' +
    (days.length === 1 ? ('يوم ' + list[0]) : ('أيام محددة (' + (days.length <= 3 ? list.join('، ') : days.length + ' أيام') + ')'));
  const filterSummary = 'الأيام المختارة: ' + days.slice().sort().map(formatDayAr).join('  |  ') + '  —  بدون فلاتر أخرى';
  await exportToExcel(recs, { reportName, filterSummary, days });
}
