(function(root){
  const QNAMES = { 0: 'بدون تاريخ', 1: 'الربع الأول', 2: 'الربع الثاني', 3: 'الربع الثالث', 4: 'الربع الرابع' };
  const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const PARTIAL = 'سداد جزئي';

  const costOf   = (mode, r) => mode === 'proc' ? (Number(r['المبلغ']) || 0) : (Number(r['مواد بعد']) || 0) + (Number(r['شغل اليد بعد']) || 0);
  const beforeOf = (mode, r) => mode === 'proc' ? (Number(r['المبلغ']) || 0) : (Number(r['مواد قبل']) || 0) + (Number(r['شغل اليد قبل']) || 0);
  const savedOf  = (mode, r) => mode === 'proc' ? (Number(r['التوفير']) || 0) : beforeOf(mode, r) - costOf(mode, r);
  const quarterOf = (mode, r) => mode === 'maint' ? (Number(r['ربع']) || 0) : (Number(r['ربع']) || 1);
  const paidOf = (r) => Number(r['المبلغ المدفوع']) || 0;
  const remainingOf = (mode, r) => costOf(mode, r) - paidOf(r);
  const remainingDue = remainingOf;
  function formatDayAr(iso){
    if(!iso || iso.length < 10) return iso || '';
    const [y, m, d] = iso.split('-').map(Number), x = new Date(Date.UTC(y, m - 1, d));
    return `${DAYS[x.getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
  }
  const pct = (s, b) => b ? +(s / b * 100).toFixed(1) : 0;

  function summary(mode, records){
    const t = { count: records.length, cost: 0, before: 0, saved: 0, unpaid: 0, partial: 0, byCompany: {} };
    records.forEach(r => {
      const c = costOf(mode, r), s = savedOf(mode, r);
      t.cost += c; t.before += beforeOf(mode, r); t.saved += s;
      if(r['حالة السداد'] === 'لم يتم السداد') t.unpaid++;
      if(r['حالة السداد'] === PARTIAL) t.partial++;
      const k = r['اسم الشركة'] || 'غير محدد';
      t.byCompany[k] = t.byCompany[k] || { count: 0, cost: 0, saved: 0 };
      t.byCompany[k].count++; t.byCompany[k].cost += c; t.byCompany[k].saved += s;
    });
    t.pct = pct(t.saved, mode === 'maint' ? t.before : t.cost);
    return t;
  }

  function build(ExcelJS, o){
    const mode = o.mode, maint = mode === 'maint', logo = o.logo;
    const records = o.records.slice().sort((a, b) => String(a['التاريخ'] || '').localeCompare(String(b['التاريخ'] || '')));
    const totalAmt = records.reduce((a, r) => a + costOf(mode, r), 0);
    const totalBefore = records.reduce((a, r) => a + beforeOf(mode, r), 0);
    const totalSav = records.reduce((a, r) => a + savedOf(mode, r), 0);
    const totalPaid = records.reduce((a, r) => a + (paidOf(r) || 0), 0);
    const totalRemain = records.reduce((a, r) => a + (remainingDue(mode, r) || 0), 0);

    const INK = 'FF171717', WHITE = 'FFFFFFFF';
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Nukhbawi Group Dashboards'; wb.created = new Date();
    const b64ToBuf = (dataUri) => { const b = atob(dataUri.split(',')[1]); const u = new Uint8Array(b.length); for(let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
    const imgLogo = wb.addImage({ buffer: b64ToBuf(logo.d), extension: 'png' });
    const HEADER_ROW = 10;

    function buildSheet(name, headers, rows, colWidths){
      const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true, state: 'frozen', ySplit: HEADER_ROW, showGridLines: false }] });
      const titleWidth = (hd) => Math.ceil(String(hd).length * 0.95 + 5);
      ws.columns = headers.map((hd, i) => ({ header: hd, key: 'c' + i, width: Math.max((colWidths && colWidths[i]) || 16, titleWidth(hd)) }));
      ws.spliceRows(1, 1);
      for(let r = 1; r < HEADER_ROW; r++) ws.getRow(r).height = 13.5;
      headers.forEach((hd, i) => ws.getRow(HEADER_ROW).getCell(i + 1).value = hd);
      ws.addImage(imgLogo, { tl: { col: 0, row: 0.5 }, ext: { width: logo.w, height: logo.h } });
      const headRow = ws.getRow(HEADER_ROW);
      headRow.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INK } };
        cell.font = { bold: true, color: { argb: WHITE }, size: 12, name: 'Arial' };
        cell.alignment = { horizontal: 'center', vertical: 'middle', readingOrder: 'rtl' };
        cell.border = { top: { style: 'thin', color: { argb: 'FF171717' } }, bottom: { style: 'thin', color: { argb: 'FF171717' } }, left: { style: 'thin', color: { argb: 'FF171717' } }, right: { style: 'thin', color: { argb: 'FF171717' } } };
      });
      headRow.height = 24;
      rows.forEach((r, idx) => {
        const row = ws.getRow(HEADER_ROW + 1 + idx);
        r.forEach((v, ci) => row.getCell(ci + 1).value = v);
        const bg = (idx % 2 === 0) ? WHITE : 'FFFAFAFA';
        row.eachCell(cell => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
          cell.font = { color: { argb: 'FF1A1A1A' }, size: 11, name: 'Arial' };
          cell.alignment = { horizontal: 'right', vertical: 'middle', readingOrder: 'rtl' };
          cell.border = { top: { style: 'hair', color: { argb: 'FFD9D9D9' } }, bottom: { style: 'hair', color: { argb: 'FFD9D9D9' } }, left: { style: 'hair', color: { argb: 'FFD9D9D9' } }, right: { style: 'hair', color: { argb: 'FFD9D9D9' } } };
        });
      });
      ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: HEADER_ROW, column: headers.length } };
      return ws;
    }
    const moneyFmt = '#,##0.00';
    const boldLast = (ws) => ws.getRow(ws.rowCount).eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5E5E5' } };
      cell.font = { bold: true, color: { argb: INK }, size: 11, name: 'Arial' };
    });
    const blank = (v) => v == null ? '' : v;
    const DATE_FMT = 'yyyy-mm-dd';
    const xlDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : (s || ''); };

    if(!maint){
      const detHeaders = ['التاريخ','الشركة','رقم الطلب','اسم المورد','نوع المنتج','المبلغ (ريال)','التوفير (ريال)','طريقة الدفع','حالة السداد','المدفوع (ريال)','المتبقي (ريال)','ملاحظات','الشهر','الربع'];
      const detRows = records.map(r => [xlDate(r['التاريخ']), r['اسم الشركة'] || '', r['رقم الطلب'] || '', r['اسم المورد'] || '', r['نوع المنتج'] || '',
        Number(r['المبلغ']) || 0, Number(r['التوفير']) || 0, r['طريقة الدفع'] || '', r['حالة السداد'] || 'غير محدد',
        blank(paidOf(r)), blank(remainingDue(mode, r)), r['ملاحظات'] || '', r['شهر_سنة'] || '', r['ربع'] || '']);
      const ws = buildSheet('التفاصيل', detHeaders, detRows, [13,14,16,26,28,14,14,14,14,14,14,26,11,7]);
      [6, 7, 10, 11].forEach(c => ws.getColumn(c).numFmt = moneyFmt); ws.getColumn(1).numFmt = DATE_FMT;
      ws.addRow(['الإجمالي','','','','', totalAmt, totalSav,'','', totalPaid, totalRemain,'','','']); boldLast(ws);
    } else {
      const matSave = r => (Number(r['مواد قبل']) || 0) - (Number(r['مواد بعد']) || 0), labSave = r => (Number(r['شغل اليد قبل']) || 0) - (Number(r['شغل اليد بعد']) || 0);
      const detHeaders = ['التاريخ','اسم الشركة','نوع الخدمة','البيان','نوع الصيانة','اسم المورد',
                          'رقم الفاتورة','رقم الطلب','مبلغ المواد بعد التوفير (ريال)','مبلغ المواد قبل التوفير (ريال)',
                          'شغل اليد بعد التوفير (ريال)','شغل اليد قبل التوفير (ريال)','طريقة الدفع','حالة السداد',
                          'المدفوع (ريال)','المتبقي (ريال)',
                          'نوع الفاتورة','الملاحظات','إجمالي توفير المواد (ريال)','إجمالي توفير شغل اليد (ريال)',
                          'الإجمالي بعد التوفير (ريال)','الشهر','الربع'];
      const detRows = records.map(r => [
        xlDate(r['التاريخ']), r['اسم الشركة'] || '', r['نوع الخدمة'] || '', r['البيان'] || '',
        r['نوع الصيانة'] || '', r['اسم المورد'] || '', r['رقم الفاتورة'] || '', r['رقم الطلب'] || '',
        Number(r['مواد بعد']) || 0, Number(r['مواد قبل']) || 0, Number(r['شغل اليد بعد']) || 0, Number(r['شغل اليد قبل']) || 0,
        r['طريقة الدفع'] || '', r['حالة السداد'] || '', blank(paidOf(r)), blank(remainingDue(mode, r)),
        r['نوع الفاتورة'] || '', r['ملاحظات'] || '',
        matSave(r), labSave(r), costOf(mode, r), r['شهر_سنة'] || '', QNAMES[quarterOf(mode, r)]]);
      const ws = buildSheet('التفاصيل', detHeaders, detRows, [13,14,20,30,18,26,14,14,20,20,20,20,13,14,14,14,13,28,20,22,18,11,13]);
      [9, 10, 11, 12, 15, 16, 19, 20, 21].forEach(c => ws.getColumn(c).numFmt = moneyFmt); ws.getColumn(1).numFmt = DATE_FMT;
      const sum = (fn) => records.reduce((x, r) => x + fn(r), 0);
      ws.addRow(['الإجمالي','','','','','','','', sum(r => Number(r['مواد بعد']) || 0), sum(r => Number(r['مواد قبل']) || 0), sum(r => Number(r['شغل اليد بعد']) || 0), sum(r => Number(r['شغل اليد قبل']) || 0),
        '','', totalPaid, totalRemain, '','', sum(matSave), sum(labSave), totalAmt, '','']);
      boldLast(ws);
    }

    {
      const pays = [];
      records.forEach(r => (r._pays || []).forEach(p => pays.push([xlDate(p.date), Number(p.amount) || 0, xlDate(r['التاريخ']), r['اسم الشركة'] || '', r['رقم الطلب'] || '', r['اسم المورد'] || '', costOf(mode, r)])));
      pays.sort((a, b) => (a[0] instanceof Date ? a[0].getTime() : 0) - (b[0] instanceof Date ? b[0].getTime() : 0));
      const ws = buildSheet('تواريخ السداد', ['تاريخ السداد', 'مبلغ السداد (ريال)', 'تاريخ العملية', 'الشركة', 'رقم الطلب', 'اسم المورد', maint ? 'إجمالي العملية بعد التوفير (ريال)' : 'مبلغ العملية (ريال)'], pays, [15, 20, 15, 16, 16, 28, 26]);
      [2, 7].forEach(c => ws.getColumn(c).numFmt = moneyFmt); [1, 3].forEach(c => ws.getColumn(c).numFmt = DATE_FMT);
      ws.addRow(['الإجمالي', pays.reduce((a, p) => a + p[1], 0), '', '', '', '', '']); boldLast(ws);
    }

    const groupBy = (fn) => { const m = {}; records.forEach(r => { const k = fn(r) || 'غير محدد'; m[k] = m[k] || { count: 0, before: 0, amount: 0, savings: 0 }; m[k].count++; m[k].before += beforeOf(mode, r); m[k].amount += costOf(mode, r); m[k].savings += savedOf(mode, r); }); return m; };
    function groupSheet(title, header, fn, fixedOrder){
      const m = groupBy(fn);
      const keys = fixedOrder || Object.keys(m).sort((a, b) => m[b].amount - m[a].amount);
      const z = { count: 0, before: 0, amount: 0, savings: 0 };
      const rows = keys.map(k => { const v = m[k] || z; return maint ? [k, v.count, v.before, v.amount, v.savings, pct(v.savings, v.before)] : [k, v.count, v.amount, v.savings, pct(v.savings, v.amount)]; });
      rows.push(maint ? ['الإجمالي', records.length, totalBefore, totalAmt, totalSav, pct(totalSav, totalBefore)] : ['الإجمالي', records.length, totalAmt, totalSav, pct(totalSav, totalAmt)]);
      const heads = maint ? [header, 'عدد العمليات', 'التكلفة قبل التوفير (ريال)', 'التكلفة بعد التوفير (ريال)', 'إجمالي التوفير (ريال)', 'نسبة التوفير %']
                          : [header, 'عدد العمليات', 'إجمالي المبلغ (ريال)', 'إجمالي التوفير (ريال)', 'نسبة التوفير %'];
      const ws = buildSheet(title, heads, rows, maint ? [24,15,22,22,20,16] : [24,15,20,20,16]);
      (maint ? [3, 4, 5] : [3, 4]).forEach(c => ws.getColumn(c).numFmt = moneyFmt);
      boldLast(ws);
    }
    groupSheet('حسب الشركة', 'الشركة', r => r['اسم الشركة']);
    if(!maint) groupSheet('حسب الفئة', 'نوع المنتج', r => r['نوع المنتج']);
    else {
      groupSheet('حسب نوع الصيانة', 'نوع الصيانة', r => r['نوع الصيانة']);
      groupSheet('حسب نوع الخدمة', 'نوع الخدمة', r => r['نوع الخدمة']);
      groupSheet('حسب المورد', 'اسم المورد', r => r['اسم المورد']);
      groupSheet('حسب حالة السداد', 'حالة السداد', r => r['حالة السداد']);
    }
    groupSheet('حسب الربع', 'الربع', r => QNAMES[quarterOf(mode, r)], ['الربع الأول', 'الربع الثاني', 'الربع الثالث', 'الربع الرابع'].concat(maint && records.some(r => !quarterOf(mode, r)) ? ['بدون تاريخ'] : []));
    if(o.days && o.days.length) groupSheet('حسب اليوم', 'اليوم', r => formatDayAr(r['التاريخ']), [...new Set(records.map(r => formatDayAr(r['التاريخ'])))]);

    const infoRows = maint ? [['اسم التقرير', o.reportName], ['الفلاتر المطبّقة', o.filterSummary], ['عدد العمليات', records.length],
      ['التكلفة قبل التوفير (ريال)', totalBefore], ['التكلفة بعد التوفير (ريال)', totalAmt],
      ['توفير المواد (ريال)', records.reduce((a, r) => a + (Number(r['مواد قبل']) || 0) - (Number(r['مواد بعد']) || 0), 0)],
      ['توفير شغل اليد (ريال)', records.reduce((a, r) => a + (Number(r['شغل اليد قبل']) || 0) - (Number(r['شغل اليد بعد']) || 0), 0)],
      ['إجمالي التوفير (ريال)', totalSav], ['نسبة التوفير %', pct(totalSav, totalBefore)], ['تاريخ التصدير', new Date().toLocaleString('en-GB')]]
      : [['اسم التقرير', o.reportName], ['الفلاتر المطبّقة', o.filterSummary], ['عدد العمليات', records.length],
      ['إجمالي المبلغ (ريال)', totalAmt], ['إجمالي التوفير (ريال)', totalSav], ['نسبة التوفير %', pct(totalSav, totalAmt)], ['تاريخ التصدير', new Date().toLocaleString('en-GB')]];
    const wsInfo = buildSheet('معلومات التقرير', ['البيان', 'القيمة'], infoRows, [22, 80]);
    wsInfo.getColumn(2).alignment = { horizontal: 'right', vertical: 'middle', wrapText: true, readingOrder: 'rtl' };
    return wb;
  }
  const safeFileName = (name) => name.replace(/\s*\/\s*/g, ' - ').replace(/[\\:*?"<>|]/g, '-').trim();

  const api = { build, summary, formatDayAr, safeFileName, costOf, savedOf, paidOf, remainingOf, remainingDue, MONTHS, DAYS };
  if(typeof module === 'object' && module.exports) module.exports = api;
  else root.ReportBook = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
