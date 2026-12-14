const MODE_NAME = { proc: 'المشتريات', maint: 'الصيانة' };
const OP_NAME = { proc: 'مشتريات', maint: 'صيانة' };
const KIND_NAME = { daily: 'اليومي', weekly: 'الأسبوعي', monthly: 'الشهري' };
export const LOGO_CID = 'brand-logo';
export const SAR_CID = 'riyal-sign';
const sar = (w, h, cls) => `<img${cls ? ` class="${cls}"` : ''} src="cid:${SAR_CID}" width="${w}" height="${h}" alt="ريال" style="display:inline-block;border:0;width:${w}px;height:${h}px;vertical-align:-2px;margin-right:${w > 12 ? 5 : 3}px">`;
const unit = (label) => `<span style="white-space:nowrap">${label} (${sar(11, 12)})</span>`;
const money = (n) => `<span style="white-space:nowrap">${fmt(n)}${sar(20, 22, 'sar')}</span>`;

const C = { page: '#FAFAFA', card: '#FFFFFF', soft: '#FAFAFA', line: '#E5E5E5', text: '#171717', muted: '#737373', rule: '#171717' };
const FONT = "'Segoe UI',Tahoma,Arial,sans-serif";

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dayLong = (book, iso) => book.formatDayAr(iso);
const dayShort = (book, iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${book.MONTHS[m - 1]} ${y}`; };
const monthOf = (book, iso) => { const [y, m] = iso.split('-').map(Number); return `${book.MONTHS[m - 1]} ${y}`; };

function periodText(book, p){
  if(p.kind === 'daily') return { subject: dayLong(book, p.from), lines: [dayLong(book, p.from)] };
  if(p.kind === 'weekly') return { subject: `من ${dayShort(book, p.from)} إلى ${dayShort(book, p.to)}`, lines: [`من ${dayLong(book, p.from)}`, `إلى ${dayLong(book, p.to)}`] };
  return { subject: monthOf(book, p.from), lines: [`شهر ${monthOf(book, p.from)}`] };
}

export function emailSubject(book, mode, period, count){
  const t = periodText(book, period).subject;
  if(count) return `تقرير ${MODE_NAME[mode]} ${KIND_NAME[period.kind]} — ${t}`;
  if(period.kind === 'daily') return `لا توجد عمليات ${OP_NAME[mode]} — ${t}`;
  if(period.kind === 'weekly') return `لا توجد عمليات ${OP_NAME[mode]} خلال الأسبوع ${t}`;
  return `لا توجد عمليات ${OP_NAME[mode]} في شهر ${t}`;
}

const td = (style) => `font-family:${FONT};text-align:right;direction:rtl;${style}`;
const table = (attrs = '') => `<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" border="0" ${attrs}`;

function box(label, value, sub, width, big, joined){
  return `<td class="ln soft" width="${width}" valign="top" bgcolor="${C.soft}" style="${td(`width:${width};padding:14px 14px 13px;border:1px solid ${C.line};${joined ? 'border-top:0;' : ''}background-color:${C.soft}`)}">
    <div class="m" style="font-size:13px;line-height:19px;color:${C.muted}">${label}</div>
    <div class="t ${big ? 'big' : 'num'}" style="font-size:${big ? 24 : 20}px;line-height:${big ? 32 : 28}px;font-weight:700;color:${C.text}">${value}</div>
    ${sub ? `<div class="m" style="font-size:13px;line-height:19px;color:${C.muted}">${sub}</div>` : ''}</td>`;
}

function reportBody(book, mode, records){
  const t = book.summary(mode, records), maint = mode === 'maint';
  const companies = Object.entries(t.byCompany).sort((a, b) => b[1].cost - a[1].cost);
  const th = (s, align, width) => `<th class="t ln soft"${width ? ` width="${width}"` : ''} bgcolor="${C.soft}" style="${td(`padding:9px 10px;font-size:13px;line-height:19px;font-weight:700;color:${C.text};background-color:${C.soft};border-bottom:1px solid ${C.line};text-align:${align || 'right'}`)}">${s}</th>`;
  const cell = (s, extra = '') => `<td class="t ln" style="${td(`padding:9px 10px;font-size:14px;line-height:21px;color:${C.text};border-bottom:1px solid ${C.line};${extra}`)}">${s}</td>`;
  return `
    ${table(`style="border-collapse:collapse"`)}><tr>
      ${box(maint ? 'إجمالي التكلفة بعد التوفير' : 'إجمالي المصروفات', money(t.cost), '', '50%', true)}
      ${box('إجمالي التوفير', money(t.saved), `نسبة التوفير ${t.pct}%`, '50%', true)}
    </tr></table>
    ${table(`style="border-collapse:collapse"`)}><tr>
      ${box('عدد العمليات', String(t.count), '', '34%', false, true)}
      ${box('لم يتم السداد', String(t.unpaid), '', '33%', false, true)}
      ${box('سداد جزئي', String(t.partial), '', '33%', false, true)}
    </tr></table>
    <div class="t" style="font-family:${FONT};font-size:16px;line-height:24px;font-weight:700;color:${C.text};margin:0;padding:26px 0 8px;text-align:right">حسب الشركة</div>
    ${table(`class="ln" style="border-collapse:collapse;border:1px solid ${C.line}"`)}>
      <tr>${th('الشركة', 'right', '40%')}${th('العمليات', 'center')}${th(unit(maint ? 'التكلفة' : 'المبلغ'))}${th(unit('التوفير'))}</tr>
      ${companies.map(([name, v]) => `<tr>${cell(esc(name), 'font-weight:700;')}${cell(v.count, 'text-align:center;')}${cell(fmt(v.cost))}${cell(fmt(v.saved))}</tr>`).join('\n      ')}
    </table>
    ${table(`style="margin-top:22px"`)}><tr><td class="soft m" bgcolor="${C.soft}" style="${td(`padding:13px 16px;font-size:14px;line-height:22px;color:${C.muted};background-color:${C.soft};border-right:3px solid ${C.rule}`)}">
      التقرير الكامل بتفاصيل كل عملية مرفق بهذه الرسالة بصيغة Excel.</td></tr></table>`;
}

function emptyBody(book, mode, period){
  const lead = { daily: `لم تُسجَّل أي عملية ${OP_NAME[mode]} يوم`, weekly: `لم تُسجَّل أي عملية ${OP_NAME[mode]} خلال الأسبوع`, monthly: `لم تُسجَّل أي عملية ${OP_NAME[mode]} خلال` }[period.kind];
  return `
    <div class="t" style="font-family:${FONT};font-size:22px;line-height:32px;font-weight:700;color:${C.text};text-align:right">لا توجد عمليات</div>
    <div class="m" style="font-family:${FONT};font-size:15px;line-height:24px;color:${C.muted};text-align:right;padding:6px 0 14px">${lead}</div>
    ${table()}><tr><td class="soft t" bgcolor="${C.soft}" style="${td(`padding:16px 18px;font-size:18px;line-height:29px;font-weight:700;color:${C.text};background-color:${C.soft};border-right:3px solid ${C.rule}`)}">
      ${periodText(book, period).lines.join('<br>')}</td></tr></table>
    <div class="m" style="font-family:${FONT};font-size:14px;line-height:22px;color:${C.muted};text-align:right;padding-top:18px">هذه الرسالة للإحاطة فقط، ولا يوجد ملف مرفق بها.</div>`;
}

export function emailHtml(book, mode, period, records){
  const has = records.length > 0, pt = periodText(book, period);
  const title = `التقرير ${KIND_NAME[period.kind]} ${mode === 'proc' ? 'للمشتريات' : 'للصيانة'}`;
  const t = has ? book.summary(mode, records) : null;
  const preview = has ? `${t.count} عملية بإجمالي ${fmt(t.cost)} ريال — ${pt.lines.join(' ')}` : `لا توجد عمليات ${OP_NAME[mode]} — ${pt.lines.join(' ')}`;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(title)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>
  :root{ color-scheme: light dark; supported-color-schemes: light dark; }
  body{ margin:0; padding:0; }
  table{ border-collapse:collapse; mso-table-lspace:0; mso-table-rspace:0; }
  img{ border:0; display:block; }
  @media (max-width:620px){
    .pad{ padding-left:18px !important; padding-right:18px !important; }
    .big{ font-size:19px !important; line-height:27px !important; }
    .num{ font-size:18px !important; }
    .sar{ width:16px !important; height:18px !important; }
    .h1{ font-size:21px !important; line-height:30px !important; }
  }
  @media (prefers-color-scheme: dark){
    .page{ background-color:#0A0A0A !important; }
    .card{ background-color:#141414 !important; }
    .soft{ background-color:#1C1C1C !important; }
    .ln{ border-color:#262626 !important; }
    .t{ color:#F5F5F5 !important; }
    .m{ color:#A3A3A3 !important; }
  }
  [data-ogsb] .page{ background-color:#0A0A0A !important; }
  [data-ogsb] .card{ background-color:#141414 !important; }
  [data-ogsb] .soft{ background-color:#1C1C1C !important; }
  [data-ogsc] .ln{ border-color:#262626 !important; }
  [data-ogsc] .t{ color:#F5F5F5 !important; }
  [data-ogsc] .m{ color:#A3A3A3 !important; }
</style>
</head>
<body class="page" dir="rtl" bgcolor="${C.page}" style="margin:0;padding:0;background-color:${C.page}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.page}">${esc(preview)}</div>
${table(`class="page" bgcolor="${C.page}" style="background-color:${C.page}"`)}><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" dir="rtl" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
${table(`align="center" style="max-width:600px;margin:0 auto"`)}>
  <tr><td class="card pad" bgcolor="${C.card}" style="${td(`padding:28px 28px 0;background-color:${C.card}`)}">
    <table role="presentation" dir="rtl" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="middle" style="padding-left:14px"><img src="cid:${LOGO_CID}" width="64" height="47" alt="شعار شركة النخبوي" style="display:block;border:0;width:64px;height:47px"></td>
      <td valign="middle" style="${td('')}">
        <div class="t" style="font-size:17px;line-height:24px;font-weight:700;color:${C.text}">شركة النخبوي</div>
        <div class="m" style="font-size:13px;line-height:20px;color:${C.muted}">لوحة ${MODE_NAME[mode]}</div></td>
    </tr></table></td></tr>
  <tr><td class="card pad ln" bgcolor="${C.card}" style="${td(`padding:22px 28px 22px;background-color:${C.card};border-bottom:1px solid ${C.line}`)}">
    <div class="h1 t" style="font-size:25px;line-height:35px;font-weight:700;color:${C.text}">${esc(title)}</div>
    <div class="m" style="font-size:15px;line-height:24px;color:${C.muted}">${pt.lines.join(' ')}</div></td></tr>
  <tr><td class="card pad" bgcolor="${C.card}" style="${td(`padding:26px 28px 28px;background-color:${C.card}`)}">${has ? reportBody(book, mode, records) : emptyBody(book, mode, period)}
  </td></tr>
  <tr><td class="pad m" style="${td(`padding:16px 28px 0;font-size:12px;line-height:19px;color:${C.muted}`)}">
    رسالة آلية من لوحة متابعة ${MODE_NAME[mode]} في شركة النخبوي، ولا حاجة للرد عليها.</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;
}
