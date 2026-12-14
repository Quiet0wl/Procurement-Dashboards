function columnPatch(mode, rec, patch){
  const f = FIELDS[mode];
  const merged = withDateParts(Object.assign({}, rec, patch), mode, S.year);
  const a = f.recordToRow(rec), b = f.recordToRow(merged), out = {};
  Object.keys(b).forEach(c => { if(String(a[c]) !== String(b[c])) out[c] = b[c]; });
  if('_flag' in patch) out.note_flag = !!patch._flag;
  return { cols: out, merged };
}
const FLAG_AR = (v) => v ? 'مميّزة' : 'عادية';
const recWithBy = (f, row) => Object.assign(f.rowToRecord(row), { _by: row.created_by });
const groupPays = (list) => { const m = {}; (list || []).forEach(p => { (m[p.record_id] = m[p.record_id] || []).push(p); }); return m; };
const payText = (p) => p ? `${p.paid_on || '—'} · ${Math.round(Number(p.amount) || 0).toLocaleString('en-US')}` : null;

const SYNC_OVERLAP_MS = 120000;
const SYNC_MAX_ROWS = 1000;
const sinceWithOverlap = (since) => new Date(new Date(since).getTime() - SYNC_OVERLAP_MS).toISOString();
function loadOrder(a, b){
  const x = a['التاريخ'] || '', y = b['التاريخ'] || '';
  if(x !== y) return !x ? 1 : !y ? -1 : (x < y ? -1 : 1);
  return a._id < b._id ? -1 : a._id > b._id ? 1 : 0;
}
function mergeChanges(mode, records, attCount, changes){
  const f = FIELDS[mode], byId = new Map(records.map(r => [r._id, r])), att = Object.assign({}, attCount);
  const fresh = new Map(changes.rows.map(row => [row.id, row]));
  changes.ids.forEach(id => {
    const row = fresh.get(id), old = byId.get(id);
    if(!row || row.deleted_at) byId.delete(id);
    else {
      const rec = setPays(recWithBy(f, row), changes.pays[id]);
      if(old && old._custom) rec._custom = true;
      byId.set(id, rec);
    }
    if(changes.att[id]) att[id] = changes.att[id]; else delete att[id];
  });
  return { records: [...byId.values()].sort(loadOrder), attCount: att };
}

const DemoStore = (() => {
  const DB_KEY = 'nukhbawi-demo-db', SESSION_KEY = 'nukhbawi-demo-session';
  let db;
  try{ db = JSON.parse(sessionStorage.getItem(DB_KEY) || 'null'); }catch(e){ db = null; }
  if(!db) db = buildDemoDb();
  ['proc', 'maint'].forEach(m => { if(!db[m].pays) db[m].pays = demoPays(db[m].rows, m); });
  const save = () => { try{ sessionStorage.setItem(DB_KEY, JSON.stringify(db)); }catch(e){} };
  const AV_KEY = 'nukhbawi-demo-avatars';
  const avatars = () => { try{ return JSON.parse(sessionStorage.getItem(AV_KEY) || '{}'); }catch(e){ return {}; } };
  const saveAvatars = (m) => { try{ sessionStorage.setItem(AV_KEY, JSON.stringify(m)); return true; }catch(e){ return false; } };
  const blobs = new Map();
  let me = db.profiles[0];
  const T = (mode) => db[mode];
  const audit = (mode, action, field, oldV, newV, recId) => {
    T(mode).audit.unshift({ at: new Date().toISOString(), actor_email: me.email, action, field: field || null, record_id: recId || null,
      old_value: oldV == null ? null : String(oldV), new_value: newV == null ? null : String(newV) });
    save();
  };
  const freshId = (mode) => { const prefix = mode[0] + '-'; return prefix + String(T(mode).rows.reduce((m, r) => String(r.id).startsWith(prefix) ? Math.max(m, parseInt(String(r.id).slice(prefix.length), 10) || 0) : m, 0) + 1).padStart(4, '0'); };
  const setSession = () => { try{ sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: me.id, role: me.role })); }catch(e){} };
  return {
    demo: true,
    async init(){
      let s = null; try{ s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); }catch(e){}
      if(!s) return null;
      me = db.profiles.find(p => p.id === s.id) || db.profiles[0];
      if(s.role) me.role = s.role;
      return { user: { id: me.id, email: me.email } };
    },
    onAuthChange(){},
    async signIn(email){ const u = db.profiles.find(p => p.email === String(email).trim().toLowerCase()); me = u || db.profiles[0]; setSession(); return {}; },
    async signOut(){ try{ sessionStorage.removeItem(SESSION_KEY); }catch(e){} return {}; },
    async sendReset(){ return {}; },
    async setNewPassword(){ return {}; },
    async changePassword(current){ return current ? {} : { error: { message: 'wrong' } }; },
    async updateMyName(name){ me.full_name = name; save(); return {}; },
    async loadMe(){ return { id: me.id, email: me.email, name: me.full_name, role: me.role, maintAdmin: false }; },
    setDemoRole(role){ me.role = role; save(); setSession(); },
    async load(mode){
      const t = T(mode), f = FIELDS[mode], counts = {}, pays = groupPays(t.pays);
      t.attachments.forEach(a => { const id = a[f.idCol]; counts[id] = (counts[id] || 0) + 1; });
      return { records: t.rows.filter(r => !r.deleted_at).map(r => setPays(recWithBy(f, r), pays[r.id])).sort(loadOrder),
        settings: { activeYear: t.settings.active_year, startedYears: t.settings.started_years.slice(), hiddenValues: (t.settings.hidden_values || []).slice() },
        attCount: counts };
    },
    async loadSettings(mode){ return (await this.load(mode)).settings; },
    async syncPoint(mode){ const a = T(mode).audit; return { since: a.length ? a.reduce((m, x) => x.at > m ? x.at : m, a[0].at) : new Date(0).toISOString(), seen: [] }; },
    async changes(mode, sync){
      const t = T(mode), f = FIELDS[mode], since = sync.since, from = sinceWithOverlap(since), was = new Set(sync.seen || []);
      const key = (a) => a.at + '|' + a.record_id + '|' + (a.field || '') + '|' + (a.new_value || '');
      const log = t.audit.filter(a => a.at > from && a.record_id);
      if(log.length >= SYNC_MAX_ROWS) return { full: true };
      const ids = [...new Set(log.filter(a => !was.has(key(a))).map(a => a.record_id))], set = new Set(ids), pays = groupPays(t.pays.filter(p => set.has(p.record_id))), att = {};
      t.attachments.forEach(a => { const id = a[f.idCol]; if(set.has(id)) att[id] = (att[id] || 0) + 1; });
      return { since: log.reduce((m, x) => x.at > m ? x.at : m, since), seen: log.map(key), ids, rows: t.rows.filter(r => set.has(r.id)), pays, att,
        settings: { activeYear: t.settings.active_year, startedYears: t.settings.started_years.slice(), hiddenValues: (t.settings.hidden_values || []).slice() } };
    },
    async payList(mode, recId){ return T(mode).pays.filter(p => p.record_id === recId); },
    async payAdd(mode, recId, p){
      if(me.role === 'viewer') return null;
      const n = T(mode).pays.reduce((m, x) => Math.max(m, parseInt(String(x.id).replace(/\D/g, ''), 10) || 0), 0) + 1;
      const row = { id: 'pay-' + String(n).padStart(4, '0'), record_id: recId, paid_on: p.date, amount: Number(p.amount), created_by: me.id, created_at: new Date().toISOString() };
      T(mode).pays.push(row); audit(mode, 'update', 'دفعة', null, payText(row), recId);
      return row;
    },
    async payUpdate(mode, payId, p){
      const row = T(mode).pays.find(x => x.id === payId); if(!row || me.role === 'viewer') return false;
      const old = payText(row); row.paid_on = p.date; row.amount = Number(p.amount);
      audit(mode, 'update', 'دفعة', old, payText(row), row.record_id);
      return true;
    },
    async payDelete(mode, payId){
      const list = T(mode).pays, i = list.findIndex(x => x.id === payId); if(i === -1 || me.role === 'viewer') return false;
      const [row] = list.splice(i, 1); audit(mode, 'update', 'دفعة', payText(row), null, row.record_id);
      return true;
    },
    async insert(mode, rec){
      const f = FIELDS[mode], row = Object.assign(f.recordToRow(rec), { id: freshId(mode), created_by: me.id, deleted_at: null, note_flag: false });
      T(mode).rows.push(row);
      audit(mode, 'insert', null, null, `${row.vendor} · ${fmt(mode === 'proc' ? row.amount : row.mat_after + row.labor_after)}`, row.id);
      return recWithBy(f, row);
    },
    async update(mode, id, patch){
      const row = T(mode).rows.find(r => r.id === id); if(!row) return false;
      const f = FIELDS[mode], rec = f.rowToRecord(row), { cols, merged } = columnPatch(mode, rec, patch);
      Object.keys(patch).forEach(k => { if(k === '_flag') audit(mode, 'update', 'تمييز الملاحظة', FLAG_AR(rec._flag), FLAG_AR(patch._flag), id);
        else if(String(rec[k]) !== String(merged[k])) audit(mode, 'update', k, rec[k], merged[k], id); });
      Object.assign(row, cols); save();
      return true;
    },
    async remove(mode, id){ const row = T(mode).rows.find(r => r.id === id); row.deleted_at = new Date().toISOString(); audit(mode, 'delete', null, row.vendor, null, id); return true; },
    async restore(mode, id){ const row = T(mode).rows.find(r => r.id === id); row.deleted_at = null; audit(mode, 'restore', null, null, row.vendor, id); return true; },
    async deleted(mode){
      const f = FIELDS[mode];
      return T(mode).rows.filter(r => r.deleted_at).sort((a, b) => b.deleted_at.localeCompare(a.deleted_at)).map(r => ({ rec: f.rowToRecord(r), deletedAt: r.deleted_at }));
    },
    async audit(mode, page, f){
      f = f || {};
      const day = (iso) => { const d = new Date(iso), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
      const isPay = (a) => a.field === 'دفعة';
      const act = { insert: a => a.action === 'insert', delete: a => a.action === 'delete', restore: a => a.action === 'restore', update: a => a.action === 'update' && !isPay(a),
        pay: a => isPay(a) && !a.old_value, unpay: a => isPay(a) && !a.new_value, payedit: a => isPay(a) && !!a.old_value && !!a.new_value }[f.act];
      const all = T(mode).audit.filter(a => (!f.user || a.actor_email === f.user) && (!act || act(a)) && (!f.from || day(a.at) >= f.from) && (!f.to || day(a.at) <= f.to));
      return { list: all.slice((page - 1) * 50, page * 50), total: all.length };
    },
    async saveSettings(mode, s){ Object.assign(T(mode).settings, { active_year: String(s.activeYear), started_years: s.startedYears.slice() }); save(); },
    async saveHidden(mode, list){ T(mode).settings.hidden_values = list.slice(); save(); },
    async attList(mode, id){ const f = FIELDS[mode]; return T(mode).attachments.filter(a => a[f.idCol] === id); },
    async attUpload(mode, id, files){
      const f = FIELDS[mode]; let done = 0, fail = 0, lastErr = '';
      files.forEach(file => {
        if(file.size > 10 * 1024 * 1024){ fail++; lastErr = `«${file.name}» حجمه ${(file.size / 1048576).toFixed(1)} ميجابايت والحد 10`; return; }
        const att = { id: Date.now() + done + Math.random(), [f.idCol]: id, path: `${id}/${Date.now()}`, name: file.name, mime: file.type || '', size_bytes: file.size, uploaded_at: new Date().toISOString(), uploaded_by: me.id };
        T(mode).attachments.push(att); blobs.set(att.id, file);
        audit(mode, 'update', 'مرفق', null, file.name, id); done++;
      });
      return { done, fail, lastErr };
    },
    async attRemove(mode, att){
      const allowed = (me.role === 'admin') || (mode === 'maint' && att.uploaded_by === me.id);
      if(!allowed){ showToast(mode === 'maint' ? 'تعذّر الحذف — الحذف متاح للمدير أو لمن رفع الملف' : 'تعذّر الحذف — صلاحية المدير مطلوبة'); return false; }
      const list = T(mode).attachments; list.splice(list.findIndex(a => a.id === att.id), 1);
      audit(mode, 'update', 'مرفق', att.name, null, att[FIELDS[mode].idCol]);
      return true;
    },
    async attUrl(mode, path, att){ const b = att && blobs.get(att.id); return b ? URL.createObjectURL(b) : null; },
    async attDownload(mode, att){ return blobs.get(att.id) || null; },
    async profiles(){ return db.profiles; },
    async avatarUrls(){ return avatars(); },
    async avatarSet(blob){
      const url = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
      const m = avatars(); m[me.id] = url;
      return saveAvatars(m) ? { url } : { error: { message: 'تعذّر حفظ الصورة في المتصفح' } };
    },
    async avatarRemove(){ const m = avatars(); delete m[me.id]; saveAvatars(m); return {}; },
    async users(){ return db.profiles.map(p => ({ ...p, self: p.id === me.id })); },
    async userCreate(u){ db.profiles.push({ id: 'u' + Date.now(), email: u.email, full_name: u.fullName, role: u.role }); save(); return {}; },
    async userRole(id, role){ db.profiles.find(p => p.id === id).role = role; save(); return {}; },
    async userName(id, name){ db.profiles.find(p => p.id === id).full_name = name; save(); return {}; },
    async userPassword(){ return {}; },
    async userDelete(id){ db.profiles.splice(db.profiles.findIndex(p => p.id === id), 1); save(); const m = avatars(); delete m[id]; saveAvatars(m); return {}; },
    subscribe(){ },
    unsubscribe(){},
    colleagueAdds(mode){
      const peer = db.profiles.find(p => p.id === 'u2') || db.profiles[0];
      const row = mode === 'proc' ? Object.assign(demoProcRow(TODAY), { company: 'النخبوي للتجارة', pay_status: 'لم يتم السداد', notes: '', note_flag: false, created_by: peer.id })
                                  : Object.assign(demoMaintRow(TODAY), { pay_status: 'لم يتم السداد', notes: '', created_by: peer.id });
      row.id = freshId(mode);
      T(mode).rows.push(row);
      T(mode).audit.unshift({ at: new Date().toISOString(), actor_email: peer.email, action: 'insert', field: null, record_id: row.id, old_value: null, new_value: row.vendor });
      save();
      return { rec: recWithBy(FIELDS[mode], row), name: peer.full_name, email: peer.email };
    }
  };
})();

const SupabaseStore = (() => {
  let sb = null, session = null, liveCh = null;
  const q = (mode) => sb.schema(FIELDS[mode].schema).from(FIELDS[mode].table);
  const t = (mode, table) => sb.schema(FIELDS[mode].schema).from(table);
  const ADMIN_FN = '/api/admin-users';
  async function adminApi(payload){
    const { data: { session: s } } = await sb.auth.getSession();
    if(!s){ showToast('انتهت الجلسة — سجّل الدخول مرة أخرى'); throw new Error('no session'); }
    let res;
    try{
      res = await fetch(ADMIN_FN, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + s.access_token }, body: JSON.stringify(payload) });
    }catch(e){ throw new Error('ما قدرت أوصل للسيرفر. إدارة المستخدمين تشتغل فقط على الموقع المنشور على Netlify، مو من ملف محلي.'); }
    let json = {}; try{ json = await res.json(); }catch(e){}
    if(res.status === 404) throw new Error('دالة الإدارة غير منشورة. الموقع ينقصه ملف netlify/functions/admin-users.mjs — أعد النشر مع المجلد.');
    if(res.status === 500 && /not configured/i.test(json.error || '')) throw new Error('أضف SUPABASE_URL و SUPABASE_SECRET_KEY في متغيرات بيئة Netlify ثم أعد النشر.');
    if(!res.ok) throw new Error(json.error || ('HTTP ' + res.status));
    return json;
  }
  const wrap = async (p) => { try{ await p; return {}; }catch(e){ return { error: e }; } };
  async function loadSettings(mode){
    const settings = { activeYear: '2026', startedYears: [], hiddenValues: [] };
    try{
      const { data } = await t(mode, 'app_settings').select('key,value');
      const map = {}; (data || []).forEach(r => map[r.key] = r.value);
      const clean = v => String(v == null ? '' : v).replace(/^"+|"+$/g, '').trim();
      if(/^\d{4}$/.test(clean(map.active_year))) settings.activeYear = clean(map.active_year);
      let sy = map.started_years; if(typeof sy === 'string'){ try{ sy = JSON.parse(sy); }catch(e){ sy = []; } }
      settings.startedYears = Array.isArray(sy) ? sy.map(clean).filter(Boolean) : [];
      if(Array.isArray(map.hidden_values)) settings.hiddenValues = map.hidden_values.map(String);
    }catch(e){}
    return settings;
  }
  return {
    demo: false,
    async init(){
      // The built-in heartbeat is effectively disabled; heartbeat-worker.js drives it instead.
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON, { realtime: { heartbeatIntervalMs: 24 * 60 * 60 * 1000 } });
      const beat = () => { try{ if(sb.realtime && sb.realtime._sendHeartbeat) sb.realtime._sendHeartbeat(); }catch(e){} };
      try{
        sb.realtime.stateChangeCallbacks.open.push(() => { sb.realtime.pendingHeartbeatRef = null; });
        const w = new Worker(SITE_ROOT + 'js/core/heartbeat-worker.js');
        w.onmessage = beat; w.onerror = () => { setInterval(beat, 25000); };
        w.postMessage('start');
      }catch(e){ setInterval(beat, 25000); }
      const { data } = await sb.auth.getSession(); session = data.session;
      return session;
    },
    onAuthChange(cb){ sb.auth.onAuthStateChange((event) => cb(event)); },
    async signIn(email, password){ const r = await sb.auth.signInWithPassword({ email: email.trim(), password }); session = r.data && r.data.session; return r; },
    async signOut(){ try{ window.AppCache && await AppCache.clearAll(); }catch(e){} return sb.auth.signOut(); },
    async sendReset(email){ return sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); },
    async setNewPassword(p){ return sb.auth.updateUser({ password: p }); },
    async changePassword(current, next){
      const chk = await sb.auth.signInWithPassword({ email: session.user.email, password: current });
      if(chk.error) return { error: { message: 'wrong' } };
      return sb.auth.updateUser({ password: next });
    },
    async updateMyName(name){ return sb.schema('public').from('profiles').update({ full_name: name }).eq('id', session.user.id); },
    async loadMe(mode){
      let role = 'user', name = '', maintAdmin = false;
      try{ const { data } = await sb.schema('public').from('profiles').select('*').eq('id', session.user.id).single(); role = (data && data.role) || 'user'; name = (data && data.full_name) || ''; }catch(e){}
      if(mode === 'maint' && role === 'user'){
        try{ const { data: ma } = await sb.schema('maint').from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle(); if(ma) maintAdmin = true; }catch(e){}
      }
      return { id: session.user.id, email: session.user.email, name, role, maintAdmin };
    },
    async load(mode){
      const f = FIELDS[mode], PAGE = 1000;
      const page = (from, withCount) => q(mode).select(f.cols, withCount ? { count: 'exact' } : undefined)
        .is('deleted_at', null).order(f.dateCol, { ascending: true }).order('id', { ascending: true }).range(from, from + PAGE - 1);
      const first = await page(0, true);
      if(first.error){ console.error('تعذر جلب البيانات', first.error); showToast('تعذر جلب البيانات من قاعدة البيانات'); return null; }
      let data = first.data || [];
      const total = typeof first.count === 'number' ? first.count : data.length;
      if(data.length === PAGE && total > PAGE){
        const froms = []; for(let x = PAGE; x < total && x <= 200000; x += PAGE) froms.push(x);
        for(const r of await Promise.all(froms.map(x => page(x, false)))){ if(r.error) return null; data = data.concat(r.data || []); }
      }
      const attCount = {};
      try{
        if(mode === 'proc'){ const { data: a } = await t(mode, 'attachments').select('payment_id'); (a || []).forEach(r => { attCount[r.payment_id] = (attCount[r.payment_id] || 0) + 1; }); }
        else { for(let from = 0; ; from += 1000){ const { data: a, error } = await t(mode, 'attachment_counts').select('maintenance_id,n').range(from, from + 999); if(error || !a) break; a.forEach(r => { attCount[r.maintenance_id] = r.n; }); if(a.length < 1000) break; } }
      }catch(e){}
      let pays = [];
      for(let from = 0; ; from += 1000){
        const { data: p, error } = await t(mode, f.pays).select('id,record_id,paid_on,amount,created_by').order('paid_on', { ascending: true }).range(from, from + 999);
        if(error){ console.error('تعذر جلب الدفعات', error); break; }
        pays = pays.concat(p || []); if(!p || p.length < 1000) break;
      }
      const byRec = groupPays(pays);
      return { records: data.map(r => setPays(recWithBy(f, r), byRec[r.id])), settings: await loadSettings(mode), attCount };
    },
    async payList(mode, recId){
      const { data, error } = await t(mode, FIELDS[mode].pays).select('id,record_id,paid_on,amount,created_by').eq('record_id', recId).order('paid_on', { ascending: true });
      return error ? [] : (data || []);
    },
    async payAdd(mode, recId, p){
      const { data, error } = await t(mode, FIELDS[mode].pays).insert({ record_id: recId, paid_on: p.date, amount: Number(p.amount) }).select('id,record_id,paid_on,amount,created_by').single();
      if(error){ console.error(error); showToast('تعذّر حفظ الدفعة — تأكد من صلاحيتك'); return null; }
      return data;
    },
    async payUpdate(mode, payId, p){
      const { error } = await t(mode, FIELDS[mode].pays).update({ paid_on: p.date, amount: Number(p.amount) }).eq('id', payId);
      if(error){ console.error(error); showToast('تعذّر تعديل الدفعة — تأكد من صلاحيتك'); return false; }
      return true;
    },
    async payDelete(mode, payId){
      const { error } = await t(mode, FIELDS[mode].pays).delete().eq('id', payId);
      if(error){ console.error(error); showToast('تعذّر حذف الدفعة — تأكد من صلاحيتك'); return false; }
      return true;
    },
    loadSettings,
    async syncPoint(mode){
      const { data, error } = await t(mode, 'audit_log').select('at').order('at', { ascending: false }).limit(1);
      if(error) return null;
      return { since: data && data.length ? data[0].at : new Date(0).toISOString(), seen: [] };
    },
    async changes(mode, sync){
      const f = FIELDS[mode], key = mode === 'proc' ? 'payment_id' : 'record_id', since = sync.since, was = new Set(sync.seen || []);
      const { data: log, error } = await t(mode, 'audit_log').select('id,' + key + ',at').gt('at', sinceWithOverlap(since)).order('at', { ascending: true }).limit(SYNC_MAX_ROWS);
      if(error) return null;
      if(log.length >= SYNC_MAX_ROWS) return { full: true };
      const ids = [...new Set(log.filter(a => !was.has(a.id)).map(a => a[key]).filter(Boolean))];
      const out = { since: log.reduce((m, x) => x.at > m ? x.at : m, since), seen: log.map(a => a.id), ids, rows: [], pays: {}, att: {}, settings: await loadSettings(mode) };
      for(let i = 0; i < ids.length; i += 150){
        const part = ids.slice(i, i + 150);
        const [recs, pays, atts] = await Promise.all([
          q(mode).select(f.cols + ',deleted_at').in('id', part),
          t(mode, f.pays).select('id,record_id,paid_on,amount,created_by').in('record_id', part).order('paid_on', { ascending: true }),
          mode === 'proc' ? t(mode, 'attachments').select('payment_id').in('payment_id', part) : t(mode, 'attachment_counts').select('maintenance_id,n').in('maintenance_id', part)
        ]);
        if(recs.error || pays.error || atts.error) return null;
        out.rows.push(...(recs.data || []));
        Object.assign(out.pays, groupPays(pays.data));
        (atts.data || []).forEach(r => { if(mode === 'proc') out.att[r.payment_id] = (out.att[r.payment_id] || 0) + 1; else out.att[r.maintenance_id] = r.n; });
      }
      return out;
    },
    rowToRecord: (mode, row) => recWithBy(FIELDS[mode], row),
    async insert(mode, rec){
      const f = FIELDS[mode];
      const { data, error } = await q(mode).insert(f.recordToRow(rec)).select().single();
      if(error){ console.error('تعذر إضافة العملية', error); showToast('تعذر حفظ العملية'); return null; }
      return setPays(recWithBy(f, data), []);
    },
    async update(mode, id, patch){
      const rec = S.data[mode].find(r => r._id === id); if(!rec) return false;
      const { cols } = columnPatch(mode, rec, patch);
      if(!Object.keys(cols).length) return true;
      const { error } = await q(mode).update(cols).eq('id', id);
      if(error){ console.error(error); showToast('تعذّر الحفظ — تأكد من صلاحيتك'); return false; }
      return true;
    },
    async remove(mode, id){
      const { error } = await q(mode).update({ deleted_at: new Date().toISOString() }).eq('id', id);
      if(error){ console.error('تعذر حذف العملية', error); showToast('تعذر الحذف — صلاحية المدير مطلوبة'); return false; }
      return true;
    },
    async restore(mode, id){
      const { error } = await q(mode).update({ deleted_at: null }).eq('id', id);
      if(error){ console.error('تعذر الاسترجاع', error); showToast('تعذر الاسترجاع'); return false; }
      return true;
    },
    async deleted(mode){
      const { data, error } = await q(mode).select('*').not('deleted_at', 'is', null).order('deleted_at', { ascending: false });
      if(error) return null;
      return (data || []).map(r => ({ rec: FIELDS[mode].rowToRecord(r), deletedAt: r.deleted_at }));
    },
    async audit(mode, page, f){
      f = f || {};
      const from = (page - 1) * 50;
      let q = t(mode, 'audit_log').select('*', { count: 'exact' });
      if(f.user) q = q.eq('actor_email', f.user);
      if(f.act === 'insert' || f.act === 'delete' || f.act === 'restore') q = q.eq('action', f.act);
      else if(f.act === 'update') q = q.eq('action', 'update').or('field.is.null,field.neq.دفعة');
      else if(f.act === 'pay') q = q.eq('field', 'دفعة').is('old_value', null);
      else if(f.act === 'unpay') q = q.eq('field', 'دفعة').is('new_value', null);
      else if(f.act === 'payedit') q = q.eq('field', 'دفعة').not('old_value', 'is', null).not('new_value', 'is', null);
      if(f.from) q = q.gte('at', new Date(f.from + 'T00:00:00').toISOString());
      if(f.to) q = q.lte('at', new Date(f.to + 'T23:59:59.999').toISOString());
      const { data, error, count } = await q.order('at', { ascending: false }).order('id', { ascending: false }).range(from, from + 49);
      return error ? null : { list: data || [], total: count || 0 };
    },
    async saveSettings(mode, s){
      try{
        await t(mode, 'app_settings').upsert({ key: 'active_year', value: String(s.activeYear), updated_at: new Date().toISOString() });
        await t(mode, 'app_settings').upsert({ key: 'started_years', value: s.startedYears, updated_at: new Date().toISOString() });
      }catch(e){ console.error('تعذر حفظ السنة', e); }
    },
    async saveHidden(mode, list){
      try{ await t(mode, 'app_settings').upsert({ key: 'hidden_values', value: list, updated_at: new Date().toISOString() }); }
      catch(e){ console.error('تعذّر حفظ القيم المحذوفة', e); }
    },
    async attList(mode, id){
      const f = FIELDS[mode];
      const { data, error } = await t(mode, 'attachments').select('*').eq(f.idCol, id).order('uploaded_at', { ascending: true });
      return error ? [] : (data || []);
    },
    async attUpload(mode, id, files){
      const f = FIELDS[mode]; let done = 0, fail = 0, lastErr = '';
      for(const file of files){
        if(file.size > 10 * 1024 * 1024){ fail++; lastErr = `«${file.name}» حجمه ${(file.size / 1048576).toFixed(1)} ميجابايت والحد 10`; continue; }
        const ext = (file.name.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0].toLowerCase();
        const path = `${id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
        const { error: upErr } = await sb.storage.from(f.bucket).upload(path, file, { upsert: false, contentType: file.type || 'application/octet-stream' });
        if(upErr){ fail++; lastErr = 'رفع الملف — ' + (upErr.message || 'خطأ غير معروف'); continue; }
        const row = mode === 'proc' ? { payment_id: id, path, name: file.name, size_bytes: file.size }
                                    : { maintenance_id: id, path, name: file.name, mime: file.type || '', size_bytes: file.size };
        const { error } = await t(mode, 'attachments').insert(row);
        if(error){ try{ await sb.storage.from(f.bucket).remove([path]); }catch(e){} fail++; lastErr = 'حفظ السجل — ' + (error.message || 'خطأ غير معروف'); continue; }
        done++;
      }
      return { done, fail, lastErr };
    },
    async attRemove(mode, att){
      const { error } = await t(mode, 'attachments').delete().eq('id', att.id);
      if(error){ showToast(mode === 'maint' ? 'تعذّر الحذف — الحذف متاح للمدير أو لمن رفع الملف' : 'تعذّر الحذف — صلاحية المدير مطلوبة'); return false; }
      try{ await sb.storage.from(FIELDS[mode].bucket).remove([att.path]); }catch(e){}
      return true;
    },
    async attUrl(mode, path){ const { data, error } = await sb.storage.from(FIELDS[mode].bucket).createSignedUrl(path, 600); return error || !data ? null : data.signedUrl; },
    async attDownload(mode, att){
      if(mode === 'maint'){ const { data, error } = await sb.storage.from(FIELDS[mode].bucket).download(att.path); return error ? null : data; }
      return this.attUrl(mode, att.path);
    },
    async profiles(){ const { data } = await sb.schema('public').from('profiles').select('id,email,full_name,avatar_path'); return data || []; },
    async avatarUrls(profiles){
      const withPath = (profiles || []).filter(p => p.avatar_path);
      if(!withPath.length) return {};
      const { data, error } = await sb.storage.from('avatars').createSignedUrls(withPath.map(p => p.avatar_path), 3600);
      if(error || !data) return {};
      const out = {}; withPath.forEach((p, i) => { if(data[i] && data[i].signedUrl) out[p.id] = data[i].signedUrl; });
      return out;
    },
    async avatarSet(blob, oldPath){
      const uid = session.user.id, ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
      const path = `${uid}/${Date.now()}.${ext}`;
      const { error: upErr } = await sb.storage.from('avatars').upload(path, blob, { upsert: false, contentType: blob.type });
      if(upErr) return { error: upErr };
      const { error } = await sb.rpc('set_my_avatar', { p_path: path });
      if(error){ try{ await sb.storage.from('avatars').remove([path]); }catch(e){} return { error }; }
      if(oldPath && oldPath !== path){ try{ await sb.storage.from('avatars').remove([oldPath]); }catch(e){} }
      const { data } = await sb.storage.from('avatars').createSignedUrl(path, 3600);
      return { path, url: data && data.signedUrl };
    },
    async avatarRemove(oldPath){
      const { error } = await sb.rpc('set_my_avatar', { p_path: null });
      if(error) return { error };
      if(oldPath){ try{ await sb.storage.from('avatars').remove([oldPath]); }catch(e){} }
      return {};
    },
    async users(){ const r = await adminApi({ action: 'list' }); return (r.users || []).map(u => Object.assign({}, u, { self: u.id === r.me })); },
    userCreate: (u) => wrap(adminApi({ action: 'create', email: u.email, password: u.password, fullName: u.fullName, role: u.role })),
    userRole: (id, role) => wrap(adminApi({ action: 'role', id, role })),
    userName: (id, fullName) => wrap(adminApi({ action: 'name', id, fullName })),
    userPassword: (id, password) => wrap(adminApi({ action: 'password', id, password })),
    userDelete: (id) => wrap(adminApi({ action: 'delete', id })),
    unsubscribe(){ if(liveCh){ try{ sb.removeChannel(liveCh); }catch(e){} liveCh = null; } },
    subscribe(mode, h){
      const f = FIELDS[mode], old = liveCh;
      try{
        let ch = sb.channel(f.channel)
          .on('postgres_changes', { event: '*', schema: f.schema, table: f.table }, (p) => h.row(p.eventType, p.new, p.old))
          .on('postgres_changes', { event: '*', schema: f.schema, table: 'app_settings' }, () => h.settings())
          .on('postgres_changes', { event: '*', schema: f.schema, table: 'attachments' }, (p) => h.att(p.eventType, p.new && p.new[f.idCol] ? p.new : p.old))
          .on('postgres_changes', { event: '*', schema: f.schema, table: f.pays }, (p) => h.pay((p.new && p.new.record_id) || (p.old && p.old.record_id), p.old && p.old.id))
          .on('postgres_changes', { event: 'INSERT', schema: f.schema, table: 'audit_log' }, (p) => h.log(p.new))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, (p) => h.profile(p.eventType, p.new, p.old));
        if(mode === 'maint') ch = ch.on('postgres_changes', { event: '*', schema: 'maint', table: 'admins' }, (p) => h.admins((p.new && p.new.user_id) || (p.old && p.old.user_id)));
        liveCh = ch;
        ch.subscribe((status) => { if(liveCh === ch) h.status(status === 'SUBSCRIBED'); });
        if(old){ try{ sb.removeChannel(old); }catch(e){} }
      }catch(e){ console.warn('تعذّر الاشتراك في التحديث الحي', e); h.status(false); }
    }
  };
})();

const Store = DEMO ? DemoStore : SupabaseStore;
