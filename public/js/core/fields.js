function procRowToRecord(row){
  return {
    _id: row.id,
    _custom: false,
    'التاريخ': row.pay_date,
    'اسم الشركة': row.company || '',
    'رقم الطلب': row.order_no || '',
    'اسم المورد': row.vendor || '',
    'نوع المنتج': row.category || '',
    'المبلغ': Number(row.amount) || 0,
    'التوفير': Number(row.savings) || 0,
    'طريقة الدفع': row.pay_method || '',
    'حالة السداد': row.pay_status || 'غير محدد',
    'شهر_سنة': row.month_key || '',
    'ربع': row.quarter || 1,
    'ملاحظات': row.notes || '',
    '_flag': !!row.note_flag,
    'المبلغ المدفوع': 0,
    _pays: []
  };
}
function procRecordToRow(r){
  return {
    pay_date:   r['التاريخ'],
    company:    r['اسم الشركة'] || '',
    order_no:   r['رقم الطلب'] || '',
    vendor:     r['اسم المورد'] || '',
    category:   r['نوع المنتج'] || '',
    amount:     Number(r['المبلغ']) || 0,
    savings:    Number(r['التوفير']) || 0,
    pay_method: r['طريقة الدفع'] || '',
    pay_status: r['حالة السداد'] || 'غير محدد',
    month_key:  r['شهر_سنة'] || '',
    quarter:    r['ربع'] || 1,
    notes:      r['ملاحظات'] || ''
  };
}

function maintRowToRecord(row){
  return {
    _id: row.id,
    _custom: false,
    'التاريخ':        row.work_date || '',
    'اسم الشركة':     row.company || '',
    'نوع الخدمة':     row.service_type || '',
    'البيان':         row.statement || '',
    'اسم المورد':     row.vendor || '',
    'نوع الصيانة':    row.maint_type || '',
    'نوع الفاتورة':   row.invoice_type || '',
    'طريقة الدفع':    row.pay_method || '',
    'حالة السداد':    row.pay_status || '',
    'رقم الفاتورة':   row.invoice_no || '',
    'رقم الطلب':      row.po_no || '',
    'مواد قبل':       Number(row.mat_before)   || 0,
    'مواد بعد':       Number(row.mat_after)    || 0,
    'شغل اليد قبل':   Number(row.labor_before) || 0,
    'شغل اليد بعد':   Number(row.labor_after)  || 0,
    'ملاحظات':        row.notes || '',
    'شهر_سنة':        row.month_key || '',
    'ربع':            row.quarter || 0,
    'سنة':            row.year || '',
    'المبلغ المدفوع': 0,
    _pays: []
  };
}
function maintRecordToRow(r){
  return {
    work_date:    r['التاريخ'] || null,
    company:      r['اسم الشركة'] || '',
    service_type: r['نوع الخدمة'] || '',
    statement:    r['البيان'] || '',
    vendor:       r['اسم المورد'] || '',
    maint_type:   r['نوع الصيانة'] || '',
    invoice_type: r['نوع الفاتورة'] || '',
    pay_method:   r['طريقة الدفع'] || '',
    pay_status:   r['حالة السداد'] || '',
    invoice_no:   r['رقم الفاتورة'] || '',
    po_no:        r['رقم الطلب'] || '',
    mat_before:   Number(r['مواد قبل'])     || 0,
    mat_after:    Number(r['مواد بعد'])     || 0,
    labor_before: Number(r['شغل اليد قبل']) || 0,
    labor_after:  Number(r['شغل اليد بعد']) || 0,
    notes:        r['ملاحظات'] || '',
    month_key:    r['شهر_سنة'] || '',
    quarter:      r['ربع'] || 0,
    year:         r['سنة'] || ''
  };
}

function setPays(rec, rows){
  const list = (rows || []).map(p => ({ id: p.id, date: p.paid_on || p.date || '', amount: Number(p.amount) || 0, by: p.created_by || p.by || null }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  rec._pays = list;
  rec['المبلغ المدفوع'] = Math.round(list.reduce((s, p) => s + p.amount, 0) * 100) / 100;
  return rec;
}

function withDateParts(rec, mode, fallbackYear){
  const d = rec['التاريخ'];
  if(d){ rec['شهر_سنة'] = d.slice(0, 7); rec['ربع'] = Math.ceil(Number(d.slice(5, 7)) / 3); if(mode === 'maint') rec['سنة'] = d.slice(0, 4); }
  else if(mode === 'maint'){ rec['شهر_سنة'] = ''; rec['ربع'] = 0; rec['سنة'] = String(fallbackYear); }
  return rec;
}

const FIELDS = {
  proc: {
    schema: 'public', table: 'payments', idCol: 'payment_id', bucket: 'attachments', channel: 'public-live-all',
    cols: 'id,pay_date,company,order_no,vendor,category,amount,savings,pay_method,pay_status,month_key,quarter,notes,note_flag,created_by',
    pays: 'record_payments',
    dateCol: 'pay_date',
    rowToRecord: procRowToRecord, recordToRow: procRecordToRow,
    K: { date: 'التاريخ', company: 'اسم الشركة', order: 'رقم الطلب', vendor: 'اسم المورد', cat: 'نوع المنتج',
         amount: 'المبلغ', savings: 'التوفير', method: 'طريقة الدفع', status: 'حالة السداد', notes: 'ملاحظات',
         monthKey: 'شهر_سنة', quarter: 'ربع', flag: '_flag', by: '_by', paid: 'المبلغ المدفوع' },
    lists: { method: ['نقدي', 'حوالة بنكية', 'فيزا', 'كوبون مشتريات'], status: ['تم السداد', 'لم يتم السداد', 'سداد جزئي', 'غير محدد'] },
    hasFlag: true
  },
  maint: {
    schema: 'maint', table: 'maintenance', idCol: 'maintenance_id', bucket: 'maint-attachments', channel: 'maint-live-all',
    cols: 'id,work_date,company,service_type,statement,vendor,maint_type,invoice_type,pay_method,pay_status,invoice_no,po_no,' +
          'mat_before,mat_after,labor_before,labor_after,notes,month_key,quarter,year,created_by',
    pays: 'record_payments',
    dateCol: 'work_date',
    rowToRecord: maintRowToRecord, recordToRow: maintRecordToRow,
    K: { date: 'التاريخ', company: 'اسم الشركة', order: 'رقم الطلب', vendor: 'اسم المورد', service: 'نوع الخدمة',
         maint: 'نوع الصيانة', statement: 'البيان', invNo: 'رقم الفاتورة', invType: 'نوع الفاتورة',
         method: 'طريقة الدفع', status: 'حالة السداد', matBefore: 'مواد قبل', matAfter: 'مواد بعد',
         labBefore: 'شغل اليد قبل', labAfter: 'شغل اليد بعد', notes: 'ملاحظات', monthKey: 'شهر_سنة', quarter: 'ربع', by: '_by', paid: 'المبلغ المدفوع' },
    lists: { invType: ['ضريبية', 'غير ضريبية'], method: ['نقداً', 'تحويل'], status: ['تم السداد', 'لم يتم السداد', 'سداد جزئي'] },
    hasFlag: false
  }
};

if(typeof module === 'object' && module.exports) module.exports = { FIELDS, withDateParts, setPays };
