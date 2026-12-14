import ExcelJS from 'exceljs';
import fieldsMod from '../../public/js/core/fields.js';
import book from '../../public/js/reports/report-book.js';
import logo from '../../public/js/reports/report-logo.js';
import { emailHtml, emailSubject, LOGO_CID, SAR_CID } from './email-template.mjs';
import { LOGO_PNG_BASE64 } from './email-logo.mjs';
import { SAR_PNG_BASE64 } from './email-sar.mjs';

const { FIELDS, setPays } = fieldsMod;
const KIND_NAME = { daily: 'اليومي', weekly: 'الأسبوعي', monthly: 'الشهري' };

export function env(name){
  const fromNetlify = globalThis.Netlify && globalThis.Netlify.env && globalThis.Netlify.env.get(name);
  return String(fromNetlify || process.env[name] || '').trim();
}
const normaliseUrl = (u) => String(u || '').trim().replace(/\/+$/, '').replace(/\/(rest|auth|storage|realtime)\/v1$/i, '').replace(/\/+$/, '');

const RIYADH_MS = 3 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
function riyadhDay(now){ const t = new Date(now.getTime() + RIYADH_MS); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())); }
const arDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${book.MONTHS[m - 1]} ${y}`; };

export function periodFor(kind, now = new Date()){
  const today = riyadhDay(now);
  let from, to, label;
  if(kind === 'daily'){ from = to = today; label = book.formatDayAr(isoOf(today)); }
  else if(kind === 'weekly'){
    from = addDays(today, -today.getUTCDay() - 7);
    to = addDays(from, 6);
    label = `من ${book.formatDayAr(isoOf(from))} إلى ${book.formatDayAr(isoOf(to))}`;
  } else if(kind === 'monthly'){
    from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
    to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
    label = `${book.MONTHS[from.getUTCMonth()]} ${from.getUTCFullYear()}`;
  } else throw new Error('Unknown report kind: ' + kind);
  return { kind, from: isoOf(from), to: isoOf(to), label };
}

export function firstWorkingDay(year, monthIndex){
  const weekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  return weekday === 5 ? 3 : weekday === 6 ? 2 : 1;
}
export function isMonthlySendDay(now = new Date()){
  const today = riyadhDay(now);
  return today.getUTCDate() === firstWorkingDay(today.getUTCFullYear(), today.getUTCMonth());
}

export async function loadFromSupabase(mode, from, to){
  const url = normaliseUrl(env('SUPABASE_URL')), key = env('SUPABASE_SECRET_KEY');
  if(!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SECRET_KEY in the Netlify environment variables.');
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const f = FIELDS[mode], out = [];
  for(let start = 0; ; start += 1000){
    const { data, error } = await sb.schema(f.schema).from(f.table).select(f.cols)
      .is('deleted_at', null).gte(f.dateCol, from).lte(f.dateCol, to)
      .order(f.dateCol, { ascending: true }).order('id', { ascending: true }).range(start, start + 999);
    if(error) throw new Error(`${mode}: ${error.message}`);
    out.push(...(data || []));
    if(!data || data.length < 1000) break;
  }
  const pays = {};
  for(let i = 0; i < out.length; i += 200){
    const ids = out.slice(i, i + 200).map(r => r.id);
    const { data, error } = await sb.schema(f.schema).from(f.pays).select('id,record_id,paid_on,amount,created_by').in('record_id', ids);
    if(error) throw new Error(`${mode} payments: ${error.message}`);
    (data || []).forEach(p => { (pays[p.record_id] = pays[p.record_id] || []).push(p); });
  }
  return out.map(row => setPays(f.rowToRecord(row), pays[row.id]));
}

export async function prepareReports(kind, now, loadRecords){
  const period = periodFor(kind, now), out = [];
  for(const mode of ['proc', 'maint']){
    const records = await loadRecords(mode, period.from, period.to);
    const reportName = `تقرير ${mode === 'proc' ? 'مشتريات' : 'صيانة'} شركة النخبوي - ${KIND_NAME[kind].replace('ال', '')} - ${period.from === period.to ? arDay(period.from) : arDay(period.from) + ' إلى ' + arDay(period.to)}`;
    const item = { mode, period, count: records.length, subject: emailSubject(book, mode, period, records.length), html: emailHtml(book, mode, period, records) };
    if(records.length){
      const wb = book.build(ExcelJS, { mode, records, reportName, filterSummary: `الفترة: ${period.label}  |  بدون فلاتر أخرى`, logo });
      item.filename = `${book.safeFileName(reportName)}.xlsx`;
      item.xlsx = Buffer.from(await wb.xlsx.writeBuffer());
    }
    out.push(item);
  }
  return out;
}

const addresses = (s) => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const CC_VAR = { proc: 'REPORT_EMAIL_CC_PROCUREMENT', maint: 'REPORT_EMAIL_CC_MAINTENANCE' };
const CC_DAILY_VAR = { proc: 'REPORT_EMAIL_CC_DAILY_PROCUREMENT', maint: 'REPORT_EMAIL_CC_DAILY_MAINTENANCE' };
export function ccFor(mode, kind){
  const all = addresses(env(CC_VAR[mode])).concat(kind === 'daily' ? addresses(env(CC_DAILY_VAR[mode])) : []), seen = new Set();
  return all.filter(a => !seen.has(a.toLowerCase()) && seen.add(a.toLowerCase()));
}
export async function sendReports(items){
  const apiKey = env('RESEND_API_KEY'), to = env('REPORT_EMAIL_TO'), from = env('REPORT_EMAIL_FROM');
  if(!apiKey || !to || !from) throw new Error('Set RESEND_API_KEY, REPORT_EMAIL_TO and REPORT_EMAIL_FROM in the Netlify environment variables.');
  const results = [];
  for(const it of items){
    const payload = { from, to: addresses(to), subject: it.subject, html: it.html };
    const cc = ccFor(it.mode, it.period.kind);
    if(cc.length) payload.cc = cc;
    payload.attachments = [{ filename: 'nukhbawi-logo.png', content: LOGO_PNG_BASE64, content_id: LOGO_CID }];
    if(it.html.includes('cid:' + SAR_CID)) payload.attachments.push({ filename: 'riyal.png', content: SAR_PNG_BASE64, content_id: SAR_CID });
    if(it.xlsx) payload.attachments.unshift({ filename: it.filename, content: it.xlsx.toString('base64') });
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const json = await res.json().catch(() => ({}));
    if(!res.ok) throw new Error(`Resend ${res.status}: ${json.message || json.name || 'error'}`);
    results.push({ mode: it.mode, count: it.count, cc: cc.length, id: json.id });
  }
  return results;
}

export async function runScheduled(kind){
  try{
    const items = await prepareReports(kind, new Date(), loadFromSupabase);
    const sent = await sendReports(items);
    console.log(`[report-${kind}] sent`, JSON.stringify(sent));
    return new Response(JSON.stringify({ ok: true, kind, sent }), { headers: { 'Content-Type': 'application/json' } });
  }catch(e){
    console.error(`[report-${kind}]`, e.message);
    return new Response(JSON.stringify({ ok: false, error: e.message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
