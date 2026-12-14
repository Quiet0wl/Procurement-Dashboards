// Builds deploy/: the static demo site, ready to drag onto Netlify Drop (no functions, no keys).
import { cpSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'deploy');

rmSync(OUT, { recursive: true, force: true });
cpSync(join(ROOT, 'public'), OUT, { recursive: true });

const config = readFileSync(join(OUT, 'js', 'config.js'), 'utf8');
if(!/^const DEMO = true;$/m.test(config)) throw new Error('public/js/config.js must have DEMO = true for the demo build');
if(/^const SUPABASE_(URL|ANON)\s*=\s*'[^']+'/m.test(config)) throw new Error('public/js/config.js must not contain Supabase values');

// Netlify Drop reads headers from _headers; the same policy as netlify.toml, with no external data sources.
const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
writeFileSync(join(OUT, '_headers'), `/*
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), microphone=(), camera=()
  Content-Security-Policy: ${csp}
/js/*
  Cache-Control: public, max-age=0, must-revalidate
/css/*
  Cache-Control: public, max-age=0, must-revalidate
/vendor/*
  Cache-Control: public, max-age=31536000, immutable
`);

for(const f of ['index.html', 'maintenance/index.html', 'js/config.js', 'js/reports/report-logo.js', 'img/logo.png'])
  if(!existsSync(join(OUT, f))) throw new Error('missing ' + f);
console.log('deploy/ is ready: drag it onto https://app.netlify.com/drop');
