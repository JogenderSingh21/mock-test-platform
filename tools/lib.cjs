const fs = require('fs');
exports.load = f => JSON.parse(fs.readFileSync(f));
exports.save = (f, j) => fs.writeFileSync(f, JSON.stringify(j, null, 2));
exports.q = (sec, text, options, answer, explanation, extra = {}) => ({
  id: '', sectionId: sec, number: 0, type: options && options.length ? 'mcq' : 'tita', setId: null,
  text, images: [], options: options || [], answer, explanation, generated: true, ...extra
});
// assign ids (ge-06 ...) to new questions, sort by section, renumber 1..N, return per-section counts
exports.finalize = (j, order = ['ge', 'qdi', 'alr']) => {
  const cnt = {};
  j.questions.forEach(q => { const m = /^(\w+)-(\d+)$/.exec(q.id); if (m) cnt[q.sectionId] = Math.max(cnt[q.sectionId] || 0, +m[2]); });
  j.questions.forEach(q => { if (!q.id) { cnt[q.sectionId] = (cnt[q.sectionId] || 0) + 1; q.id = q.sectionId + '-' + String(cnt[q.sectionId]).padStart(2, '0'); } });
  j.questions.sort((a, b) => order.indexOf(a.sectionId) - order.indexOf(b.sectionId) || (+a.id.split('-')[1]) - (+b.id.split('-')[1]));
  j.questions.forEach((q, i) => q.number = i + 1);
  const c = {}; j.questions.forEach(q => c[q.sectionId] = (c[q.sectionId] || 0) + 1); return c;
};
