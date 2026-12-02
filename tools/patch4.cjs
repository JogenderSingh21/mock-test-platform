const fs = require('fs');
let s = fs.readFileSync('public/app.js', 'utf8');
const i = s.indexOf('// Builds the PDF'), j = s.indexOf("addEventListener('hashchange'");
s = s.slice(0, i) + `// Builds the PDF in the page and downloads it as <test-id>-analysis.pdf (e.g. snap-2020-test-1-analysis.pdf).
// Each block (summary, section card, every question) is rendered separately and placed on A4 pages without splitting a question.
async function buildPdf(onProgress) {
  filt('all');
  const host = document.createElement('div');
  host.className = 'pdfmode';
  host.appendChild(document.getElementById('report').cloneNode(true));
  document.body.appendChild(host);
  try {
    await new Promise(r => setTimeout(r, 300));
    const root = host.firstChild;
    const blocks = [...root.querySelectorAll('.hero-res, .notice, section.card, .rev-head h2, .rq')];
    const opt = { margin: [10, 8, 12, 8], image: { type: 'jpeg', quality: 0.9 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      html2canvas: { scale: 1.5, useCORS: true, backgroundColor: '#ffffff', windowWidth: 820 } };
    const shot = el => html2pdf().set(opt).from(el).toCanvas().get('canvas');
    const W = 194, MAXY = 285, MAXH = 272;
    let c = await shot(blocks[0]), pdf = await html2pdf().set(opt).from(c, 'canvas').toPdf().get('pdf'), y = 10 + c.height * W / c.width + 3;
    for (let k = 1; k < blocks.length; k++) {
      onProgress && onProgress(k, blocks.length);
      c = await shot(blocks[k]);
      let w = W, h = c.height * W / c.width;
      if (h > MAXH) { w = W * MAXH / h; h = MAXH; }   // very tall block: shrink to fit one page
      if (y + h > MAXY) { pdf.addPage(); y = 10; }
      pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 8, y, w, h);
      y += h + 3;
    }
    const n = pdf.getNumberOfPages();
    for (let p = 1; p <= n; p++) { pdf.setPage(p); pdf.setFontSize(8); pdf.setTextColor(140); pdf.text(S.test.title + '  ·  page ' + p + ' of ' + n, 105, 291, { align: 'center' }); }
    return pdf;
  } finally { host.remove(); }
}
async function downloadPdf() {
  const btn = document.querySelector('.actions .primary'), label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Preparing PDF…';
  try {
    const pdf = await buildPdf((k, n) => { btn.textContent = 'Preparing PDF… ' + Math.round(k / n * 100) + '%'; });
    pdf.save(S.testId + '-analysis.pdf');
  } catch (e) { alert('Could not create the PDF: ' + e.message); }
  btn.disabled = false; btn.textContent = label;
}
` + s.slice(j);
fs.writeFileSync('public/app.js', s); new Function(s); console.log('ok');
