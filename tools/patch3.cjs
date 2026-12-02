const fs = require('fs');
let s = fs.readFileSync('public/app.js', 'utf8');
const rep = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a.slice(0, 60)); s = s.replace(a, b); };
// 1. 30-day retention of saved attempts/results
rep("const read = k =>", `const KEEP_MS = 30 * 24 * 3600 * 1000; // saved progress and results are kept for 30 days
function prune() {
  Object.keys(localStorage).filter(k => /^mock(res)?:/.test(k)).forEach(k => {
    let v = null; try { v = JSON.parse(localStorage.getItem(k)); } catch { }
    const t = v && (v.when || v.at);
    if (!v || (t && Date.now() - t > KEEP_MS)) localStorage.removeItem(k);
  });
}
prune();
const read = k =>`);
rep("localStorage.setItem(S.key, JSON.stringify({ endAt: S.endAt,", "localStorage.setItem(S.key, JSON.stringify({ at: Date.now(), endAt: S.endAt,");
rep("<span class=\"chip\">+${m.correct} / ${m.incorrect}</span></div></section>", "<span class=\"chip\">+${m.correct} / ${m.incorrect}</span></div></section>\n  <p class=\"muted small\">Your progress and results are saved in this browser for 30 days.</p>");
// 2. direct PDF download with a fixed file name
const i = s.indexOf('// Opens the browser'), j = s.indexOf("addEventListener('hashchange'");
s = s.slice(0, i) + `// Builds the PDF in the page and downloads it as <test-id>-analysis.pdf (e.g. snap-2020-test-1-analysis.pdf)
async function downloadPdf() {
  const btn = document.querySelector('.actions .primary'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Preparing PDF…';
  filt('all');
  const host = document.createElement('div');
  host.className = 'pdfmode';
  host.appendChild(document.getElementById('report').cloneNode(true));
  document.body.appendChild(host);
  try {
    await new Promise(r => setTimeout(r, 300)); // let figures settle
    const opt = { margin: [10, 8, 12, 8], filename: S.testId + '-analysis.pdf', image: { type: 'jpeg', quality: 0.92 },
      html2canvas: { scale: 1.6, useCORS: true, backgroundColor: '#ffffff', windowWidth: 820 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: ['.rq', '.sec-row', '.hero-res'] } };
    window.__lastPdfOpt = opt;
    await html2pdf().set(opt).from(host.firstChild).save();
  } catch (e) { alert('Could not create the PDF: ' + e.message); }
  host.remove(); btn.disabled = false; btn.textContent = label;
}
` + s.slice(j);
fs.writeFileSync('public/app.js', s); new Function(s); console.log('ok');
