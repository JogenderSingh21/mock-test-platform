const fs = require('fs');
let s = fs.readFileSync('public/app.js', 'utf8');
const i = s.indexOf('async function buildPdf'), j = s.indexOf('async function downloadPdf');
s = s.slice(0, i) + `async function buildPdf(onProgress) {
  filt('all');
  const blocks = [...document.querySelectorAll('#report .hero-res, #report .notice, #report section.card, #report .rev-head h2, #report .rq')];
  // every block is wrapped in .pdfmode so the compact print styles apply to it
  const wrap = el => { const w = document.createElement('div'); w.className = 'pdfmode'; w.appendChild(el.cloneNode(true)); return w; };
  const opt = { margin: [10, 8, 12, 8], image: { type: 'jpeg', quality: 0.9 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    html2canvas: { scale: 1.5, useCORS: true, backgroundColor: '#ffffff' } };
  const shot = el => html2pdf().set(opt).from(wrap(el)).toCanvas().get('canvas');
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
}
` + s.slice(j);
fs.writeFileSync('public/app.js', s); new Function(s);
let c = fs.readFileSync('public/style.css', 'utf8');
c = c.replace('.pdfmode{position:fixed;top:0;left:0;z-index:-1;width:820px;background:#fff;padding:0 6px}', '.pdfmode{background:#fff;font-family:inherit}');
fs.writeFileSync('public/style.css', c); console.log('ok');
