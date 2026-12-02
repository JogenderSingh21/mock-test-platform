const fs = require('fs');
let s = fs.readFileSync('public/app.js', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 70)); s = s.replace(a, b); };
rep("  const input = q.type === 'tita' || !q.options.length\n    ? `<input class=\"tita\" type=\"text\" placeholder=\"Type your answer\" value=\"${esc(S.ans[q.id] ?? '')}\" oninput=\"typed(this.value)\">`",
`  const input = isNum(q) ? numpad(q)
    : q.type === 'tita' || !q.options.length
    ? \`<input class="tita" type="text" placeholder="Type your answer" value="\${esc(S.ans[q.id] ?? '')}" oninput="typed(this.value)">\``);
rep("const go = i =>", `// Number-answer (type-in) questions use an on-screen keypad instead of the device keyboard.
// A question counts as numeric when it sets "numeric": true, or (if not set) when its answer looks like a number / fraction.
const isNum = q => (q.type === 'tita' || !q.options.length) && (q.numeric ?? /^-?[\d.,/]+$/.test(String(q.answer ?? '')));
function numpad(q) {
  const key = k => \`<button type="button" class="nk \${k === '⌫' || k === 'C' ? 'fn' : ''}" onclick="numKey('\${k}')">\${k}</button>\`;
  return \`<div class="numwrap"><input class="tita num" type="text" readonly inputmode="none" aria-label="Your answer" placeholder="Tap the keypad" value="\${esc(S.ans[q.id] ?? '')}">
    <div class="numpad">\${['7', '8', '9', '⌫', '4', '5', '6', 'C', '1', '2', '3', '±', '0', '.', '/', '-'].map(key).join('')}</div></div>\`;
}
function numKey(k) {
  if (!S || S.done) return;
  const id = S.qs[S.cur].id; let v = String(S.ans[id] ?? '');
  if (k === '⌫') v = v.slice(0, -1);
  else if (k === 'C') v = '';
  else if (k === '±') v = v.startsWith('-') ? v.slice(1) : '-' + v;
  else if (k === '-') { if (!v) v = '-'; }
  else if (k === '.') { if (!/[./]/.test(v.split('/').pop()) && !/\.$/.test(v)) v += '.'; }
  else if (k === '/') { if (v && !v.includes('/') && /\d$/.test(v)) v += '/'; }
  else if (v.length < 12) v += k;
  if (v) S.ans[id] = v; else delete S.ans[id];
  save(); render();
}
const go = i =>`);
// physical number keys also work on desktop (no on-screen keyboard to disable there)
rep("  const q = S.qs[S.cur], k = e.key.toLowerCase();", "  const q = S.qs[S.cur], k = e.key.toLowerCase();\n  if (isNum(q)) { if (/^[0-9./]$/.test(e.key)) return numKey(e.key); if (e.key === 'Backspace') return numKey('⌫'); if (e.key === 'Delete') return numKey('C'); if (e.key === '-') return numKey('-'); }");
fs.writeFileSync('public/app.js', s); new Function(s); console.log('ok');
