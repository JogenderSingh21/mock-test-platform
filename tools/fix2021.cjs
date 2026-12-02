const fs = require('fs');
const dir = 'public/data/snap/tests/';
const f = dir + 'snap-2021-test-1.json', j = JSON.parse(fs.readFileSync(f));
const q = j.questions.find(x => x.id === 'alr-02');
q.options[3] = '14';
q.converted = 'Option D changed to 14: the 19th number from the left (6) plus the 18th from the right (8) is 14, which was missing from the options.';
j.answers['alr-02'] = 'D'; delete j.flawed;
fs.writeFileSync(f, JSON.stringify(j, null, 2));
// check for unbalanced $ (would break math rendering)
for (const g of fs.readdirSync(dir)) {
  const t = JSON.parse(fs.readFileSync(dir + g));
  const all = [...t.questions.flatMap(x => [x.text, x.explanation || '', ...x.options]), ...t.sets.map(s => s.content)];
  all.forEach(s => { if (((s || '').match(/\$/g) || []).length % 2) console.log('odd $ in', g, String(s).slice(0, 90)); });
}
console.log('done');
