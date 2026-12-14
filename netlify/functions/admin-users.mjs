import { createClient } from '@supabase/supabase-js';

export const config = { path: '/api/admin-users' };

const ROLES = ['admin', 'user', 'viewer'];

function env(name) {
  const fromNetlify = globalThis.Netlify && globalThis.Netlify.env && globalThis.Netlify.env.get(name);
  return String(fromNetlify || process.env[name] || '').trim();
}

function normaliseUrl(u) {
  return String(u || '').trim()
    .replace(/\/+$/, '')
    .replace(/\/(rest|auth|storage|realtime)\/v1$/i, '')
    .replace(/\/+$/, '');
}

function keyLooksValid(k) {
  if (!k || k.startsWith('sb_publishable_')) return false;
  if (k.startsWith('sb_secret_')) return true;
  if (k.startsWith('eyJ')) {
    try { return JSON.parse(Buffer.from(k.split('.')[1], 'base64').toString('utf8')).role === 'service_role'; }
    catch { return false; }
  }
  return false;
}

function reply(status, body) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': env('ALLOWED_ORIGIN'),
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  });
}

async function adminCount(admin) {
  const { count, error } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin');
  if (error) throw error;
  return count || 0;
}

async function roleOf(admin, id) {
  const { data } = await admin.from('profiles').select('role').eq('id', id).maybeSingle();
  return data ? data.role : null;
}

export default async (req) => {
  if (req.method === 'OPTIONS') return reply(204, null);
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });

  const SUPABASE_URL = normaliseUrl(env('SUPABASE_URL'));
  const SERVICE_KEY  = env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return reply(500, { error: 'Server is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY in the Netlify environment variables.' });
  }
  if (!keyLooksValid(SERVICE_KEY)) {
    console.error('[admin-users] SUPABASE_SECRET_KEY is not a secret/service_role key');
    return reply(500, { error: 'Server is not configured correctly.' });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

  const header = req.headers.get('authorization') || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return reply(401, { error: 'Not signed in' });
  let caller;
  try {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data || !data.user) return reply(401, { error: 'Not signed in' });
    caller = data.user;
  } catch (e) {
    console.error('[admin-users] auth.getUser failed', e);
    return reply(500, { error: 'Could not reach Supabase Auth.' });
  }

  const myRole = await roleOf(admin, caller.id);
  if (myRole !== 'admin') return reply(403, { error: 'Admins only.' });

  let body;
  try { body = await req.json(); } catch { return reply(400, { error: 'Bad request body' }); }
  const action = body && body.action;

  try {
    if (action === 'list') {
      const { data, error } = await admin.from('profiles')
        .select('id, email, full_name, role, created_at').order('created_at', { ascending: true });
      if (error) throw error;
      return reply(200, { users: data, me: caller.id });
    }

    if (action === 'create') {
      const email    = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const fullName = String(body.fullName || '').trim();
      const role     = ROLES.includes(body.role) ? body.role : 'user';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: 'A valid email is required' });
      if (password.length < 8) return reply(400, { error: 'Password must be at least 8 characters' });
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name: fullName },
      });
      if (error) throw error;
      const { error: pErr } = await admin.from('profiles')
        .upsert({ id: data.user.id, email, full_name: fullName, role }, { onConflict: 'id' });
      if (pErr) throw pErr;
      return reply(200, { ok: true, id: data.user.id });
    }

    if (action === 'delete') {
      const id = body.id;
      if (!id) return reply(400, { error: 'Missing user id' });
      if (id === caller.id) return reply(400, { error: 'You cannot delete your own account' });
      if ((await roleOf(admin, id)) === 'admin' && (await adminCount(admin)) <= 1) {
        return reply(400, { error: 'Cannot delete the last admin account' });
      }
      try {
        const bucket = admin.storage.from('avatars');
        for (;;) {
          const { data: files, error: listErr } = await bucket.list(id, { limit: 100 });
          if (listErr || !files || !files.length) break;
          const { error: rmErr } = await bucket.remove(files.map(f => `${id}/${f.name}`));
          if (rmErr || files.length < 100) break;
        }
      } catch { }
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
      return reply(200, { ok: true });
    }

    if (action === 'password') {
      const id = body.id;
      const password = String(body.password || '');
      if (!id) return reply(400, { error: 'Missing user id' });
      if (password.length < 8) return reply(400, { error: 'Password must be at least 8 characters' });
      const { error } = await admin.auth.admin.updateUserById(id, { password });
      if (error) throw error;
      return reply(200, { ok: true });
    }

    if (action === 'name') {
      const id = body.id;
      const fullName = String(body.fullName || '').trim();
      if (!id) return reply(400, { error: 'Missing user id' });
      const { error } = await admin.from('profiles').update({ full_name: fullName }).eq('id', id);
      if (error) throw error;
      await admin.auth.admin.updateUserById(id, { user_metadata: { full_name: fullName } });
      return reply(200, { ok: true });
    }

    if (action === 'role') {
      const id = body.id;
      const role = ROLES.includes(body.role) ? body.role : null;
      if (!id || !role) return reply(400, { error: 'Missing user id or role' });
      if (id === caller.id && role !== 'admin') return reply(400, { error: 'You cannot remove your own admin access' });
      if ((await roleOf(admin, id)) === 'admin' && role !== 'admin' && (await adminCount(admin)) <= 1) {
        return reply(400, { error: 'Cannot demote the last admin account' });
      }
      const { error } = await admin.from('profiles').update({ role }).eq('id', id);
      if (error) throw error;
      return reply(200, { ok: true });
    }

    return reply(400, { error: 'Unknown action' });
  } catch (e) {
    console.error('[admin-users]', e);
    return reply(500, { error: (e && e.message) || 'Server error' });
  }
};
