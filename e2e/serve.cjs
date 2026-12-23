// node serve.cjs PORT DIR : serves a web build with the headers in vercel.json, allowing the local Supabase in the CSP.
const http = require('http'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const port = +process.argv[2] || 4200;
const root = path.resolve(process.argv[3] || path.join(__dirname, '.build'));
const v = JSON.parse(fs.readFileSync(path.join(R, 'vercel.json')));
const LOCAL = 'http://127.0.0.1:55321 ws://127.0.0.1:55321';
const T = { js: 'text/javascript', html: 'text/html', json: 'application/json', png: 'image/png', ttf: 'font/ttf', ico: 'image/x-icon', css: 'text/css', mp4: 'video/mp4', jpg: 'image/jpeg', md: 'text/markdown', webmanifest: 'application/manifest+json' };
http.createServer((q, s) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  for (const h of v.headers) if (new RegExp('^' + h.source + '$').test(u)) for (const k of h.headers)
    s.setHeader(k.key, k.key === 'Content-Security-Policy' ? k.value.replace("connect-src 'self'", `connect-src 'self' ${LOCAL}`) : k.value);
  if (u.startsWith('/api/')) { s.statusCode = 503; s.setHeader('content-type', 'application/json'); return s.end('{}'); }
  let f = u === '/' ? path.join(root, 'index.html') : path.join(root, u);
  if (!f.startsWith(root)) { s.statusCode = 400; return s.end(); }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    if (new RegExp('^' + v.rewrites[0].source + '$').test(u)) f = path.join(root, 'index.html');
    else { s.statusCode = 404; return s.end('not found'); }
  }
  s.setHeader('content-type', T[f.split('.').pop()] || 'application/octet-stream');
  if (!s.getHeader('cache-control')) s.setHeader('cache-control', 'public, max-age=0, must-revalidate');
  fs.createReadStream(f).pipe(s);
}).listen(port, '127.0.0.1', () => console.log('serving', root, 'on', port));
