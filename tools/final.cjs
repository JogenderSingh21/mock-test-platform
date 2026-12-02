const fs = require('fs');
const dir = 'public/data/snap/';
// 1. exam.json: drop the sample, flag AI-completed papers in the title
const ef = dir + 'exam.json', e = JSON.parse(fs.readFileSync(ef));
e.tests = e.tests.filter(t => t.id !== 'snap-sample');
const ai = { 'snap-2025-test-1': 'SNAP 2025 Test 1 (AI-completed)', 'snap-2025-test-2': 'SNAP 2025 Test 2 (AI-generated practice set)', 'snap-2025-test-3': 'SNAP 2025 Test 3 (AI-generated practice set)' };
e.tests.forEach(t => { if (ai[t.id]) t.title = ai[t.id]; });
fs.writeFileSync(ef, JSON.stringify(e, null, 2));
Object.entries(ai).forEach(([id, title]) => { const f = dir + 'tests/' + id + '.json', j = JSON.parse(fs.readFileSync(f)); j.title = title; fs.writeFileSync(f, JSON.stringify(j, null, 2)); });

// 2. answer re-check fixes
const edit = (id, fn) => { const f = dir + 'tests/' + id + '.json', j = JSON.parse(fs.readFileSync(f)); fn(j); fs.writeFileSync(f, JSON.stringify(j, null, 2)); };
const Q = (j, id) => j.questions.find(x => x.id === id);
edit('snap-2021-test-1', j => {
  const q = Q(j, 'qdi-20'); q.options[1] = '5.39 m (√29)'; q.converted = 'Option B changed to √29 ≈ 5.39 m; the original options did not contain the correct value.';
  j.answers['qdi-20'] = 'B';
  // data-sufficiency questions had no "both together are necessary" option
  ['alr-03', 'alr-05'].forEach(id => {
    const d = Q(j, id); d.options.push('If the data in both statements I and II together are necessary to answer the question.');
    d.converted = 'Option E added ("both together are necessary"); it was missing from the extracted options.'; j.answers[id] = 'E';
  });
  const d4 = Q(j, 'alr-04'); d4.options.push('If the data in both statements I and II together are necessary to answer the question.'); d4.converted = 'Option E added; it was missing from the extracted options.';
});
