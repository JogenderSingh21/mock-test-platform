const { load, save, q, finalize } = require('./lib.cjs');
const f = 'public/data/snap/tests/snap-2025-test-1.json', j = load(f);
const QS = ['Only I follows', 'Only II follows', 'Both I and II follow', 'Neither I nor II follows'];
// remove broken/duplicate questions (qdi-03 needs a missing chart; qdi-04 and qdi-15 duplicate qdi-01 / qdi-02)
j.questions = j.questions.filter(x => !['qdi-03', 'qdi-04', 'qdi-15'].includes(x.id));
// option-less syllogisms become MCQ with the standard four options
['alr-10', 'alr-14'].forEach(id => { const x = j.questions.find(y => y.id === id); x.type = 'mcq'; x.options = QS; x.converted = 'Originally had no options; standard 4 options added.'; });
j.answers = Object.assign(j.answers || {}, {
  'ge-01': 'A', 'ge-02': 'D', 'ge-03': 'A', 'ge-04': 'A', 'ge-05': 'C',
  'qdi-01': 'B', 'qdi-02': 'A', 'qdi-05': 'D', 'qdi-06': 'C', 'qdi-07': 'B', 'qdi-08': 'D', 'qdi-09': 'B', 'qdi-10': 'C', 'qdi-11': 'D', 'qdi-12': 'A', 'qdi-13': 'D', 'qdi-14': 'B',
  'qdi-16': '84', 'qdi-17': 'C', 'qdi-18': '15000', 'qdi-19': 'D', 'qdi-20': '10', 'qdi-21': 'C',
  'alr-01': 'D', 'alr-02': 'A', 'alr-03': 'B', 'alr-04': 'C', 'alr-05': 'D', 'alr-06': 'D', 'alr-07': 'B', 'alr-08': 'D', 'alr-09': 'D', 'alr-10': 'A', 'alr-11': 'B', 'alr-12': 'C', 'alr-13': 'D', 'alr-14': 'B', 'alr-15': '197.5'
});
j.lowConfidence = ['alr-04'];
j.sets.push({ id: 'set-rc', content: "Cities that adopted congestion pricing saw traffic fall by roughly a fifth within a year. Critics feared that businesses would suffer, but retail footfall barely changed, and the revenue raised paid for better bus services. The policy's success, however, depended on public transport being good enough to offer an alternative; where it was not, residents simply paid the charge and kept driving.", images: [], generated: true });
const G = [
  q('ge', "Choose the word closest in meaning to 'EPHEMERAL'.", ['Short-lived', 'Eternal', 'Fragile', 'Obscure'], 'A', 'Ephemeral means lasting for a very short time.'),
  q('ge', "Choose the word opposite in meaning to 'BENEVOLENT'.", ['Kind', 'Malevolent', 'Generous', 'Gentle'], 'B', 'Benevolent means well-meaning and kind; its opposite is malevolent.'),
  q('ge', 'Identify the segment with an error: Neither of the two candidates (a) were (b) qualified for the post (c). If there is no error, choose D.', ['a', 'b', 'c', 'No error'], 'B', "'Neither' takes a singular verb: 'was qualified'."),
  q('ge', 'Fill in the blank: She is senior ____ me by two years.', ['to', 'than', 'from', 'with'], 'A', "'Senior' takes the preposition 'to'."),
  q('ge', "Choose the meaning of the idiom 'to bite the bullet'.", ['To face a painful situation with courage', 'To eat very quickly', 'To avoid a conflict', 'To speak rudely'], 'A', 'It means to endure something unpleasant bravely.'),
  q('ge', "One word for 'a person who can speak two languages fluently':", ['Bilingual', 'Polyglot', 'Linguist', 'Orator'], 'A', 'Bilingual refers specifically to two languages.'),
  q('ge', 'Choose the correctly spelt word.', ['Occurrence', 'Occurence', 'Ocurrence', 'Occurrance'], 'A', 'Correct spelling: occurrence.'),
  q('ge', "Choose the correct passive form of: 'The manager approved the proposal.'", ['The proposal was approved by the manager.', 'The proposal is approved by the manager.', 'The proposal has approved by the manager.', 'The manager was approved by the proposal.'], 'A', "Simple past active becomes 'was + past participle'."),
  q('ge', 'What is the main idea of the passage?', ['Congestion pricing works best when good public transport exists as an alternative', 'Congestion pricing always ruins local businesses', 'Cities should stop investing in bus services', 'Traffic cannot be reduced by any policy'], 'A', 'The last sentence makes the success conditional on good public transport.', { setId: 'set-rc' }),
  q('ge', 'According to the passage, what happened to retail footfall after congestion pricing?', ['It barely changed', 'It fell by a fifth', 'It doubled', 'It could not be measured'], 'A', 'The passage states that retail footfall barely changed.', { setId: 'set-rc' }),
  q('qdi', 'The average of 5 numbers is 24. If one number is removed, the average of the remaining numbers becomes 22. What is the number removed?', ['28', '30', '32', '34'], 'C', 'Sum = 120; remaining sum = 88; removed = 32.'),
  q('qdi', 'A 150 m long train passes a pole in 10 seconds. Its speed in km/h is:', ['45', '54', '60', '72'], 'B', 'Speed = 15 m/s = 15 × 18/5 = 54 km/h.'),
  q('alr', 'Find the next number: 3, 8, 15, 24, 35, ?', ['46', '48', '50', '52'], 'B', 'Terms are n² − 1 for n = 2..6; next is 7² − 1 = 48.'),
  q('alr', 'Doctor : Hospital :: Teacher : ?', ['School', 'Student', 'Book', 'Exam'], 'A', 'A doctor works in a hospital; a teacher works in a school.'),
  q('alr', 'A man walks 6 km north, turns right and walks 8 km, then turns right again and walks 6 km. How far is he from the starting point?', ['6 km', '8 km', '10 km', '14 km'], 'B', 'He ends up 8 km east of the start.'),
  q('alr', 'Statements: All dogs are animals. Some animals are cats.\nConclusions: I. Some dogs are cats. II. Some cats are animals.', QS, 'B', 'II follows directly from the second statement; I does not follow.'),
  q('alr', 'If CAT is coded as 24 (3 + 1 + 20), what is the code for DOG?', ['24', '26', '28', '30'], 'B', 'D + O + G = 4 + 15 + 7 = 26.'),
  q('alr', "Pointing at a man, Riya says, 'He is the son of my mother's only brother.' How is the man related to Riya?", ['Brother', 'Cousin', 'Uncle', 'Nephew'], 'B', "Her mother's brother's son is her maternal cousin."),
  q('alr', 'Find the odd one out: 3, 5, 7, 9, 11.', ['3', '5', '9', '11'], 'C', '9 is not a prime number; the rest are prime.'),
  q('alr', 'If 5 March 2025 is a Wednesday, what day is 5 April 2025?', ['Thursday', 'Friday', 'Saturday', 'Sunday'], 'C', 'March has 31 days, 31 mod 7 = 3, so Wednesday + 3 = Saturday.'),
  q('alr', 'In a class of 40, Rahul ranks 12th from the top. What is his rank from the bottom?', ['27', '28', '29', '30'], 'C', '40 − 12 + 1 = 29.'),
  q('alr', 'P is taller than Q but shorter than R. S is taller than R. T is shorter than Q. Who is the tallest?', ['P', 'R', 'S', 'T'], 'C', 'Order: S > R > P > Q > T.')
];
j.questions.push(...G);
j.completionNote = 'Original PDF was incomplete. Answers were solved by AI; missing questions (generated:true) were written by AI to reach 60. Duplicate/broken items were replaced.';
console.log(finalize(j)); save(f, j);
