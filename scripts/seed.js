// Uploads the bundled papers (./seed) into your Vercel Blob store as content/<path>.
// Usage:  BLOB_READ_WRITE_TOKEN=... npm run seed        (or put the token in .env.local)
// Optional: the site already works without this because ./seed is bundled as a fallback.
// Seeding is only needed if you want the Blob copy to be the source of truth right away.
import fs from 'node:fs';
import path from 'node:path';
for (const f of ['.env.local', '.env']) {
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
if (!process.env.BLOB_READ_WRITE_TOKEN) { console.error('Set BLOB_READ_WRITE_TOKEN first (Vercel > Storage > your Blob store > .env.local tab).'); process.exit(1); }
const { writeBuf } = await import('../api/_lib/store.js');
const types = { '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk('seed');
let n = 0;
for (const f of files) {
  const rel = path.relative('seed', f).split(path.sep).join('/');
  await writeBuf('content/' + rel, fs.readFileSync(f), types[path.extname(f).toLowerCase()] || 'application/octet-stream');
  console.log('uploaded content/' + rel); n++;
}
console.log(`Done: ${n} files.`);
