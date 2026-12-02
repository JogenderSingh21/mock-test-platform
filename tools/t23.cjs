const { load, save, q, finalize } = require('./lib.cjs');
const B = require('./bank.cjs');
const T = 'public/data/snap/tests/';
// deterministic shuffle so correct answers are spread over A-D
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const mcq = (sec, [text, ok, bad, expl], extra = {}) => {
  const opts = [ok, ...bad];
  for (let i = opts.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [opts[i], opts[k]] = [opts[k], opts[i]]; }
  return q(sec, text, opts, 'ABCD'[opts.indexOf(ok)], expl, extra);
};
const take = (arr, a, b) => arr.slice(a, b);

// ---------- Test 2 ----------
{
  const f = T + 'snap-2025-test-2.json', j = load(f);
  j.questions = j.questions.filter(x => !x.generated); j.sets = (j.sets || []).filter(s => !s.generated);
  // original options were wrong/missing for these two; correct them
  const a1 = j.questions.find(x => x.id === 'qdi-02'); a1.options[0] = '18 km/hr'; a1.converted = 'Option A changed to the correct value 18 km/hr (original options did not contain it).';
  const d1 = j.questions.find(x => x.id === 'alr-01'); d1.options[3] = 'Friday'; d1.converted = 'Option D changed to Friday (15 Aug 1947 was a Friday; original options did not contain it).';
  j.answers = Object.assign(j.answers || {}, { 'qdi-01': 'A', 'qdi-02': 'A', 'qdi-03': 'A', 'qdi-04': 'C', 'alr-01': 'D', 'alr-02': 'C' });
  j.sets = j.sets || [];
  j.sets.push({ id: 'set-rc', content: B.RC.content, images: [], generated: true });
  const g = [];
  // 15 GE: 13 standalone + 2 RC
  take(B.GE, 0, 13).forEach(x => g.push(mcq('ge', x)));
  B.RC.qs.forEach(x => g.push(mcq('ge', x, { setId: 'set-rc' })));
  take(B.QDI, 0, 16).forEach(x => g.push(mcq('qdi', x)));
  // 23 ALR: mix of types
  const alr = B.ALR.filter((_, i) => i % 2 === 0).concat(B.ALR.filter((_, i) => i % 2 === 1).slice(0, 1)); // 22 + 1 = 23
  alr.forEach(x => g.push(mcq('alr', x)));
  j.questions.push(...g);
  j.completionNote = 'Original PDF had only 6 questions. Answers were solved by AI; the remaining questions (generated:true) were written by AI to reach 60.';
  console.log('t2', finalize(j)); save(f, j);
}
// ---------- Test 3 ----------
{
  const f = T + 'snap-2025-test-3.json', j = load(f);
  j.questions = j.questions.filter(x => !x.generated); j.sets = (j.sets || []).filter(s => !s.generated);
  j.answers = Object.assign(j.answers || {}, {
    'ge-01': 'solvent', 'ge-02': 'D', 'ge-03': 'B', 'ge-04': 'C',
    'qdi-01': '3', 'qdi-02': '18', 'qdi-03': '120', 'qdi-04': '7/36',
    'alr-01': 'Friday', 'alr-02': '2018', 'alr-03': '3 PM', 'alr-04': '75'
  });
  j.altAnswers = { 'ge-01': ['affluent', 'solvent', 'wealthy', 'rich'], 'qdi-04': ['7/36', '0.194', '0.19'], 'alr-01': ['friday'], 'alr-02': ['2018', '1990', '1995'], 'alr-03': ['3 pm', '3:00 pm', '15:00', 'tuesday 3 pm', '3 p.m.', '3'], 'qdi-02': ['18', '18 km/h', '18 km/hr'] };
  j.altAnswers['alr-02'] = ['2018', '1990'];
  const g = [];
  take(B.GE, 13, 24).forEach(x => g.push(mcq('ge', x)));
  take(B.QDI, 16, 32).forEach(x => g.push(mcq('qdi', x)));
  const rest = B.ALR.filter((_, i) => !(i % 2 === 0)).slice(1).concat(B.ALR.filter((_, i) => i % 2 === 0).slice(22)); // 21 left
  rest.slice(0, 21).forEach(x => g.push(mcq('alr', x)));
  j.questions.push(...g);
  j.completionNote = 'Original PDF (memory based) had only 12 typed-answer questions. Answers were solved by AI; the remaining questions (generated:true) were written by AI to reach 60.';
  console.log('t3', finalize(j)); save(f, j);
}
