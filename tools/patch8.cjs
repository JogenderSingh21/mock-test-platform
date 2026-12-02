const fs = require('fs');
// ---- api/admin/upload.js
let u = fs.readFileSync('api/admin/upload.js', 'utf8');
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 60)); return s.replace(a, b); };
u = rep(u, "//   POST /api/admin/upload?kind=remove-test&exam=snap&id=snap-2020-test-1   -> unlists a paper",
           "//   POST /api/admin/upload?kind=hide-test&exam=snap&id=snap-2020-test-1&hidden=1   -> hides (hidden=1) or shows (hidden=0) a paper; nothing is deleted");
u = rep(u, "    const entry = { id: t.id, title: t.title, year: t.year || null, file: `tests/${t.id}.json` };\n    cfg.tests = (cfg.tests || []).filter(x => x.id !== t.id).concat(entry);",
           "    const old = (cfg.tests || []).find(x => x.id === t.id);\n    const entry = { id: t.id, title: t.title, year: t.year || null, file: `tests/${t.id}.json` };\n    if (old && old.hidden) entry.hidden = true;           // re-uploading a hidden paper keeps it hidden\n    cfg.tests = (cfg.tests || []).filter(x => x.id !== t.id).concat(entry);");
const a = u.indexOf("  if (q.kind === 'remove-test')"), b = u.indexOf("  throw new HttpError(400, 'Unknown kind');");
u = u.slice(0, a) + `  if (q.kind === 'hide-test') {
    if (!ID.test(q.exam || '') || !ID.test(q.id || '')) throw new HttpError(400, 'Bad id');
    const cfg = await jsonOf(\`data/\${q.exam}/exam.json\`);
    const t = cfg && (cfg.tests || []).find(x => x.id === q.id);
    if (!t) throw new HttpError(404, 'Unknown paper');
    if (q.hidden === '1') t.hidden = true; else delete t.hidden;
    await writeJSON(\`content/data/\${q.exam}/exam.json\`, cfg);
    return send(res, 200, { ok: true, hidden: !!t.hidden });
  }
` + u.slice(b);
fs.writeFileSync('api/admin/upload.js', u);

// ---- public/admin.html
let h = fs.readFileSync('public/admin.html', 'utf8');
h = rep(h, "fetch('/api/content?path=' + encodeURIComponent(path), {", "fetch('/api/content?all=1&path=' + encodeURIComponent(path), {");
h = rep(h, "${(cfg.tests || []).map(t => `<div class=\"mrow\"><div>${t.title} <span class=\"muted\">${t.id}</span></div>",
           "${(cfg.tests || []).map(t => `<div class=\"mrow ${t.hidden ? 'is-hidden' : ''}\"><div>${t.title} <span class=\"muted\">${t.id}</span> ${t.hidden ? '<span class=\"chip ai\">Hidden from users</span>' : ''}</div>");
h = rep(h, "<button class=\"btn small ghost\" onclick=\"rmTest('${id}','${t.id}')\">Unlist</button>", "<button class=\"btn small ghost\" onclick=\"setHidden('${id}','${t.id}',${t.hidden ? 0 : 1})\">${t.hidden ? '👁 Show' : '🙈 Hide'}</button>");
const c = h.indexOf('async function rmTest'), d = h.indexOf('}\n', h.indexOf('loadManage(); } catch (e) { alert(e.message); }', c)) + 2;
h = h.slice(0, c) + `async function setHidden(exam, id, hide) {
  try { await post(\`/api/admin/upload?kind=hide-test&exam=\${exam}&id=\${id}&hidden=\${hide}\`, '{}', 'application/json'); loadManage(); } catch (e) { alert(e.message); }
}
` + h.slice(d);
fs.writeFileSync('public/admin.html', h);
fs.appendFileSync('public/style.css', '.mrow.is-hidden{opacity:.65}\n');
console.log('ok');
