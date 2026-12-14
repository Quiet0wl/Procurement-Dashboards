// Builds every scheduled email locally from the demo data into email-preview/ (nothing is sent).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { prepareReports, periodFor } from '../netlify/lib/email-report.mjs';
import { LOGO_CID, SAR_CID } from '../netlify/lib/email-template.mjs';
import { LOGO_PNG_BASE64 } from '../netlify/lib/email-logo.mjs';
import { SAR_PNG_BASE64 } from '../netlify/lib/email-sar.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { FIELDS, setPays } = require('../public/js/core/fields.js');
globalThis.FIELDS = FIELDS;
const { buildDemoDb } = require('../public/js/core/demo-data.js');
const db = buildDemoDb();

async function loadDemo(mode, from, to){
  const f = FIELDS[mode];
  return db[mode].rows.filter(r => !r.deleted_at && r[f.dateCol] && r[f.dateCol] >= from && r[f.dateCol] <= to)
    .map(r => setPays(f.rowToRecord(r), db[mode].pays.filter(p => p.record_id === r.id)));
}

const SCENARIOS = [
  { id: 'daily-wednesday',  kind: 'daily',   at: Date.UTC(2026, 11, 9, 13, 30),  note: 'الأربعاء 9 ديسمبر 2026 — 4:30 م بتوقيت الرياض' },
  { id: 'weekly-sunday',    kind: 'weekly',  at: Date.UTC(2026, 11, 6, 6, 0),    note: 'الأحد 6 ديسمبر 2026 — 9:00 ص بتوقيت الرياض (الأسبوع السابق من الأحد إلى السبت)' },
  { id: 'monthly-december', kind: 'monthly', at: Date.UTC(2026, 11, 1, 6, 0),    note: '1 ديسمبر 2026 — 9:00 ص (ديسمبر بدأ يوم ثلاثاء)' },
  { id: 'monthly-september',kind: 'monthly', at: Date.UTC(2026, 8, 1, 6, 0),    note: '1 سبتمبر 2026 — 9:00 ص (أغسطس بدأ يوم سبت — عطلة نهاية الأسبوع)' },
  { id: 'daily-no-operations',   kind: 'daily',   at: Date.UTC(2027, 2, 15, 13, 30), note: 'الاثنين 15 مارس 2027 — 4:30 م (لا توجد عمليات)' },
  { id: 'weekly-no-operations',  kind: 'weekly',  at: Date.UTC(2027, 2, 21, 6, 0),  note: 'الأحد 21 مارس 2027 — 9:00 ص (لا توجد عمليات)' },
  { id: 'monthly-no-operations', kind: 'monthly', at: Date.UTC(2027, 2, 1, 6, 0),   note: '1 مارس 2027 — 9:00 ص (لا توجد عمليات في فبراير)' }
];
const withLogo = (html) => html.split(`cid:${LOGO_CID}`).join(`data:image/png;base64,${LOGO_PNG_BASE64}`).split(`cid:${SAR_CID}`).join(`data:image/png;base64,${SAR_PNG_BASE64}`);

const out = path.join(root, 'email-preview');
fs.mkdirSync(out, { recursive: true });
const links = [];
for(const sc of SCENARIOS){
  const now = new Date(sc.at), p = periodFor(sc.kind, now);
  const items = await prepareReports(sc.kind, now, loadDemo);
  for(const it of items){
    const base = `${sc.id}-${it.mode === 'proc' ? 'procurement' : 'maintenance'}`;
    fs.writeFileSync(path.join(out, base + '.html'), withLogo(it.html), 'utf8');
    if(it.xlsx) fs.writeFileSync(path.join(out, base + '.xlsx'), it.xlsx);
    links.push({ sc, p, it, base });
    console.log(`${base.padEnd(40)} ${p.from} → ${p.to}  records=${String(it.count).padStart(3)}  ${it.xlsx ? 'xlsx' : 'no xlsx (empty)'}`);
  }
}
const rows = links.map(({ sc, p, it, base }) => `<tr><td>${sc.note}</td><td>${it.subject}</td><td>${p.from} → ${p.to}</td><td>${it.count}</td>
  <td><a href="${base}.html">الرسالة</a>${it.xlsx ? ` · <a href="${base}.xlsx">Excel</a>` : ''}</td></tr>`).join('\n');
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>معاينة تقارير البريد</title>
<style>body{font-family:Arial,Tahoma,sans-serif;background:#FAFAFA;color:#171717;padding:24px}table{border-collapse:collapse;background:#fff;width:100%}td,th{padding:8px 10px;border-bottom:1px solid #E5E5E5;text-align:right}th{background:#171717;color:#FFFFFF}</style></head>
<body><h1>معاينة تقارير البريد (بيانات تجريبية — لم يُرسل شيء)</h1>
<table><thead><tr><th>وقت التشغيل</th><th>العنوان</th><th>الفترة</th><th>العمليات</th><th>الملفات</th></tr></thead><tbody>${rows}</tbody></table></body></html>`, 'utf8');
console.log('\nPreview written to', out);
